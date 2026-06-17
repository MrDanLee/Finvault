import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function StatCard({
  title,
  value,
  hint,
  hintColor,
}: {
  title: string;
  value: string;
  hint?: string | undefined;
  hintColor?: 'green' | 'red' | 'muted' | undefined;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {hint && (
          <p
            className={cn(
              'mt-1 text-xs',
              hintColor === 'green' && 'text-green-600',
              hintColor === 'red' && 'text-destructive',
              (!hintColor || hintColor === 'muted') && 'text-muted-foreground',
            )}
          >
            {hint}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
