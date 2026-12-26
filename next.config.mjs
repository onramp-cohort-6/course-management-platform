/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.INVITATION_TEST_SERVER === '1' ? '.next/invitation-tests' : '.next',
  reactStrictMode: true,
  redirects() {
    return [
      { source: '/super-admin', destination: '/academies', permanent: true },
      { source: '/super-admin/academies/:path*', destination: '/academies/:path*', permanent: true },
    ];
  },
};

export default nextConfig;
