import UIKit
import MLKitCommon
import MLKitLanguageID
import MLKitTextRecognition
import MLKitTextRecognitionChinese
import MLKitTextRecognitionCommon
import MLKitTextRecognitionJapanese
import MLKitTextRecognitionKorean
import MLKitTranslate
import MLKitVision

/// Đọc chữ trong khung hình và dịch ngay trên máy (Google ML Kit), giống Sight.java của bản Android.
final class Sight {
    typealias Reply = ([String: Any]) -> Void
    private var readers: [String: TextRecognizer] = [:]
    private var translators: [(key: String, t: Translator)] = []
    private var fetching: [String: Translator] = [:]
    private let work = DispatchQueue(label: "sight")

    private func fail(_ e: Error?, _ r: @escaping Reply) { DispatchQueue.main.async { r(["error": e.map { "\($0.localizedDescription)" } ?? "failed"]) } }

    // ---------- đọc chữ ----------

    private func reader(_ s: String) -> TextRecognizer {
        if let r = readers[s] { return r }
        let r: TextRecognizer
        switch s {
        case "chinese": r = TextRecognizer.textRecognizer(options: ChineseTextRecognizerOptions())
        case "japanese": r = TextRecognizer.textRecognizer(options: JapaneseTextRecognizerOptions())
        case "korean": r = TextRecognizer.textRecognizer(options: KoreanTextRecognizerOptions())
        default: r = TextRecognizer.textRecognizer(options: TextRecognizerOptions())
        }
        readers[s] = r
        return r
    }

    func ocr(_ jpeg: String, _ script: String, _ done: @escaping Reply) {
        work.async {
            guard let d = Data(base64Encoded: jpeg), let im = UIImage(data: d) else { return self.fail(nil, done) }
            do {
                let v = VisionImage(image: im)
                v.orientation = .up
                let t = try self.reader(script).results(in: v)
                var blocks: [[[String: Any]]] = [], sum = 0.0, n = 0.0
                for b in t.blocks {
                    var lines: [[String: Any]] = []
                    for l in b.lines where l.cornerPoints.count == 4 {
                        // iOS không cho độ tin cậy của từng dòng: tính theo tỉ lệ chữ cái, để biết khi nào nên thử hệ chữ khác
                        let all = l.text.unicodeScalars.filter { !$0.properties.isWhitespace }.count, good = l.text.unicodeScalars.filter { CharacterSet.alphanumerics.contains($0) }.count
                        sum += Double(good) / Double(max(1, all))
                        n += 1
                        lines.append(["t": l.text, "q": l.cornerPoints.flatMap { [Double($0.cgPointValue.x), Double($0.cgPointValue.y)] }])
                    }
                    if !lines.isEmpty { blocks.append(lines) }
                }
                var r: [String: Any] = ["blocks": blocks]
                if n > 0 { r["sure"] = sum / n }
                DispatchQueue.main.async { done(r) }
            } catch { self.fail(error, done) }
        }
    }

    // ---------- dịch ----------

    private var have: Set<String> { Set(ModelManager.modelManager().downloadedTranslateModels.map { $0.language.rawValue }).union(["en"]) } // tiếng Anh nằm sẵn trong bộ dịch

    func packs(_ done: @escaping Reply) { done(["have": Array(have)]) }

    /// Tải ngay trong ứng dụng; nếu hỏng thì thử lại bằng cách tải nền của iOS.
    func pack(_ lang: String, _ done: @escaping Reply) { pack(lang, false, "", done) }

    private func pack(_ lang: String, _ background: Bool, _ first: String, _ done: @escaping Reply) {
        let t = Translator.translator(options: TranslatorOptions(sourceLanguage: .english, targetLanguage: TranslateLanguage(rawValue: lang)))
        fetching[lang] = t
        t.downloadModelIfNeeded(with: ModelDownloadConditions(allowsCellularAccess: true, allowsBackgroundDownloading: background)) { e in
            DispatchQueue.main.async {
                self.fetching[lang] = nil
                guard let e = e as NSError? else { return done(["have": Array(self.have)]) }
                let why = "\(e.domain) \(e.code) \(e.localizedDescription) \(e.userInfo[NSUnderlyingErrorKey].map { "\($0)" } ?? "")"
                if background { return done(["error": first + " | " + why]) }
                self.pack(lang, true, why, done)
            }
        }
    }

    private lazy var who = LanguageIdentification.languageIdentification()

    private func guess(_ text: String) async -> [(String, Float)] {
        await withCheckedContinuation { c in
            who.identifyPossibleLanguages(for: text) { l, _ in
                c.resume(returning: (l ?? []).compactMap { x in
                    if x.languageTag == "und" || x.languageTag.hasSuffix("-Latn") { return nil }
                    let tag = ["iw": "he", "fil": "tl", "nb": "no", "in": "id"][x.languageTag] ?? String(x.languageTag.prefix { $0 != "-" })
                    return TranslateLanguage.allLanguages().contains(TranslateLanguage(rawValue: tag)) ? (tag, x.confidence) : nil
                })
            }
        }
    }

    @MainActor private func translator(_ from: String, _ to: String) -> Translator {
        let k = from + ">" + to
        if let i = translators.firstIndex(where: { $0.key == k }) { let x = translators.remove(at: i); translators.append(x); return x.t }
        let t = Translator.translator(options: TranslatorOptions(sourceLanguage: TranslateLanguage(rawValue: from), targetLanguage: TranslateLanguage(rawValue: to)))
        translators.append((k, t))
        if translators.count > 3 { translators.removeFirst() }
        return t
    }

    func translate(_ list: String, _ from: String, _ to: String, _ before: String, _ done: @escaping Reply) {
        guard let texts = try? JSONDecoder().decode([String].self, from: Data(list.utf8)) else { return fail(nil, done) }
        Task { @MainActor in
            let packs = have
            var need = Set<String>(), out: [Any] = []
            var all: String? = from.isEmpty ? nil : from, maybe = from
            if all == nil {
                let g = await guess(texts.joined(separator: "\n"))
                all = g.first { $0.1 >= 0.5 }?.0 ?? (before.isEmpty ? nil : before)
                maybe = all ?? g.first { $0.1 >= 0.15 }?.0 ?? "en" // chỉ vài từ thì đoán tạm, nhưng không vì thế mà đòi tải gói
            }
            for t in texts {
                var f = maybe
                if from.isEmpty, t.count > 24, let own = await guess(t).first(where: { $0.1 >= 0.85 }) { f = own.0 } // bảng ghi hai thứ tiếng
                if f == to { out.append(t); continue }
                let lack = [f, to].filter { !packs.contains($0) }
                for c in lack where all != nil || c == to { need.insert(c) }
                if !lack.isEmpty { out.append(NSNull()); continue }
                let tr = translator(f, to)
                let v: String? = await withCheckedContinuation { c in tr.translate(t) { r, _ in c.resume(returning: r) } }
                out.append(v ?? NSNull())
            }
            done(["out": out, "need": Array(need), "lang": all ?? ""])
        }
    }
}
