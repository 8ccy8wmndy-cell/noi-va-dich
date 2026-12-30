#if DEBUG
import WebKit

/// Chỉ có trong bản thử trên máy giả lập: chạy kịch bản ios/test/probe.js trong trang và ghi kết quả ra tệp.
final class Probe: NSObject, WKScriptMessageHandler {
    static func install(_ c: WKWebViewConfiguration) {
        guard let f = ProcessInfo.processInfo.environment["TT_PROBE"], let s = try? String(contentsOfFile: f, encoding: .utf8) else { return }
        c.userContentController.add(Probe(), name: "probe")
        c.userContentController.addUserScript(WKUserScript(source: s, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let f = ProcessInfo.processInfo.environment["TT_PROBE_OUT"] else { return }
        let line = Data("\(m.body)\n".utf8)
        if let h = FileHandle(forWritingAtPath: f) { h.seekToEndOfFile(); h.write(line); try? h.close() } else { try? line.write(to: URL(fileURLWithPath: f)) }
    }
}
#endif
