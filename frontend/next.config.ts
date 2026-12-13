import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",

  // The Initiative site moved from /koje-initiative to /initiative. Keep old
  // links (shared posts, bookmarks, search results) working.
  async redirects() {
    return [
      { source: "/koje-initiative", destination: "/initiative", permanent: true },
      { source: "/koje-initiative/:path*", destination: "/initiative/:path*", permanent: true },
    ];
  },

  images: {
    /**
     * The optimizer was off, so every visitor downloaded the full-size source
     * file — /public/images holds 21MB, with single photos up to 2.7MB. It
     * runs on the standalone Node server (sharp is installed), resizing and
     * re-encoding on first request and caching the result.
     *
     * `qualities` is required from Next 16: an unrestricted list would let
     * anyone request arbitrary re-encodes of your images. 75 is the default
     * and is the only value used here.
     */
    qualities: [75],

    // Serve modern formats where the browser accepts them, falling back to the
    // original otherwise. AVIF is smaller than WebP but slower to encode, so
    // WebP is listed first and AVIF only used when the browser prefers it.
    formats: ["image/webp"],

    // Cache a generated size for a year. These are static marketing photos —
    // when one changes it gets a new filename, so a long TTL is safe and keeps
    // the shared host from re-encoding the same photo repeatedly.
    minimumCacheTTL: 31536000,

    /**
     * Trimmed from the 8 default device widths to 4, and 7 image widths to 3.
     *
     * Encoding happens on first request, and this host is slow at it —
     * a single 2000px photo took roughly 100 seconds to resize the first time
     * someone asked for it, which is what made the gallery crawl. Every extra
     * width in these lists is another variant of every photo that some visitor
     * has to sit through.
     *
     * These cover what the site actually asks for: a phone, a tablet, a card
     * slot, and the lightbox stage. 2048 and 3840 are dropped outright —
     * nothing here is ever displayed that wide, and the sources are 2000px.
     */
    deviceSizes: [640, 828, 1080, 1920],
    imageSizes: [96, 128, 256],

    /**
     * Admin-uploaded event banners are served by the Laravel API under
     * /storage/..., so they are remote to Next and would 400 without an
     * allowlist. Derived from NEXT_PUBLIC_API_URL rather than hardcoded —
     * the API host differs between local and production, and a literal here
     * would silently stop optimizing every uploaded banner on one of them.
     */
    /**
     * Next 16 refuses to optimize images from localhost / private IPs, which
     * blanked every uploaded banner on cards during local development (the
     * API runs on localhost:1000). Allowed in development ONLY — in production
     * it would let anyone use the optimizer to probe the server's network.
     */
    dangerouslyAllowLocalIP: process.env.NODE_ENV === "development",

    remotePatterns: (() => {
      // Same fallback utils/api.ts uses, so local dev without a .env.local
      // still allowlists the local API's /storage path.
      const api =
        process.env.NEXT_PUBLIC_API_URL ||
        (process.env.NODE_ENV === "production"
          ? undefined
          : "http://localhost:1000/api");
      if (!api) return [];

      try {
        const { protocol, hostname, port } = new URL(api);
        return [
          {
            protocol: protocol.replace(":", "") as "http" | "https",
            hostname,
            port,
            pathname: "/storage/**",
          },
        ];
      } catch {
        // A malformed URL is already fatal in utils/api.ts; do not double-fail
        // the build here, just skip the allowlist.
        return [];
      }
    })(),
  },
};

export default nextConfig;
