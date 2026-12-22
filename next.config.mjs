/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  redirects() {
    return [
      { source: '/super-admin', destination: '/academies', permanent: true },
      { source: '/super-admin/academies/:path*', destination: '/academies/:path*', permanent: true },
    ];
  },
};

export default nextConfig;
