/** @type {import('next').NextConfig} */
const nextConfig = {
  // The shared package is plain JavaScript source, so Next compiles it with the app.
  transpilePackages: ['@chalkline/shared'],

  // The icon is app/icon.svg, but browsers and crawlers still ask for /favicon.ico directly.
  // Temporary (307), so adding a real favicon.ico later is not cached away.
  redirects() {
    return [{ source: '/favicon.ico', destination: '/icon.svg', permanent: false }];
  },
};

export default nextConfig;
