import { describe, expect, it } from "vitest";

import { resolveRelyingParty } from "../lib/passkey-origin";

describe("resolveRelyingParty", () => {
  it("accepts the gallery's own addresses", () => {
    expect(resolveRelyingParty("https://sahasgallery.online")).toEqual({
      origin: "https://sahasgallery.online",
      rpID: "sahasgallery.online",
    });
    expect(resolveRelyingParty("https://sahasgallery.lovable.app")?.rpID).toBe(
      "sahasgallery.lovable.app",
    );
  });

  it("shares one passkey between www and the bare domain", () => {
    expect(resolveRelyingParty("https://www.sahasgallery.online")).toEqual({
      origin: "https://www.sahasgallery.online",
      rpID: "sahasgallery.online",
    });
  });

  it("rejects other sites and insecure or missing origins", () => {
    expect(resolveRelyingParty("https://evil.example.com")).toBeNull();
    expect(resolveRelyingParty("https://someone-else.lovable.app")).toBeNull();
    expect(resolveRelyingParty("https://sahasgallery.online.evil.com")).toBeNull();
    expect(resolveRelyingParty("http://sahasgallery.online")).toBeNull();
    expect(resolveRelyingParty(null)).toBeNull();
    expect(resolveRelyingParty("not a url")).toBeNull();
  });
});
