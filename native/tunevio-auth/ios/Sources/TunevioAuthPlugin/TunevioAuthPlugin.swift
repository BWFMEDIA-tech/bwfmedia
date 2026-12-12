import Foundation
import Capacitor
import AuthenticationServices
import UIKit

@objc(TunevioAuthPlugin)
public class TunevioAuthPlugin: CAPPlugin, CAPBridgedPlugin, ASWebAuthenticationPresentationContextProviding {
    public let identifier = "TunevioAuthPlugin"
    public let jsName = "TunevioAuth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "authenticate", returnType: CAPPluginReturnPromise)
    ]
    private var session: ASWebAuthenticationSession?

    @objc func authenticate(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard #available(iOS 17.4, *) else {
                call.reject("In-app social sign-in requires iOS 17.4 or later. Please use email sign-in.", "UNSUPPORTED_IOS")
                return
            }
            guard self.session == nil else {
                call.reject("Sign-in is already in progress.", "BUSY")
                return
            }
            guard let raw = call.getString("url"), let url = URL(string: raw),
                  let callbackRaw = call.getString("callbackUrl"), let callback = URL(string: callbackRaw),
                  url.scheme == "https", url.host == "tunevio.com", url.port == nil,
                  url.user == nil, url.password == nil, url.fragment == nil, url.path == "/~oauth/initiate",
                  callback.scheme == "https", callback.host == "tunevio.com", callback.port == nil,
                  callback.user == nil, callback.password == nil, callback.query == nil, callback.fragment == nil,
                  callback.path.range(of: "^/auth/native/[a-f0-9]{64}$", options: .regularExpression) != nil,
                  let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems,
                  items.count == 3,
                  items.filter({ $0.name == "state" }).count == 1,
                  items.first(where: { $0.name == "state" })?.value == callback.lastPathComponent,
                  items.filter({ $0.name == "redirect_uri" }).count == 1,
                  items.first(where: { $0.name == "redirect_uri" })?.value == callbackRaw,
                  items.filter({ $0.name == "provider" }).count == 1,
                  let provider = items.first(where: { $0.name == "provider" })?.value,
                  ["apple", "google"].contains(provider) else {
                call.reject("Invalid sign-in request.", "INVALID_REQUEST")
                return
            }
            guard self.bridge?.viewController?.view.window != nil else {
                call.reject("Unable to present sign-in. Please try again.", "NO_WINDOW")
                return
            }
            let session = ASWebAuthenticationSession(
                url: url,
                callback: .https(host: "tunevio.com", path: callback.path)
            ) { [weak self] returned, error in
                DispatchQueue.main.async {
                    self?.session = nil
                    if let error = error as? ASWebAuthenticationSessionError,
                       error.code == .canceledLogin {
                        call.reject("Sign-in was cancelled.", "CANCELLED")
                        return
                    }
                    guard error == nil, let returned = returned,
                          returned.scheme == callback.scheme, returned.host == callback.host,
                          returned.path == callback.path, returned.port == nil,
                          returned.user == nil, returned.password == nil else {
                        call.reject("Sign-in did not return to Tunevio. Please try again.", "INVALID_CALLBACK")
                        return
                    }
                    // The result stays inside this app's pending request, never UIApplication.open.
                    call.resolve(["url": returned.absoluteString])
                }
            }
            session.presentationContextProvider = self
            session.prefersEphemeralWebBrowserSession = true
            self.session = session
            if !session.start() {
                self.session = nil
                call.reject("Unable to open in-app sign-in. Please use email sign-in.", "START_FAILED")
            }
        }
    }

    public func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        return bridge?.viewController?.view.window ?? ASPresentationAnchor()
    }
}