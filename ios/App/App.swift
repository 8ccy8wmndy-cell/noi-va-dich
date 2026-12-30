import AVFoundation
import UIKit
import WebKit

@main final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ app: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let w = UIWindow(frame: UIScreen.main.bounds)
        w.rootViewController = MainController()
        w.makeKeyAndVisible()
        window = w
        return true
    }
}

/// Đưa các tệp trong gói ứng dụng cho trang, dưới một địa chỉ riêng cố định để khóa và cài đặt được giữ lại giữa các lần mở.
final class Files: NSObject, WKURLSchemeHandler {
    static let scheme = "talk", home = URL(string: "talk://localhost/index.html")!
    private let types = ["html": "text/html", "js": "text/javascript", "json": "application/json", "png": "image/png"]

    func webView(_ v: WKWebView, start task: WKURLSchemeTask) {
        guard let u = task.request.url else { return }
        let name = u.path.isEmpty || u.path == "/" ? "index.html" : String(u.path.dropFirst())
        let root = Bundle.main.bundleURL.appendingPathComponent("www")
        guard !name.contains(".."), let type = types[(name as NSString).pathExtension], let d = try? Data(contentsOf: root.appendingPathComponent(name)) else {
            task.didReceive(HTTPURLResponse(url: u, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: nil)!)
            task.didFinish()
            return
        }
        task.didReceive(HTTPURLResponse(url: u, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": type.hasPrefix("image") ? type : type + "; charset=utf-8", "Content-Length": String(d.count), "Cache-Control": "no-cache"])!)
        task.didReceive(d)
        task.didFinish()
    }

    func webView(_ v: WKWebView, stop task: WKURLSchemeTask) {}
}

/// WKUserContentController giữ chặt đối tượng nhận tin; lớp này để tránh giữ vòng.
private final class Weak: NSObject, WKScriptMessageHandlerWithReply {
    weak var to: MainController?
    init(_ to: MainController) { self.to = to }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage, replyHandler r: @escaping (Any?, String?) -> Void) {
        guard let to, let a = m.body as? [Any], let k = a.first as? String, m.frameInfo.isMainFrame, m.frameInfo.securityOrigin.protocol == Files.scheme else { return r(nil, "refused") }
        to.call(k, Array(a.dropFirst()), r)
    }
}

final class MainController: UIViewController, WKNavigationDelegate, WKUIDelegate, AVSpeechSynthesizerDelegate {
    private var web: WKWebView!
    private let sight = Sight(), ear = Ear(), voice = AVSpeechSynthesizer()
    private var said: [ObjectIdentifier: Int] = [:]
    private var black = false { didSet { paint(); setNeedsStatusBarAppearanceUpdate() } }
    private var crashes = 0, crashAt = Date.distantPast

    override var preferredStatusBarStyle: UIStatusBarStyle { black ? .lightContent : .default }

    private func paint() { view.backgroundColor = black ? .black : UIColor(named: "Paper") }

    override func viewDidLoad() {
        super.viewDidLoad()
        paint()
        voice.delegate = self
        ear.tell = { [weak self] list in self?.js("window.nativeEar&&nativeEar", list) }
        let c = WKWebViewConfiguration()
        c.setURLSchemeHandler(Files(), forURLScheme: Files.scheme)
        c.allowsInlineMediaPlayback = true
        c.mediaTypesRequiringUserActionForPlayback = []
        c.userContentController.addScriptMessageHandler(Weak(self), contentWorld: .page, name: "app")
        #if DEBUG
        Probe.install(c)
        #endif
        web = WKWebView(frame: .zero, configuration: c)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.bounces = false
        web.allowsLinkPreview = false
        #if DEBUG
        web.isInspectable = true
        #endif
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        let g = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([web.topAnchor.constraint(equalTo: g.topAnchor), web.bottomAnchor.constraint(equalTo: g.bottomAnchor), web.leadingAnchor.constraint(equalTo: g.leadingAnchor), web.trailingAnchor.constraint(equalTo: g.trailingAnchor)])
        web.load(URLRequest(url: Files.home))
    }

    /// Gọi một hàm của trang với các giá trị JSON.
    private func js(_ f: String, _ args: Any...) {
        guard let d = try? JSONSerialization.data(withJSONObject: args), let s = String(data: d, encoding: .utf8) else { return }
        web.evaluateJavaScript("void(\(f)(...\(s)))")
    }

    private func notice(_ t: String) { js("notice", t) }

    // ---------- lời gọi từ trang (web/shim-ios.js) ----------

