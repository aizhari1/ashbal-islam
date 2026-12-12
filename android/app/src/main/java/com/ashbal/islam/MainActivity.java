package com.ashbal.islam;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

public class MainActivity extends AppCompatActivity {
    public static final String APP_URL = "https://ashbal-islam.vercel.app/app";
    private static final int REQ_NOTIF = 1001;
    private WebView webView;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        webView = new WebView(this);
        setContentView(webView);

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            cookies.setAcceptThirdPartyCookies(webView, true);
        }

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            s.setSafeBrowsingEnabled(false);
        }
        String ua = s.getUserAgentString();
        if (ua != null && !ua.contains("Chrome")) {
            s.setUserAgentString(ua + " Chrome/120.0.0.0");
        }

        webView.addJavascriptInterface(new AshbalBridge(), "AshbalNative");

        webView.setWebViewClient(
                new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                        if (request != null && request.isForMainFrame()) {
                            return handleUri(request.getUrl());
                        }
                        return false;
                    }

                    @SuppressWarnings("deprecation")
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView view, String url) {
                        return handleUri(Uri.parse(url));
                    }

                    @Override
                    public void onPageFinished(WebView view, String url) {
                        super.onPageFinished(view, url);
                        CookieManager.getInstance().flush();
                    }
                });

        webView.setWebChromeClient(
                new WebChromeClient() {
                    @Override
                    public void onPermissionRequest(final PermissionRequest request) {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                            request.grant(request.getResources());
                        }
                    }
                });

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(APP_URL);
        }

        requestNotificationPermission();
        requestMediaPermissions();
    }

    private boolean handleUri(Uri uri) {
        if (uri == null) return false;
        String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase() : "";
        String host = uri.getHost() != null ? uri.getHost().toLowerCase() : "";

        if (scheme.equals("http") || scheme.equals("https")) {
            if (host.isEmpty()) return false;
            if (host.contains("ashbal-islam")
                    || host.contains("vercel.app")
                    || host.contains("supabase.co")
                    || host.contains("googleapis.com")
                    || host.contains("gstatic.com")
                    || host.contains("google.com")
                    || host.contains("jit.si")
                    || host.contains("8x8.vc")
                    || host.contains("jsdelivr.net")
                    || host.contains("cdn.jsdelivr.net")) {
                return false;
            }
            if (host.equals("wa.me")
                    || host.contains("whatsapp.com")
                    || host.equals("api.whatsapp.com")) {
                openExternal(uri);
                return true;
            }
            openExternal(uri);
            return true;
        }

        if (scheme.equals("whatsapp")
                || scheme.equals("intent")
                || scheme.equals("tel")
                || scheme.equals("mailto")
                || scheme.equals("sms")) {
            openExternal(uri);
            return true;
        }

        return false;
    }

    private void openExternal(Uri uri) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "مفيش تطبيق يفتح الرابط ده", Toast.LENGTH_SHORT).show();
        }
    }

    private void requestMediaPermissions() {
        java.util.List<String> need = new java.util.ArrayList<>();
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            need.add(Manifest.permission.CAMERA);
        }
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            need.add(Manifest.permission.RECORD_AUDIO);
        }
        if (!need.isEmpty()) {
            ActivityCompat.requestPermissions(this, need.toArray(new String[0]), 1002);
        }
    }

    private void requestNotificationPermission() {
        if (Build.VERSION.SDK_INT >= 33) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(
                        this, new String[] {Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF);
            }
        }
    }

    private Uri savePngToGallery(byte[] bytes, String filename) throws Exception {
        final String name =
                (filename == null || filename.trim().isEmpty())
                        ? "ashbal-certificate.png"
                        : (filename.toLowerCase().endsWith(".png") ? filename : filename + ".png");

        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues values = new ContentValues();
            values.put(MediaStore.Images.Media.DISPLAY_NAME, name);
            values.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
            values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Ashbal");
            values.put(MediaStore.Images.Media.IS_PENDING, 1);
            Uri uri =
                    getContentResolver()
                            .insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
            if (uri == null) throw new Exception("insert failed");
            try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                if (out == null) throw new Exception("stream null");
                out.write(bytes);
            }
            values.clear();
            values.put(MediaStore.Images.Media.IS_PENDING, 0);
            getContentResolver().update(uri, values, null, null);
            return uri;
        }

        File dir =
                new File(
                        Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES),
                        "Ashbal");
        if (!dir.exists()) dir.mkdirs();
        File file = new File(dir, name);
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(bytes);
        }
        Intent scan = new Intent(Intent.ACTION_MEDIA_SCANNER_SCAN_FILE);
        scan.setData(Uri.fromFile(file));
        sendBroadcast(scan);
        return Uri.fromFile(file);
    }

    private class AshbalBridge {
        @JavascriptInterface
        public void saveBase64Image(String base64, String filename) {
            final String safeName = filename;
            final String data = base64;
            runOnUiThread(
                    () -> {
                        try {
                            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
                            savePngToGallery(bytes, safeName);
                            Toast.makeText(
                                            MainActivity.this,
                                            "تم حفظ الشهادة في المعرض",
                                            Toast.LENGTH_LONG)
                                    .show();
                        } catch (Exception e) {
                            Toast.makeText(
                                            MainActivity.this,
                                            "فشل حفظ الصورة: " + e.getMessage(),
                                            Toast.LENGTH_LONG)
                                    .show();
                        }
                    });
        }

        @JavascriptInterface
        public void shareBase64Image(String base64, String filename, String text) {
            final String data = base64;
            final String rawName = filename;
            final String shareText = text;
            runOnUiThread(
                    () -> {
                        try {
                            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
                            Bitmap bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
                            File cache = new File(getCacheDir(), "share");
                            if (!cache.exists()) cache.mkdirs();
                            final String name =
                                    (rawName == null || rawName.isEmpty())
                                            ? "certificate.png"
                                            : (rawName.toLowerCase().endsWith(".png")
                                                    ? rawName
                                                    : rawName + ".png");
                            File outFile = new File(cache, name);
                            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                                if (bmp != null) {
                                    bmp.compress(Bitmap.CompressFormat.PNG, 100, fos);
                                } else {
                                    fos.write(bytes);
                                }
                            }
                            Uri contentUri =
                                    FileProvider.getUriForFile(
                                            MainActivity.this,
                                            getPackageName() + ".fileprovider",
                                            outFile);
                            Intent share = new Intent(Intent.ACTION_SEND);
                            share.setType("image/png");
                            share.putExtra(Intent.EXTRA_STREAM, contentUri);
                            if (shareText != null && !shareText.isEmpty()) {
                                share.putExtra(Intent.EXTRA_TEXT, shareText);
                            }
                            share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            startActivity(Intent.createChooser(share, "مشاركة الشهادة"));
                        } catch (Exception e) {
                            Toast.makeText(
                                            MainActivity.this,
                                            "فشل المشاركة: " + e.getMessage(),
                                            Toast.LENGTH_LONG)
                                    .show();
                        }
                    });
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) webView.saveState(outState);
    }

    @Override
    protected void onPause() {
        CookieManager.getInstance().flush();
        super.onPause();
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
