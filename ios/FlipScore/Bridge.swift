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
        default:
            break
        }
    }
}
