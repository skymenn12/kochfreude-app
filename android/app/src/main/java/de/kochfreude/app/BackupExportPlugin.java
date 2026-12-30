package de.kochfreude.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import android.system.Os;
import android.system.OsConstants;
import android.system.StructStat;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.UUID;

@CapacitorPlugin(name = "BackupExport")
public class BackupExportPlugin extends Plugin {
    // Process death can leave a partial destination and a private staging file.
    // A surviving picker callback may finish; otherwise no success is claimed.
    // An orphaned marker may be cleared explicitly only when no export is active.
    // Staging files from interrupted pre-picker transfers are removed on begin.
    // JS Blob encodes valid surrogate pairs together; isolated surrogates become
    // U+FFFD under the standard UTF-8 conversion, as with browser downloads.
    // Shared across Activity/plugin recreation within the same process. No backup
    // bytes enter the saved PluginCall/Activity Bundle: only a random token does.
    private static final Object LOCK = new Object();
    private static String active;
    private static boolean selecting;
    private static int nextChunk;
    private static final String PREFIX = "saf-backup-";
    private static final long MAX_STAGING_BYTES = 256L * 1024 * 1024;
    private static final long FREE_RESERVE_BYTES = 32L * 1024 * 1024;
    private static Long readLength(PluginCall call) {
        Integer intValue = call.getInt("length");
        Long value = intValue != null ? Long.valueOf(intValue.longValue()) : call.getLong("length");
        return value != null && value >= 0 && value <= MAX_STAGING_BYTES ? value : null;
    }
    // Not in cache: Android may evict cache while an external picker is open.
    // This marker contains only a random token, never user data.
    private File marker() { return new File(getContext().getNoBackupFilesDir(), "saf-export-pending"); }
    private String pending() {
        try (InputStream in = new FileInputStream(marker())) {
            byte[] data = new byte[64]; int n = in.read(data);
            return n > 0 ? new String(data, 0, n, StandardCharsets.US_ASCII) : "";
        } catch (IOException e) { return marker().exists() ? "" : null; }
    }
    private File file(String token) { return new File(getContext().getCacheDir(), PREFIX + token); }
    private static void verify(InputStream in, long length, String hash) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        byte[] buf = new byte[32768]; int n; long total = 0;
        while ((n = in.read(buf)) != -1) { total += n; if (total > length) throw new IOException("Datei zu lang"); digest.update(buf, 0, n); }
        StringBuilder actual = new StringBuilder();
        for (byte b : digest.digest()) actual.append(String.format(java.util.Locale.ROOT, "%02x", b & 255));
        if (total != length || !actual.toString().equals(hash)) throw new IOException("Datei stimmt nicht mit Original überein");
    }
    private static boolean sameFile(StructStat a, StructStat b) {
        return a.st_dev == b.st_dev && a.st_ino == b.st_ino && a.st_nlink > 0 && b.st_nlink > 0;
    }
    private boolean valid(String token) { return token != null && token.matches("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"); }
    private void cleanup(String token) {
        synchronized (LOCK) {
            if (valid(token)) file(token).delete();
            if (token != null && token.equals(pending())) marker().delete();
            if (token != null && token.equals(active)) { active = null; selecting = false; nextChunk = 0; }
        }
    }
    @PluginMethod public void recoveryInfo(PluginCall call) {
        synchronized (LOCK) {
            String token = pending();
            call.resolve(new JSObject().put("available", active == null && token != null)
                .put("token", token == null ? "" : token));
        }
    }
    @PluginMethod public void recover(PluginCall call) {
        synchronized (LOCK) {
            String expected = call.getString("token"), current = pending();
            if (active != null || expected == null || current == null || !expected.equals(current)) {
                call.reject("Der Exportstatus hat sich geändert oder ein Export läuft. Bitte erneut versuchen."); return;
            }
            if (!marker().delete()) { call.reject("Unterbrochener Export konnte nicht freigegeben werden."); return; }
            if (valid(current)) file(current).delete();
            call.resolve();
        }
    }
    @PluginMethod public void begin(PluginCall call) {
        synchronized (LOCK) {
            if (active != null || pending() != null) { call.reject("Ein Export läuft bereits oder wurde unterbrochen. Bitte Dateidialog abschließen. Falls der Export dauerhaft hängen bleibt: In Android unter Einstellungen → Apps → Löffelweisheit ‚Beenden erzwingen‘ wählen und die App erneut öffnen. Keine App-Daten löschen. Eine bereits angelegte Datei kann leer oder unvollständig sein; bitte prüfen."); return; }
            // Old private staging files after process death are not resumable.
            File[] old = getContext().getCacheDir().listFiles((dir, name) -> name.startsWith(PREFIX));
            if (old != null) for (File f : old) if (!f.delete() && f.exists()) {
                call.reject("Alte temporäre Sicherungsdateien konnten nicht entfernt werden. Bitte Speicher prüfen."); return;
            }
            String token = UUID.randomUUID().toString();
            try {
                if (!file(token).createNewFile()) throw new IOException("Cache-Datei existiert bereits");
                active = token; selecting = false; nextChunk = 0;
                call.resolve(new JSObject().put("token", token));
            } catch (Exception e) { file(token).delete(); call.reject("Sicherung konnte nicht vorbereitet werden.", e); }
        }
    }
    @PluginMethod public void append(PluginCall call) {
        synchronized (LOCK) {
            String token = call.getString("token"), data = call.getString("data");
            Integer index = call.getInt("index");
            if (!valid(token) || !token.equals(active) || selecting || index == null || index != nextChunk || data == null || data.length() > 90000) {
                call.reject("Ungültiger Sicherungsabschnitt."); return;
            }
            try {
                byte[] bytes = Base64.decode(data, Base64.NO_WRAP);
                if (file(token).length() + bytes.length > MAX_STAGING_BYTES ||
                    getContext().getCacheDir().getUsableSpace() - bytes.length < FREE_RESERVE_BYTES) {
                    cleanup(token);
                    call.reject("Sicherung zu groß oder zu wenig freier Speicher (maximal 256 MiB, 32 MiB Reserve). Es wurden keine Daten abgeschnitten; bitte Speicher freigeben oder einen anderen Sicherungsweg wählen."); return;
                }
                // O_CREAT is deliberately absent: an evicted staging file must never be recreated.
                FileDescriptor fd = Os.open(file(token).getAbsolutePath(), OsConstants.O_WRONLY | OsConstants.O_APPEND, 0);
                try (FileOutputStream out = new FileOutputStream(fd)) {
                    if (!sameFile(Os.fstat(fd), Os.stat(file(token).getAbsolutePath()))) throw new IOException("Cache-Datei ersetzt");
                    out.write(bytes); out.flush();
                    if (!sameFile(Os.fstat(fd), Os.stat(file(token).getAbsolutePath()))) throw new IOException("Cache-Datei verschwunden");
                }
                nextChunk++; call.resolve();
            } catch (Exception e) { cleanup(token); call.reject("Sicherung konnte nicht vorbereitet werden.", e); }
        }
    }
    @PluginMethod public void abort(PluginCall call) {
        String token = call.getString("token");
        synchronized (LOCK) { if (token != null && token.equals(active) && !selecting) cleanup(token); }
        call.resolve();
    }
    @PluginMethod public void save(PluginCall call) {
        String token = call.getString("token"), name = call.getString("filename"), mime = call.getString("mime", "application/json"), hash = call.getString("sha256");
        Long length = readLength(call);
        synchronized (LOCK) {
            if (!valid(token) || !token.equals(active) || selecting || name == null || name.isEmpty() || length == null || length < 0 || length > MAX_STAGING_BYTES || hash == null || !hash.matches("[0-9a-f]{64}") || !file(token).isFile()) {
                call.reject("Sicherungsdaten fehlen oder Export läuft bereits."); return;
            }
            try (InputStream in = new FileInputStream(file(token))) { verify(in, length, hash); }
            catch (Exception e) { cleanup(token); call.reject("Sicherungsdaten fehlen oder sind unvollständig. Bitte erneut exportieren.", e); return; }
            selecting = true;
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE); intent.setType(mime); intent.putExtra(Intent.EXTRA_TITLE, name);
            try {
                try (FileOutputStream out = new FileOutputStream(marker())) {
                    out.write(token.getBytes(StandardCharsets.US_ASCII)); out.getFD().sync();
                }
                startActivityForResult(call, intent, "documentSelected");
            }
            catch (Exception e) { marker().delete(); cleanup(token); call.reject("Dateidialog konnte nicht geöffnet werden.", e); }
        }
    }
    @ActivityCallback private void documentSelected(PluginCall call, ActivityResult result) {
        if (call == null) return; // No token: never mutate another export's state.
        String token = call.getString("token");
        Long length = readLength(call); String hash = call.getString("sha256");
        synchronized (LOCK) {
            // A restored call after process death is allowed only if no newer export
            // exists and its private staged file still exists. Never substitute data.
            if (!valid(token) || !token.equals(pending()) || (active != null && !token.equals(active)) || !file(token).isFile() || length == null || length < 0 || length > MAX_STAGING_BYTES || hash == null || !hash.matches("[0-9a-f]{64}")) {
                if (valid(token) && token.equals(pending()) && (active == null || token.equals(active))) cleanup(token);
                call.reject("Sicherung nach Unterbrechung nicht mehr verfügbar. Eine bereits angelegte Datei kann leer oder unvollständig sein; bitte prüfen. Bitte erneut exportieren."); return;
            }
            active = token; selecting = true;
        }
        if (result.getResultCode() != Activity.RESULT_OK) { cleanup(token); call.resolve(new JSObject().put("status", "cancelled")); return; }
        Intent data = result.getData(); Uri uri = data == null ? null : data.getData();
        if (uri == null) { cleanup(token); call.reject("Keine Datei erhalten."); return; }
        new Thread(() -> {
            try {
                try (InputStream in = new FileInputStream(file(token))) { verify(in, length, hash); }
                try (InputStream in = new FileInputStream(file(token)); OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                    if (out == null) throw new IOException("Datei nicht beschreibbar");
                    byte[] buf = new byte[32768]; int n; while ((n = in.read(buf)) != -1) out.write(buf, 0, n); out.flush();
                }
                InputStream read = getContext().getContentResolver().openInputStream(uri);
                if (read == null) throw new IOException("Rücklesen nicht verfügbar");
                try (InputStream in = new BufferedInputStream(read)) { verify(in, length, hash); }
                cleanup(token); call.resolve(new JSObject().put("status", "saved").put("verified", true));
            } catch (Exception e) { cleanup(token); call.reject("Datei konnte nicht vollständig gespeichert oder geprüft werden. Eine unvollständige Datei kann vorhanden sein.", e); }
        }).start();
    }
}