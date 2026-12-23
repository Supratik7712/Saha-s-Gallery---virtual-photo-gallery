/** The site addresses where fingerprint sign-in may be set up and used. */
const ALLOWED_HOSTS = new Set([
  "sahasgallery.online",
  "www.sahasgallery.online",
  "sahasgallery.lovable.app",
  "localhost",
]);

/** Preview addresses always carry this project's id. */
const PROJECT_ID = "5ba30ab6-63f8-416d-b868-2cf60a140e46";

export interface RelyingParty {
  /** Exact origin the browser must have signed for. */
  origin: string;
  /** Domain the passkey is bound to. */
  rpID: string;
}

/**
 * Turns a request's Origin header into the passkey domain, or null when the
 * request does not come from one of the gallery's own addresses.
 */
export function resolveRelyingParty(originHeader: string | null | undefined): RelyingParty | null {
  if (!originHeader) return null;
  let url: URL;
  try {
    url = new URL(originHeader);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  const isLocal = host === "localhost";
  if (url.protocol !== "https:" && !(isLocal && url.protocol === "http:")) return null;
  const isPreview =
    host.includes(PROJECT_ID) &&
    (host.endsWith(".lovable.app") || host.endsWith(".lovableproject.com"));
  if (!ALLOWED_HOSTS.has(host) && !isPreview) return null;
  // www and the bare domain share one passkey.
  const rpID = host === "www.sahasgallery.online" ? "sahasgallery.online" : host;
  return { origin: url.origin, rpID };
}
