/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",        // enables lean Docker build
  images: { unoptimized: true },
};

export default nextConfig;
