package com.livelifelab.rates;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Telephony;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

@CapacitorPlugin(name = "LiveLifeNative")
public class LiveLifeNativePlugin extends Plugin {

    private static String normalizeWaPhone(String raw) {
        if (raw == null) return "";
        String digits = raw.replaceAll("[^0-9]", "");
        if (digits.isEmpty()) return "";
        if (digits.length() == 10) return "91" + digits;
        if (digits.length() == 11 && digits.startsWith("0")) return "91" + digits.substring(1);
        return digits;
    }

    private static byte[] decodeBase64(String raw) {
        if (raw == null || raw.isEmpty()) return new byte[0];
        String payload = raw;
        int comma = raw.indexOf(',');
        if (comma >= 0) payload = raw.substring(comma + 1);
        return Base64.decode(payload, Base64.DEFAULT);
    }

    private static String sanitizeFilename(String raw) {
        String base = (raw == null || raw.trim().isEmpty()) ? "live-life-lab.png" : raw.trim();
        base = base.replaceAll("[^a-zA-Z0-9._-]", "-");
        if (!base.toLowerCase().endsWith(".png")) base = base + ".png";
        return base;
    }

    private Uri writeCacheImage(byte[] bytes, String filename) throws Exception {
        Context ctx = getContext();
        File shareDir = new File(ctx.getCacheDir(), "share");
        if (!shareDir.exists() && !shareDir.mkdirs()) {
            throw new IllegalStateException("Could not create cache share directory");
        }
        File outFile = new File(shareDir, sanitizeFilename(filename));
        try (FileOutputStream fos = new FileOutputStream(outFile)) {
            fos.write(bytes);
            fos.flush();
        }
        String authority = ctx.getPackageName() + ".fileprovider";
        return FileProvider.getUriForFile(ctx, authority, outFile);
    }

    private void startChooser(Intent baseIntent, String title) {
        String label = (title != null && !title.isEmpty()) ? title : "Share";
        Intent chooser = Intent.createChooser(baseIntent, label);
        if (baseIntent.getClipData() != null) {
            chooser.setClipData(baseIntent.getClipData());
        }
        chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        getActivity().startActivity(chooser);
    }

    private boolean tryStartPackage(Intent baseIntent, String pkg) {
        Intent targeted = new Intent(baseIntent);
        targeted.setPackage(pkg);
        try {
            getActivity().startActivity(targeted);
            return true;
        } catch (ActivityNotFoundException ignored) {
            return false;
        }
    }

