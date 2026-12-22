package app.ainos;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.icu.util.ULocale;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Message;
import android.text.InputType;
import android.util.AtomicFile;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.view.textclassifier.TextClassificationManager;
import android.view.textclassifier.TextLanguage;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageButton;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.math.BigInteger;
import java.net.URISyntaxException;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Two browsers in one screen. `web` shows the page being read, and gets only a small
 * script that reports the word tapped (src/app/reader.ts). `own` is Ainos's own page
 * (src/app/app.ts): the hint panel, the home page, the stored data and the API key.
 * It loads nothing but the app's own files, and web pages cannot reach it.
 */
public class MainActivity extends Activity {
  private static final String START = "file:///android_asset/start.html";
  /** An address Google keeps free for apps' own files: nothing is fetched from it. */
  private static final String OWN_HOST = "appassets.androidplatform.net";
  private static final String GOOGLE_LOGIN = "accounts.google.com";
  /** The most of the screen the hint panel may cover. */
  private static final double PANEL_MAX = 0.6;

  private FrameLayout root;
  private FrameLayout pages;
  private WebView web;
  /** A window the page opened (a login, say), on top of it. */
  private WebView popup;
  private WebView own;
  private EditText address;
  private ProgressBar progress;
  private ImageButton startButton;
  private ImageButton ownButton;

  private final String token = new BigInteger(128, new SecureRandom()).toString(16);
  private String reader = "";
  private boolean ownReady = false;
  private String waiting = null;
  /** As asked by Ainos's page: 0 hidden, -1 the whole screen, else CSS pixels. */
  private int ownHeight = 0;

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    reader = "(function(){const AINOS_TOKEN='" + token + "';" + new String(asset("reader.js"), StandardCharsets.UTF_8) + "})()";

    startButton = barButton(R.drawable.ic_news);
    startButton.setOnClickListener(v -> open(START));
    ownButton = barButton(R.drawable.ic_fox);
    ownButton.setOnClickListener(v -> call("home"));

    address = new EditText(this);
    address.setSingleLine(true);
    address.setTextSize(16);
    address.setSelectAllOnFocus(true);
    address.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
    address.setImeOptions(EditorInfo.IME_ACTION_GO);
    address.setOnEditorActionListener((v, action, event) -> {
      String text = address.getText().toString().trim();
      if (!text.isEmpty()) open(toUrl(text));
      return true;
    });

    int wide = FrameLayout.LayoutParams.MATCH_PARENT;
    int fits = FrameLayout.LayoutParams.WRAP_CONTENT;
    LinearLayout bar = new LinearLayout(this);
    bar.setGravity(Gravity.CENTER_VERTICAL);
    bar.addView(startButton, new LinearLayout.LayoutParams(dp(48), dp(48)));
    bar.addView(address, new LinearLayout.LayoutParams(0, fits, 1));
    bar.addView(ownButton, new LinearLayout.LayoutParams(dp(48), dp(48)));

    progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
    progress.setVisibility(View.INVISIBLE);
    web = new WebView(this);
    pages = new FrameLayout(this);
    pages.addView(web);
    setUp(web);

    LinearLayout column = new LinearLayout(this);
    column.setOrientation(LinearLayout.VERTICAL);
    column.addView(bar, new LinearLayout.LayoutParams(wide, fits));
    column.addView(progress, new LinearLayout.LayoutParams(wide, dp(3)));
    column.addView(pages, new LinearLayout.LayoutParams(wide, 0, 1));

    own = new WebView(this);
    own.setElevation(dp(8));
    own.setVisibility(View.INVISIBLE);
    WebSettings s = own.getSettings();
    s.setJavaScriptEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    own.addJavascriptInterface(new Own(), "AinosNative");
    own.setWebViewClient(new OwnFiles());
    own.setWebChromeClient(new WebChromeClient()); // for confirm()

