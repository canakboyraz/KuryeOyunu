import SwiftUI
import UIKit
import WebKit

/// Oyunu uygulamanın içindeki Web klasöründen açar; internet gerekmez.
struct GameView: UIViewRepresentable {
    static let saveKey = "kapida-save-v1"

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleFiles(), forURLScheme: "kapida")
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []

        let bridge = config.userContentController
        bridge.add(context.coordinator, name: "kapidaSave")
        bridge.add(context.coordinator, name: "kapidaHaptic")
        if let script = Self.restoreScript() { bridge.addUserScript(script) }

        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = context.coordinator
        view.isOpaque = false
        view.backgroundColor = UIColor(red: 0.898, green: 0.541, blue: 0.353, alpha: 1)
        view.scrollView.isScrollEnabled = false
        view.scrollView.bounces = false
        view.scrollView.contentInsetAdjustmentBehavior = .never
        #if DEBUG
        view.isInspectable = true
        #endif
        view.load(URLRequest(url: URL(string: "kapida://oyun/index.html")!))
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {}

    /// Kayıtlı oyunu, sayfa çalışmadan önce window.__kapidaSave olarak verir.
    static func restoreScript() -> WKUserScript? {
        guard let save = UserDefaults.standard.string(forKey: saveKey),
              let data = try? JSONSerialization.data(withJSONObject: [save]),
              let list = String(data: data, encoding: .utf8) else { return nil }
        return WKUserScript(source: "window.__kapidaSave = \(list)[0];", injectionTime: .atDocumentStart, forMainFrameOnly: true)
    }

    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            guard let text = message.body as? String else { return }
            switch message.name {
            case "kapidaSave":
                UserDefaults.standard.set(text, forKey: GameView.saveKey)
            case "kapidaHaptic":
                if text == "success" {
                    UINotificationFeedbackGenerator().notificationOccurred(.success)
                } else {
                    UIImpactFeedbackGenerator(style: text == "heavy" ? .heavy : .medium).impactOccurred()
                }
            default:
                break
            }
        }

        /// Bellek yetmeyip oyun kapanırsa son kayıttan yeniden aç.
        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            let bridge = webView.configuration.userContentController
            bridge.removeAllUserScripts()
            if let script = GameView.restoreScript() { bridge.addUserScript(script) }
            webView.load(URLRequest(url: URL(string: "kapida://oyun/index.html")!))
        }
    }
}

/// kapida:// adreslerini paketteki Web klasöründen okur (JavaScript modülleri file:// ile açılmaz).
final class BundleFiles: NSObject, WKURLSchemeHandler {
    private let types = [
        "html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8",
        "css": "text/css; charset=utf-8", "woff2": "font/woff2", "txt": "text/plain; charset=utf-8",
    ]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url,
              let root = Bundle.main.resourceURL?.appendingPathComponent("Web").standardizedFileURL else {
            task.didFailWithError(URLError(.badURL))
            return
        }
        let file = root.appendingPathComponent(url.path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file),
              let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
                  "Content-Type": types[file.pathExtension] ?? "application/octet-stream",
                  "Content-Length": String(data.count),
              ]) else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
