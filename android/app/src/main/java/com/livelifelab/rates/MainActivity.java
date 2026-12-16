package com.livelifelab.rates;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(LiveLifeNativePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                Bridge activeBridge = getBridge();
                if (activeBridge == null || activeBridge.getWebView() == null) {
                    finish();
                    return;
                }
                activeBridge.getWebView().evaluateJavascript(
                    "(function(){try{return window.__llHandleBack ? window.__llHandleBack() : 'exit';}catch(e){return 'exit';}})()",
                    value -> {
                        if (value != null && value.contains("handled")) {
                            return;
                        }
                        finish();
                    }
                );
            }
        });
    }
}
