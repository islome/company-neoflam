import type { NextConfig } from "next";

// Product photos uploaded in the 3D Studio live in Supabase Storage.
const supabaseImages = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? [new URL(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/**`)]
  : [];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    globalNotFound: true,
  },
  images: {
    // 75 for everything by default; 90 for product photos (ProductImage), where smooth ceramic surfaces and soft
    // shadows show compression at 75.
    qualities: [75, 90],
    // Resizing a photo is the slow part, and it happens once per photo and width. So: few widths, kept for 31 days.
    // Safe for replaced photos: every upload in the studio gets a new file name.
    deviceSizes: [640, 828, 1080, 1920],
    minimumCacheTTL: 60 * 60 * 24 * 31,
    // Brand imagery is served from the Neoflam global site for now.
    // Swap to local files in /public (or Supabase Storage) before launch.
    remotePatterns: [
      new URL("https://neoflam.com/en/img/**"),
      new URL("https://neoflam.com/upload/**"),      ...supabaseImages,
    ],
  },
  // Files in public/images have no hash in their name, so by default browsers ask for them again on every visit.
  // After changing one of these files under the same name, visitors can see the old one for up to a day.
  async headers() {
    return [
      {
        source: "/images/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
