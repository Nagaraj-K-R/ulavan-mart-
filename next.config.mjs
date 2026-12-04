import os from "node:os";

const localNetworkIps = Object.values(os.networkInterfaces())
  .flat()
  .filter((iface) => iface && iface.family === "IPv4" && !iface.internal)
  .map((iface) => iface.address);

const envApiHost = (() => {
  const raw = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || "";
  try {
    return raw.trim() ? new URL(raw.trim()).hostname : null;
  } catch {
    return null;
  }
})();

/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  allowedDevOrigins: Array.from(
    new Set(
      ["localhost", "127.0.0.1", "192.168.1.*", ...localNetworkIps, envApiHost].filter(Boolean)
    )
  ),
  experimental: {
    agentFeedback: true,
    agentUpgrade: "security",
  },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    root: import.meta.dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "upload.wikimedia.org",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/api/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Allow-Methods", value: "GET,POST,PUT,PATCH,DELETE,OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type, Authorization, x-seller-id, x-user-id" },
        ],
      },
    ];
  },
  async rewrites() {
    const backendBase = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL;
    if (!backendBase) {
      return [];
    }
    const cleanUrl = backendBase.trim().replace(/\/+$/, "");
    return [
      {
        source: "/api/:path*",
        destination: `${cleanUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