    root = new FrameLayout(this);
    root.setBackgroundColor(Color.WHITE);
    root.setFitsSystemWindows(true);
    root.addView(column, new FrameLayout.LayoutParams(wide, wide));
    root.addView(own, new FrameLayout.LayoutParams(wide, wide, Gravity.BOTTOM));
    // The keyboard, or turning the phone, changes how much room there is.
    root.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> {
      if (b - t != ob - ot) root.post(this::placeOwn);
    });
    setContentView(root);

    own.loadUrl("https://" + OWN_HOST + "/app.html");
    if (state == null || web.restoreState(state) == null) web.loadUrl(START);
    web.requestFocus();
  }

  private ImageButton barButton(int icon) {
    ImageButton b = new ImageButton(this);
    b.setImageResource(icon);
    TypedValue pressed = new TypedValue();
    getTheme().resolveAttribute(android.R.attr.selectableItemBackgroundBorderless, pressed, true);
    b.setBackgroundResource(pressed.resourceId);
    return b;
  }

  // ---- Ainos's own page ----

  /** Calls a function of Ainos's page (window.ainosApp), once the page is there. */
  private void call(String name, String... args) {
    StringBuilder js = new StringBuilder("ainosApp.").append(name).append('(');
    for (int i = 0; i < args.length; i++) js.append(i > 0 ? "," : "").append(JSONObject.quote(args[i]));
    js.append(')');
    if (ownReady) own.evaluateJavascript(js.toString(), null);
    else waiting = js.toString();
  }

  private void placeOwn() {
    FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) own.getLayoutParams();
    int before = p.height;
    double covered = 0;
    if (ownHeight > 0) {
      int room = root.getHeight() - root.getPaddingTop() - root.getPaddingBottom();
      p.height = Math.min(Math.round(ownHeight * getResources().getDisplayMetrics().density), (int) (room * PANEL_MAX));
      if (pages.getHeight() > 0) covered = (double) p.height / pages.getHeight();
    } else {
      p.height = FrameLayout.LayoutParams.MATCH_PARENT;
    }
    if (p.height != before) own.setLayoutParams(p);
    own.setVisibility(ownHeight == 0 ? View.INVISIBLE : View.VISIBLE);
    // So the page can keep the word in sight.
    front().evaluateJavascript("window.ainosRoom&&ainosRoom(" + covered + ")", null);
  }

  /** What Ainos's page can ask of the phone: Native in src/app/native.ts. */
  private class Own {
    private AtomicFile file(String key) {
      File folder = new File(getFilesDir(), "store");
      folder.mkdirs();
      return new AtomicFile(new File(folder, Uri.encode(key) + ".json"));
    }

    @JavascriptInterface
    public synchronized String get(String key) throws IOException {
      try {
        return new String(file(key).readFully(), StandardCharsets.UTF_8);
      } catch (FileNotFoundException e) {
        return null;
      }
    }

    @JavascriptInterface
    public synchronized void set(String key, String json) throws IOException {
      AtomicFile file = file(key);
      FileOutputStream out = file.startWrite();
      try {
        out.write(json.getBytes(StandardCharsets.UTF_8));
        file.finishWrite(out);
      } catch (IOException e) {
        file.failWrite(out); // the old contents stay
        throw e;
      }
    }

    @JavascriptInterface
    public synchronized void remove(String key) {
      file(key).delete();
    }

    @JavascriptInterface
    public void height(int px) {
      runOnUiThread(() -> {
        boolean closed = px == 0 && ownHeight != 0;
        ownHeight = px;
        placeOwn();
        if (closed) {
          hideKeyboard();
          front().requestFocus();
        }
      });
    }

    /** Android's own language detector: the text stays on the phone. */
    @JavascriptInterface
    public String detect(String text) {
      if (Build.VERSION.SDK_INT < 29) return null;
      try {
        TextClassificationManager manager = getSystemService(TextClassificationManager.class);
        TextLanguage found = manager.getTextClassifier().detectLanguage(new TextLanguage.Request.Builder(text).build());
        JSONArray languages = new JSONArray();
        double best = 0;
        for (int i = 0; i < found.getLocaleHypothesisCount(); i++) {
          ULocale locale = found.getLocale(i);
          double score = found.getConfidenceScore(locale);
          best = Math.max(best, score);
          languages.put(new JSONObject().put("language", locale.getLanguage()).put("percentage", score * 100));
        }
        if (languages.length() == 0) return null;
        return new JSONObject().put("isReliable", best >= 0.7).put("languages", languages).toString();
      } catch (RuntimeException | JSONException e) {
        return null; // Ainos then goes by the page's own language
      }
    }

    @JavascriptInterface
    public void labels(String json) {
      runOnUiThread(() -> {
        try {
          JSONObject t = new JSONObject(json);
          address.setHint(t.getString("address"));
          startButton.setContentDescription(t.getString("start"));
          ownButton.setContentDescription(t.getString("openAinos"));
        } catch (JSONException e) {
          throw new IllegalStateException(e);
        }
      });
    }

    @JavascriptInterface
    public void ready() {
      runOnUiThread(() -> {
        ownReady = true;
        if (waiting != null) own.evaluateJavascript(waiting, null);
        waiting = null;
      });
    }
  }

  /** Serves the app's own files to Ainos's page, and keeps it from going anywhere else. */
  private class OwnFiles extends WebViewClient {
    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
      Uri url = request.getUrl();
      if (!OWN_HOST.equals(url.getHost())) return null; // Anthropic; the page's own rules stop the rest
      String name = url.getLastPathSegment();
      String type = name == null ? "" : name.endsWith(".html") ? "text/html" : name.endsWith(".css") ? "text/css" : name.endsWith(".js") ? "text/javascript" : "";
      if (type.isEmpty()) {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, new ByteArrayInputStream(new byte[0]));
      }
      return new WebResourceResponse(type, "utf-8", new ByteArrayInputStream(asset(name)));
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
      return true;
    }

    @Override
    public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
      recreate();
      return true;
    }
  }

  // ---- The page being read ----

  /** The page in front: a window it opened, or the page itself. */
  private WebView front() {
    return popup != null ? popup : web;
  }

  private void setUp(WebView view) {
    WebSettings s = view.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setBuiltInZoomControls(true);
    s.setDisplayZoomControls(false);
    s.setUseWideViewPort(true);
    s.setLoadWithOverviewMode(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    // A login often runs in a window of its own, which reports back to the page.
    // Google login at El País does not work without this.
    s.setSupportMultipleWindows(true);
    // Cookie notices and newspaper logins often run on another address.
    CookieManager.getInstance().setAcceptThirdPartyCookies(view, true);
    view.addJavascriptInterface(new Reader(view), "AinosReader");
    view.setWebViewClient(new Pages());
    view.setWebChromeClient(new Windows());
  }

  /** The words tapped, from src/app/reader.ts. All a page can do with this is show a word
   *  in the panel; hints are fetched only when the user presses the button there. */
  private class Reader {
    private final WebView view;

    Reader(WebView view) {
      this.view = view;
    }

    @JavascriptInterface
    public void tap(String from, String json) {
      if (!token.equals(from) || json == null || json.length() > 20_000) return;
      runOnUiThread(() -> {
        if (view == front() && view.getUrl() != null) call("tap", json, view.getUrl());
      });
    }

    @JavascriptInterface
    public void miss(String from) {
      if (token.equals(from)) runOnUiThread(() -> call("miss"));
    }
  }

  private class Pages extends WebViewClient {
    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
      if (!request.isForMainFrame()) return false;
      Uri url = request.getUrl();
      String scheme = url.getScheme() == null ? "" : url.getScheme().toLowerCase();
      if (scheme.equals("https")) return false;
      if (scheme.equals("http")) {
        view.loadUrl(secure(url.toString()));
        return true;
      }
      // A link into another app: stay here, on the web page it names if there is one.
      if (scheme.equals("intent")) {
        try {
          String page = Intent.parseUri(url.toString(), Intent.URI_INTENT_SCHEME).getStringExtra("browser_fallback_url");
          if (page != null && page.startsWith("https://")) {
            view.loadUrl(page);
            return true;
          }
        } catch (URISyntaxException e) {
          // Shown below.
        }
      }
      call("note", "otherApp", shortUrl(url), "");
      return true;
    }

    @Override
    public void onPageStarted(WebView view, String url, Bitmap icon) {
      call("miss");
      if (view == web) address.setText(url.equals(START) ? "" : url);
    }

    // Twice: early, so words work before slow ads are done, and again at the end.
    // The script starts only once in a page.
    @Override
    public void onPageCommitVisible(WebView view, String url) {
      addReader(view, url);
    }

    @Override
    public void onPageFinished(WebView view, String url) {
      addReader(view, url);
    }

    /** Never on Google's login pages: nothing of ours belongs next to a password. */
    private void addReader(WebView view, String url) {
      if (!url.equals(START) && !GOOGLE_LOGIN.equals(Uri.parse(url).getHost())) view.evaluateJavascript(reader, null);
    }

    @Override
    public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
      if (request.isForMainFrame()) call("note", "pageFailed", error.getDescription() + " · " + shortUrl(request.getUrl()), "");
    }

    @Override
    public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
      if (request.isForMainFrame()) call("note", "siteError", shortUrl(request.getUrl()), String.valueOf(response.getStatusCode()));
    }

    @Override
    public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
      recreate();
      return true;
    }
  }

  /** Opens and closes the second window as the page asks. One at a time. */
  private class Windows extends WebChromeClient {
    @Override
    public void onProgressChanged(WebView view, int percent) {
      progress.setProgress(percent);
      progress.setVisibility(percent < 100 ? View.VISIBLE : View.INVISIBLE);
    }

    @Override
    public boolean onCreateWindow(WebView view, boolean dialog, boolean byUser, Message result) {
      if (!byUser) return false;
      closePopup();
      popup = new WebView(MainActivity.this);
      popup.setBackgroundColor(Color.WHITE);
      setUp(popup);
      pages.addView(popup);
      ((WebView.WebViewTransport) result.obj).setWebView(popup);
      result.sendToTarget();
      popup.requestFocus();
      call("miss");
      return true;
    }

    @Override
    public void onCloseWindow(WebView view) {
      if (view == popup) closePopup();
    }
  }

  private void closePopup() {
    if (popup == null) return;
    WebView old = popup;
    popup = null;
    pages.removeView(old);
    // Not while it is still telling us that it closed.
    old.post(old::destroy);
    web.requestFocus();
  }

  private void open(String url) {
    closePopup();
    web.loadUrl(url);
    web.requestFocus();
    hideKeyboard();
  }

  private void hideKeyboard() {
    ((InputMethodManager) getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(root.getWindowToken(), 0);
  }

  /** What was typed in the bar: an address, or else words to search for. */
  private static String toUrl(String text) {
    if (text.matches("(?i)https?://.+")) return secure(text);
    if (text.contains(".") && !text.contains(" ")) return "https://" + text;
    return "https://www.google.com/search?q=" + Uri.encode(text);
  }

  private static String secure(String url) {
    return url.replaceFirst("(?i)^http://", "https://");
  }

  /** Without what follows the "?": login addresses can hold secrets there. */
  private static String shortUrl(Uri url) {
    return url.getHost() == null ? url.getScheme() + ": …" : url.getHost() + (url.getPath() == null ? "" : url.getPath());
  }

  // ---- The app ----

  @Override
  public void onBackPressed() {
    if (ownHeight != 0) call("back");
    else if (popup != null) {
      if (popup.canGoBack()) popup.goBack();
      else closePopup();
    } else if (web.canGoBack()) web.goBack();
    else super.onBackPressed();
  }

  @Override
  protected void onSaveInstanceState(Bundle out) {
    super.onSaveInstanceState(out);
    web.saveState(out);
  }

  @Override
  protected void onPause() {
    super.onPause();
    CookieManager.getInstance().flush(); // stay logged in after the app is closed
  }

  @Override
  protected void onDestroy() {
    closePopup();
    web.destroy();
    own.destroy();
    super.onDestroy();
  }

  private int dp(int n) {
    return Math.round(n * getResources().getDisplayMetrics().density);
  }

  private byte[] asset(String name) {
    try (InputStream in = getAssets().open(name); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
      byte[] part = new byte[65536];
      for (int n; (n = in.read(part)) > 0; ) out.write(part, 0, n);
      return out.toByteArray();
    } catch (IOException e) {
      throw new IllegalStateException(e);
    }
  }
}
