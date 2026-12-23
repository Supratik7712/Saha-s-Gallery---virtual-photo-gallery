/**
 * Stand-in for `@peculiar/x509`, wired up in vite.config.ts.
 *
 * The passkey library only needs that package to check manufacturer
 * certificates ("attestation"), which this app never asks for
 * (`attestationType: "none"`). The real package cannot start on the published
 * server and took every page down with it, so it is left out of the build.
 * If a device ever sends a certificate chain anyway, these classes throw and
 * the fingerprint setup is refused rather than accepted unchecked.
 */
function unsupported(): never {
  throw new Error("Device certificate checks are not supported.");
}

class Unsupported {
  constructor(..._args: unknown[]) {
    unsupported();
  }
}

export class X509Certificate extends Unsupported {}
export class X509ChainBuilder extends Unsupported {}
export class X509Crl extends Unsupported {}
export class BasicConstraintsExtension extends Unsupported {}
export class KeyUsagesExtension extends Unsupported {}
export class AuthorityKeyIdentifierExtension extends Unsupported {}
export class CRLDistributionPointsExtension extends Unsupported {}
export class SubjectKeyIdentifierExtension extends Unsupported {}
export const KeyUsageFlags = { keyCertSign: 4, cRLSign: 2 } as const;
