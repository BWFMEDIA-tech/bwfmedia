import { useEffect, useState } from "react";
import { Check, Copy, Loader2, Plug, Radio } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import {
  listMyStreamPlatformConnections,
  disconnectStreamPlatform,
  getStreamPlatformAuthorizeUrl,
  saveStreamPlatformRtmp,
} from "@/lib/stream-platforms.functions";
import { STREAM_PLATFORMS, getPlatform, type StreamPlatformKey } from "@/lib/stream-platforms/registry";
import { DEFAULT_RTMP_URLS, isManualRtmpPlatform, type ManualRtmpPlatform } from "@/lib/stream-platforms/rtmp";

type Connection = {
  id: string;
  platform: string;
  account_label: string | null;
  broadcast_id: string | null;
  broadcast_title: string | null;
};

function CallbackUrlList() {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);
  async function copy(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      toast.success("Copied");
      setTimeout(() => setCopied((current) => (current === key ? null : current)), 1500);
    } catch {
      toast.error("Copy failed");
    }
  }
  return (
    <div className="mt-4 rounded-md border border-border bg-background/30 p-3">
      <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
        OAuth Redirect URIs
      </div>
      <p className="mb-2 text-[10px] text-muted-foreground">
        Paste these exactly into each provider's OAuth app settings when registering credentials.
      </p>
      <div className="space-y-1.5">
        {STREAM_PLATFORMS.map((platform) => {
          const url = platform.authKind === "oauth" && origin ? `${origin}/api/oauth/${platform.key}/callback` : null;
          return (
            <div
              key={platform.key}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded border border-border bg-background/40 px-2 py-1.5 sm:grid-cols-[7rem_minmax(0,1fr)_auto]"
            >
              <span className="col-span-2 min-w-0 text-[11px] font-semibold text-muted-foreground sm:col-span-1">
                {platform.label}
              </span>
              {url ? (
                <>
                  <code className="min-w-0 break-all font-mono text-[11px] text-primary">{url}</code>
                  <button
                    type="button"
                    onClick={() => copy(platform.key, url)}
                    className="shrink-0 rounded border border-border p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                    title={`Copy ${platform.label} callback URL`}
                  >
                    {copied === platform.key ? <Check className="h-3 w-3 text-primary" /> : <Copy className="h-3 w-3" />}
                  </button>
                </>
              ) : (
                <span className="col-span-2 text-[11px] text-muted-foreground sm:col-span-2">
                  Manual RTMP — no OAuth callback needed
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ConnectedPlatformsSection({ onConnectionsChanged }: { onConnectionsChanged?: () => void }) {
  const [conns, setConns] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState<ManualRtmpPlatform | null>(null);

  const list = useServerFn(listMyStreamPlatformConnections);
  const disconnect = useServerFn(disconnectStreamPlatform);
  const getUrl = useServerFn(getStreamPlatformAuthorizeUrl);

  async function refresh() {
    try {
      const rows = await list();
      setConns((rows ?? []) as Connection[]);
    } catch {
      // Auth errors are handled by the surrounding page.
    } finally {
      setLoading(false);
    }
  }

  function saved() {
    void refresh();
    onConnectionsChanged?.();
  }

  useEffect(() => {
    void refresh();
    const url = new URL(window.location.href);
    const status = url.searchParams.get("status");
    const platform = url.searchParams.get("platform");
    const message = url.searchParams.get("message");
    if (status && platform) {
      if (status === "connected") toast.success(`Connected ${platform}`);
      else toast.error(message || `Failed to connect ${platform}`);
      url.searchParams.delete("status");
      url.searchParams.delete("platform");
      url.searchParams.delete("message");
      window.history.replaceState({}, "", url.toString());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleConnect(key: StreamPlatformKey) {
    if (isManualRtmpPlatform(key)) {
      setManualOpen(key);
      return;
    }
    setBusy(key);
    try {
      const res = await getUrl({ data: { platform: key, origin: window.location.origin } });
      if (!res.ok) {
        toast.error(`${key}: OAuth app not configured yet. Add ${res.envVars.join(" + ")} in Cloud secrets.`, { duration: 6000 });
        return;
      }
      window.location.href = res.url;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start OAuth");
    } finally {
      setBusy(null);
    }
  }

  async function handleDisconnect(platform: string) {
    setBusy(platform);
    try {
      await disconnect({ data: { platform } });
      toast.success(`Disconnected ${getPlatform(platform)?.label ?? platform}`);
      saved();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to disconnect");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-label="Connected streaming platforms" className="rounded-lg border border-border bg-card p-4 text-card-foreground">
      <div className="mb-3 flex items-center gap-2">
        <Plug className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-bold uppercase tracking-wider">Connected Platforms</h3>
      </div>
      {loading ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin" /> Loading…
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {STREAM_PLATFORMS.map((platform) => {
            const conn = conns.find((connection) => connection.platform === platform.key);
            return (
              <div key={platform.key} className="rounded-md border border-border bg-background/40 p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-md text-sm font-black ${platform.badgeClass}`}>
                      {platform.key === "x" ? "X" : platform.label[0]}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold">{platform.label}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {conn ? `Connected · ${conn.account_label ?? "linked"}` : "Not connected"}
                      </div>
                    </div>
                  </div>
                  {!conn && (
                    <button
                      type="button"
                      onClick={() => handleConnect(platform.key)}
                      aria-label={`Connect ${platform.label}`}
                      disabled={busy === platform.key}
                      className="shrink-0 rounded-md bg-primary px-3 py-1 text-xs font-bold text-primary-foreground hover:brightness-110 disabled:opacity-50"
                    >
                      {busy === platform.key ? "…" : "Connect"}
                    </button>
                  )}
                </div>
                {conn && (
                  <div className="mt-3 flex flex-wrap justify-end gap-2">
                    {isManualRtmpPlatform(platform.key) && (
                      <button
                        type="button"
                        onClick={() => setManualOpen(platform.key as ManualRtmpPlatform)}
                        aria-label={`Update ${platform.label} credentials`}
                        className="rounded-md border border-border px-3 py-1 text-xs hover:bg-muted"
                      >
                        Update credentials
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDisconnect(platform.key)}
                      disabled={busy === platform.key}
                      className="rounded-md border border-border px-3 py-1 text-xs hover:bg-muted disabled:opacity-50"
                    >
                      {busy === platform.key ? "…" : "Disconnect"}
                    </button>
                  </div>
                )}
                {conn?.broadcast_title && (
                  <p className="mt-2 truncate text-[11px] text-muted-foreground">
                    Broadcast: {conn.broadcast_title} · ID {conn.broadcast_id}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
      <p className="mt-3 flex items-start gap-1.5 text-[10px] text-muted-foreground">
        <Radio className="mt-0.5 h-3 w-3 shrink-0" /> Instagram Live, Kick and X use independent RTMP outputs. Updating a key applies to the next output you start.
      </p>
      <CallbackUrlList />
      {manualOpen && (
        <ManualRtmpModal
          platform={manualOpen}
          connection={conns.find((connection) => connection.platform === manualOpen) ?? null}
          onClose={() => setManualOpen(null)}
          onSaved={saved}
        />
      )}
    </section>
  );
}

function ManualRtmpModal({
  platform,
  connection,
  onClose,
  onSaved,
}: {
  platform: ManualRtmpPlatform;
  connection: Connection | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const config = getPlatform(platform)!;
  const [label, setLabel] = useState(connection?.account_label ?? "");
  const [rtmpUrl, setRtmpUrl] = useState(DEFAULT_RTMP_URLS[platform]);
  const [rtmpKey, setRtmpKey] = useState("");
  const [broadcastId, setBroadcastId] = useState(connection?.broadcast_id ?? "");
  const [broadcastTitle, setBroadcastTitle] = useState(connection?.broadcast_title ?? "");
  const [saving, setSaving] = useState(false);
  const save = useServerFn(saveStreamPlatformRtmp);

  async function submit() {
    setSaving(true);
    try {
      await save({
        data: {
          platform,
          accountLabel: label.trim(),
          rtmpUrl: rtmpUrl.trim(),
          rtmpKey: rtmpKey.trim(),
          ...(platform === "x" ? { broadcastId: broadcastId.trim(), broadcastTitle: broadcastTitle.trim() } : {}),
        },
      });
      toast.success(`${config.label} credentials saved`);
      onSaved();
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save private stream credentials");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-background/80 p-4" role="dialog" aria-modal="true" aria-labelledby="rtmp-dialog-title">
      <form
        className="my-auto w-full max-w-md rounded-lg border border-border bg-card p-5 text-card-foreground shadow-xl"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <h3 id="rtmp-dialog-title" className="text-lg font-black">{connection ? "Update" : "Connect"} {config.label}</h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{config.helpText}</p>
        <p className="mt-2 text-[11px] text-muted-foreground">
          Credentials are stored for server use only. Stream keys are never returned to the browser.
        </p>
        <div className="mt-4 space-y-3">
          <label className="block text-xs">
            <span className="text-muted-foreground">Account name or handle</span>
            <input
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              autoComplete="off"
              placeholder={platform === "x" ? "your-x-handle" : platform === "kick" ? "your-kick-username" : "your-instagram-handle"}
              className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </label>
          {platform === "x" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="text-muted-foreground">X broadcast ID</span>
                <input
                  value={broadcastId}
                  onChange={(event) => setBroadcastId(event.target.value)}
                  autoComplete="off"
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                />
              </label>
              <label className="block text-xs">
                <span className="text-muted-foreground">X broadcast title</span>
                <input
                  value={broadcastTitle}
                  onChange={(event) => setBroadcastTitle(event.target.value)}
                  autoComplete="off"
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                />
              </label>
            </div>
          )}
          <label className="block text-xs">
            <span className="text-muted-foreground">RTMP or RTMPS URL</span>
            <input
              value={rtmpUrl}
              onChange={(event) => setRtmpUrl(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
            />
          </label>
          <label className="block text-xs">
            <span className="text-muted-foreground">Fresh stream key</span>
            <input
              type="password"
              value={rtmpKey}
              onChange={(event) => setRtmpKey(event.target.value)}
              autoComplete="new-password"
              spellCheck={false}
              className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
            />
          </label>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-muted">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || !label.trim() || !rtmpUrl.trim() || !rtmpKey.trim() || (platform === "x" && (!broadcastId.trim() || !broadcastTitle.trim()))}
            className="rounded-md bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground hover:brightness-110 disabled:opacity-50"
          >
            {saving ? "Saving…" : connection ? "Update credentials" : "Save connection"}
          </button>
        </div>
      </form>
    </div>
  );
}
