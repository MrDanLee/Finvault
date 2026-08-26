import { cn } from '@/lib/utils';

interface FinVaultLogoProps {
  className?: string;
  showName?: boolean;
}

export function FinVaultLogo({ className, showName = true }: FinVaultLogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2 font-bold', className)}>
      <svg aria-hidden="true" viewBox="0 0 48 48" className="h-7 w-7 shrink-0" fill="none">
        <rect width="48" height="48" rx="12" className="fill-primary" />
        <path
          d="M13 19.5h22M15.5 19.5v13M22 19.5v13M28.5 19.5v13M35 32.5H13M12 36h24M11.5 16l12.5-6 12.5 6H11.5Z"
          className="stroke-primary-foreground"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showName && <span>FinVault</span>}
    </span>
  );
}
