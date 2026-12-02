/** @type {import('next').NextConfig} */
const nextConfig = {
  // The shared package is plain JavaScript source, so Next compiles it with the app.
  transpilePackages: ['@chalkline/shared'],
};

export default nextConfig;
