# Changelog

Notable changes to Saha's Gallery, newest first.

## 23 December 2026

### Live domain
- The gallery is now live on its own domain: **https://sahasgallery.online** (also reachable at `www.sahasgallery.online`).
- The sitemap and crawler rules point to the new address.

### Support me → Razorpay
- Every **Support me** button (top bar, contact section, footer) now opens a Razorpay page for voluntary tips, replacing the previous support link that stopped accepting payments.
- The contact row now reads "Leave a tip on Razorpay".

### Front page wording and typography
- The subtitle under "Saha's Gallery" — *A Virtual Experience of Photography & Film* — now uses the same Playfair Display italic as the title, with balanced sizes on phone, tablet and desktop.
- The gold tagline was shortened to "What I see through my lens. A part of S.Saha Photography." so the word "virtual" appears only once and the front page feels less crowded.
- Search and share titles were brought in line with the new wording.

### Fingerprint sign-in for the curator
- The curator can now open the private studio with their device's fingerprint, face or screen lock (passkeys / WebAuthn), alongside the existing Google and password sign-in.
- Devices are set up once from inside the studio, listed there, and can be removed at any time.
- Fingerprints never leave the device; only a public key is stored. The change passed an independent security review.

### Smoother, faster gallery
- The photo grid loads lighter, resized copies; the lightbox and downloads still use the full-quality original.
- Videos stream in ranges, so they start and seek without loading the whole file.
- Heavy blur effects were removed and entrance animations shortened for smoother scrolling on phones and older devices.

### Branding and housekeeping
- Year labels updated to **2027** in the top bar, footer copyright and upload form.
- New browser-tab icon (favicon) made from the About section portrait.
- Search-engine improvements: a clearer page heading and a `sitemap.xml` referenced from `robots.txt`.
- Fixed a build failure involving the automatically managed agent (MCP) routes.
- Routine dependency update; first unit tests added (Vitest).
