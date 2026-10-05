import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Avoid periodic Tracker status/snapshot request noise in development.
  // Server/compilation errors remain visible; browser diagnostics stay in DevTools.
  logging: {
    browserToTerminal: false,
    incomingRequests: {
      ignore: [/^\/api\/fx-tracker(?:\/refresh)?(?:\?.*)?$/],
    },
  },
};

export default nextConfig;
