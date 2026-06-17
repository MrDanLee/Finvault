'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { User } from '@finvault/shared';
import { api, refreshSession } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

/**
 * Destino del redirect tras un login OAuth (Google/GitHub).
 * El backend ya dejó la cookie de refresh; aquí obtenemos el access token y el
 * perfil, y entramos al dashboard.
 */
export default function OAuthCallbackPage() {
  const router = useRouter();
  const { setSession } = useAuth();

  useEffect(() => {
    void (async () => {
      const token = await refreshSession();
      if (token) {
        try {
          const { data } = await api.get<{ user: User }>('/auth/me');
          setSession(data.user, token);
          router.replace('/dashboard');
          return;
        } catch {
          /* cae al login */
        }
      }
      router.replace('/login');
    })();
  }, [router, setSession]);

  return (
    <div className="flex items-center justify-center text-muted-foreground">
      Completando inicio de sesión…
    </div>
  );
}
