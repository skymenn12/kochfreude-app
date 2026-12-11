package de.kochfreude.app;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import com.google.mlkit.vision.text.Text;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "Ocr")
public class OcrPlugin extends Plugin {
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void recognize(PluginCall call) {
        String dataUrl = call.getString("image", "");
        String encoded = dataUrl.contains(",") ? dataUrl.substring(dataUrl.indexOf(',') + 1) : dataUrl;
        if (encoded.isEmpty()) {
            call.reject("Kein Bild für die Texterkennung erhalten.");
            return;
        }
        executor.execute(() -> {
            try {
                byte[] bytes = Base64.decode(encoded, Base64.DEFAULT);
                Bitmap bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
                if (bitmap == null) {
                    call.reject("Das Bild konnte nicht gelesen werden.");
                    return;
                }
                InputImage image = InputImage.fromBitmap(bitmap, 0);
                TextRecognizer recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
                Text resultText = Tasks.await(recognizer.process(image));
                JSObject result = new JSObject();
                result.put("text", resultText.getText() == null ? "" : resultText.getText());
                result.put("width", bitmap.getWidth());
                result.put("height", bitmap.getHeight());
                JSONArray lines = new JSONArray();
                for (Text.TextBlock block : resultText.getTextBlocks()) {
                    for (Text.Line line : block.getLines()) {
                        if (line.getBoundingBox() == null) continue;
                        JSONObject item = new JSONObject();
                        item.put("text", line.getText());
                        item.put("left", line.getBoundingBox().left);
                        item.put("top", line.getBoundingBox().top);
                        item.put("width", line.getBoundingBox().width());
                        item.put("height", line.getBoundingBox().height());
                        lines.put(item);
                    }
                }
                result.put("lines", lines);
                call.resolve(result);
            } catch (Exception e) {
                call.reject("Texterkennung fehlgeschlagen: " + e.getMessage());
            }
        });
    }
}