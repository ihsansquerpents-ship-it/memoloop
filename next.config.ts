import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  allowedDevOrigins: [
    "http://localhost:3000",
    "https://*.space-z.ai",
    "http://*.space-z.ai",
    "https://*.chat.z.ai",
    "http://*.chat.z.ai",
  ],
};

export default nextConfig;
