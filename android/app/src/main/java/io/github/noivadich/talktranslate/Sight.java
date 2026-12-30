package io.github.noivadich.talktranslate;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Point;
import android.util.Base64;

import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.common.model.DownloadConditions;
import com.google.mlkit.common.model.RemoteModelManager;
import com.google.mlkit.nl.languageid.IdentifiedLanguage;
import com.google.mlkit.nl.languageid.LanguageIdentification;
import com.google.mlkit.nl.languageid.LanguageIdentifier;
import com.google.mlkit.nl.translate.TranslateLanguage;
import com.google.mlkit.nl.translate.TranslateRemoteModel;
import com.google.mlkit.nl.translate.Translation;
import com.google.mlkit.nl.translate.Translator;
import com.google.mlkit.nl.translate.TranslatorOptions;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions;
import com.google.mlkit.vision.text.japanese.JapaneseTextRecognizerOptions;
import com.google.mlkit.vision.text.korean.KoreanTextRecognizerOptions;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.TimeUnit;

/** Đọc chữ trong khung hình và dịch ngay trên máy (Google ML Kit). Mỗi loại việc một luồng, để tải gói không chặn việc đọc chữ. */
final class Sight {
    interface Reply { void send(int id, JSONObject r); }

    private interface Work { JSONObject run() throws Exception; }

    private final Reply reply;
    private final ExecutorService read = Executors.newSingleThreadExecutor(), talk = Executors.newSingleThreadExecutor(), fetch = Executors.newSingleThreadExecutor();
    private final Map<String, TextRecognizer> readers = new HashMap<>();
    private final Map<String, Translator> translators = new LinkedHashMap<>();
    private LanguageIdentifier who;
    private volatile Set<String> have;

    Sight(Reply reply) { this.reply = reply; }

    private void on(ExecutorService e, int id, Work w) {
        try {
            e.execute(() -> {
                JSONObject r;
                try { r = w.run(); } catch (InterruptedException x) { return; } catch (Exception | LinkageError | OutOfMemoryError x) {
                    r = new JSONObject();
                    Throwable c = x.getCause() == null ? x : x.getCause();
                    try { r.put("error", c.getClass().getSimpleName() + " " + c.getMessage()); } catch (JSONException ignored) { }
                }
                reply.send(id, r);
            });
        } catch (RejectedExecutionException ignored) { } // đang đóng ứng dụng
    }

    // ---------- đọc chữ ----------

    private TextRecognizer reader(String script) {
        TextRecognizer r = readers.get(script);
        if (r != null) return r;
        switch (script) {
            case "chinese": r = TextRecognition.getClient(new ChineseTextRecognizerOptions.Builder().build()); break;
            case "japanese": r = TextRecognition.getClient(new JapaneseTextRecognizerOptions.Builder().build()); break;
            case "korean": r = TextRecognition.getClient(new KoreanTextRecognizerOptions.Builder().build()); break;
            default: r = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        }
        readers.put(script, r);
        return r;
    }

    void ocr(int id, String jpeg, String script) {
        on(read, id, () -> {
            byte[] b = Base64.decode(jpeg, Base64.DEFAULT);
            Bitmap bmp = BitmapFactory.decodeByteArray(b, 0, b.length);
            if (bmp == null) throw new IllegalArgumentException("picture");
            Text t = Tasks.await(reader(script).process(InputImage.fromBitmap(bmp, 0)), 7, TimeUnit.SECONDS);
            JSONArray blocks = new JSONArray();
            double sum = 0;
            int n = 0;
            for (Text.TextBlock k : t.getTextBlocks()) {
                JSONArray lines = new JSONArray();
                for (Text.Line l : k.getLines()) {
                    Point[] p = l.getCornerPoints();
                    if (p == null || p.length != 4) continue;
                    sum += l.getConfidence();
                    n++;
                    if (l.getConfidence() < .3f) continue; // vân gỗ, hoa văn bị đọc nhầm thành chữ
                    JSONArray q = new JSONArray();
                    for (Point c : p) q.put(c.x).put(c.y);
                    lines.put(new JSONObject().put("t", l.getText()).put("q", q));
                }
                if (lines.length() > 0) blocks.put(lines);
            }
            JSONObject r = new JSONObject().put("blocks", blocks);
            if (n > 0) r.put("sure", sum / n);
            return r;
        });
    }

