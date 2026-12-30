package de.kochfreude.app;

import static org.junit.Assert.*;

import android.content.Context;
import android.util.Base64;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** Draft: install only in the separately identified disposable harness app. */
@RunWith(AndroidJUnit4.class)
public class OcrDeviceTest {
    private static final String APP_ID = "de.kochfreude.ocrharness";
    private static final String[] IMAGES = {"gerade.png", "schraeg.png", "schatten.png", "zweispaltig.png", "mengen.png"};

    private static class CapturedCall extends PluginCall {
        final CountDownLatch done = new CountDownLatch(1);
        volatile JSObject result;
        volatile String error;
        CapturedCall(JSObject data) { super(null, "Ocr", "harness", "recognize", data); }
        @Override public void resolve(JSObject value) { result = value; done.countDown(); }
        @Override public void reject(String message) { error = message; done.countDown(); }
    }

    @Test public void actualPluginForFiveFixtures() throws Exception {
        Context app = InstrumentationRegistry.getInstrumentation().getTargetContext();
        Context tests = InstrumentationRegistry.getInstrumentation().getContext();
        assertEquals("Refusing non-harness target", APP_ID, app.getPackageName());
        assertEquals("Refusing non-harness instrumentation", APP_ID + ".test", tests.getPackageName());
        JSONObject all = new JSONObject();
        OcrPlugin plugin = new OcrPlugin();
        for (String name : IMAGES) {
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            try (InputStream input = tests.getAssets().open("scan/" + name)) {
                byte[] buffer = new byte[8192]; int n;
                while ((n = input.read(buffer)) != -1) bytes.write(buffer, 0, n);
            }
            JSObject args = new JSObject();
            args.put("image", "data:image/png;base64," + Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP));
            CapturedCall call = new CapturedCall(args);
            plugin.recognize(call);
            assertTrue(name + ": OCR timeout", call.done.await(60, TimeUnit.SECONDS));
            assertNull(name + ": " + call.error, call.error);
            assertNotNull(name + ": empty plugin response", call.result);
            all.put(name, call.result);
        }
        try (FileOutputStream out = app.openFileOutput("ocr-results.json", Context.MODE_PRIVATE)) {
            out.write(all.toString().getBytes(StandardCharsets.UTF_8));
        }
    }
}
