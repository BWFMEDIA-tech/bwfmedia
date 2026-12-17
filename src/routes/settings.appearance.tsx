import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Monitor, Moon, Pipette, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { SettingsShell, Card, Row } from "@/components/settings/SettingsShell";
import {
  ACCENT_CHOICES, MAX_CROSSFADE_SECONDS, canControlVolume, canDetectMobileData, setPreferences, usePreferences,
  type AudioQuality, type ThemeMode,
} from "@/lib/app-preferences";
import { usePlayer } from "@/lib/player-context";

export const Route = createFileRoute("/settings/appearance")({ head: () => ({ meta: [{ title: "Appearance & Playback — Tunevio" }, { name: "description", content: "Choose your Tunevio theme and accent color, and set how music plays: autoplay, crossfade, data use and sleep timer." }, { property: "og:title", content: "Appearance & Playback — Tunevio" }, { property: "og:description", content: "Your Tunevio theme, accent color and playback preferences." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }), component: AppearancePage });

const THEMES: { value: ThemeMode; label: string; icon: typeof Moon }[] = [
  { value: "dark", label: "Dark", icon: Moon },
  { value: "light", label: "Light", icon: Sun },
  { value: "system", label: "System", icon: Monitor },
];
const SLEEP_CHOICES = [15, 30, 45, 60];
const fieldClass = "max-w-full rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-foreground";

function Note({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{children}</p>;
}

function AppearancePage() {
  const prefs = usePreferences();
  const player = usePlayer();
  // Device abilities are only known in the browser, after the page is live.
  const [device, setDevice] = useState({ ready: false, fade: true, mobileData: true });
  useEffect(() => setDevice({ ready: true, fade: canControlVolume(), mobileData: canDetectMobileData() }), []);
  const [now, setNow] = useState(() => 0);
  const sleepEndsAt = player.sleepTimer.endsAt;
  useEffect(() => {
    if (!sleepEndsAt) return;
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(tick);
  }, [sleepEndsAt]);
  const minutesLeft = sleepEndsAt && now ? Math.max(1, Math.ceil((sleepEndsAt - now) / 60_000)) : null;
  const sleepValue = player.sleepTimer.endOfTrack ? "track" : sleepEndsAt ? "running" : "off";
  const customAccent = !ACCENT_CHOICES.some((c) => c.value === prefs.accentColor);

  return (
    <SettingsShell title="Appearance & playback" blurb="Changes apply right away and are saved for you.">
      <Card title="Theme">
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Theme">
          {THEMES.map(({ value, label, icon: Icon }) => (
            <Button variant="outline" aria-pressed={prefs.theme === value} key={value} onClick={() => setPreferences({ theme: value })} className={`flex h-auto flex-col items-center gap-2 rounded-xl border p-4 text-xs ${prefs.theme === value ? "border-primary bg-primary/10 text-primary" : "border-border bg-secondary text-muted-foreground hover:bg-muted"}`}>
              <Icon className="h-5 w-5" />{label}
            </Button>
          ))}
        </div>
        <Note>Live rooms, the Arena, videos, the full-screen player and the sign-in screens always stay dark.</Note>
      </Card>

      <Card title="Accent color">
        <div className="flex flex-wrap items-center gap-3" role="group" aria-label="Accent color">
          {ACCENT_CHOICES.map((c) => {
            const active = prefs.accentColor === c.value;
            return (
              <button type="button" key={c.value} title={c.label} aria-label={`${c.label} accent`} aria-pressed={active} onClick={() => setPreferences({ accentColor: c.value })} style={{ backgroundColor: c.value }} className={`h-11 w-11 rounded-full border-2 transition ${active ? "border-foreground ring-2 ring-foreground/40 ring-offset-2 ring-offset-background" : "border-border"}`} />
            );
          })}
          <label title="Custom accent color" style={customAccent ? { backgroundColor: prefs.accentColor } : undefined} className={`relative grid h-11 w-11 cursor-pointer place-items-center rounded-full border-2 bg-secondary ${customAccent ? "border-foreground ring-2 ring-foreground/40 ring-offset-2 ring-offset-background" : "border-dashed border-border"}`}>
            <Pipette className="h-4 w-4 text-muted-foreground" />
            <input type="color" aria-label="Custom accent color" value={prefs.accentColor} onChange={(e) => setPreferences({ accentColor: e.target.value })} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
          </label>
        </div>
        <Note>Used for buttons, switches, progress bars, the selected menu item and player controls. Very dark or very light colors are adjusted slightly so they stay readable.</Note>
      </Card>

      <Card title="Playback">
        <Row label="Autoplay" hint="Keep playing the next song in the queue when one ends.">
          <Switch aria-label="Autoplay" checked={prefs.autoplay} onCheckedChange={(v) => setPreferences({ autoplay: v })} />
        </Row>
        <Row label="Gapless playback" hint="Gets the next song ready early so it starts without a wait.">
          <Switch aria-label="Gapless playback" checked={prefs.gapless} onCheckedChange={(v) => setPreferences({ gapless: v })} />
        </Row>
        <Row label={`Crossfade${prefs.crossfadeSeconds ? ` · ${prefs.crossfadeSeconds}s` : " · Off"}`} hint={device.fade ? "The ending song fades out and the next one fades in." : "Not available on iPhone and iPad, where the device controls volume."}>
          <Slider aria-label="Crossfade seconds" className="w-32 sm:w-48" min={0} max={MAX_CROSSFADE_SECONDS} step={1} disabled={!device.fade} value={[device.fade ? prefs.crossfadeSeconds : 0]} onValueChange={([v]) => setPreferences({ crossfadeSeconds: v ?? 0 })} />
        </Row>
        <Row label="Remember last played position" hint="Reopening your last song continues where you stopped, on this device.">
          <Switch aria-label="Remember last played position" checked={prefs.rememberPosition} onCheckedChange={(v) => setPreferences({ rememberPosition: v })} />
        </Row>
        <Row label="Background playback" hint="Keep music playing when Tunevio is not on screen. Turn off to pause when you leave.">
          <Switch aria-label="Background playback" checked={prefs.backgroundPlayback} onCheckedChange={(v) => setPreferences({ backgroundPlayback: v })} />
        </Row>
      </Card>

      <Card title="Audio quality & data">
        <Row label="Audio quality">
          <select aria-label="Audio quality" value={prefs.audioQuality} onChange={(e) => setPreferences({ audioQuality: e.target.value as AudioQuality })} className={fieldClass}>
            <option value="auto">Automatic</option>
            <option value="data_saver">Data Saver</option>
            <option disabled>Normal (not available yet)</option>
            <option disabled>High (not available yet)</option>
            <option disabled>Very High (not available yet)</option>
          </select>
        </Row>
        <Row label="Save data on mobile networks" hint={device.mobileData ? "Switches to Data Saver when you are not on Wi-Fi." : "This device does not tell apps when it is on mobile data. Choose Data Saver above instead."}>
          <Switch aria-label="Save data on mobile networks" disabled={!device.mobileData} checked={device.mobileData && prefs.saveDataOnMobile} onCheckedChange={(v) => setPreferences({ saveDataOnMobile: v })} />
        </Row>
        <Note>Automatic plays each song exactly as the artist uploaded it, which is the best quality Tunevio has for that song. Data Saver stops loading the next song ahead of time and buffers less.</Note>
      </Card>

      <Card title="Player">
        <Row label="Animated visualizer" hint="Moving bars beside the song title while music plays.">
          <Switch aria-label="Animated visualizer" checked={prefs.visualizer} onCheckedChange={(v) => setPreferences({ visualizer: v })} />
        </Row>
        <Row label="Sleep timer" hint={minutesLeft ? `Music stops in about ${minutesLeft} min.` : player.sleepTimer.endOfTrack ? "Music stops when this song ends." : "Stop the music after a set time."}>
          <select aria-label="Sleep timer" value={sleepValue} onChange={(e) => { const v = e.target.value; if (v === "running") return; player.setSleepTimer(v === "off" ? null : v === "track" ? "track" : Number(v)); }} className={fieldClass}>
            <option value="off">Off</option>
            {sleepValue === "running" && <option value="running">{minutesLeft ?? ""} min left</option>}
            {SLEEP_CHOICES.map((m) => <option key={m} value={m}>{m === 60 ? "1 hour" : `${m} minutes`}</option>)}
            <option value="track">End of current song</option>
          </select>
        </Row>
      </Card>

      <Card title="Not available yet">
        <ul className="space-y-2 text-sm text-muted-foreground">
          <li><span className="font-medium text-foreground">Equalizer and volume normalization.</span> These need the player to process sound itself, which would stop music on a locked iPhone.</li>
          <li><span className="font-medium text-foreground">Normal, High and Very High quality.</span> Tunevio keeps one version of each song, the artist's original upload.</li>
          <li><span className="font-medium text-foreground">Lyrics.</span> Songs do not have lyrics saved yet.</li>
          <li><span className="font-medium text-foreground">Explicit content controls.</span> Songs are not marked explicit or clean yet.</li>
        </ul>
      </Card>
    </SettingsShell>
  );
}
