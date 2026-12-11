// Plugin-style registry of external streaming destinations.
// Add a new platform by appending to STREAM_PLATFORMS — no changes needed
// anywhere else in Stream Studio.

export type StreamPlatformKey = "twitch" | "youtube" | "facebook" | "kick" | "instagram" | "x";

export type StreamPlatform = {
  key: StreamPlatformKey;
  label: string;
  // Brand accent (tailwind class) used for the platform's badge.
  badgeClass: string;
  // "oauth"  — starts an OAuth flow at /api/oauth/{key}/start
  // "manual" — user pastes an RTMP URL + stream key (used by Kick today,
  //            since Kick has no public OAuth broadcasting API yet).
  authKind: "oauth" | "manual";
  // Manual RTMP destinations use independent LiveKit outputs. OAuth-only
  // connections remain profile handoffs until those providers supply RTMP details.
  supportsBroadcast: boolean;
  helpText: string;
};

export const STREAM_PLATFORMS: StreamPlatform[] = [
  {
    key: "twitch",
    label: "Twitch",
    badgeClass: "bg-[#9146FF]",
    authKind: "oauth",
    supportsBroadcast: false,
    helpText: "Link your Twitch channel to simulcast alongside Tunevio.",
  },
  {
    key: "youtube",
    label: "YouTube",
    badgeClass: "bg-[#FF0000]",
    authKind: "oauth",
    supportsBroadcast: false,
    helpText: "Link YouTube to broadcast to your channel's live stream.",
  },
  {
    key: "facebook",
    label: "Facebook",
    badgeClass: "bg-[#1877F2]",
    authKind: "oauth",
    supportsBroadcast: false,
    helpText: "Link Facebook to go live on your page.",
  },
  {
    key: "kick",
    label: "Kick",
    badgeClass: "bg-[#53FC18] text-black",
    authKind: "manual",
    supportsBroadcast: true,
    helpText:
      "In Kick Creator Dashboard → Channel → Stream URL and Key, copy the RTMP/RTMPS URL and stream key. Use a fresh key after resetting it.",
  },
  {
    key: "instagram",
    label: "Instagram Live",
    badgeClass: "bg-secondary text-secondary-foreground",
    authKind: "manual",
    supportsBroadcast: true,
    helpText:
      "Eligible professional accounts can open Instagram Live Producer on instagram.com, create a Live, then copy its RTMPS URL and fresh session stream key. Start here, then publish from Instagram's preview.",
  },
  {
    key: "x",
    label: "X (Twitter)",
    badgeClass: "bg-muted text-foreground",
    authKind: "manual",
    supportsBroadcast: true,
    helpText:
      "In X Media Studio Producer, create a broadcast and attach an RTMP source. Enter its broadcast ID and title plus the source's exact regional RTMP/RTMPS URL and stream key. Start here, then publish the prepared broadcast in X.",
  },
];

export function getPlatform(key: string): StreamPlatform | undefined {
  return STREAM_PLATFORMS.find((p) => p.key === key);
}

export function isStreamPlatformKey(key: string): key is StreamPlatformKey {
  return STREAM_PLATFORMS.some((platform) => platform.key === key);
}