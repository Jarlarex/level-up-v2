package com.jarla.levelup;

import android.content.Intent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * "Share to Level Up": text shared from another app (a run, a workout, a prayer) waits here
 * until the web app takes it and opens a pre-filled Quick Log (src/platform/native.ts).
 */
@CapacitorPlugin(name = "ShareTarget")
public class ShareTargetPlugin extends Plugin {

    private JSObject pending;

    @Override
    public void load() {
        // Launched by a share: hand it over once, so recreating the activity can't repeat it.
        if (remember(getActivity().getIntent())) getActivity().setIntent(new Intent(Intent.ACTION_MAIN));
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        // Already open: tell the web app there's something to take.
        if (remember(intent)) notifyListeners("shared", new JSObject(), true);
    }

    /** The share waiting to be handled, if any. Each one is handed over once. */
    @PluginMethod
    public void take(PluginCall call) {
        JSObject result = new JSObject();
        if (pending != null) result.put("shared", pending);
        pending = null;
        call.resolve(result);
    }

    private boolean remember(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return false;
        CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        String title = intent.getStringExtra(Intent.EXTRA_SUBJECT);
        if (text == null && title == null) return false;
        pending = new JSObject();
        pending.put("title", title);
        pending.put("text", text == null ? null : text.toString());
        return true;
    }
}
