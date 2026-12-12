package de.kochfreude.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.VibrationEffect;
import android.os.Build;
import android.os.Vibrator;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

/** In-process alarm: survives Activity recreation, but not process death. */
@CapacitorPlugin(name = "Alarm")
public class AlarmPlugin extends Plugin {
    private static MediaPlayer player;
    private static Vibrator vibrator;
    private static boolean active;

    @PluginMethod
    public void pickSound(PluginCall call) {
        Intent intent = new Intent(RingtoneManager.ACTION_RINGTONE_PICKER);
        intent.putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE,
                RingtoneManager.TYPE_ALARM | RingtoneManager.TYPE_NOTIFICATION | RingtoneManager.TYPE_RINGTONE);
        intent.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true);
        intent.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false);
        String current = call.getString("uri", "");
        if (!current.isEmpty()) intent.putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, Uri.parse(current));
        try {
            startActivityForResult(call, intent, "soundPicked");
        } catch (Exception e) {
            call.reject("System sound picker unavailable", e);
        }
    }

    @ActivityCallback
    private void soundPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject response = new JSObject();
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            response.put("cancelled", true);
            call.resolve(response);
            return;
        }
        @SuppressWarnings("deprecation")
        Uri uri = result.getData().getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI);
        if (uri == null) {
            response.put("cancelled", true);
        } else {
            response.put("cancelled", false);
            response.put("uri", uri.toString());
            Ringtone ringtone = RingtoneManager.getRingtone(getContext(), uri);
            response.put("title", ringtone != null ? ringtone.getTitle(getContext()) : "System sound");
        }
        call.resolve(response);
    }

    @PluginMethod
    public void start(PluginCall call) {
        boolean sound = call.getBoolean("sound", true);
        boolean vibrate = call.getBoolean("vibrate", true);
        String uriText = call.getString("uri", "");
        synchronized (AlarmPlugin.class) {
            stopAlarm();
            try {
                if (sound) {
                    Uri uri = uriText.isEmpty() ? RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM) : Uri.parse(uriText);
                    MediaPlayer next = new MediaPlayer();
                    player = next;
                    next.setAudioAttributes(new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_ALARM)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
                    next.setDataSource(getContext().getApplicationContext(), uri);
                    next.setLooping(true);
                    next.prepare();
                    next.start();
                }
                if (vibrate) {
                    vibrator = (Vibrator) getContext().getApplicationContext().getSystemService(Context.VIBRATOR_SERVICE);
                    if (vibrator != null && vibrator.hasVibrator()) {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                            vibrator.vibrate(VibrationEffect.createWaveform(new long[]{0, 700, 500}, 0));
                        } else {
                            vibrator.vibrate(new long[]{0, 700, 500}, 0);
                        }
                    }
                }
                active = sound || vibrate;
                call.resolve();
            } catch (Exception e) {
                stopAlarm();
                call.reject("Alarm could not start", e);
            }
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        synchronized (AlarmPlugin.class) { stopAlarm(); }
        call.resolve();
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject result = new JSObject();
        synchronized (AlarmPlugin.class) { result.put("active", active); }
        call.resolve(result);
    }

    private static void stopAlarm() {
        if (player != null) {
            try { player.stop(); } catch (IllegalStateException ignored) { }
            player.release();
            player = null;
        }
        if (vibrator != null) {
            vibrator.cancel();
            vibrator = null;
        }
        active = false;
    }
}
