import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // /compare charge tout le catalogue (Euronext, JustETF, Yahoo) : plus de 60 s.
  staticPageGenerationTimeout: 180,
};

export default nextConfig;
