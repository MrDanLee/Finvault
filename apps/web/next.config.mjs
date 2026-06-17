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
  // Optimización de imágenes: sirve formatos modernos (AVIF/WebP) y limita los
  // orígenes remotos permitidos (avatares de OAuth, etc.).
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
      { protocol: 'https', hostname: 'avatars.githubusercontent.com' },
    ],
  },
};

export default nextConfig;
