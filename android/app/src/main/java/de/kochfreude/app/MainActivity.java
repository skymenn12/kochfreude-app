package de.kochfreude.app;

import android.os.Bundle;
import android.webkit.ValueCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BackupExportPlugin.class);
        registerPlugin(AlarmPlugin.class);
        registerPlugin(PrintPlugin.class);
        registerPlugin(OcrPlugin.class);
        registerPlugin(PdfOcrPlugin.class);
        registerPlugin(LocalLlmPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (getBridge() == null || getBridge().getWebView() == null) {
            return;
        }
        getBridge().getWebView().evaluateJavascript(
                "window.handleAndroidBack ? window.handleAndroidBack() : true",
                new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String value) {
                        // The web app consumes Back on every screen. This keeps
                        // the recipe app open instead of finishing the Activity.
                    }
                });
    }
}
