import type { NextConfig } from "next";
const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
    ];
  },
  async rewrites() {
    const backend = process.env.API_ORIGIN ?? "http://127.0.0.1:8080";
    return [{ source: "/api/:path*", destination: backend + "/api/:path*" }];
  },
};
export default config;
