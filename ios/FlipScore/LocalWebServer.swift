import Foundation
import Network

/// 本机回环 HTTP 服务：把打包的 score-viewer 资源用 http://127.0.0.1:port 提供。
/// 目的：WKWebView 对 file:// / 自定义 scheme 的 IndexedDB 支持不稳定，
/// 而 http://localhost 能保证 localStorage / IndexedDB 正常工作（PDF 存在 IndexedDB）。
final class LocalWebServer {
    static let shared = LocalWebServer()

    private let queue = DispatchQueue(label: "flipscore.localweb")
    private var listener: NWListener?
    private(set) var port: UInt16 = 0
    private let root: URL? = Bundle.main.resourceURL?.appendingPathComponent("Web")

    private init() {}

    func start() -> UInt16 {
        if port != 0 { return port }
        let sem = DispatchSemaphore(value: 0)
        var signaled = false
        let signalOnce: () -> Void = {
            if !signaled { signaled = true; sem.signal() }
        }
        do {
            let params = NWParameters.tcp
            params.allowLocalEndpointReuse = true
            params.requiredInterfaceType = .loopback
            let l = try NWListener(using: params, on: .any)
            l.stateUpdateHandler = { [weak self] state in
                switch state {
                case .ready:
                    if let p = l.port { self?.port = p.rawValue }
                    signalOnce()
                case .failed, .cancelled:
                    signalOnce()
                default:
                    break
                }
            }
            l.newConnectionHandler = { [weak self] conn in
                self?.handle(conn)
            }
            l.start(queue: queue)
            listener = l
            _ = sem.wait(timeout: .now() + 3)
        } catch {
            print("[LocalWebServer] start failed: \(error)")
        }
        return port
    }

    private func handle(_ connection: NWConnection) {
        connection.start(queue: queue)
        connection.receive(minimumIncompleteLength: 1, maximumLength: 64 * 1024) { [weak self] data, _, isComplete, error in
            guard let self else { return }
            if error != nil || isComplete {
                connection.cancel()
                return
            }
            guard let data,
                  let head = String(data: data, encoding: .utf8),
                  let firstLine = head.components(separatedBy: "\r\n").first else {
                self.reply(connection, status: "400 Bad Request", mime: "text/plain", body: Data("bad request".utf8))
                return
            }
            let parts = firstLine.split(separator: " ")
            guard parts.count >= 2 else {
                self.reply(connection, status: "400 Bad Request", mime: "text/plain", body: Data("bad request".utf8))
                return
            }
            let method = String(parts[0])
            var path = String(parts[1])
            if let q = path.firstIndex(of: "?") { path = String(path[..<q]) }
            path = path.removingPercentEncoding ?? path
            if path == "/" { path = "/index.html" }
            let rel = String(path.dropFirst())
            guard !rel.contains(".."),
                  let root = self.root,
                  let body = try? Data(contentsOf: root.appendingPathComponent(rel)) else {
                self.reply(connection, status: "404 Not Found", mime: "text/plain", body: Data("not found".utf8))
                return
            }
            let mime = Self.mimeType(for: rel)
            if method == "HEAD" {
                self.reply(connection, status: "200 OK", mime: mime, body: Data(), contentLength: body.count)
            } else {
                self.reply(connection, status: "200 OK", mime: mime, body: body, contentLength: body.count)
            }
        }
    }

    private func reply(_ connection: NWConnection, status: String, mime: String, body: Data, contentLength: Int? = nil) {
        let length = contentLength ?? body.count
        var header = "HTTP/1.1 \(status)\r\n"
        header += "Content-Type: \(mime)\r\n"
        header += "Content-Length: \(length)\r\n"
        header += "Cache-Control: no-store\r\n"
        header += "Connection: close\r\n\r\n"
        var payload = Data(header.utf8)
        payload.append(body)
        connection.send(content: payload, completion: .contentProcessed { _ in
            connection.cancel()
        })
    }

    static func mimeType(for path: String) -> String {
        switch (path as NSString).pathExtension.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js", "mjs": return "application/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json", "webmanifest": return "application/json; charset=utf-8"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "svg": return "image/svg+xml"
        case "wasm": return "application/wasm"
        case "pdf": return "application/pdf"
        default: return "application/octet-stream"
        }
    }
}
