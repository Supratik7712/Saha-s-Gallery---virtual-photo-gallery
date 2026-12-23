import { createFileRoute } from "@tanstack/react-router";

import { isPublishedGalleryFile } from "@/lib/media-access";

const BUCKET = "gallery";
const ALLOWED_WIDTHS = new Set([480, 800, 1200]);

/**
 * Public media stream for the private "gallery" storage bucket.
 * Gallery content is intentionally public, but only files that belong to a
 * published gallery item are served; any other object in the bucket is a 404.
 * Files are piped straight from
 * storage (never buffered in memory), with long-lived cache headers, HTTP
 * Range passthrough so videos start and seek quickly, optional forced
 * download (?download=1) and optional smaller photo copies (?w=800).
 */
export const Route = createFileRoute("/api/media/$")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const path = (params._splat ?? "").replace(/^\/+/, "");
        if (!path || path.includes("..")) {
          return new Response("Bad request", { status: 400 });
        }

        const baseUrl = process.env["SUPABASE_URL"];
        const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
        const publicKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
        if (!baseUrl || !key || !publicKey) return new Response("Unavailable", { status: 503 });

        if (!(await isPublishedGalleryFile(path, { baseUrl, publicKey }))) {
          return new Response("Not found", { status: 404 });
        }

        const authHeaders = new Headers({ apikey: key });
        // New-style keys are opaque and travel as apikey only.
        if (!key.startsWith("sb_")) authHeaders.set("Authorization", `Bearer ${key}`);

        const encodedPath = path
          .split("/")
          .map((segment) => encodeURIComponent(segment))
          .join("/");
        const url = new URL(request.url);
        const download = url.searchParams.has("download");
        const width = Number.parseInt(url.searchParams.get("w") ?? "", 10);

        let upstream: Response | null = null;
        if (!download && ALLOWED_WIDTHS.has(width)) {
          const resized = await fetch(
            `${baseUrl}/storage/v1/render/image/authenticated/${BUCKET}/${encodedPath}?width=${width}&quality=78&resize=contain`,
            { headers: authHeaders },
          );
          if (resized.ok) upstream = resized;
          else await resized.body?.cancel();
        }

        if (!upstream) {
          const headers = new Headers(authHeaders);
          const range = request.headers.get("range");
          if (range) headers.set("Range", range);
          upstream = await fetch(
            `${baseUrl}/storage/v1/object/authenticated/${BUCKET}/${encodedPath}`,
            { headers },
          );
        }

        if (upstream.status === 416) {
          await upstream.body?.cancel();
          return new Response("Range not satisfiable", { status: 416 });
        }
        if (!upstream.ok) {
          await upstream.body?.cancel();
          return new Response("Not found", { status: 404 });
        }

        const filename = path.split("/").pop() || "saha-gallery";
        const headers = new Headers({
          "cache-control": "public, max-age=31536000, immutable",
          "content-disposition": `${download ? "attachment" : "inline"}; filename="${encodeURIComponent(filename)}"`,
          "accept-ranges": "bytes",
          "content-type": upstream.headers.get("content-type") ?? "application/octet-stream",
        });
        for (const name of ["content-length", "content-range"]) {
          const value = upstream.headers.get(name);
          if (value) headers.set(name, value);
        }

        return new Response(upstream.body, { status: upstream.status, headers });
      },
    },
  },
});
