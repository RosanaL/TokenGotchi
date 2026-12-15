import AppKit
import WebKit

private let home = URL(string: "http://127.0.0.1:4317/")!

final class Treehouse: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate {
    private var window: NSWindow!
    private var web: WKWebView!
    private let server = Process()
    private let requests = Pipe()
    private let replies = Pipe()
    private var output = ""
    private var quitting = false
    private var failure = "The local service stopped. Reopen TokenGotchi to try again."
    private var workspace: URL!

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.regular)
        guard let folder = chooseFolder() else { NSApp.terminate(nil); return }
        workspace = folder
        buildMenu()
        let size = CGSize(width: 1140, height: 714)
        let win = NSWindow(contentRect: CGRect(origin: .zero, size: size),
                           styleMask: [.titled, .closable, .miniaturizable, .resizable],
                           backing: .buffered, defer: false)
        window = win
        win.title = "TokenGotchi"
        win.titlebarAppearsTransparent = true
        win.backgroundColor = NSColor(calibratedRed: 0.69, green: 0.94, blue: 1, alpha: 1)
        win.contentAspectRatio = NSSize(width: 1585, height: 992)
        win.contentMinSize = NSSize(width: 760, height: 476)
        win.isReleasedWhenClosed = false
        win.delegate = self
        win.center()
        win.setFrameAutosaveName("Treehouse")
        web = WKWebView(frame: CGRect(origin: .zero, size: size))
        web.navigationDelegate = self
        web.uiDelegate = self
        web.underPageBackgroundColor = win.backgroundColor
        win.contentView = web
        win.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        launch()
    }

    private func chooseFolder() -> URL? {
        let defaults = UserDefaults.standard
        let args = CommandLine.arguments
        var path = defaults.string(forKey: "treehouseFolder")
        if let i = args.firstIndex(of: "--workspace"), i+1 < args.count { path = args[i+1] }
        let source = Bundle.main.bundleURL.deletingLastPathComponent().deletingLastPathComponent()
        func valid(_ folder: URL) -> Bool {
            ["schema.sql", "pet.mjs", "web/app.jsx"].allSatisfy {
                FileManager.default.fileExists(atPath: folder.appendingPathComponent($0).path)
            }
        }
        var folder = path.map { URL(fileURLWithPath: $0) } ?? source
        while !valid(folder) {
            let picker = NSOpenPanel()
            picker.canChooseDirectories = true
            picker.canChooseFiles = false
            picker.message = "Select the TokenGotchi source folder containing pet.mjs and schema.sql. Your pet data lives in that folder."
            guard picker.runModal() == .OK, let choice = picker.url else { return nil }
            folder = choice
        }
        folder = folder.resolvingSymlinksInPath()
        defaults.set(folder.path, forKey: "treehouseFolder")
        return folder
    }

    private func buildMenu() {
        let bar = NSMenu()
        func menu(_ title: String) -> NSMenu {
            let item = NSMenuItem()
            let sub = NSMenu(title: title)
            bar.addItem(item)
            item.submenu = sub
            return sub
        }
        let app = menu("TokenGotchi")
        app.addItem(withTitle: "About TokenGotchi", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        app.addItem(.separator())
        app.addItem(withTitle: "Hide TokenGotchi", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        app.addItem(withTitle: "Quit TokenGotchi", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let edit = menu("Edit")
        for (name,key) in [("Undo","z"),("Cut","x"),("Copy","c"),("Paste","v"),("Select All","a")] {
            edit.addItem(withTitle: name, action: Selector(name == "Select All" ? "selectAll:" : name.lowercased()+":"), keyEquivalent: key)
        }
        let view = menu("View")
        view.addItem(withTitle: "Reload Treehouse", action: #selector(reload), keyEquivalent: "r").target = self
        view.addItem(withTitle: "Show Workspace in Finder", action: #selector(reveal), keyEquivalent: "").target = self
        view.addItem(withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        view.addItem(withTitle: "Close Window", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        NSApp.mainMenu = bar
    }

    @objc private func reload() { web.load(URLRequest(url: home)) }
    @objc private func reveal() { NSWorkspace.shared.open(workspace) }
    private func show(_ message: String) {
        let alert = NSAlert()
        alert.messageText = "TokenGotchi"
        alert.informativeText = message
        alert.runModal()
    }

    private func launch() {
        let bundle = Bundle.main
        let node = bundle.executableURL!.deletingLastPathComponent().appendingPathComponent("node")
        server.executableURL = node
        server.arguments = [bundle.resourceURL!.appendingPathComponent("service/server.mjs").path]
        server.currentDirectoryURL = workspace
        var env = ProcessInfo.processInfo.environment
        for name in ["NODE_OPTIONS","NODE_PATH","ORCA_TERMINAL_HANDLE","ORCA_ENVIRONMENT","ORCA_PAIRING_CODE"] {
            env.removeValue(forKey: name)
        }
        env["PATH"] = node.deletingLastPathComponent().path + ":/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:" + NSHomeDirectory() + "/.local/bin"
        env["TG_DESKTOP_WORKSPACE"] = workspace.path
        server.environment = env
        server.standardInput = requests
        server.standardOutput = replies
        replies.fileHandleForReading.readabilityHandler = { [weak self] stream in
            let data = stream.availableData
            if data.isEmpty { stream.readabilityHandler = nil; return }
            DispatchQueue.main.async { self?.receive(String(decoding: data, as: UTF8.self)) }
        }
        server.terminationHandler = { [weak self] process in
            DispatchQueue.main.async {
                guard let app = self else { return }
                if app.quitting { NSApp.reply(toApplicationShouldTerminate: true) }
                else {
                    app.show(app.failure)
                    NSApp.terminate(nil)
                }
            }
        }
        do { try server.run() }
        catch { show("Could not start the bundled service. "+error.localizedDescription); NSApp.terminate(nil) }
    }
    private func receive(_ text: String) {
        output += text
        while let i = output.firstIndex(of: "\n") {
            let line = String(output[..<i])
            output.removeSubrange(...i)
            switch line {
            case "TG_READY": reload()
            case "TG_PORT_BUSY": failure = "Port 4317 is in use. Close the other local server and reopen TokenGotchi."
            case "TG_BUSY":
                if quitting {
                    quitting = false
                    NSApp.reply(toApplicationShouldTerminate: false)
                    show("A task is still running. You can close the window and quit after the task finishes.")
                }
            default: break
            }
        }
    }
    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        if !server.isRunning { return .terminateNow }
        quitting = true
        do { try requests.fileHandleForWriting.write(contentsOf: Data("quit\n".utf8)) }
        catch { return .terminateNow }
        return .terminateLater
    }
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        window?.makeKeyAndOrderFront(nil)
        return true
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let target = action.request.url
        if target?.scheme == "https", target?.host == "aistudio.google.com", let url = target {
            NSWorkspace.shared.open(url)
        }
        decisionHandler(target == home ? .allow : .cancel)
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { reload() }
}

let app = NSApplication.shared
let delegate = Treehouse()
app.delegate = delegate
app.run()
