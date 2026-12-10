import Foundation
import Capacitor
import AVFoundation
import MediaPlayer
import UIKit

@objc(TunevioAudioSessionPlugin)
public class TunevioAudioSessionPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TunevioAudioSessionPlugin"
    public let jsName = "TunevioAudioSession"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "activate", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise)
    ]
    private var playing = false
    private var resumeAfterInterruption = false
    private var artworkURL = ""
    private var artworkTask: URLSessionDataTask?
    private var observers: [NSObjectProtocol] = []
    private var commands: [(MPRemoteCommand, Any)] = []

    public override func load() {
        let center = MPRemoteCommandCenter.shared()
        bind(center.playCommand, "play")
        bind(center.pauseCommand, "pause")
        bind(center.nextTrackCommand, "next")
        bind(center.previousTrackCommand, "previous")
        let seekTarget = center.changePlaybackPositionCommand.addTarget { [weak self] event in
            guard let event = event as? MPChangePlaybackPositionCommandEvent else { return .commandFailed }
            self?.notifyListeners("command", data: ["action": "seek", "position": event.positionTime])
            return .success
        }
        commands.append((center.changePlaybackPositionCommand, seekTarget))
        commands.forEach { $0.0.isEnabled = false }
        observers.append(NotificationCenter.default.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] note in
            guard let self = self, let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
                  let type = AVAudioSession.InterruptionType(rawValue: raw) else { return }
            if type == .began {
                self.resumeAfterInterruption = self.playing
                self.notifyListeners("command", data: ["action": "pause"])
            } else {
                let options = AVAudioSession.InterruptionOptions(rawValue: note.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt ?? 0)
                if self.resumeAfterInterruption && options.contains(.shouldResume) {
                    do {
                        try AVAudioSession.sharedInstance().setActive(true)
                        self.notifyListeners("command", data: ["action": "play"])
                    } catch { self.resumeAfterInterruption = false }
                }
                self.resumeAfterInterruption = false
            }
        })
        observers.append(NotificationCenter.default.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main) { [weak self] note in
            if (note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt) == AVAudioSession.RouteChangeReason.oldDeviceUnavailable.rawValue {
                self?.resumeAfterInterruption = false
                self?.notifyListeners("command", data: ["action": "pause"])
            }
        })
    }

    private func bind(_ command: MPRemoteCommand, _ action: String) {
        let target = command.addTarget { [weak self] _ in
            self?.notifyListeners("command", data: ["action": action])
            return .success
        }
        commands.append((command, target))
    }

    @objc func activate(_ call: CAPPluginCall) {
        do {
            // Only music activates this session; live rooms keep their own audio lifecycle.
            try AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [])
            try AVAudioSession.sharedInstance().setActive(true)
            call.resolve()
        } catch { call.reject("Unable to activate music audio session") }
    }

    @objc func update(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.playing = call.getBool("playing") ?? false
            self.commands.forEach { $0.0.isEnabled = true }
            var info = MPNowPlayingInfoCenter.default().nowPlayingInfo ?? [:]
            info[MPMediaItemPropertyTitle] = call.getString("title") ?? ""
            info[MPMediaItemPropertyArtist] = call.getString("artist") ?? ""
            info[MPNowPlayingInfoPropertyElapsedPlaybackTime] = call.getDouble("position") ?? 0
            info[MPMediaItemPropertyPlaybackDuration] = call.getDouble("duration") ?? 0
            info[MPNowPlayingInfoPropertyPlaybackRate] = self.playing ? 1.0 : 0.0
            let artwork = call.getString("artwork") ?? ""
            if artwork != self.artworkURL {
                self.artworkURL = artwork
                self.artworkTask?.cancel()
                info.removeValue(forKey: MPMediaItemPropertyArtwork)
                if let url = URL(string: artwork), url.scheme == "https" {
                    self.artworkTask = URLSession.shared.dataTask(with: url) { [weak self] data, _, _ in
                        guard let data = data, let image = UIImage(data: data) else { return }
                        DispatchQueue.main.async {
                            guard let self = self, self.artworkURL == artwork else { return }
                            var current = MPNowPlayingInfoCenter.default().nowPlayingInfo ?? [:]
                            current[MPMediaItemPropertyArtwork] = MPMediaItemArtwork(boundsSize: image.size) { _ in image }
                            MPNowPlayingInfoCenter.default().nowPlayingInfo = current
                        }
                    }
                    self.artworkTask?.resume()
                }
            }
            MPNowPlayingInfoCenter.default().nowPlayingInfo = info
            call.resolve()
        }
    }

    @objc func clear(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.playing = false
            self.resumeAfterInterruption = false
            self.artworkURL = ""
            self.artworkTask?.cancel()
            MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
            self.commands.forEach { $0.0.isEnabled = false }
            // Do not deactivate a session potentially owned by LiveKit now.
            call.resolve()
        }
    }

    deinit {
        artworkTask?.cancel()
        observers.forEach { NotificationCenter.default.removeObserver($0) }
        commands.forEach { $0.0.removeTarget($0.1) }
    }
}
