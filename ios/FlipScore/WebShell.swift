import SwiftUI
import WebKit

/// 把 score-viewer/ 网页层装进 WKWebView。
/// 通过本机回环 HTTP 加载打包资源，保证 WebView 存储（IndexedDB）可用。
struct WebShell: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []

        let controller = WKUserContentController()
        let bridge = Bridge()
        controller.add(bridge, name: "scoreStand")
        let capture = """
        (function(){
          function send(t){ try { window.webkit.messageHandlers.scoreStand.postMessage({action:'jsError', text:String(t)}); } catch(e){} }
          window.addEventListener('error', function(e){ send((e.message||'error') + ' @' + (e.filename||'') + ':' + (e.lineno||0)); });
          window.addEventListener('unhandledrejection', function(e){ send('promise: ' + (e.reason && e.reason.message ? e.reason.message : e.reason)); });
          var origError = console.error;
          console.error = function(){ try { send(Array.prototype.map.call(arguments, String).join(' ')); } catch(e){}; origError.apply(console, arguments); };
        })();
        """
        controller.addUserScript(WKUserScript(source: capture, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController = controller

        let web = WKWebView(frame: .zero, configuration: config)
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.bounces = false
        web.navigationDelegate = context.coordinator

        let port = LocalWebServer.shared.start()
        let urlString = port > 0 ? "http://127.0.0.1:\(port)/index.html" : "about:blank"
        if port == 0 {
            Bridge.presentAlert(title: "本地资源服务启动失败", message: "无法启动 127.0.0.1 服务，请把这条信息反馈给开发者。")
        }
        web.load(URLRequest(url: URL(string: urlString)!))
        context.coordinator.web = web
        context.coordinator.bridge = bridge
        BridgeHolder.shared = bridge
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    func makeCoordinator() -> Coordinator { Coordinator() }

    final class Coordinator: NSObject, WKNavigationDelegate {
        weak var web: WKWebView?
        var bridge: Bridge?

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            Bridge.presentAlert(title: "页面加载失败", message: error.localizedDescription)
        }
        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            Bridge.presentAlert(title: "页面加载失败", message: error.localizedDescription)
        }
    }
}

final class BridgeHolder {
    static var shared: Bridge?
}
