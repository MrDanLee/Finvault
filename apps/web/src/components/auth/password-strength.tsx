'use client';

import { checkPasswordStrength } from '@finvault/shared';
import { cn } from '@/lib/utils';

const LABELS = ['Muy débil', 'Débil', 'Aceptable', 'Buena', 'Fuerte'];
const COLORS = ['bg-destructive', 'bg-destructive', 'bg-yellow-500', 'bg-blue-500', 'bg-green-500'];

/** Barra visual de fortaleza de contraseña (0–4). */
export function PasswordStrength({ password }: { password: string }) {
  if (!password) return null;
  const { score } = checkPasswordStrength(password);

  return (
    <div className="space-y-1">
      <div className="flex gap-1">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={cn(
              'h-1 flex-1 rounded-full transition-colors',
              i < score ? COLORS[score] : 'bg-muted',
            )}
          />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{LABELS[score]}</p>
    </div>
  );
}
