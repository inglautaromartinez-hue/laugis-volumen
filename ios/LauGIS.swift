import UIKit
import ARKit
import WebKit
import SceneKit
import simd

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = FieldBook()
        self.window = window
        window.makeKeyAndVisible()
        return true
    }
}

final class FieldBook: UIViewController, WKScriptMessageHandler, WKNavigationDelegate {
    private var web: WKWebView!
    override func viewDidLoad() {
        super.viewDidLoad()
        let config = WKWebViewConfiguration()
        for name in ["capture", "exportReport"] {
            config.userContentController.add(self, name: name)
        }
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        view = web
        if let url = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web") {
            web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if url.isFileURL { decisionHandler(.allow); return }
        if action.navigationType == .linkActivated && url.scheme == "https" { UIApplication.shared.open(url) }
        decisionHandler(.cancel)
    }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, web.url?.isFileURL == true, presentedViewController == nil else { return }
        if message.name == "exportReport", let json = message.body as? String {
            let url = FileManager.default.temporaryDirectory.appendingPathComponent("LauGIS-\(UUID().uuidString).json")
            do {
                try json.write(to: url, atomically: true, encoding: .utf8)
                let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
                sheet.popoverPresentationController?.sourceView = view
                sheet.completionWithItemsHandler = { _,_,_,_ in try? FileManager.default.removeItem(at: url) }
                present(sheet, animated: true)
            } catch { notice("No se pudo exportar el informe.") }
        } else if message.name == "capture" {
            guard ARWorldTrackingConfiguration.supportsFrameSemantics(.sceneDepth) else { notice("Este equipo no ofrece profundidad LiDAR compatible."); return }
            let scan = SurveyCapture()
            scan.modalPresentationStyle = .fullScreen
            scan.finished = { [weak self] text in
                self?.web.callAsyncJavaScript("window.acceptNativeScan(xyz)", arguments: ["xyz": text], in: nil, in: .page) { [weak self] result in
                    if case .failure = result { self?.notice("No se pudo transferir la captura. Repetí por sectores.") }
                }
            }
            present(scan, animated: true)
        }
    }
    private func notice(_ message: String) {
        let alert = UIAlertController(title: "LauGIS", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cerrar", style: .default))
        present(alert, animated: true)
    }
}

private struct Voxel: Hashable {
    let x: Int32, y: Int32, z: Int32
    init(_ p: SIMD3<Float>) {
        x = Int32(floor(p.x / 0.035))
        y = Int32(floor(p.y / 0.035))
        z = Int32(floor(p.z / 0.035))
    }
}

final class SurveyCapture: UIViewController, ARSessionDelegate {
    var finished: ((String) -> Void)?
    private let scene = ARSCNView()
    private let status = UILabel()
    private let done = UIButton(type: .system)
    private var timer: Timer?
    private var lastFrame: TimeInterval = -1
    private var points = [Voxel: SIMD3<Float>]()
    private var invalidated = false
    private let limit = 200_000