    @PluginMethod
    public void shareContent(PluginCall call) {
        String title = call.getString("title", "Live Life Health Care Lab");
        String text = call.getString("text", "");
        String imageBase64 = call.getString("imageBase64", "");
        String filename = call.getString("filename", "live-life-lab.png");
        String target = call.getString("target", "system");
        String phone = call.getString("phone", "");

        try {
            final Uri imageUri;
            if (imageBase64 != null && !imageBase64.isEmpty()) {
                byte[] bytes = decodeBase64(imageBase64);
                imageUri = bytes.length > 0 ? writeCacheImage(bytes, filename) : null;
            } else {
                imageUri = null;
            }

            getActivity().runOnUiThread(() -> {
                try {
                    if (imageUri != null) {
                        Intent sendIntent = new Intent(Intent.ACTION_SEND);
                        sendIntent.setType("image/png");
                        sendIntent.putExtra(Intent.EXTRA_STREAM, imageUri);
                        if (text != null && !text.isEmpty()) {
                            sendIntent.putExtra(Intent.EXTRA_TEXT, text);
                        }
                        if (title != null && !title.isEmpty()) {
                            sendIntent.putExtra(Intent.EXTRA_SUBJECT, title);
                        }
                        sendIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        sendIntent.setClipData(
                            ClipData.newUri(getContext().getContentResolver(), filename, imageUri)
                        );

                        if ("whatsapp".equals(target)) {
                            String waPhone = normalizeWaPhone(phone);
                            if (!waPhone.isEmpty()) {
                                sendIntent.putExtra("jid", waPhone + "@s.whatsapp.net");
                            }
                            if (!tryStartPackage(sendIntent, "com.whatsapp") &&
                                !tryStartPackage(sendIntent, "com.whatsapp.w4b")) {
                                startChooser(sendIntent, title);
                            }
                        } else if ("sms".equals(target)) {
                            String cleanPhone = phone != null ? phone.replaceAll("[^0-9+]", "") : "";
                            if (!cleanPhone.isEmpty()) {
                                sendIntent.putExtra("address", cleanPhone);
                            }
                            String smsPkg = Telephony.Sms.getDefaultSmsPackage(getContext());
                            if (smsPkg == null || smsPkg.isEmpty() || !tryStartPackage(sendIntent, smsPkg)) {
                                startChooser(sendIntent, title);
                            }
                        } else {
                            startChooser(sendIntent, title);
                        }
                    } else {
                        String body = text != null ? text : "";
                        if ("whatsapp".equals(target)) {
                            String waPhone = normalizeWaPhone(phone);
                            if (!waPhone.isEmpty()) {
                                String url = "https://wa.me/" + waPhone + "?text=" + Uri.encode(body);
                                getActivity().startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                            } else {
                                Intent waIntent = new Intent(Intent.ACTION_SEND);
                                waIntent.setType("text/plain");
                                waIntent.putExtra(Intent.EXTRA_TEXT, body);
                                if (!tryStartPackage(waIntent, "com.whatsapp") &&
                                    !tryStartPackage(waIntent, "com.whatsapp.w4b")) {
                                    startChooser(waIntent, title);
                                }
                            }
                        } else if ("sms".equals(target)) {
                            String cleanPhone = phone != null ? phone.replaceAll("[^0-9+]", "") : "";
                            Intent smsIntent = new Intent(
                                Intent.ACTION_SENDTO,
                                Uri.parse("smsto:" + Uri.encode(cleanPhone))
                            );
                            smsIntent.putExtra("sms_body", body);
                            try {
                                getActivity().startActivity(smsIntent);
                            } catch (ActivityNotFoundException ignored) {
                                Intent fallback = new Intent(Intent.ACTION_SEND);
                                fallback.setType("text/plain");
                                fallback.putExtra(Intent.EXTRA_TEXT, body);
                                startChooser(fallback, title);
                            }
                        } else {
                            Intent txtIntent = new Intent(Intent.ACTION_SEND);
                            txtIntent.setType("text/plain");
                            if (title != null && !title.isEmpty()) {
                                txtIntent.putExtra(Intent.EXTRA_SUBJECT, title);
                            }
                            txtIntent.putExtra(Intent.EXTRA_TEXT, body);
                            startChooser(txtIntent, title);
                        }
                    }

                    JSObject res = new JSObject();
                    res.put("shared", true);
                    call.resolve(res);
                } catch (Exception err) {
                    call.reject("Share failed: " + err.getMessage(), err);
                }
            });
        } catch (Exception err) {
            call.reject("Could not prepare share content: " + err.getMessage(), err);
        }
    }

    @PluginMethod
    public void saveImage(PluginCall call) {
        String imageBase64 = call.getString("imageBase64", "");
        String filename = sanitizeFilename(call.getString("filename", "live-life-lab.png"));

        try {
            byte[] bytes = decodeBase64(imageBase64);
            if (bytes.length == 0) {
                call.reject("Image data is empty");
                return;
            }

            Context ctx = getContext();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver resolver = ctx.getContentResolver();
                ContentValues values = new ContentValues();
                values.put(MediaStore.Images.Media.DISPLAY_NAME, filename);
                values.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/LiveLifeLab");
                values.put(MediaStore.Images.Media.IS_PENDING, 1);

                Uri uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                if (uri == null) {
                    call.reject("Could not create image file");
                    return;
                }
                try (OutputStream os = resolver.openOutputStream(uri)) {
                    if (os == null) throw new IllegalStateException("Output stream unavailable");
                    os.write(bytes);
                    os.flush();
                }
                values.clear();
                values.put(MediaStore.Images.Media.IS_PENDING, 0);
                resolver.update(uri, values, null, null);

                JSObject res = new JSObject();
                res.put("saved", true);
                res.put("location", "Pictures/LiveLifeLab");
                call.resolve(res);
            } else {
                File dir = ctx.getExternalFilesDir(Environment.DIRECTORY_PICTURES);
                if (dir == null) dir = ctx.getCacheDir();
                if (!dir.exists()) dir.mkdirs();
                File outFile = new File(dir, filename);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(bytes);
                    fos.flush();
                }
                MediaScannerConnection.scanFile(
                    ctx,
                    new String[] { outFile.getAbsolutePath() },
                    new String[] { "image/png" },
                    null
                );
                JSObject res = new JSObject();
                res.put("saved", true);
                res.put("location", outFile.getName());
                call.resolve(res);
            }
        } catch (Exception err) {
            call.reject("Could not save image: " + err.getMessage(), err);
        }
    }

    @PluginMethod
    public void openExternal(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || url.isEmpty()) {
            call.reject("URL required");
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                getActivity().startActivity(intent);
                call.resolve();
            } catch (Exception err) {
                call.reject("Could not open link: " + err.getMessage(), err);
            }
        });
    }
}
