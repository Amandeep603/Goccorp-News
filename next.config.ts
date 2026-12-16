import type { NextConfig } from "next";

const cspHeader = `
  default-src 'self';
  script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://*.googletagmanager.com https://www.google-analytics.com https://static.cloudflareinsights.com https://pagead2.googlesyndication.com https://fundingchoicesmessages.google.com https://tpc.googlesyndication.com https://ep1.adtrafficquality.google https://ep2.adtrafficquality.google https://translate.google.com https://translate.googleapis.com https://translate-pa.googleapis.com https://platform.twitter.com https://cdn.syndication.twimg.com https://www.instagram.com https://*.cdninstagram.com;
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://www.gstatic.com https://platform.twitter.com;
  img-src 'self' data: blob: https: https://res.cloudinary.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://*.googletagmanager.com https://pagead2.googlesyndication.com https://tpc.googlesyndication.com https://googleads.g.doubleclick.net https://ep1.adtrafficquality.google https://ep2.adtrafficquality.google https://placehold.co https://images.unsplash.com https://*.unsplash.com https://www.google.com https://translate.google.com https://translate.googleapis.com https://www.gstatic.com https://*.vercel-storage.com https://*.blob.vercel-storage.com https://*.public.blob.vercel-storage.com https://wtcmngdkiorakwyh.public.blob.vercel-storage.com https://*.twimg.com https://*.cdninstagram.com https://*.instagram.com https://*.licdn.com https://i.ytimg.com https://*.youtube.com;
  font-src 'self' data: https://fonts.gstatic.com;
  connect-src 'self' https: https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://*.googletagmanager.com https://cloudflareinsights.com https://*.cloudflareinsights.com https://pagead2.googlesyndication.com https://fundingchoicesmessages.google.com https://ep1.adtrafficquality.google https://ep2.adtrafficquality.google https://translate.googleapis.com https://translate-pa.googleapis.com https://syndication.twitter.com https://cdn.syndication.twimg.com https://*.cdninstagram.com https://graph.instagram.com https://www.linkedin.com;
  frame-src 'self' data: blob: https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://ep1.adtrafficquality.google https://ep2.adtrafficquality.google https://fundingchoicesmessages.google.com https://www.google.com https://translate.google.com https://translate.googleapis.com https://www.youtube.com https://www.youtube-nocookie.com https://youtube.com https://www.instagram.com https://instagram.com https://platform.twitter.com https://twitter.com https://x.com https://www.linkedin.com https://linkedin.com;
  frame-ancestors 'none';
  form-action 'self';
  base-uri 'self';
  object-src 'none';
`;

const nextConfig: NextConfig = {
  htmlLimitedBots: /.*/,
  skipProxyUrlNormalize: true,
  images: { loader: "custom", loaderFile: "./lib/imageLoader.ts" },
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "govcorpnews.com" }],
        destination: "https://www.govcorpnews.com/:path*",
        permanent: true,
      },
      {
        source: "/feed.xml",
        destination: "/rss.xml",
        permanent: true,
      },
      {
        source: "/feed",
        destination: "/rss.xml",
        permanent: true,
      },
      {
        source: "/about",
        destination: "/about-us",
        permanent: true,
      },
      {
        source: "/contact",
        destination: "/contact-us",
        permanent: true,
      },
      {
        source: "/privacy",
        destination: "/privacy-policy",
        permanent: true,
      },
      {
        source: "/terms",
        destination: "/terms-of-use",
        permanent: true,
      },
      {
        source: "/terms-and-conditions",
        destination: "/terms-of-use",
        permanent: true,
      },
      {
        source: "/home",
        destination: "/",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: cspHeader.replace(/\s{2,}/g, " ").trim(),
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
