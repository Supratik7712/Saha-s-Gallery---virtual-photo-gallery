import { describe, expect, it } from "vitest";

import { isPublishedGalleryFile } from "@/lib/media-access";

const options = (fetchImpl: typeof fetch) => ({
  baseUrl: "https://backend.test",
  publicKey: "sb_publishable_test",
  fetchImpl,
});

describe("isPublishedGalleryFile", () => {
  it("allows a file that belongs to a gallery item", async () => {
    let requested = "";
    const allowed = await isPublishedGalleryFile(
      "photos/a b.jpg",
      options(async (input) => {
        requested = String(input);
        return Response.json([{ id: "1" }]);
      }),
    );
    expect(allowed).toBe(true);
    expect(new URL(requested).searchParams.get("file_path")).toBe("eq.photos/a b.jpg");
  });

  it("refuses a file no gallery item points to", async () => {
    expect(await isPublishedGalleryFile("private/x.jpg", options(async () => Response.json([])))).toBe(false);
  });

  it("refuses when the lookup fails", async () => {
    expect(
      await isPublishedGalleryFile("photos/a.jpg", options(async () => new Response("no", { status: 500 }))),
    ).toBe(false);
    expect(
      await isPublishedGalleryFile(
        "photos/a.jpg",
        options(async () => {
          throw new Error("offline");
        }),
      ),
    ).toBe(false);
  });
});
