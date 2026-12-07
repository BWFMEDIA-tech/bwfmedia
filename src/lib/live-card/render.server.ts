import template from "@/assets/tunevio-live-card-single-label.png.asset.json";
import logo from "@/assets/tunevio-live-share-logo.png.asset.json";
import fontUrl from "./inter.ttf?url";
import theme from "@/styles.css?raw";
import { escapeCardText } from "./preview";

// Only fixed bundled assets are cached; no account records or signed photos are retained.
const assets = new Map<string, Promise<Uint8Array>>();
async function readImage(url: string): Promise<Uint8Array> {
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error("Card artwork unavailable");
  if (Number(response.headers.get("content-length") ?? 0) > 10_000_000) throw new Error("Artwork too large");
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length > 10_000_000) throw new Error("Artwork too large");
  return bytes;
}
function bundled(path: string, origin: string) {
  const url = new URL(path, origin).href;
  let promise = assets.get(url);
  if (!promise) {
    promise = readImage(url).catch((error) => { assets.delete(url); throw error; });
    assets.set(url, promise);
  }
  return promise;
}
function imageData(bytes: Uint8Array, mime = "image/png") {
  return `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
}
function token(name: string) {
  const value = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{3,8})[;\\s]`).exec(theme)?.[1];
  if (!value) throw new Error("Card theme unavailable");
  return value;
}
function lines(value: string, width: number, count = 2) {
  const result: string[] = [];
  const words = value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 160).split(/\s+/);
  let line = "";
  for (const word of words) {
    if (line && (line + " " + word).length > width) { result.push(line); line = ""; }
    line += (line ? " " : "") + word;
  }
  if (line) result.push(line);
  return result.slice(0, count).map((part, index) => escapeCardText(part.slice(0, width) + (index === count - 1 && result.length > count ? "…" : "")));
}

export async function renderLiveCard(input: { origin: string; name: string; photo: string | null; title: string; genre: string | null; viewers: number; live: boolean }) {
  const [background, brand, font] = await Promise.all([bundled(template.url, input.origin), bundled(logo.url, input.origin), bundled(fontUrl, input.origin)]);
  // Photos come only from the existing public profile reader, never request URL parameters.
  let photo: string | null = null;
  if (input.photo?.startsWith("https://")) {
    try {
      const url = new URL(input.photo);
      const approvedHosts = [new URL(import.meta.env.VITE_SUPABASE_URL).hostname, "tunevio.com"];
      if (approvedHosts.includes(url.hostname)) {
        const bytes = await readImage(url.href);
        photo = imageData(bytes, bytes[0] === 137 ? "image/png" : "image/jpeg");
      }
    } catch { /* An unavailable photo must not break the branded link preview. */ }
  }
  const text = token("foreground"), cyan = token("primary"), blue = token("brand-blue"), label = token("live-share-label"), copy = token("live-share-copy");
  const name = lines(input.name, 22, 1)[0] ?? "Artist";
  const titleSize = input.title.length > 24 ? 32 : 43;
  const title = lines(input.title, titleSize === 43 ? 17 : 23);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1144 600">
    <defs><clipPath id="photo"><circle cx="209" cy="217" r="156"/></clipPath></defs>
    <rect width="1144" height="600" fill="${label}"/>
    <g transform="translate(0 16)">
    <image width="1144" height="568" preserveAspectRatio="none" href="${imageData(background)}"/>
    <image x="841" y="69" width="263" height="294" preserveAspectRatio="xMidYMid meet" href="${imageData(brand)}"/>
    ${photo ? `<image x="53" y="61" width="312" height="312" preserveAspectRatio="xMidYMid slice" clip-path="url(#photo)" href="${photo}"/>` : `<circle cx="209" cy="217" r="156" fill="${label}"/><text x="209" y="235" text-anchor="middle" font-size="54" fill="${cyan}">♫</text>`}
    <g font-family="Inter" fill="${text}">
    <rect x="65" y="355" width="288" height="53" rx="27" fill="${label}" stroke="${copy}"/>
    <text x="192" y="389" text-anchor="middle" font-size="20" font-weight="600">${name}</text>
    <circle cx="330" cy="381" r="13" fill="${blue}"/><path d="m323 381 5 5 9-10" fill="none" stroke="${text}" stroke-width="3"/>
    <rect x="416" y="73" width="178" height="44" rx="22" fill="${label}" stroke="${cyan}"/>
    <circle cx="440" cy="95" r="8" fill="${cyan}"/><text x="458" y="103" font-size="23" fill="${cyan}" font-weight="600">${input.live ? "LIVE NOW" : "TUNEVIO"}</text>
    ${title.map((line, index) => `<text x="416" y="${178 + index * 39}" font-size="${titleSize}" font-weight="700">${line}</text>`).join("")}
    <text x="416" y="260" font-size="22" fill="${copy}">Pull up and vibe with me.</text><text x="416" y="291" font-size="22" fill="${copy}">New music. Real conversations.</text>
    <text x="416" y="344" font-size="20">${escapeCardText((input.genre ?? "Music").slice(0, 16))}</text><text x="416" y="366" font-size="14" fill="${copy}">Genre</text>
    <text x="565" y="344" font-size="20">${input.live ? "Live" : "Artist"}</text><text x="565" y="366" font-size="14" fill="${copy}">Session</text>
    ${input.live ? `<text x="690" y="344" font-size="20">${Math.max(0, input.viewers).toLocaleString("en-US")}</text><text x="690" y="366" font-size="14" fill="${copy}">Watching</text>` : ""}
    <text x="75" y="480" font-size="24" fill="${cyan}">Watch, Connect &amp; Grow on Tunevio</text>
    ${!input.live ? `<rect x="720" y="447" width="351" height="66" rx="16" fill="${label}"/><text x="895" y="490" text-anchor="middle" font-size="33" font-weight="700">VIEW PROFILE</text>` : ""}
    </g></g></svg>`;
  const { Resvg } = await import("@cf-wasm/resvg");
  const renderer = await Resvg.async(svg, { font: { fontBuffers: [font], loadSystemFonts: false, defaultFontFamily: "Inter" } });
  try {
    const image = renderer.render();
    try { return new Uint8Array(image.asPng()).buffer; } finally { image.free(); }
  } finally { renderer.free(); }
}