package io.github.noivadich.talktranslate;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipDescription;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PersistableBundle;
import android.provider.AlarmClock;
import android.provider.MediaStore;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

public class MainActivity extends Activity {
    /** Tên miền Google dành riêng cho nội dung nằm trong ứng dụng; nhờ là https nên trang dùng được micro và camera. */
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int ASK_MEDIA = 1, ASK_NOTE = 2, PICK = 3, SAVE = 4;

    private FrameLayout root;
    private Web web;
    private volatile boolean listening;
    private final List<PermissionRequest> waiting = new ArrayList<>();
    private ValueCallback<Uri[]> picking;
    private String saveText;
    private TextToSpeech tts;
    private boolean ttsReady, ttsFailed;
    private Runnable ttsNext;
    private int ttsId;
    private boolean black;
    private int crashes;
    private long crashAt;
    private final Sight sight = new Sight((id, r) -> runOnUiThread(() -> js("window.nativeReply&&nativeReply(" + id + "," + r + ")")));

    /** Khi đang nghe nền, trang không được biết màn hình đã tắt, nếu không trình duyệt sẽ cho nó ngủ. */
    private final class Web extends WebView {
        private int real = View.VISIBLE;

        Web(Context c) { super(c); }

        @Override protected void onWindowVisibilityChanged(int v) {
            real = v;
            super.onWindowVisibilityChanged(listening ? View.VISIBLE : v);
        }

