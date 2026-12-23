import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.SYNAPSE_RESPONSIVE_UI_TEST === "1" ? { devIndicators: false } : {}),
  allowedDevOrigins: process.env.CODEX_PREVIEW_HOST
    ? [process.env.CODEX_PREVIEW_HOST]
    : [],
};

export default nextConfig;