    fileprivate func call(_ k: String, _ a: [Any], _ r: @escaping (Any?, String?) -> Void) {
        func s(_ i: Int) -> String { i < a.count ? a[i] as? String ?? "" : "" }
        func n(_ i: Int) -> Int { i < a.count ? (a[i] as? NSNumber)?.intValue ?? 0 : 0 }
        func b(_ i: Int) -> Bool { i < a.count ? (a[i] as? NSNumber)?.boolValue ?? false : false }
        let id = n(0), back: ([String: Any]) -> Void = { [weak self] v in self?.js("window.nativeReply&&nativeReply", id, v) }
        switch k {
        case "paste": return r(UIPasteboard.general.string ?? "", nil)
        case "copy":
            let key = s(0).range(of: #"^(AIza|AQ\.)\S+$"#, options: .regularExpression) != nil // khóa: đừng để lại lâu, đừng gửi sang máy khác
            UIPasteboard.general.setItems([["public.utf8-plain-text": s(0)]], options: key ? [.localOnly: true, .expirationDate: Date().addingTimeInterval(600)] : [:])
            return r(true, nil)
        case "share": give([s(0)])
        case "save":
            let name = s(0).replacingOccurrences(of: "/", with: "-"), f = FileManager.default.temporaryDirectory.appendingPathComponent(name.isEmpty ? "text.txt" : name)
            do { try s(1).write(to: f, atomically: true, encoding: .utf8); give([f]) } catch { notice("The file could not be saved.") }
        case "awake": UIApplication.shared.isIdleTimerDisabled = b(0)
        case "black": black = b(0)
        case "speak": speak(id, s(1), s(2))
        case "hush": said = [:]; voice.stopSpeaking(at: .immediate)
        case "ocr": sight.ocr(s(1), s(2), back)
        case "translate": sight.translate(s(1), s(2), s(3), s(4), back)
        case "packs": sight.packs(back)
        case "pack": sight.pack(s(1), back)
        case "ear": s(0).isEmpty ? ear.stop() : ear.start(s(0))
        case "earRead": ear.read(b(0))
        default: return r(nil, "unknown")
        }
        r(nil, nil)
    }

    private func give(_ items: [Any]) {
        let v = UIActivityViewController(activityItems: items, applicationActivities: nil)
        v.popoverPresentationController?.sourceView = view
        v.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: 60, width: 1, height: 1)
        present(v, animated: true)
    }

    // ---------- đọc to ----------

    private func speak(_ id: Int, _ text: String, _ lang: String) {
        guard let v = AVSpeechSynthesisVoice(language: lang) ?? AVSpeechSynthesisVoice.speechVoices().first(where: { $0.language.hasPrefix(lang.prefix(2)) }) else { return js("nativeVoice", id, "none") }
        said = [:]
        voice.stopSpeaking(at: .immediate)
        if !ear.on { try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio); try? AVAudioSession.sharedInstance().setActive(true) }
        let u = AVSpeechUtterance(string: text)
        u.voice = v
        said[ObjectIdentifier(u)] = id
        voice.speak(u)
    }

    func speechSynthesizer(_ s: AVSpeechSynthesizer, didFinish u: AVSpeechUtterance) {
        let k = ObjectIdentifier(u)
        DispatchQueue.main.async { if let id = self.said.removeValue(forKey: k) { self.js("nativeVoice", id, "done") } }
    }

    // ---------- trang ----------

    func webView(_ v: WKWebView, decidePolicyFor n: WKNavigationAction, decisionHandler d: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let u = n.request.url else { return d(.cancel) }
        if u.scheme == Files.scheme { return d(.allow) }
        d(.cancel)
        if n.navigationType == .linkActivated { open(u) } // chỉ mở khi người dùng tự nhấn
    }

    func webView(_ v: WKWebView, createWebViewWith c: WKWebViewConfiguration, for n: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if n.navigationType == .linkActivated, let u = n.request.url { open(u) }
        return nil
    }

    private func open(_ u: URL) {
        if ["file", "javascript", "data", "about", "blob"].contains(u.scheme?.lowercased() ?? "file") { return }
        UIApplication.shared.open(u) { ok in if !ok { self.notice("This could not be opened. The app may not be installed on this iPhone.") } }
    }

    func webView(_ v: WKWebView, requestMediaCapturePermissionFor o: WKSecurityOrigin, initiatedByFrame f: WKFrameInfo, type: WKMediaCaptureType, decisionHandler d: @escaping (WKPermissionDecision) -> Void) {
        d(o.protocol == Files.scheme && f.isMainFrame ? .grant : .deny) // iOS vẫn tự hỏi quyền lần đầu
    }

    func webViewWebContentProcessDidTerminate(_ v: WKWebView) {
        ear.stop()
        black = false
        crashes = Date().timeIntervalSince(crashAt) < 120 ? crashes + 1 : 1
        crashAt = Date()
        if crashes < 4 { v.load(URLRequest(url: Files.home)) } // đừng dựng lại mãi
    }
}
