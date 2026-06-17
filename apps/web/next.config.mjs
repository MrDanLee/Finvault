/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Genera un build autocontenido para la imagen Docker de producción
  output: 'standalone',
  // El paquete compartido se transpila desde su fuente TypeScript
  transpilePackages: ['@finvault/shared'],
  experimental: {
    typedRoutes: true,
  },
};

export default nextConfig;
