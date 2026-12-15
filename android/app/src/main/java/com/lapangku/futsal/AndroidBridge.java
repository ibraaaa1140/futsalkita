package com.lapangku.futsal;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

public class AndroidBridge {

    private final Activity activity;

    public AndroidBridge(Activity activity) {
        this.activity = activity;
    }

    private String findWhatsAppPackage() {
        PackageManager pm = activity.getPackageManager();
        String[] candidates = new String[] { "com.whatsapp", "com.whatsapp.w4b" };
        for (String pkg : candidates) {
            try {
                pm.getPackageInfo(pkg, 0);
                return pkg;
            } catch (Exception ignored) {
            }
        }
        return null;
    }

    @JavascriptInterface
    public void shareText(String text, String phoneNumber, boolean preferWhatsApp) {
        activity.runOnUiThread(() -> {
            try {
                String cleanPhone = phoneNumber == null ? "" : phoneNumber.replaceAll("[^0-9]", "");
                String waPkg = findWhatsAppPackage();

                if (preferWhatsApp && !cleanPhone.isEmpty()) {
                    String encoded = URLEncoder.encode(text == null ? "" : text, StandardCharsets.UTF_8.name());
                    Uri waUri = Uri.parse("https://api.whatsapp.com/send?phone=" + cleanPhone + "&text=" + encoded);
                    Intent viewIntent = new Intent(Intent.ACTION_VIEW, waUri);
                    if (waPkg != null) {
                        viewIntent.setPackage(waPkg);
                    }
                    activity.startActivity(viewIntent);
                    return;
                }

                Intent sendIntent = new Intent(Intent.ACTION_SEND);
                sendIntent.setType("text/plain");
                sendIntent.putExtra(Intent.EXTRA_TEXT, text == null ? "" : text);
                if (preferWhatsApp && waPkg != null) {
                    sendIntent.setPackage(waPkg);
                    activity.startActivity(sendIntent);
                } else {
                    activity.startActivity(Intent.createChooser(sendIntent, "Bagikan via"));
                }
            } catch (Exception e) {
                Intent fallback = new Intent(Intent.ACTION_SEND);
                fallback.setType("text/plain");
                fallback.putExtra(Intent.EXTRA_TEXT, text == null ? "" : text);
                activity.startActivity(Intent.createChooser(fallback, "Bagikan via"));
            }
        });
    }

    @JavascriptInterface
    public void shareImageBase64(String base64Png, String fileName, String caption, boolean preferWhatsApp) {
        activity.runOnUiThread(() -> {
            try {
                byte[] bytes = Base64.decode(base64Png, Base64.DEFAULT);
                File shareDir = new File(activity.getCacheDir(), "shared");
                if (!shareDir.exists()) {
                    shareDir.mkdirs();
                }
                String safeName = (fileName == null || fileName.trim().isEmpty())
                        ? "lapangku-card.png"
                        : fileName.replaceAll("[^a-zA-Z0-9._-]", "_");
                File outFile = new File(shareDir, safeName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(bytes);
                }

                Uri uri = FileProvider.getUriForFile(
                        activity,
                        activity.getPackageName() + ".fileprovider",
                        outFile
                );

                Intent intent = new Intent(Intent.ACTION_SEND);
                intent.setType("image/png");
                intent.putExtra(Intent.EXTRA_STREAM, uri);
                if (caption != null && !caption.isEmpty()) {
                    intent.putExtra(Intent.EXTRA_TEXT, caption);
                }
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

                String waPkg = findWhatsAppPackage();
                if (preferWhatsApp && waPkg != null) {
                    intent.setPackage(waPkg);
                    activity.startActivity(intent);
                } else {
                    activity.startActivity(Intent.createChooser(intent, "Bagikan Gambar"));
                }
            } catch (Exception e) {
                e.printStackTrace();
            }
        });
    }

    @JavascriptInterface
    public String saveAndShareFileBase64(String base64Data, String fileName, String mimeType) {
        try {
            byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
            String safeName = (fileName == null || fileName.trim().isEmpty())
                    ? "laporan-lapangku.bin"
                    : fileName.replaceAll("[^a-zA-Z0-9._-]", "_");
            String safeMime = (mimeType == null || mimeType.trim().isEmpty())
                    ? "application/octet-stream"
                    : mimeType;

            boolean savedToDownloads = false;

            // Simpan permanen ke folder Downloads/LapangKuFutsal di Android 10+ (tanpa perlu izin tambahan)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                try {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                    values.put(MediaStore.Downloads.MIME_TYPE, safeMime);
                    values.put(
                            MediaStore.Downloads.RELATIVE_PATH,
                            Environment.DIRECTORY_DOWNLOADS + "/LapangKuFutsal"
                    );
                    Uri downloadUri = activity.getContentResolver()
                            .insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (downloadUri != null) {
                        try (OutputStream os = activity.getContentResolver().openOutputStream(downloadUri)) {
                            if (os != null) {
                                os.write(bytes);
                                savedToDownloads = true;
                            }
                        }
                    }
                } catch (Exception ignored) {
                }
            }

            // Simpan juga di cache untuk dibuka / dibagikan via FileProvider
            File shareDir = new File(activity.getCacheDir(), "exports");
            if (!shareDir.exists()) {
                shareDir.mkdirs();
            }
            File outFile = new File(shareDir, safeName);
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                fos.write(bytes);
            }

            Uri shareUri = FileProvider.getUriForFile(
                    activity,
                    activity.getPackageName() + ".fileprovider",
                    outFile
            );

            activity.runOnUiThread(() -> {
                Intent shareIntent = new Intent(Intent.ACTION_SEND);
                shareIntent.setType(safeMime);
                shareIntent.putExtra(Intent.EXTRA_STREAM, shareUri);
                shareIntent.putExtra(Intent.EXTRA_SUBJECT, safeName);
                shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                activity.startActivity(Intent.createChooser(shareIntent, "Simpan / Bagikan " + safeName));
            });

            return savedToDownloads
                    ? "Tersimpan di Downloads/LapangKuFutsal/" + safeName
                    : "File " + safeName + " siap disimpan / dibagikan.";
        } catch (Exception e) {
            return "Gagal mengekspor file: " + e.getMessage();
        }
    }

    @JavascriptInterface
    public void setKeepScreenOn(boolean enabled) {
        activity.runOnUiThread(() -> {
            if (enabled) {
                activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            } else {
                activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }
        });
    }

    @JavascriptInterface
    public void vibrate(int durationMs) {
        try {
            long dur = Math.max(10, Math.min(1000, durationMs));
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm = (VibratorManager) activity.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                if (vm != null) {
                    vm.getDefaultVibrator().vibrate(
                            VibrationEffect.createOneShot(dur, VibrationEffect.DEFAULT_AMPLITUDE)
                    );
                }
            } else {
                Vibrator v = (Vibrator) activity.getSystemService(Context.VIBRATOR_SERVICE);
                if (v != null && v.hasVibrator()) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        v.vibrate(VibrationEffect.createOneShot(dur, VibrationEffect.DEFAULT_AMPLITUDE));
                    } else {
                        v.vibrate(dur);
                    }
                }
            }
        } catch (Exception ignored) {
        }
    }

    @JavascriptInterface
    public String getAppVersion() {
        return "1.0.0";
    }
}