    override func viewDidLoad() {
        super.viewDidLoad()
        view = scene
        scene.session.delegate = self
        scene.debugOptions = [.showFeaturePoints]
        let cancel = UIButton(type: .system)
        cancel.setTitle("Cancelar", for: .normal)
        cancel.addTarget(self, action: #selector(cancelScan), for: .touchUpInside)
        done.setTitle("Usar escaneo", for: .normal)
        done.addTarget(self, action: #selector(commitScan), for: .touchUpInside)
        done.isEnabled = false
        let actions = UIStackView(arrangedSubviews: [cancel, done])
        actions.distribution = .fillEqually
        status.textColor = .white
        status.numberOfLines = 0
        status.textAlignment = .center
        status.text = "Incluí el piso y la cresta. Caminá despacio."
        let panel = UIStackView(arrangedSubviews: [status, actions])
        panel.axis = .vertical
        panel.backgroundColor = UIColor.black.withAlphaComponent(0.78)
        panel.isLayoutMarginsRelativeArrangement = true
        panel.layoutMargins = UIEdgeInsets(top: 12, left: 12, bottom: 8, right: 12)
        panel.tintColor = .systemMint
        panel.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(panel)
        NSLayoutConstraint.activate([panel.leadingAnchor.constraint(equalTo: view.leadingAnchor), panel.trailingAnchor.constraint(equalTo: view.trailingAnchor), panel.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor)])
    }
    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        let config = ARWorldTrackingConfiguration()
        config.worldAlignment = .gravity
        config.frameSemantics.insert(.sceneDepth)
        scene.session.run(config)
        timer = Timer.scheduledTimer(withTimeInterval: 0.20, repeats: true) { [weak self] _ in self?.sample() }
    }
    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        timer?.invalidate()
        scene.session.pause()
    }
    func sessionWasInterrupted(_ session: ARSession) { stopWith("Sesión interrumpida. Cancelá y repetí el recorrido.") }
    func session(_ session: ARSession, didFailWithError error: Error) { stopWith(error.localizedDescription) }
    private func stopWith(_ text: String) {
        DispatchQueue.main.async { self.invalidated = true; self.timer?.invalidate(); self.done.isEnabled = false; self.status.text = text }
    }
    private func sample() {
        guard !invalidated, let f = scene.session.currentFrame, f.timestamp != lastFrame else { return }
        guard case .normal = f.camera.trackingState else {
            status.text = "Seguimiento limitado. Volvé despacio a una zona ya recorrida."
            return
        }
        guard let depth = f.sceneDepth, let confidence = depth.confidenceMap else { return }
        lastFrame = f.timestamp
        let map = depth.depthMap
        CVPixelBufferLockBaseAddress(map, .readOnly)
        CVPixelBufferLockBaseAddress(confidence, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(map,.readOnly); CVPixelBufferUnlockBaseAddress(confidence,.readOnly) }
        guard let base = CVPixelBufferGetBaseAddress(map), let mask = CVPixelBufferGetBaseAddress(confidence) else { return }
        let w = CVPixelBufferGetWidth(map), h = CVPixelBufferGetHeight(map)
        guard CVPixelBufferGetWidth(confidence) == w, CVPixelBufferGetHeight(confidence) == h else { return }
        let zStride = CVPixelBufferGetBytesPerRow(map) / MemoryLayout<Float32>.stride
        let cStride = CVPixelBufferGetBytesPerRow(confidence)
        let z = base.assumingMemoryBound(to: Float32.self), c = mask.assumingMemoryBound(to: UInt8.self)
        let camera = f.camera, k = camera.intrinsics, pose = camera.transform
        let sx = Float(camera.imageResolution.width)/Float(w), sy = Float(camera.imageResolution.height)/Float(h)
        for v in stride(from: 0, to: h, by: 3) {
            for u in stride(from: 0, to: w, by: 3) {
                let d = z[v*zStride+u]
                guard c[v*cStride+u] == UInt8(ARConfidenceLevel.high.rawValue), d > 0.20, d < 4.5 else { continue }
                let x = ((Float(u)+0.5)*sx-0.5-k[2][0])*d/k[0][0]
                let y = ((Float(v)+0.5)*sy-0.5-k[2][1])*d/k[1][1]
                let world = pose * SIMD4<Float>(x,-y,-d,1)
                let p = SIMD3<Float>(world.x,-world.z,world.y)
                guard p.x.isFinite, p.y.isFinite, p.z.isFinite, simd_length(p) < 1000 else { continue }
                let key = Voxel(p)
                if points[key] == nil { points[key] = p }
                if points.count >= limit { timer?.invalidate(); done.isEnabled = true; status.text = "Límite de captura. Usá el escaneo o repetí por sectores."; return }
            }
        }
        done.isEnabled = points.count >= 100
        status.text = "\(points.count) puntos retenidos · Incluí piso y cresta"
    }
    @objc private func cancelScan() { dismiss(animated: true) }
    @objc private func commitScan() {
        guard !invalidated, points.count >= 100 else { return }
        timer?.invalidate()
        let text = points.values.map { "\($0.x) \($0.y) \($0.z)" }.joined(separator: "\n")
        dismiss(animated: true) { [finished] in finished?(text) }
    }
}
