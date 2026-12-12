import SwiftUI
import WebKit

/// 把 score-viewer/ 网页层装进 WKWebView。
/// 用自定义 scheme（flipscore://）读取打包资源，避免 file:// 在 iOS 上的限制。
struct WebShell: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []

        let controller = WKUserContentController()
        let bridge = Bridge()
        controller.add(bridge, name: "scoreStand")
        config.userContentController = controller

        let web = WKWebView(frame: .zero, configuration: config)
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.bounces = false
        let port = LocalWebServer.shared.start()
        let urlString = port > 0 ? "http://127.0.0.1:\(port)/index.html" : "about:blank"
        web.load(URLRequest(url: URL(string: urlString)!))
        context.coordinator.web = web
        context.coordinator.bridge = bridge
        BridgeHolder.shared = bridge
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    func makeCoordinator() -> Coordinator { Coordinator() }

    final class Coordinator {
        weak var web: WKWebView?
        var bridge: Bridge?
    }
}

final class BridgeHolder {
    static var shared: Bridge?
}\n