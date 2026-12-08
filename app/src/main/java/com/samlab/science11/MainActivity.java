
package com.samlab.science11;

import android.app.Activity;
import android.os.Bundle;
import android.graphics.Color;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebChromeClient;
import android.webkit.JavascriptInterface;
import android.content.Intent;
import android.net.Uri;
import android.widget.Toast;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.content.Context;
import android.content.ContentValues;
import android.database.Cursor;
import android.content.res.AssetManager;

import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {

    WebView web;
    DB database;

    @Override
    public void onCreate(Bundle saved) {
        super.onCreate(saved);

        getWindow().setStatusBarColor(Color.rgb(5,12,15));
        getWindow().setNavigationBarColor(Color.rgb(5,12,15));

        database = new DB(this);

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(5,12,15));

        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(true);

        web.addJavascriptInterface(new Bridge(), "SamNative");
        web.setWebChromeClient(new WebChromeClient());

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(
                WebView view, String url) {

                if (url.startsWith("https://") ||
                    url.startsWith("http://")) {
                    openExternal(url);
                    return true;
                }
                return false;
            }
        });

        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    public class Bridge {

        @JavascriptInterface
        public String getContent() {
            try {
                AssetManager assets = getAssets();
                InputStream input =
                    assets.open("content.json");

                ByteArrayOutputStream output =
                    new ByteArrayOutputStream();

                byte[] buffer = new byte[4096];
                int length;

                while ((length = input.read(buffer)) != -1) {
                    output.write(buffer, 0, length);
                }

                input.close();

                return output.toString("UTF-8");

            } catch (IOException e) {
                return "";
            }
        }

        @JavascriptInterface
        public void save(String key, int value) {
            database.saveValue(key, value);
        }

        @JavascriptInterface
        public int load(String key) {
            return database.loadValue(key);
        }

        @JavascriptInterface
        public void openUrl(String url) {
            if (url != null &&
                (url.startsWith("https://") ||
                 url.startsWith("http://"))) {
                runOnUiThread(() -> openExternal(url));
            }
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

    @Override
    public void onBackPressed() {
        if (web != null) {
            web.evaluateJavascript(
                "window.samGoBack && window.samGoBack()",
                null
            );
        } else {
            super.onBackPressed();
        }
    }

    static class DB extends SQLiteOpenHelper {

        DB(Context context) {
            super(context, "science11.db", null, 1);
        }

        @Override
        public void onCreate(SQLiteDatabase db) {
            db.execSQL(
                "CREATE TABLE progress (" +
                "k TEXT PRIMARY KEY, " +
                "v INTEGER NOT NULL)"
            );
        }

        @Override
        public void onUpgrade(
            SQLiteDatabase db,
            int oldVersion,
            int newVersion) {
        }

        synchronized void saveValue(
            String key, int value) {

            ContentValues cv = new ContentValues();
            cv.put("k", key);
            cv.put("v", value);

            getWritableDatabase().insertWithOnConflict(
                "progress",
                null,
                cv,
                SQLiteDatabase.CONFLICT_REPLACE
            );
        }

        synchronized int loadValue(String key) {

            Cursor c = getReadableDatabase().rawQuery(
                "SELECT v FROM progress WHERE k=?",
                new String[]{key}
            );

            try {
                return c.moveToFirst() ? c.getInt(0) : 0;
            } finally {
                c.close();
            }
        }
    }
}
