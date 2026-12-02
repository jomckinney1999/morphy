/** @type {import('next').NextConfig} */
const nextConfig = {
  // A static site: there is no server to upload to, which is the point.
  output: "export",
  images: { unoptimized: true },
};
export default nextConfig;
