/** Reserve a tab during the click, before requesting an authorized private URL. */
export async function openContractFile(getUrl: () => Promise<{ url: string }>) {
  const tab = window.open("about:blank", "_blank");
  if (!tab) throw new Error("Allow pop-ups for Tunevio, then try opening the contract again.");
  tab.opener = null;
  try {
    const { url } = await getUrl();
    const destination = new URL(url);
    if (destination.protocol !== "https:") throw new Error("Could not open this contract securely");
    if (tab.closed) return;
    tab.location.replace(destination.href);
  } catch (error) {
    tab.close();
    throw error;
  }
}