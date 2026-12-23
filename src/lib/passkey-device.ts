/** Remembers, per browser, that fingerprint sign-in was set up here. */
const FLAG = "saha-gallery-fingerprint";

export function rememberFingerprintDevice(): void {
  try {
    window.localStorage.setItem(FLAG, "1");
  } catch {
    // Storage can be unavailable in private windows; sign-in still works by button.
  }
}

export function forgetFingerprintDevice(): void {
  try {
    window.localStorage.removeItem(FLAG);
  } catch {
    // Nothing to forget.
  }
}

export function hasFingerprintDevice(): boolean {
  try {
    return window.localStorage.getItem(FLAG) === "1";
  } catch {
    return false;
  }
}

/** A short, readable name for the device being set up. */
export function describeDevice(): string {
  const ua = navigator.userAgent;
  const device = /iPhone/.test(ua)
    ? "iPhone"
    : /iPad/.test(ua)
      ? "iPad"
      : /Android/.test(ua)
        ? "Android phone"
        : /Mac/.test(ua)
          ? "Mac"
          : /Windows/.test(ua)
            ? "Windows PC"
            : "This device";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Chrome\//.test(ua)
      ? "Chrome"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Safari\//.test(ua)
          ? "Safari"
          : "";
  return browser ? `${device} · ${browser}` : device;
}
