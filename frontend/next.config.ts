import type { NextConfig } from "next";
import os from "os";

function getLocalDevOrigins(): string[] {
  const origins = [
    "localhost",
    "127.0.0.1",
    "localhost:3000",
    "127.0.0.1:3000",
    "*.loca.lt",
    "*.ngrok-free.app",
    "*.trycloudflare.com",
  ];
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const net of interfaces[name] || []) {
      if (net.family === "IPv4" && !net.internal) {
        origins.push(net.address);
        origins.push(`${net.address}:3000`);
      }
    }
  }
  return origins;
}

const nextConfig: NextConfig = {
  devIndicators: false,
  turbopack: {
    // Explicitly set the workspace root to the frontend directory.
    // Without this, Turbopack walks up to the root package-lock.json
    // and fails to resolve packages installed in frontend/node_modules.
    root: process.cwd(),
  },
  allowedDevOrigins: getLocalDevOrigins(),
  async rewrites() {
    const backendUrl = process.env.INTERNAL_API_URL || 'http://localhost:3001';
    return [
      {
        source: '/api/v1/:path*',
        destination: `${backendUrl}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;

