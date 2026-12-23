/**
 * The media route may only hand out files that belong to a gallery item the
 * public can already see. Anything else in the storage bucket stays private.
 * The lookup uses the public key, so it sees exactly what a visitor may see.
 */
export async function isPublishedGalleryFile(
  filePath: string,
  options: { baseUrl: string; publicKey: string; fetchImpl?: typeof fetch },
): Promise<boolean> {
  const doFetch = options.fetchImpl ?? fetch;
  const query = new URLSearchParams({ select: "id", file_path: `eq.${filePath}`, limit: "1" });
  const headers = new Headers({ apikey: options.publicKey, accept: "application/json" });
  // New-style keys are opaque and travel as apikey only.
  if (!options.publicKey.startsWith("sb_")) {
    headers.set("Authorization", `Bearer ${options.publicKey}`);
  }
  try {
    const response = await doFetch(`${options.baseUrl}/rest/v1/media_items?${query}`, { headers });
    if (!response.ok) {
      await response.body?.cancel();
      return false;
    }
    const rows: unknown = await response.json();
    return Array.isArray(rows) && rows.length > 0;
  } catch {
    return false;
  }
}
