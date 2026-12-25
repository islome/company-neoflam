import type { NextConfig } from "next";
import { DEVICE_SIZES, IMAGE_SIZES, QUALITIES } from "./src/config/images";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    globalNotFound: true,
  },
  images: {
    // Photos are resized by our own /api/image, not by Vercel's optimizer (see src/lib/image-loader.ts).
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    qualities: QUALITIES,
    deviceSizes: DEVICE_SIZES,
    imageSizes: IMAGE_SIZES,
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
