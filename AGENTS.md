<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep gallery tab and lightbox navigation scroll-neutral (`resetScroll: false`) so browsing does not jump away from the collection.
- Keep public and curator form text at least 16px on phones to avoid automatic input zoom.
- Use native absolute external anchors with `target="_blank"` and `rel="noopener noreferrer"`; scripted redirects cannot override preview sandbox restrictions.
- Fingerprint sign-in uses WebAuthn passkeys (`@simplewebauthn`), verified in `src/lib/passkeys.server.ts`, then exchanged for a normal auth session; passkeys are bound to the site address, so new domains go in `src/lib/passkey-origin.ts`. Why: browser-fingerprint libraries are not proof of identity.
- `@peculiar/x509` is aliased to `src/lib/x509-unsupported.ts` in `vite.config.ts`. Why: the real package (via tsyringe/reflect-metadata) crashes the published server at start-up, and passkeys here never use attestation certificates. After changing server dependencies, run `bun run build` and load `dist/server/index.mjs` to catch publish-only crashes.
