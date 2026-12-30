import AVFoundation
import UIKit

/// Nghe liên tục: thu tiếng, gửi Google, phát bản dịch. Làm ngoài trang web vì iOS ngừng trang khi khóa máy.
/// Mọi trạng thái nằm trên một hàng đợi `q`; `tell` luôn được gọi trên luồng chính.
final class Ear: NSObject, URLSessionWebSocketDelegate {
    private struct Order: Decodable { let url: String, setups: [String], read: Bool, lock: Bool }

    var tell: ([[Any]]) -> Void = { _ in }
    private(set) var on = false // chỉ đọc và ghi trên luồng chính

    private let q = DispatchQueue(label: "ear")
    private var order: Order?
    private var reading = true
    private var run = 0, setup = 0, tries = 0
    private var ws: URLSessionWebSocketTask?
    private var ready = false
    private var wait: [String] = []
    private var heardAt = Date()
    private var engine: AVAudioEngine?, player: AVAudioPlayerNode?
    private var toGoogle: AVAudioConverter?
    private let speech = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: 24000, channels: 1, interleaved: false)!
    private let wire = AVAudioFormat(commonFormat: .pcmFormatInt16, sampleRate: 16000, channels: 1, interleaved: true)!
    private var chunk = Data()
    private var levelAt = Date.distantPast, soundAt = Date()
    private var cutAt: Date?
    private var timer: DispatchSourceTimer?
    private var held: [[Any]] = [], asleep = false // chữ đến khi trang đang ngủ
    private lazy var net: URLSession = {
        let c = URLSessionConfiguration.default
        c.waitsForConnectivity = false
        c.timeoutIntervalForRequest = 60
        let o = OperationQueue()
        o.underlyingQueue = q
        o.maxConcurrentOperationCount = 1
        return URLSession(configuration: c, delegate: self, delegateQueue: o)
    }()

    override init() {
        super.init()
        let n = NotificationCenter.default
        n.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in self?.q.async { self?.sleep() } }
        n.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in self?.q.async { self?.wake() } }
        n.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] m in
            let began = (m.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt) == AVAudioSession.InterruptionType.began.rawValue
            self?.q.async { began ? self?.cut() : self?.heal() }
        }
        n.addObserver(forName: .AVAudioEngineConfigurationChange, object: nil, queue: .main) { [weak self] m in // cắm, rút tai nghe
            let e = m.object as? AVAudioEngine
            self?.q.async { if let self, self.order != nil, e === self.engine { self.cut(); self.heal() } }
        }
        n.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification, object: nil, queue: .main) { [weak self] _ in self?.q.async { if self?.order != nil { self?.cut(); self?.heal() } } }
    }

    // ---------- bật, tắt ----------

    func start(_ json: String) {
        guard let o = try? JSONDecoder().decode(Order.self, from: Data(json.utf8)), !o.setups.isEmpty, URL(string: o.url) != nil else { return tell([["end", ["why": "audio"], 0]]) }
        on = true
        AVAudioSession.sharedInstance().requestRecordPermission { ok in
            self.q.async {
                self.finish()
                self.run += 1
                self.order = o
                self.reading = o.read
                self.setup = 0
                self.tries = 0
                self.wait = []
                self.heardAt = Date()
                self.soundAt = Date()
                self.cutAt = nil
                guard ok else { return self.end(["why": "mic"]) }
                do { try self.listen() } catch { return self.end(["why": "audio", "reason": "\(error)"]) }
                self.connect()
                let t = DispatchSource.makeTimerSource(queue: self.q)
                t.schedule(deadline: .now() + 2, repeating: 2)
                t.setEventHandler { [weak self] in self?.tick() }
                t.resume()
                self.timer = t
            }
        }
    }

    func stop() { on = false; q.async { self.finish() } }

    func read(_ yes: Bool) { q.async { self.reading = yes; if !yes, let p = self.player { p.stop(); p.play() } } }

    private func finish() {
        guard order != nil else { return }
        order = nil
        run += 1
        timer?.cancel()
        timer = nil
        ws?.cancel(with: .normalClosure, reason: nil)
        ws = nil
        silence()
        held = []
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    private func end(_ why: [String: Any]) {
        let h = held
        finish()
        let last: [Any] = ["end", why, now]
        if asleep { held = h + [last] } else { DispatchQueue.main.async { self.on = false; self.tell(h + [last]) } }
    }

    // ---------- tin cho trang ----------

    private var now: Double { (Date().timeIntervalSince1970 * 1000).rounded() }

    private func say(_ k: String, _ v: Any = 0) {
        if asleep { if k != "level", held.count < 20000 { held.append([k, v, now]) }; return }
        let m: [Any] = [k, v, now]
        DispatchQueue.main.async { self.tell([m]) }
    }

    private func sleep() {
        if let o = order, !o.lock { finish(); return } // người dùng không cho nghe khi khóa máy; trang tự báo
        if order != nil { asleep = true }
    }

    private func wake() {
        asleep = false
        let h = held
        held = []
        let over = h.last?.first as? String == "end"
        if !h.isEmpty { DispatchQueue.main.async { if over { self.on = false }; self.tell(h) } }
        if order != nil, cutAt != nil { heal() }
    }

    // ---------- tiếng ----------

    private func listen() throws {
        silence()
        let s = AVAudioSession.sharedInstance()
        try s.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .allowBluetooth, .allowBluetoothA2DP])
        try s.setActive(true)
        let e = AVAudioEngine(), p = AVAudioPlayerNode()
        #if !targetEnvironment(simulator)
        try? e.inputNode.setVoiceProcessingEnabled(true) // khử tiếng loa của chính máy lọt vào micro
        if #available(iOS 17, *) { e.inputNode.voiceProcessingOtherAudioDuckingConfiguration = .init(enableAdvancedDucking: false, duckingLevel: .min) }
        #endif
        e.attach(p)
        e.connect(p, to: e.mainMixerNode, format: speech)
        let f = e.inputNode.outputFormat(forBus: 0)
        guard f.sampleRate > 0, f.channelCount > 0, let mono = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: f.sampleRate, channels: 1, interleaved: false), let c = AVAudioConverter(from: mono, to: wire) else { throw NSError(domain: "no microphone", code: 1) }
        toGoogle = c
        let my = run
        e.inputNode.installTap(onBus: 0, bufferSize: 2048, format: f) { [weak self] b, _ in
            guard let from = b.floatChannelData?[0], let m = AVAudioPCMBuffer(pcmFormat: mono, frameCapacity: b.frameLength), let to = m.floatChannelData?[0] else { return }
            let step = b.stride // khử vọng có thể trả nhiều kênh: chỉ lấy kênh đầu
            for i in 0..<Int(b.frameLength) { to[i] = from[i * step] }
            m.frameLength = b.frameLength
            self?.q.async { if let self, self.run == my, self.engine === e { self.heard(m) } }
        }
        engine = e
        player = p
        e.prepare()
        try e.start()
        p.play()
    }

    private func silence() {
        engine?.inputNode.removeTap(onBus: 0)
        player?.stop()
        engine?.stop()
        engine = nil
        player = nil
        toGoogle = nil
        chunk = Data()
    }

    private func heard(_ b: AVAudioPCMBuffer) {
        guard let c = toGoogle, b.frameLength > 0, let out = AVAudioPCMBuffer(pcmFormat: wire, frameCapacity: AVAudioFrameCount(Double(b.frameLength) * 16000 / b.format.sampleRate) + 64) else { return }
        soundAt = Date()
        var given = false
        c.convert(to: out, error: nil) { _, s in
            if given { s.pointee = .noDataNow; return nil }
            given = true
            s.pointee = .haveData
            return b
        }
        guard out.frameLength > 0, let p = out.int16ChannelData?[0] else { return }
        chunk.append(Data(bytes: p, count: Int(out.frameLength) * 2))
        if Date().timeIntervalSince(levelAt) > 0.045, !asleep {
            levelAt = Date()
            var sum = 0.0
            for i in 0..<Int(out.frameLength) { let v = Double(p[i]) / 32768; sum += v * v }
            say("level", (sum / Double(out.frameLength)).squareRoot())
        }
        if chunk.count >= 2560 { // 80 ms
            send("{\"realtimeInput\":{\"audio\":{\"data\":\"\(chunk.base64EncodedString())\",\"mimeType\":\"audio/pcm;rate=16000\"}}}")
            chunk = Data()
        }
    }

    private func play(_ d: Data) {
        guard reading, let p = player, let e = engine, e.isRunning else { return }
        let n = d.count / 2
        guard n > 0, let b = AVAudioPCMBuffer(pcmFormat: speech, frameCapacity: AVAudioFrameCount(n)), let to = b.floatChannelData?[0] else { return }
        d.withUnsafeBytes { r in for i in 0..<n { to[i] = Float(Int16(littleEndian: r.loadUnaligned(fromByteOffset: i * 2, as: Int16.self))) / 32768 } }
        b.frameLength = AVAudioFrameCount(n)
        p.scheduleBuffer(b)
        if !p.isPlaying { p.play() }
    }

    /// Cuộc gọi hoặc ứng dụng khác lấy mất micro.
    private func cut() { if order != nil { if cutAt == nil { cutAt = soundAt }; silence() } }

    private func heal() {
        guard order != nil, engine == nil else { return }
        guard (try? listen()) != nil else { silence(); return } // chưa được: tick thử lại
        if let c = cutAt { let ms = Date().timeIntervalSince(c) * 1000; if ms > 3000 { say("cut", ms.rounded()) } }
        cutAt = nil
        soundAt = Date()
    }

    private func tick() {
        guard order != nil else { return }
        if engine == nil { heal() } else if Date().timeIntervalSince(soundAt) > 4 { cut(); heal() } // micro mở nhưng tiếng ngừng về
        if Date().timeIntervalSince(heardAt) > 600 { end(["why": "idle"]) }
    }

    // ---------- Google ----------

    private func connect() {
        guard let o = order, let u = URL(string: o.url) else { return }
        ready = false
        let t = net.webSocketTask(with: u)
        t.maximumMessageSize = 16 << 20
        ws = t
        t.resume()
        t.send(.string(o.setups[min(setup, o.setups.count - 1)])) { _ in }
        receive(t)
        q.asyncAfter(deadline: .now() + 15) { [weak self] in if let self, t === self.ws, !self.ready { self.lost(t, 0, "timeout") } }
    }

    private func send(_ s: String) {
        if ready, let t = ws { t.send(.string(s)) { _ in } } else { wait.append(s); if wait.count > 200 { wait.removeFirst() } } // giữ khoảng 16 giây tiếng khi đang nối lại
    }

    private func receive(_ t: URLSessionWebSocketTask) {
        t.receive { [weak self] r in
            self?.q.async {
                guard let self, t === self.ws else { return }
                switch r {
                case .failure: self.q.asyncAfter(deadline: .now() + 0.3) { self.lost(t, t.closeCode.rawValue > 0 ? t.closeCode.rawValue : 1006, t.closeReason.flatMap { String(data: $0, encoding: .utf8) } ?? "") }
                case .success(let m):
                    var d = Data()
                    if case .data(let x) = m { d = x } else if case .string(let x) = m { d = Data(x.utf8) }
                    if let j = try? JSONSerialization.jsonObject(with: d) as? [String: Any] { self.take(j) }
                    if t === self.ws { self.receive(t) }
                }
            }
        }
    }

    func urlSession(_ s: URLSession, webSocketTask t: URLSessionWebSocketTask, didCloseWith c: URLSessionWebSocketTask.CloseCode, reason: Data?) {
        lost(t, c.rawValue, reason.flatMap { String(data: $0, encoding: .utf8) } ?? "")
    }

    private func take(_ m: [String: Any]) {
        if m["setupComplete"] != nil {
            ready = true
            say("ready")
            let w = wait
            wait = []
            for x in w { send(x) }
        }
        if m["goAway"] != nil { ws?.cancel(with: .normalClosure, reason: nil); connect(); return } // Google sắp đóng phiên: mở phiên mới ngay
        guard let c = m["serverContent"] as? [String: Any] else { return }
        if let t = (c["inputTranscription"] as? [String: Any])?["text"] as? String, !t.isEmpty { heardAt = Date(); say("in", t) }
        for p in (c["modelTurn"] as? [String: Any])?["parts"] as? [[String: Any]] ?? [] {
            if let s = (p["inlineData"] as? [String: Any])?["data"] as? String, let d = Data(base64Encoded: s) { play(d) }
        }
        if let t = (c["outputTranscription"] as? [String: Any])?["text"] as? String, !t.isEmpty { tries = 0; heardAt = Date(); say("out", t) }
    }

    private func lost(_ t: URLSessionWebSocketTask, _ code: Int, _ reason: String) {
        guard t === ws, let o = order else { return }
        let was = ready
        ws = nil
        ready = false
        t.cancel()
        func has(_ p: String) -> Bool { reason.range(of: p, options: [.regularExpression, .caseInsensitive]) != nil }
        if !was, code == 1007, setup + 1 < o.setups.count, has("transcription|unknown name") { setup += 1; connect(); return }
        if (!was && code != 1006 && reason != "timeout") || has("api key|quota|exhausted|billing") || (!asleep && tries >= 3) { return end(["why": "net", "code": code, "reason": reason]) }
        tries += 1
        say("retry")
        let my = run
        q.asyncAfter(deadline: .now() + min(5, 0.6 * Double(tries))) { [weak self] in if let self, self.run == my, self.order != nil, self.ws == nil { self.connect() } }
    }
}
