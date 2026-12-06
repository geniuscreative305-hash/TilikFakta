/** @type {import('next').NextConfig} */
const baseCspDirectives = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  "connect-src 'self' blob: data: https://cdn.jsdelivr.net https://tessdata.projectnaptha.com",
  "worker-src 'self' blob: https://cdn.jsdelivr.net",
  "child-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'"
];

const strictCsp = baseCspDirectives.concat(["frame-ancestors 'none'"]).join("; ");
const embedCsp = baseCspDirectives.concat(["frame-ancestors *"]).join("; ");

const commonHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()"
  },
  { key: "X-DNS-Prefetch-Control", value: "off" }
];

const nextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/((?!embed(?:/|$)).*)",
        headers: [
          ...commonHeaders,
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: strictCsp }
        ]
      },
      {
        source: "/embed/:path*",
        headers: [
          ...commonHeaders,
          { key: "Content-Security-Policy", value: embedCsp }
        ]
      }
    ];
  }
};

export default nextConfig;

