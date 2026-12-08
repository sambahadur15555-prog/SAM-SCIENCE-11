
package com.samlab.science11;

import android.app.Activity;
import android.os.Bundle;
import android.graphics.Color;
import android.webkit.*;
import android.content.*;
import android.database.*;
import android.database.sqlite.*;
import android.app.DownloadManager;
import android.net.Uri;
import android.os.Environment;
import android.widget.Toast;
import java.io.*;

public class MainActivity extends Activity {

    WebView web;
    Database database;

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);

        getWindow().setStatusBarColor(Color.rgb(5,12,15));
        getWindow().setNavigationBarColor(Color.rgb(5,12,15));

        database = new Database(this);

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(5,12,15));

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);

        web.addJavascriptInterface(new Bridge(), "SamNative");

        web.setWebChromeClient(new WebChromeClient());

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(
                WebView view, WebResourceRequest request) {

                Uri uri = request.getUrl();
                String scheme = uri.getScheme();

                if ("https".equals(scheme) ||
                    "http".equals(scheme)) {
                    openExternal(uri.toString());
                    return true;
                }
                return false;
            }
        });
web.addJavascriptInterface(new Bridge(), "SamNative");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    public class Bridge {

        @JavascriptInterface
        public String getAsset(String name) {
            if (name == null ||
                name.contains("..") ||
                name.contains("/") ||
                name.contains("\\")) {
                return "";
            }

            try (InputStream input = getAssets().open(name);
                 ByteArrayOutputStream output =
                    new ByteArrayOutputStream()) {

                byte[] buffer = new byte[4096];
                int n;

                while ((n = input.read(buffer)) != -1) {
                    output.write(buffer, 0, n);
                }

                return output.toString("UTF-8");

            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public void save(String key, String value) {
            database.save(key, value);
        }

        @JavascriptInterface
        public String load(String key) {
            return database.load(key);
        }

        @JavascriptInterface
        public void openUrl(String url) {
            if (url != null &&
                url.startsWith("https://")) {
                runOnUiThread(() -> openExternal(url));
            }
        }

        @JavascriptInterface
        public void download(String url, String filename) {
            if (url == null ||
                !url.startsWith("https://") ||
                filename == null ||
                filename.contains("/") ||
                filename.contains("\\")) {
                return;
            }

            runOnUiThread(() -> {
                try {
                    DownloadManager.Request request =
                        new DownloadManager.Request(Uri.parse(url));

                    request.setTitle(filename);
                    request.setDescription("SAM SCIENCE LIBRARY");
                    request.setNotificationVisibility(
                        DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED
                    );
                    request.setDestinationInExternalPublicDir(
                        Environment.DIRECTORY_DOWNLOADS,
                        "SAM-SCIENCE/" + filename
                    );

                    DownloadManager manager =
                        (DownloadManager)getSystemService(
                            DOWNLOAD_SERVICE
                        );

                    manager.enqueue(request);

                    Toast.makeText(
                        MainActivity.this,
                        "Download started",
                        Toast.LENGTH_SHORT
                    ).show();

                } catch (Exception e) {
                    Toast.makeText(
                        MainActivity.this,
                        "Download failed",
                        Toast.LENGTH_SHORT
                    ).show();
                }
            });
        }
    }

    void openExternal(String url) {
        try {
            Intent intent = new Intent(
                Intent.ACTION_VIEW,
                Uri.parse(url)
            );
            startActivity(intent);
        } catch (Exception e) {
            Toast.makeText(this,
                "Unable to open link",
                Toast.LENGTH_SHORT).show();
        }
    }

    static class Database extends SQLiteOpenHelper {

        Database(Context context) {
            super(context, "sam_science_11.db", null, 1);
        }

        @Override
        public void onCreate(SQLiteDatabase db) {
            db.execSQL(
                "CREATE TABLE records (" +
                "record_key TEXT PRIMARY KEY," +
                "record_value TEXT NOT NULL)"
            );
        }

        @Override
        public void onUpgrade(
            SQLiteDatabase db, int oldVersion, int newVersion) {
        }

        synchronized void save(String key, String value) {
            ContentValues values = new ContentValues();
            values.put("record_key", key);
            values.put("record_value", value);

            getWritableDatabase().insertWithOnConflict(
                "records",
                null,
                values,
                SQLiteDatabase.CONFLICT_REPLACE
            );
        }

        synchronized String load(String key) {
            Cursor cursor = getReadableDatabase().query(
                "records",
                new String[]{"record_value"},
                "record_key=?",
                new String[]{key},
                null, null, null
            );

            try {
                return cursor.moveToFirst()
                    ? cursor.getString(0) : "";
            } finally {
                cursor.close();
            }
        }
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript(
            "window.samGoBack && window.samGoBack()",
            null
        );
    }
                               }
                        
