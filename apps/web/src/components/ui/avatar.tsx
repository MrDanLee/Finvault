import Image from 'next/image';
import { UserCircle } from 'lucide-react';

/**
 * Avatar del usuario optimizado con next/image (lazy load, redimensionado y
 * formatos modernos automáticos). Si no hay imagen, muestra un icono.
 */
export function Avatar({
  src,
  alt,
  size = 32,
}: {
  src: string | null | undefined;
  alt: string;
  size?: number;
}) {
  if (!src) {
    return <UserCircle className="text-muted-foreground" style={{ width: size, height: size }} />;
  }
  return (
    <Image src={src} alt={alt} width={size} height={size} className="rounded-full object-cover" />
  );
}
