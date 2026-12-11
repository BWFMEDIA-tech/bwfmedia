export function liveShareDetails(artistId: string, name: string, title: string) {
  const url = `https://tunevio.com/artist/${encodeURIComponent(artistId)}`;
  const text = `${name} is live on TUNEVIO!\n${title}\nJoin the live: ${url}`;
  return {
    url, text,
    sms: `sms:?body=${encodeURIComponent(text)}`,
    email: `mailto:?subject=${encodeURIComponent(`${name} is live on TUNEVIO`)}&body=${encodeURIComponent(text)}`,
  };
}