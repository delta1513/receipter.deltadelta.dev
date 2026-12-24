import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  // For the error report: the source maps decode its stack trace, and the commit identifies the build.
  // Cloudflare Workers Builds sets WORKERS_CI_COMMIT_SHA.
  productionBrowserSourceMaps: true,
  env: { NEXT_PUBLIC_COMMIT: process.env.WORKERS_CI_COMMIT_SHA ?? "local build" },
};

export default nextConfig;