    // ---------- dịch ----------

    private Set<String> packsNow() throws Exception {
        Set<String> s = new TreeSet<>();
        for (TranslateRemoteModel m : Tasks.await(RemoteModelManager.getInstance().getDownloadedModels(TranslateRemoteModel.class), 7, TimeUnit.SECONDS)) s.add(m.getLanguage());
        s.add(TranslateLanguage.ENGLISH); // nằm sẵn trong bộ dịch
        have = s;
        return s;
    }

    void packs(int id) { on(fetch, id, () -> new JSONObject().put("have", new JSONArray(packsNow()))); }

    void pack(int id, String lang) {
        on(fetch, id, () -> {
            Tasks.await(RemoteModelManager.getInstance().download(new TranslateRemoteModel.Builder(lang).build(), new DownloadConditions.Builder().build()), 10, TimeUnit.MINUTES);
            return new JSONObject().put("have", new JSONArray(packsNow()));
        });
    }

    /** Ngôn ngữ của một câu, chỉ khi đủ chắc; không thì null. */
    private String guess(String text, float min) throws Exception {
        if (who == null) who = LanguageIdentification.getClient();
        for (IdentifiedLanguage l : Tasks.await(who.identifyPossibleLanguages(text), 5, TimeUnit.SECONDS)) {
            String c = l.getLanguageTag();
            if (l.getConfidence() < min || c.endsWith("-Latn") || "und".equals(c)) continue;
            return TranslateLanguage.fromLanguageTag(c);
        }
        return null;
    }

    private Translator translator(String from, String to) throws Exception {
        String k = from + ">" + to;
        Translator t = translators.remove(k);
        if (t == null) {
            t = Translation.getClient(new TranslatorOptions.Builder().setSourceLanguage(from).setTargetLanguage(to).build());
            try { Tasks.await(t.downloadModelIfNeeded(), 6, TimeUnit.SECONDS); } catch (Exception e) { t.close(); throw e; }
        }
        translators.put(k, t); // mới dùng thì về cuối
        if (translators.size() > 3) { String old = translators.keySet().iterator().next(); translators.remove(old).close(); }
        return t;
    }

    void translate(int id, String list, String from, String to, String before) {
        on(talk, id, () -> {
            JSONArray in = new JSONArray(list), out = new JSONArray();
            Set<String> packs = have == null ? packsNow() : have, need = new TreeSet<>();
            StringBuilder b = new StringBuilder();
            for (int i = 0; i < in.length(); i++) b.append(in.getString(i)).append('\n');
            String all = from.isEmpty() ? guess(b.toString(), .5f) : from;
            if (all == null && !before.isEmpty()) all = before;
            // Chỉ có một hai từ thì khó biết tiếng gì: đoán tạm, nhưng không vì thế mà đòi tải gói.
            String maybe = all != null ? all : guess(b.toString(), .15f);
            if (maybe == null) maybe = TranslateLanguage.ENGLISH;
            for (int i = 0; i < in.length(); i++) {
                String t = in.getString(i), f = maybe;
                if (from.isEmpty() && t.length() > 24) { String own = guess(t, .85f); if (own != null) f = own; } // bảng ghi hai thứ tiếng
                if (f.equals(to)) { out.put(t); continue; }
                boolean ok = true;
                for (String c : new String[]{f, to}) if (!packs.contains(c)) { ok = false; if (all != null || c.equals(to)) need.add(c); }
                out.put(ok ? Tasks.await(translator(f, to).translate(t), 6, TimeUnit.SECONDS) : JSONObject.NULL);
            }
            return new JSONObject().put("out", out).put("need", new JSONArray(need)).put("lang", all == null ? "" : all);
        });
    }

    void close() {
        read.execute(() -> { for (TextRecognizer r : readers.values()) r.close(); });
        talk.execute(() -> { for (Translator t : translators.values()) t.close(); if (who != null) who.close(); });
        read.shutdown();
        talk.shutdown();
        fetch.shutdownNow();
    }
}
