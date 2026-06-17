'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { LogOut } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/ui/avatar';

export function UserMenu() {
  const { user, logout } = useAuth();
  const router = useRouter();

  async function handleLogout() {
    await logout();
    router.replace('/login');
  }

  return (
    <div className="flex items-center gap-2">
      <Link
        href="/profile"
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <Avatar src={user?.avatarUrl} alt={user?.name ?? 'Usuario'} size={24} />
        <span className="hidden sm:inline">{user?.name ?? user?.email}</span>
      </Link>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Cerrar sesión"
        onClick={() => void handleLogout()}
      >
        <LogOut className="h-5 w-5" />
      </Button>
    </div>
  );
}
