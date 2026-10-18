package com.jarla.levelup;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * Saving a file the user keeps (a backup): Android's own "Save to" screen, so it can go to
 * Downloads, Drive or anywhere else that offers storage. The web app writes the file into
 * cache/exports first (src/platform/native.ts); this copies it to the chosen place and removes it.
 */
@CapacitorPlugin(name = "SaveFile")
public class SaveFilePlugin extends Plugin {

    static final String EXPORTS = "exports";

    @PluginMethod
    public void saveAs(PluginCall call) {
        String name = call.getString("name");
        if (exported(name) == null) {
            call.reject("No prepared file with that name");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(call.getString("type", "application/octet-stream"))
            .putExtra(Intent.EXTRA_TITLE, name);
        startActivityForResult(call, intent, "chosen");
    }

    @ActivityCallback
    private void chosen(PluginCall call, ActivityResult result) {
        File source = exported(call.getString("name"));
        Uri target = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || target == null || source == null) {
            JSObject cancelled = new JSObject();
            cancelled.put("saved", false);
            call.resolve(cancelled);
            return;
        }
        // Off the main thread: a backup with photos can run to megabytes.
        new Thread(() -> {
            try (
                InputStream in = new FileInputStream(source);
                OutputStream out = getContext().getContentResolver().openOutputStream(target, "w")
            ) {
                if (out == null) throw new IOException("The chosen place can't be written to");
                byte[] buffer = new byte[64 * 1024];
                for (int n; (n = in.read(buffer)) != -1; ) out.write(buffer, 0, n);
                JSObject saved = new JSObject();
                saved.put("saved", true);
                call.resolve(saved);
            } catch (IOException e) {
                call.reject("Could not save the file", e);
            } finally {
                //noinspection ResultOfMethodCallIgnored
                source.delete();
            }
        }).start();
    }

    /** The prepared file, if `name` is a plain file name that exists in cache/exports. */
    private File exported(String name) {
        if (name == null || name.isEmpty() || name.contains("/") || name.contains("\\") || name.startsWith(".")) return null;
        File file = new File(new File(getContext().getCacheDir(), EXPORTS), name);
        return file.isFile() ? file : null;
    }
}
