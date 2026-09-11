import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // pdf-parse (via pdfjs-dist) loads worker/canvas files at runtime that must
  // not be bundled by Turbopack, otherwise serverless deploys fail with
  // "DOMMatrix is not defined". Keep them external so the worker resolves.
  serverExternalPackages: ["pdf-parse", "@napi-rs/canvas"],
};

export default nextConfig;
