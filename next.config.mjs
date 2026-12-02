/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          {
            key: "Content-Security-Policy",
            // // connect-src * لأن المستخدم يختار أي مزود (OpenRouter/Ollama/localhost/n8n…)
            // // unsafe-inline/eval مطلوبة لـ Next.js
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob: *",
              "font-src 'self' data:",
              "connect-src 'self' *",
              "frame-ancestors 'self'",
            ].join("; "),
          },
        ],
      },
    ];
  },
};
export default nextConfig;
