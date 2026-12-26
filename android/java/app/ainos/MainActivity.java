package app.ainos;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.icu.util.ULocale;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Message;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.text.TextUtils;
import android.util.AtomicFile;
import android.view.Gravity;
import android.view.View;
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
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.math.BigInteger;
import java.net.HttpURLConnection;
import java.net.URISyntaxException;
import java.net.URL;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Two browsers in one screen. `web` shows the page being read, and gets only a small
 * script that reports the text and the word tapped, and colours words (src/app/reader.ts). `own` is WordRaven's own page
 * (src/app/app.ts): the hint panel, the home page, the stored data and the API key.
 * It loads nothing but the app's own files, and web pages cannot reach it.
 */
public class MainActivity extends Activity {
  /** An address Google keeps free for apps' own files: nothing is fetched from it. */
  private static final String OWN_HOST = "appassets.androidplatform.net";
  /** As in src/shared/story-id.ts. */
  private static final String STORY_HOST = "stories.wordraven.invalid";
  private static final String GOOGLE_LOGIN = "accounts.google.com";
  /** The most of the screen the hint panel may cover. */
  private static final double PANEL_MAX = 0.6;

  private FrameLayout root;
  private FrameLayout pages;
  private WebView web;
  /** A window the page opened (a login, say), on top of it. */
  private WebView popup;
  private WebView own;
  /** Which site is in front: also shows where one is about to log in. */
  private TextView site;
  private TextView home;
  /** Searches for a word while reading; only there when the user has turned it on. */
  private ImageView search;
  private ProgressBar progress;

  /** How the browser presents itself to sites. */
  private String browser = "";

  private final String token = new BigInteger(128, new SecureRandom()).toString(16);
  private String reader = "";
  private boolean ownReady = false;
  /** Calls made before WordRaven's page was ready. */
  private final List<String> waiting = new ArrayList<>();
  /** As asked by WordRaven's page: 0 hidden, -1 the whole screen, else CSS pixels. */
  private int ownHeight = 0;
  /** The phone's voices: started when first used, null before that and after a failure. */
  private TextToSpeech voices;
  /** Names the silences between texts. */
  private static final String SILENCE = "silence";
  private boolean voicesReady = false;
  /** What to speak once the voices are ready. */
  private Runnable toSpeak;

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    reader = "(function(){const AINOS_TOKEN='" + token + "';" + new String(asset("reader.js"), StandardCharsets.UTF_8) + "})()";

    // The way back to WordRaven: the raven, with the word beside it.
    home = new TextView(this);
    home.setTextSize(16);
    home.setTypeface(Typeface.DEFAULT_BOLD);
    home.setTextColor(0xFF15171C);
    home.setGravity(Gravity.CENTER_VERTICAL);
    home.setMinHeight(dp(44));
    home.setPadding(dp(10), 0, dp(18), 0);
    home.setCompoundDrawablePadding(dp(8));
    home.setCompoundDrawablesRelativeWithIntrinsicBounds(R.drawable.ic_raven, 0, 0, 0);
    GradientDrawable pill = new GradientDrawable();
    pill.setColor(0xFFF0EDE4);
    pill.setCornerRadius(dp(22));
    home.setBackground(new RippleDrawable(ColorStateList.valueOf(0x3315171C), pill, null));
    home.setOnClickListener(v -> call("home"));

    search = new ImageView(this);
    search.setImageResource(R.drawable.ic_search);
    search.setScaleType(ImageView.ScaleType.CENTER);
    GradientDrawable round = new GradientDrawable();
    round.setColor(0xFFE4EEFB);
    round.setCornerRadius(dp(22));
    search.setBackground(new RippleDrawable(ColorStateList.valueOf(0x331D5FA8), round, null));
    search.setVisibility(View.GONE);
    search.setOnClickListener(v -> call("search"));

