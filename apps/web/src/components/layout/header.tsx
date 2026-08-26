import { ThemeToggle } from '@/components/layout/theme-toggle';
import { LanguageToggle } from '@/components/layout/language-toggle';
import { UserMenu } from '@/components/layout/user-menu';
import { NotificationCenter } from '@/components/notifications/notification-center';
import { FinVaultLogo } from '@/components/brand/finvault-logo';

export function Header() {
  return (
    <header className="flex h-16 items-center justify-between border-b bg-card px-4 md:px-6">
      <FinVaultLogo className="text-sm md:hidden" />
      <div className="flex-1" />
      <div className="flex items-center gap-2">
        <LanguageToggle />
        <ThemeToggle />
        <NotificationCenter />
        <UserMenu />
      </div>
    </header>
  );
}
