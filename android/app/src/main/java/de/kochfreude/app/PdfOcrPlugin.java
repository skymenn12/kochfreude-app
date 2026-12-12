package de.kochfreude.app;

import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Rect;
import android.graphics.pdf.PdfRenderer;
import android.os.ParcelFileDescriptor;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Offline PDF text extraction with OCR fallback. Input is base64 or a PDF data URL. */
@CapacitorPlugin(name = "PdfOcr")
public class PdfOcrPlugin extends Plugin {
    private static final int MAX_BYTES = 20 * 1024 * 1024;
    private static final int MAX_PAGES = 20;
    private static final int MAX_DIMENSION = 2048;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void recognize(PluginCall call) {
        String input = call.getString("pdf", "");
        String encoded = input.contains(",") ? input.substring(input.indexOf(',') + 1) : input;
        if (encoded.isEmpty()) {
            call.reject("Keine PDF-Datei erhalten.", "EMPTY_PDF");
            return;
        }
        // Bound before decoding as well as after decoding to avoid large allocations.
        if (encoded.length() > ((MAX_BYTES + 2L) / 3L) * 4L + 1024L) {
            call.reject("Die PDF-Datei ist größer als 20 MB.", "PDF_TOO_LARGE");
            return;
        }
        executor.execute(() -> process(call, encoded));
    }

    private void process(PluginCall call, String encoded) {
        File temporary = null;
        TextRecognizer recognizer = null;
        try {
            byte[] bytes;
            try {
                bytes = Base64.decode(encoded, Base64.DEFAULT);
            } catch (IllegalArgumentException e) {
                call.reject("Die PDF-Daten sind ungültig.", "INVALID_PDF");
                return;
            }
            if (bytes.length == 0 || bytes.length > MAX_BYTES) {
                call.reject(bytes.length == 0 ? "Keine PDF-Datei erhalten." : "Die PDF-Datei ist größer als 20 MB.",
                        bytes.length == 0 ? "EMPTY_PDF" : "PDF_TOO_LARGE");
                return;
            }
            temporary = File.createTempFile("pdf-ocr-", ".pdf", getContext().getCacheDir());
            try (FileOutputStream stream = new FileOutputStream(temporary)) {
                stream.write(bytes);
            }
            bytes = null;
            try (ParcelFileDescriptor descriptor = ParcelFileDescriptor.open(temporary, ParcelFileDescriptor.MODE_READ_ONLY);
                 PdfRenderer renderer = new PdfRenderer(descriptor)) {
                int pageCount = renderer.getPageCount();
                if (pageCount < 1) {
                    call.reject("Die PDF-Datei enthält keine Seiten.", "INVALID_PDF");
                    return;
                }
                if (pageCount > MAX_PAGES) {
                    call.reject("Die PDF-Datei enthält mehr als 20 Seiten.", "TOO_MANY_PAGES");
                    return;
                }
                JSONArray pages = new JSONArray();
                JSONArray allLines = new JSONArray();
                StringBuilder fullText = new StringBuilder();
                for (int i = 0; i < pageCount; i++) {
                    try (PdfRenderer.Page page = renderer.openPage(i)) {
                        if (page.getWidth() <= 0 || page.getHeight() <= 0) {
                            throw new IllegalStateException("Ungültige Seitengröße auf Seite " + (i + 1));
                        }
                        double scale = (double) MAX_DIMENSION / Math.max(page.getWidth(), page.getHeight());
                        int width = Math.max(1, (int) Math.round(page.getWidth() * scale));
                        int height = Math.max(1, (int) Math.round(page.getHeight() * scale));
                        String embeddedText = PdfTextLayer.extract(page);
                        if (embeddedText != null) {
                            if (i > 0) fullText.append("\n\n");
                            fullText.append(embeddedText);
                            JSONArray lines = new JSONArray();
                            for (String line : embeddedText.split("\\r?\\n")) {
                                if (line.trim().isEmpty()) continue;
                                JSONObject item = new JSONObject();
                                item.put("text", line.trim());
                                item.put("page", i + 1);
                                lines.put(item);
                                allLines.put(item);
                            }
                            JSONObject pageResult = new JSONObject();
                            pageResult.put("page", i + 1);
                            pageResult.put("text", embeddedText);
                            pageResult.put("width", width);
                            pageResult.put("height", height);
                            pageResult.put("lines", lines);
                            pages.put(pageResult);
                        } else {
                        if (recognizer == null) recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
                        Bitmap bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
                        try {
                            bitmap.eraseColor(Color.WHITE);
                            page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
                            Text text = Tasks.await(recognizer.process(InputImage.fromBitmap(bitmap, 0)));
                            String pageText = text.getText() == null ? "" : text.getText();
                            if (i > 0) fullText.append("\n\n");
                            fullText.append(pageText);
                            JSONArray lines = new JSONArray();
                            for (Text.TextBlock block : text.getTextBlocks()) {
                                for (Text.Line line : block.getLines()) {
                                    JSONObject item = new JSONObject();
                                    item.put("text", line.getText());
                                    item.put("page", i + 1);
                                    Rect box = line.getBoundingBox();
                                    if (box != null) {
                                        item.put("left", box.left);
                                        item.put("top", box.top);
                                        item.put("width", box.width());
                                        item.put("height", box.height());
                                    }
                                    lines.put(item);
                                    allLines.put(item);
                                }
                            }
                            JSONObject pageResult = new JSONObject();
                            pageResult.put("page", i + 1);
                            pageResult.put("text", pageText);
                            pageResult.put("width", width);
                            pageResult.put("height", height);
                            pageResult.put("lines", lines);
                            pages.put(pageResult);
                        } finally {
                            bitmap.recycle();
                        }
                        }
                    }
                    JSObject progress = new JSObject();
                    progress.put("page", i + 1);
                    progress.put("pageCount", pageCount);
                    notifyListeners("progress", progress);
                }
                JSObject result = new JSObject();
                result.put("text", fullText.toString());
                result.put("pageCount", pageCount);
                result.put("pages", pages);
                result.put("lines", allLines);
                call.resolve(result);
            } catch (SecurityException e) {
                call.reject("Die PDF-Datei ist möglicherweise passwortgeschützt und kann nicht geöffnet werden.", "PDF_PASSWORD_OR_SECURITY", e);
            } catch (java.io.IOException e) {
                call.reject("Die PDF-Datei ist beschädigt, passwortgeschützt oder nicht lesbar.", "INVALID_OR_ENCRYPTED_PDF", e);
            }
        } catch (OutOfMemoryError e) {
            call.reject("Nicht genügend Speicher für die PDF-Texterkennung.", "OUT_OF_MEMORY");
        } catch (Exception e) {
            call.reject("PDF-Texterkennung fehlgeschlagen: " + e.getMessage(), "PDF_OCR_FAILED", e);
        } finally {
            if (recognizer != null) recognizer.close();
            if (temporary != null && temporary.exists()) temporary.delete();
        }
    }

    @Override
    protected void handleOnDestroy() {
        executor.shutdown();
        super.handleOnDestroy();
    }
}
