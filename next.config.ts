import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Server-side print-file generation needs the font files and native canvas at runtime.
  serverExternalPackages: ["@napi-rs/canvas", "pdf-lib", "@pdf-lib/fontkit"],
  outputFileTracingIncludes: {
    "/api/**/*": ["./public/fonts/**/*"],
  },
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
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