        void refresh() { super.onWindowVisibilityChanged(listening ? View.VISIBLE : real); }
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.paper));
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, in) -> { // chừa thanh trạng thái, thanh điều hướng, tai thỏ và bàn phím
                Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        bars();
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        openWeb();
    }

    private void openWeb() {
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0); // chỉ bản dựng để thử
        web = new Web(this);
        web.setBackgroundColor(getColor(R.color.paper));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        web.addJavascriptInterface(new Bridge(), "AndroidApp");
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        web.loadUrl(HOME);
    }

    private void bars() {
        boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES || black;
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            int m = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if (c != null) c.setSystemBarsAppearance(night ? 0 : m, m);
        } else {
            getWindow().setStatusBarColor(black ? Color.BLACK : getColor(R.color.paper));
            getWindow().setNavigationBarColor(Color.BLACK);
            root.setSystemUiVisibility(night ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
        }
    }

    @Override public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        root.setBackgroundColor(black ? Color.BLACK : getColor(R.color.paper));
        if (web != null) web.setBackgroundColor(getColor(R.color.paper));
        bars();
    }

    private void js(String code) { if (web != null) web.evaluateJavascript(code, null); }

    private void back() {
        if (web == null) return;
        web.evaluateJavascript("window.nativeBack?nativeBack():false", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }

    /** Chỉ dùng cho Android 12 trở xuống; từ Android 13 đã đăng ký ở onCreate. */
    @SuppressLint("GestureBackNavigation")
    @Override public void onBackPressed() { back(); }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        if (ListenService.STOP.equals(i.getAction())) js("window.nativeStop&&nativeStop()");
    }

    @Override protected void onDestroy() {
        listening = false;
        ListenService.stop(this);
        if (tts != null) tts.shutdown();
        sight.close();
        if (web != null) { root.removeView(web); web.destroy(); web = null; }
        super.onDestroy();
    }

    // ---------- trang ----------

    private final class Client extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String path = u.getPath() == null ? "" : u.getPath().replaceFirst("^/", "");
            String ext = path.substring(path.lastIndexOf('.') + 1);
            Map<String, String> types = new HashMap<>();
            types.put("html", "text/html"); types.put("js", "text/javascript"); types.put("json", "application/json"); types.put("png", "image/png");
            try {
                String t = types.get(ext);
                if (t == null) throw new IOException(path);
                return new WebResourceResponse(t, "image/png".equals(t) ? null : "utf-8", 200, "OK", Collections.singletonMap("Cache-Control", "no-cache"), getAssets().open(path));
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
        }

        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if ("https".equals(u.getScheme()) && HOST.equals(u.getHost())) return false;
            if (r.hasGesture()) openOutside(u); // chỉ mở khi người dùng tự nhấn
            return true;
        }

        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            listen(false);
            for (PermissionRequest q : waiting) q.deny();
            waiting.clear();
            root.removeView(web);
            web.destroy();
            web = null;
            long now = System.currentTimeMillis();
            crashes = now - crashAt < 120000 ? crashes + 1 : 1;
            crashAt = now;
            if (crashes > 2) { toast("The app stopped working. Update Android System WebView in Google Play, then open it again."); finish(); return true; } // đừng dựng lại mãi
            openWeb();
            return true;
        }
    }

    private final class Chrome extends WebChromeClient {
        @Override public void onPermissionRequest(PermissionRequest q) {
            if (!HOST.equals(q.getOrigin().getHost())) { q.deny(); return; }
            List<String> need = new ArrayList<>();
            for (String p : wanted(q)) if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) need.add(p);
            if (need.isEmpty()) { answer(q); return; }
            waiting.add(q);
            if (waiting.size() == 1) requestPermissions(need.toArray(new String[0]), ASK_MEDIA);
        }

        @Override public void onPermissionRequestCanceled(PermissionRequest q) { waiting.remove(q); }

        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> done, FileChooserParams p) {
            if (picking != null) picking.onReceiveValue(null);
            picking = done;
            String accept = String.join(",", p.getAcceptTypes());
            // Danh bạ .vcf: nhiều máy ghi sai kiểu tệp, nên cho chọn mọi tệp.
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(accept.startsWith("image/") ? "image/*" : "*/*");
            try { startActivityForResult(i, PICK); } catch (ActivityNotFoundException e) { picking = null; done.onReceiveValue(null); toast("No app on this phone can pick files."); }
            return true;
        }
    }

    private static List<String> wanted(PermissionRequest q) {
        List<String> l = new ArrayList<>();
        for (String r : q.getResources()) {
            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) l.add(Manifest.permission.RECORD_AUDIO);
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)) l.add(Manifest.permission.CAMERA);
        }
        return l;
    }

    private void answer(PermissionRequest q) {
        List<String> yes = new ArrayList<>();
        for (String r : q.getResources()) {
            String p = PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r) ? Manifest.permission.RECORD_AUDIO : PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) ? Manifest.permission.CAMERA : null;
            if (p != null && checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED) yes.add(r);
        }
        if (yes.isEmpty()) q.deny(); else q.grant(yes.toArray(new String[0]));
    }

    @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        if (code != ASK_MEDIA) return;
        List<PermissionRequest> all = new ArrayList<>(waiting);
        waiting.clear();
        for (PermissionRequest q : all) answer(q);
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        if (code == PICK && picking != null) {
            Uri u = result == RESULT_OK && data != null ? data.getData() : null;
            picking.onReceiveValue(u == null ? null : new Uri[]{u});
            picking = null;
        }
        if (code == SAVE) {
            String t = saveText;
            saveText = null;
            if (result != RESULT_OK || data == null || data.getData() == null || t == null) return;
            try (OutputStream o = getContentResolver().openOutputStream(data.getData(), "wt")) {
                if (o == null) throw new IOException("no stream");
                o.write(t.getBytes(StandardCharsets.UTF_8));
                toast("Saved");
            } catch (IOException | SecurityException e) { toast("The file could not be saved."); }
        }
    }

    // ---------- mở ứng dụng khác ----------

    private void toast(String t) { Toast.makeText(this, t, Toast.LENGTH_LONG).show(); }

    private boolean go(Intent i) {
        try { startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return true; } catch (ActivityNotFoundException | SecurityException e) { return false; }
    }

    private void openOutside(Uri u) {
        String s = String.valueOf(u.getScheme()).toLowerCase(Locale.ROOT);
        switch (s) {
            case "ttapp": openApp(u.getSchemeSpecificPart()); return;
            case "tel": if (!go(new Intent(Intent.ACTION_DIAL, u))) toast("This phone has no app for calls."); return;
            case "sms": case "mailto":
                if (!go(new Intent(Intent.ACTION_SENDTO, "sms".equals(s) ? Uri.parse("smsto" + u.toString().substring(3)) : u))) toast("No app on this phone can send this.");
                return;
            // intent: có thể gọi thẳng vào ruột ứng dụng khác, nên không mở
            case "intent": case "android-app": case "file": case "content": case "javascript": case "data": case "about": case "blob": return;
            default:
                if (go(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE))) return;
                if ("market".equals(s) && go(new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/search?" + u.getEncodedQuery())))) return;
                toast("No app on this phone can open this link.");
        }
    }

    private void openApp(String what) {
        Intent i = null;
        if (what.startsWith("cat.")) i = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, "android.intent.category.APP_" + what.substring(4));
        else if ("act.settings".equals(what)) i = new Intent(Settings.ACTION_SETTINGS);
        else if ("act.camera".equals(what)) i = new Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA);
        else if ("act.alarms".equals(what)) i = new Intent(AlarmClock.ACTION_SHOW_ALARMS);
        else for (String p : what.split(",")) if (i == null) i = getPackageManager().getLaunchIntentForPackage(p);
        if (i != null && go(i)) return;
        if (what.contains(".") && !what.startsWith("cat.") && !what.startsWith("act.")) {
            String id = what.split(",")[0];
            if (go(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + id))) || go(new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + id)))) return;
        }
        toast("This app was not found on your phone.");
    }

    private static String plain(CharSequence s) {
        return Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT).replace('đ', 'd').replaceAll("[^\\p{L}\\p{N}]+", " ").trim();
    }

    // ---------- đọc to ----------

    private void speak(int id, String text, String lang) {
        ttsId = id;
        ttsNext = () -> {
            int r = tts.setLanguage(Locale.forLanguageTag(lang));
            if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) { said(id, "none"); return; }
            tts.stop();
            int max = Math.min(3500, TextToSpeech.getMaxSpeechInputLength() - 1), at = 0;
            while (at < text.length()) { // cắt ở cuối dòng hoặc khoảng trắng gần nhất
                int end = Math.min(text.length(), at + max);
                if (end < text.length()) { int cut = Math.max(text.lastIndexOf('\n', end), text.lastIndexOf(' ', end)); if (cut > at) end = cut + 1; }
                boolean last = end >= text.length();
                if (tts.speak(text.substring(at, end), TextToSpeech.QUEUE_ADD, null, id + (last ? ":last" : ":part")) != TextToSpeech.SUCCESS) { said(id, "error"); return; }
                at = end;
            }
        };
        if (tts == null || ttsFailed) {
            ttsReady = ttsFailed = false;
            tts = new TextToSpeech(this, st -> runOnUiThread(() -> {
                if (st != TextToSpeech.SUCCESS) { ttsFailed = true; said(ttsId, "none"); return; }
                ttsReady = true;
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    private int num(String u) { return Integer.parseInt(u.substring(0, u.indexOf(':'))); }
                    @Override public void onStart(String u) { }
                    @Override public void onDone(String u) { if (u.endsWith(":last")) said(num(u), "done"); }
                    @Override public void onError(String u) { said(num(u), "error"); }
                    @Override public void onError(String u, int code) { said(num(u), "error"); }
                });
                if (ttsNext != null) { ttsNext.run(); ttsNext = null; }
            }));
        } else if (ttsReady) { ttsNext.run(); ttsNext = null; }
    }

    private void said(int id, String what) { runOnUiThread(() -> js("window.nativeVoice&&nativeVoice(" + id + ",'" + what + "')")); }

    // ---------- nghe nền ----------

    private void listen(boolean on) {
        if (listening == on) return;
        if (on) {
            try { ListenService.start(this); } catch (RuntimeException e) { return; } // không được phép: vẫn nghe được khi đang mở màn hình
            listening = true;
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, ASK_NOTE);
        } else {
            listening = false;
            ListenService.stop(this);
        }
        if (web != null) web.refresh();
    }

    // ---------- cầu nối cho shim.js ----------

    private final class Bridge {
        @JavascriptInterface public String paste() {
            ClipData c = getSystemService(ClipboardManager.class).getPrimaryClip();
            CharSequence t = c == null || c.getItemCount() == 0 ? null : c.getItemAt(0).coerceToText(MainActivity.this);
            return t == null ? "" : t.toString();
        }

        @JavascriptInterface public boolean copy(String t) {
            ClipData c = ClipData.newPlainText("Talk & Translate-AI", t);
            if (t.matches("(AIza|AQ\\.)\\S+")) { // khóa: đừng hiện lên ô xem trước của máy
                PersistableBundle b = new PersistableBundle();
                b.putBoolean(Build.VERSION.SDK_INT >= 33 ? ClipDescription.EXTRA_IS_SENSITIVE : "android.content.extra.IS_SENSITIVE", true);
                c.getDescription().setExtras(b);
            }
            try { getSystemService(ClipboardManager.class).setPrimaryClip(c); return true; } catch (RuntimeException e) { return false; }
        }

        @JavascriptInterface public void share(String t) { runOnUiThread(() -> go(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t), null))); }

        @JavascriptInterface public void awake(boolean on) {
            runOnUiThread(() -> { if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); });
        }

        /** Màn hình đen khi nghe liên tục: hai thanh của máy cũng đen theo. */
        @JavascriptInterface public void black(boolean on) { runOnUiThread(() -> { black = on; root.setBackgroundColor(on ? Color.BLACK : getColor(R.color.paper)); bars(); }); }

        @JavascriptInterface public void listen(boolean on) { runOnUiThread(() -> MainActivity.this.listen(on)); }

        @JavascriptInterface public void speak(int id, String text, String lang) { runOnUiThread(() -> MainActivity.this.speak(id, text, lang)); }

        @JavascriptInterface public void hush() { runOnUiThread(() -> { ttsNext = null; if (ttsReady) tts.stop(); }); }

        @JavascriptInterface public void save(String name, String text) {
            runOnUiThread(() -> {
                saveText = text;
                try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("text/plain").putExtra(Intent.EXTRA_TITLE, name), SAVE); }
                catch (ActivityNotFoundException e) { saveText = null; toast("This phone cannot save files."); }
            });
        }

        // Dịch trực tiếp qua camera (web/live.js); câu trả lời về qua nativeReply.
        @JavascriptInterface public void ocr(int id, String jpeg, String script) { sight.ocr(id, jpeg, script); }

        @JavascriptInterface public void translate(int id, String list, String from, String to, String before) { sight.translate(id, list, from, to, before); }

        @JavascriptInterface public void packs(int id) { sight.packs(id); }

        @JavascriptInterface public void pack(int id, String lang) { sight.pack(id, lang); }

        /** Tìm ứng dụng đã cài theo tên hiện trên màn hình; trả về {"name","id"} hoặc chuỗi rỗng. */
        @JavascriptInterface public String find(String name) {
            String want = plain(name);
            if (want.isEmpty()) return "";
            PackageManager pm = getPackageManager();
            ResolveInfo near = null;
            for (ResolveInfo r : pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)) {
                String l = plain(r.loadLabel(pm));
                if (l.equals(want)) { near = r; break; }
                if (near == null && want.length() > 2 && (" " + l + " ").contains(" " + want + " ")) near = r;
            }
            if (near == null) return "";
            try { return new JSONObject().put("name", near.loadLabel(pm).toString()).put("id", near.activityInfo.packageName).toString(); } catch (org.json.JSONException e) { return ""; }
        }
    }
}
