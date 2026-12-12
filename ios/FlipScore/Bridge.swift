import Foundation
import WebKit
import UIKit

/// JS 桥：对应 Android 的 ScoreStand。先放最小可用能力，
/// 后续按阶段补 NAS（URLSession）、文件导入、OCR、相机翻页。
final class Bridge: NSObject, WKScriptMessageHandler {
    weak var webView: WKWebView?

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let action = body["action"] as? String else { return }
        switch action {
        case "copyText":
            if let text = body["text"] as? String {
                UIPasteboard.general.string = text
            }
        case "log":
            if let text = body["text"] as? String { print("[JS] \(text)") }
        case "jsError":
            let text = (body["text"] as? String) ?? "unknown"
            print("[JS ERROR] \(text)")
            Bridge.presentAlert(title: "网页脚本错误", message: text)
        default:
            break
        }
    }

    static func presentAlert(title: String, message: String) {
        DispatchQueue.main.async {
            guard let scene = UIApplication.shared.connectedScenes.first as? UIWindowScene,
                  let root = scene.windows.first(where: { $0.isKeyWindow })?.rootViewController else { return }
            var top = root
            while let presented = top.presentedViewController { top = presented }
            let alert = UIAlertController(title: title, message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "好", style: .default))
            top.present(alert, animated: true)
        }
    }
}