    site = new TextView(this);
    site.setTextSize(14);
    site.setTextColor(0xFF666666);
    site.setSingleLine(true);
    // The end of an address says whose it is: cut the start.
    site.setEllipsize(TextUtils.TruncateAt.START);
    site.setGravity(Gravity.END);
    site.setPadding(dp(12), 0, dp(4), 0);

    int wide = FrameLayout.LayoutParams.MATCH_PARENT;
    int fits = FrameLayout.LayoutParams.WRAP_CONTENT;
    LinearLayout bar = new LinearLayout(this);
    bar.setGravity(Gravity.CENTER_VERTICAL);
    bar.setPadding(dp(8), dp(5), dp(8), dp(5));
    bar.addView(home, new LinearLayout.LayoutParams(fits, fits));
    bar.addView(site, new LinearLayout.LayoutParams(0, fits, 1));
    LinearLayout.LayoutParams corner = new LinearLayout.LayoutParams(dp(44), dp(44));
    corner.setMarginStart(dp(8));
    bar.addView(search, corner);

    progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
    progress.setVisibility(View.INVISIBLE);
    web = new WebView(this);
    pages = new FrameLayout(this);
    pages.addView(web);
    setUp(web);
    browser = web.getSettings().getUserAgentString();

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
    // Back where the user was if Android closed the app; else the start of the app.
    if (state == null || web.restoreState(state) == null) call("start");
    if (state == null) signedIn(getIntent());
  }

  // ---- WordRaven's own page ----

  /** Calls a function of WordRaven's page (window.ainosApp), once the page is there. */
  private void call(String name, String... args) {
    StringBuilder js = new StringBuilder("ainosApp.").append(name).append('(');
    for (int i = 0; i < args.length; i++) js.append(i > 0 ? "," : "").append(JSONObject.quote(args[i]));
    js.append(')');
    if (ownReady) own.evaluateJavascript(js.toString(), null);
    else waiting.add(js.toString());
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

  /** What WordRaven's page can ask of the phone: Native in src/app/native.ts. */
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
        return null; // WordRaven then goes by the page's own language
      }
    }

    @JavascriptInterface
    public void labels(String json) {
      runOnUiThread(() -> {
        try {
          JSONObject t = new JSONObject(json);
          home.setText(t.getString("home"));
          String label = t.optString("search");
          search.setContentDescription(label);
          search.setVisibility(label.isEmpty() ? View.GONE : View.VISIBLE);
        } catch (JSONException e) {
          throw new IllegalStateException(e);
        }
      });
    }

    /** Fetches a page of the site being read, for a headline: see fetchPage. */
    @JavascriptInterface
    public void fetch(String id, String url, String site) {
      new Thread(() -> {
        String page;
        try {
          page = fetchPage(url, site);
        } catch (IOException | RuntimeException e) {
          page = "";
        }
        String html = page;
        runOnUiThread(() -> call("fetched", id, html));
      }).start();
    }

    /** Opens a page to read, under WordRaven's page. */
    @JavascriptInterface
    public void open(String url) {
      if (!url.regionMatches(true, 0, "http", 0, 4)) return;
      runOnUiThread(() -> {
        closePopup();
        web.loadUrl(secure(url));
      });
    }

    /** Hands a page the places to colour. The json is quoted, so it can only ever be text. */
    @JavascriptInterface
    public void marks(String host, String json) {
      runOnUiThread(() -> {
        for (WebView view : new WebView[] {web, popup}) {
          if (view == null || view.getUrl() == null || !host.equals(Uri.parse(view.getUrl()).getHost())) continue;
          view.evaluateJavascript("window.ainosMarks&&ainosMarks(" + JSONObject.quote(json) + ")", null);
        }
      });
    }

    /** Speaks these texts one after the other, with a silence between them in milliseconds;
     *  `id` names them in what is told back. */
    @JavascriptInterface
    public void speak(String id, String json, String language, double rate, int pause) {
      runOnUiThread(() -> {
        toSpeak = () -> say(id, json, language, (float) rate, pause);
        if (voicesReady) startSpeaking();
        else if (voices == null) startVoices(id);
      });
    }

    @JavascriptInterface
    public void hush() {
      runOnUiThread(MainActivity.this::hush);
    }

    @JavascriptInterface
    public void keyboard() {
      runOnUiThread(() -> {
        own.requestFocus();
        // The web view needs a moment to connect its field to the keyboard.
        own.postDelayed(() -> {
          if (ownHeight > 0) ((InputMethodManager) getSystemService(INPUT_METHOD_SERVICE)).showSoftInput(own, InputMethodManager.SHOW_IMPLICIT);
        }, 100);
      });
    }

    @JavascriptInterface
    public void pageBack() {
      runOnUiThread(MainActivity.this::pageBack);
    }

    @JavascriptInterface
    public void exit() {
      runOnUiThread(() -> moveTaskToBack(true));
    }

    /** Opens an address in the phone's browser, in a window on top of the app. */
    @JavascriptInterface
    public boolean browse(String url) {
      if (!url.startsWith("https://")) return false;
      // This extra is what makes it a window on top ("custom tab") and not a new tab.
      Bundle extras = new Bundle();
      extras.putBinder("android.support.customtabs.extra.SESSION", null);
      try {
        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).putExtras(extras));
        return true;
      } catch (ActivityNotFoundException e) {
        return false;
      }
    }

    @JavascriptInterface
    public void ready() {
      runOnUiThread(() -> {
        ownReady = true;
        for (String js : waiting) own.evaluateJavascript(js, null);
        waiting.clear();
      });
    }
  }

  // ---- The article behind a headline ----

  private static final int PAGE_MAX_BYTES = 5_000_000;

  /** The page at this address, with the user's cookies for the site as when it is opened.
   *  Empty when the site refuses. Never leaves the site, so no cookie reaches another. */
  private String fetchPage(String address, String site) throws IOException {
    String url = secure(address);
    for (int hop = 0; hop < 5; hop++) {
      URL to = new URL(url);
      String host = to.getHost().toLowerCase(Locale.ROOT);
      if (!to.getProtocol().equals("https") || !(host.equals(site) || host.endsWith("." + site))) return "";
      HttpURLConnection http = (HttpURLConnection) to.openConnection();
      try {
        http.setInstanceFollowRedirects(false);
        http.setConnectTimeout(10_000);
        http.setReadTimeout(15_000);
        http.setRequestProperty("User-Agent", browser);
        http.setRequestProperty("Accept", "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8");
        http.setRequestProperty("Accept-Language", Locale.getDefault().toLanguageTag());
        String cookies = CookieManager.getInstance().getCookie(url);
        if (cookies != null) http.setRequestProperty("Cookie", cookies);
        int status = http.getResponseCode();
        String next = http.getHeaderField("Location");
        if (status >= 300 && status < 400 && next != null) {
          url = secure(new URL(to, next).toString());
          continue;
        }
        String type = http.getContentType();
        if (status != 200 || type == null || !type.contains("html")) return "";
        ByteArrayOutputStream page = new ByteArrayOutputStream();
        try (InputStream in = http.getInputStream()) {
          byte[] part = new byte[16_384];
          for (int n; (n = in.read(part)) > 0; ) {
            page.write(part, 0, n);
            if (page.size() > PAGE_MAX_BYTES) return "";
          }
        }
        int at = type.toLowerCase(Locale.ROOT).indexOf("charset=");
        String name = at < 0 ? "utf-8" : type.substring(at + 8).split(";")[0].replace("\"", "").trim();
        return new String(page.toByteArray(), Charset.forName(name));
      } finally {
        http.disconnect();
      }
    }
    return "";
  }

  // ---- Reading aloud ----

  private void startVoices(String id) {
    voices = new TextToSpeech(this, status -> runOnUiThread(() -> {
      if (voices == null) return; // the app was closed meanwhile
      if (status == TextToSpeech.SUCCESS) {
        voicesReady = true;
        startSpeaking();
        return;
      }
      voices.shutdown();
      voices = null; // tried again the next time
      toSpeak = null;
      call("spoke", id, "noVoice");
    }));
  }

  private void startSpeaking() {
    Runnable next = toSpeak;
    toSpeak = null;
    if (next != null) next.run();
  }

  private void hush() {
    toSpeak = null;
    if (voicesReady) voices.stop();
  }

  private void say(String id, String json, String language, float rate, int pause) {
    voices.stop();
    if (!chooseVoice(Locale.forLanguageTag(language))) {
      call("spoke", id, "noVoice");
      return;
    }
    voices.setSpeechRate(rate);
    try {
      JSONArray parts = new JSONArray(json);
      String last = String.valueOf(parts.length() - 1);
      voices.setOnUtteranceProgressListener(new UtteranceProgressListener() {
        @Override
        public void onStart(String part) {
          if (!part.equals(SILENCE)) runOnUiThread(() -> call("speaking", id, part));
        }

        @Override
        public void onDone(String part) {
          if (part.equals(last)) runOnUiThread(() -> call("spoke", id, "done"));
        }

        @Override
        public void onError(String part) {
          runOnUiThread(() -> call("spoke", id, "failed"));
        }
      });
      for (int i = 0; i < parts.length(); i++) {
        if (i > 0 && pause > 0) voices.playSilentUtterance(pause, TextToSpeech.QUEUE_ADD, SILENCE);
        int how = i == 0 ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD;
        if (voices.speak(parts.getString(i), how, null, String.valueOf(i)) == TextToSpeech.ERROR) {
          call("spoke", id, "failed");
          return;
        }
      }
    } catch (JSONException e) {
      throw new IllegalStateException(e);
    }
  }

  /** The accent asked for, else any of the language. A voice on the phone itself if there is
   *  one, so the text stays there. */
  private boolean chooseVoice(Locale wanted) {
    if (voices.setLanguage(wanted) < TextToSpeech.LANG_AVAILABLE
        && voices.setLanguage(new Locale(wanted.getLanguage())) < TextToSpeech.LANG_AVAILABLE) return false;
    Voice now = voices.getVoice();
    if (now == null || !now.isNetworkConnectionRequired()) return true;
    Set<Voice> all = voices.getVoices();
    if (all == null) return true;
    for (Voice v : all) {
      boolean same = v.getLocale().getLanguage().equals(now.getLocale().getLanguage());
      if (same && !v.isNetworkConnectionRequired() && !v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) {
        voices.setVoice(v);
        break;
      }
    }
    return true;
  }

  /** One of the app's own files, by its path from "/". */
  private WebResourceResponse file(String path) {
    String type = path == null || path.contains("..") ? "" : path.endsWith(".html") ? "text/html" : path.endsWith(".css") ? "text/css"
        : path.endsWith(".js") ? "text/javascript" : path.endsWith(".json") ? "application/json" : path.endsWith(".jpg") ? "image/jpeg"
        : path.endsWith(".svg") ? "image/svg+xml" : "";
    if (!type.isEmpty()) {
      try {
        return new WebResourceResponse(type, type.startsWith("image/") ? null : "utf-8", new ByteArrayInputStream(asset(path.substring(1))));
      } catch (IllegalStateException e) {
        // There is no such file.
      }
    }
    return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, new ByteArrayInputStream(new byte[0]));
  }

  /** Serves the app's own files to WordRaven's page, and keeps it from going anywhere else. */
  private class OwnFiles extends WebViewClient {
    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
      Uri url = request.getUrl();
      if (!OWN_HOST.equals(url.getHost())) return null; // Anthropic; the page's own rules stop the rest
      return file(url.getPath());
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
   *  in the panel, where hints are fetched only when the user presses the button, and ask for
   *  summaries of paragraphs, up to a limit (src/app/marks.ts). */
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

    /** The page's text, for finding the user's words in it: it stays on the phone. */
    @JavascriptInterface
    public void text(String from, String json) {
      if (!token.equals(from) || json == null || json.length() > 400_000) return;
      runOnUiThread(() -> {
        if (view.getUrl() != null) call("text", json, view.getUrl());
      });
    }

    /** The end of the article is on the screen, or no longer. */
    @JavascriptInterface
    public void end(String from, String json) {
      if (!token.equals(from) || json == null || json.length() > 400_000) return;
      runOnUiThread(() -> {
        if (view == front()) call("end", json);
      });
    }

    /** The article's paragraphs, or the check mark pressed on one. */
    @JavascriptInterface
    public void check(String from, String json) {
      if (!token.equals(from) || json == null || json.length() > 400_000) return;
      runOnUiThread(() -> {
        if (view.getUrl() != null) call("check", json, view.getUrl());
      });
    }

    @JavascriptInterface
    public void miss(String from) {
      if (token.equals(from)) runOnUiThread(() -> call("miss"));
    }
  }

  private class Pages extends WebViewClient {
    /** The stories are in the app, at an address that nothing on the internet can have. */
    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
      Uri url = request.getUrl();
      return STORY_HOST.equals(url.getHost()) ? file("/stories" + url.getPath()) : null;
    }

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
      if (view == front()) {
        call("leave");
        showSite(url);
      }
    }

    // Twice: early, so words work before slow ads are done, and again at the end.
    // The script starts only once in a page.
    @Override
    public void onPageCommitVisible(WebView view, String url) {
      addReader(view, url);
      if (view == web && !isLogin(url)) call("page", url);
    }

    @Override
    public void onPageFinished(WebView view, String url) {
      addReader(view, url);
    }

    /** Never on Google's login pages: nothing of ours belongs next to a password. */
    private void addReader(WebView view, String url) {
      if (!isLogin(url)) view.evaluateJavascript(reader, null);
    }

    private boolean isLogin(String url) {
      return GOOGLE_LOGIN.equals(Uri.parse(url).getHost());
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
      call("leave");
      return true;
    }

    @Override
    public void onCloseWindow(WebView view) {
      if (view == popup) closePopup();
    }
  }

  private void showSite(String url) {
    String host = url == null ? null : Uri.parse(url).getHost();
    site.setText(host == null ? "" : host.equals(STORY_HOST) ? "WordRaven" : host.replaceFirst("^www\\.", ""));
  }

  private void closePopup() {
    if (popup == null) return;
    WebView old = popup;
    popup = null;
    pages.removeView(old);
    showSite(web.getUrl());
    call("leave");
    // Not while it is still telling us that it closed.
    old.post(old::destroy);
    web.requestFocus();
  }

  private void hideKeyboard() {
    ((InputMethodManager) getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(root.getWindowToken(), 0);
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
    else pageBack();
  }

  private void pageBack() {
    if (popup != null) {
      if (popup.canGoBack()) popup.goBack();
      else closePopup();
    } else if (web.canGoBack()) web.goBack();
    else call("start");
  }

  @Override
  protected void onSaveInstanceState(Bundle out) {
    super.onSaveInstanceState(out);
    web.saveState(out);
  }

  @Override
  protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    signedIn(intent);
  }

  /** Passes on the address the browser came back with (SignedInActivity). */
  private void signedIn(Intent intent) {
    if (intent.getData() != null) call("signedIn", intent.getData().toString());
  }

  // Comes after onNewIntent. Not at the start: WordRaven's page then syncs by itself.
  @Override
  protected void onResume() {
    super.onResume();
    if (ownReady) call("resume");
  }

  @Override
  protected void onPause() {
    super.onPause();
    if (ownReady) call("pause");
    hush();
    CookieManager.getInstance().flush(); // stay logged in after the app is closed
  }

  @Override
  protected void onDestroy() {
    if (voices != null) voices.shutdown();
    voices = null;
    voicesReady = false;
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
