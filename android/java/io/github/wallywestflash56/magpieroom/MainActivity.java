package io.github.wallywestflash56.magpieroom;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;

/** The game, full screen, from files inside the app. Nothing is ever loaded from the internet. */
public class MainActivity extends Activity {
  /** The address Google sets aside for this, never a live site: every request to it is answered from the app's own files, and requests to anywhere else are refused. */
  private static final String HOST = "appassets.androidplatform.net", HOME = "https://" + HOST + "/index.html";
  private static final int SAVE = 1;
  private WebView web;
  private String saving;

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    if (Build.VERSION.SDK_INT >= 28) try { // draw beside the camera hole too; the game keeps its buttons clear of it
      WindowManager.LayoutParams p = getWindow().getAttributes();
      WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(p, 1);
      getWindow().setAttributes(p);
    } catch (Exception e) { /* then there is a dark strip beside it */ }
    open();
  }

  private void open() {
    web = new WebView(this);
    web.setBackgroundColor(0xff0c0706);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setTextZoom(100);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    web.setVerticalScrollBarEnabled(false);
    web.setHorizontalScrollBarEnabled(false);
    web.addJavascriptInterface(new Bridge(), "MagpieApp");
    web.setWebViewClient(new Files());
    setContentView(web);
    hideBars();
    web.loadUrl(HOME);
  }

  private void hideBars() {
    getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
      | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }

  @Override public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has) hideBars(); }
  @Override protected void onPause() { web.onPause(); super.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); hideBars(); }
  @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

  /** Back does what Esc does. On the title screen it leaves the app. */
  @Override public void onBackPressed() {
    web.evaluateJavascript("window.magpieBack ? magpieBack() : 'out'", new ValueCallback<String>() {
      @Override public void onReceiveValue(String r) { if (r == null || r.contains("out")) moveTaskToBack(true); }
    });
  }

  @Override protected void onActivityResult(int request, int result, Intent data) {
    super.onActivityResult(request, result, data);
    if (request != SAVE) return;
    if (result == RESULT_OK && data != null && data.getData() != null && saving != null) try {
      OutputStream out = getContentResolver().openOutputStream(data.getData());
      try { out.write(saving.getBytes("UTF-8")); } finally { out.close(); }
    } catch (Exception e) { android.widget.Toast.makeText(this, "Could not save the file", android.widget.Toast.LENGTH_LONG).show(); }
    saving = null;
  }

  /** What the page may ask of the phone: only to save a coin report where the player chooses. */
  private class Bridge {
    @JavascriptInterface public void save(final String name, final String text) {
      runOnUiThread(new Runnable() { @Override public void run() {
        saving = text;
        try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("text/html").putExtra(Intent.EXTRA_TITLE, name), SAVE); }
        catch (Exception e) { saving = null; }
      } });
    }
  }

  private class Files extends WebViewClient {
    @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
      Uri u = r.getUrl();
      String scheme = u.getScheme();
      if ("blob".equals(scheme) || "data".equals(scheme)) return null;
      if (HOST.equals(u.getHost()) && u.getPath() != null && !u.getPath().contains("..")) try {
        String path = u.getPath().length() < 2 ? "index.html" : u.getPath().substring(1);
        InputStream in = getAssets().open("game/" + path);
        return answer(200, "OK", type(path), in);
      } catch (IOException e) { /* not one of ours */ }
      return answer(404, "Not Found", "text/plain", new ByteArrayInputStream(new byte[0]));
    }

    private WebResourceResponse answer(int code, String reason, String type, InputStream body) {
      Map<String, String> h = new HashMap<String, String>();
      h.put("Cache-Control", "no-store");
      boolean text = type.startsWith("text/") || type.endsWith("json");
      return new WebResourceResponse(type, text ? "utf-8" : null, code, reason, h, body);
    }

    private String type(String p) {
      if (p.endsWith(".html")) return "text/html";
      if (p.endsWith(".js")) return "text/javascript";
      if (p.endsWith(".css")) return "text/css";
      if (p.endsWith(".mp3")) return "audio/mpeg";
      if (p.endsWith(".woff2")) return "font/woff2";
      if (p.endsWith(".woff")) return "font/woff";
      if (p.endsWith(".png")) return "image/png";
      if (p.endsWith(".webmanifest")) return "application/json";
      return "text/plain";
    }

    /** Links out of the game open in the phone's browser. */
    @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
      if (url.startsWith("https://" + HOST + "/")) return false;
      if (url.startsWith("https://")) try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception e) { /* no browser */ }
      return true;
    }

    /** The phone took the picture's memory back: start again rather than crash. The money is already saved. */
    public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { v.destroy(); open(); return true; }
  }
}
