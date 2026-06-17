'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';

interface Command {
  label: string;
  href: string;
  keywords?: string;
}

const COMMANDS: Command[] = [
  { label: 'Ir al Dashboard', href: '/dashboard', keywords: 'inicio home' },
  { label: 'Transacciones', href: '/transactions', keywords: 'movimientos gastos ingresos' },
  { label: 'Cuentas', href: '/accounts', keywords: 'bancos saldo' },
  { label: 'Presupuestos', href: '/budgets', keywords: 'límites' },
  { label: 'Metas de ahorro', href: '/goals', keywords: 'objetivos' },
  { label: 'Estadísticas', href: '/stats', keywords: 'analíticas gráficas' },
  { label: 'Alertas', href: '/alerts', keywords: 'avisos notificaciones' },
  { label: 'Facturación', href: '/billing', keywords: 'pagos suscripción tarjetas' },
  { label: 'Planes y precios', href: '/pricing', keywords: 'upgrade pro' },
  { label: 'Mi perfil', href: '/profile', keywords: 'cuenta ajustes' },
];

/**
 * Command palette estilo Linear/Vercel (Cmd/Ctrl+K). Búsqueda rápida y
 * navegación por teclado: ↑/↓ para moverse, Enter para ir, Esc para cerrar.
 * Lo aman los power users y demuestra atención al detalle.
 */
export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Atajo global Cmd/Ctrl+K para abrir/cerrar.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === 'Escape') setOpen(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMANDS;
    return COMMANDS.filter(
      (c) => c.label.toLowerCase().includes(q) || c.keywords?.toLowerCase().includes(q),
    );
  }, [query]);

  function go(index: number) {
    const cmd = results[index];
    if (!cmd) return;
    setOpen(false);
    router.push(cmd.href);
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-black/50 p-4 pt-[15vh]"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b px-4">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, results.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                go(active);
              }
            }}
            placeholder="Buscar acción o página…"
            className="h-12 w-full bg-transparent text-sm outline-none"
          />
          <kbd className="rounded border px-1.5 py-0.5 text-[10px] text-muted-foreground">ESC</kbd>
        </div>
        <ul className="max-h-80 overflow-y-auto p-2">
          {results.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-muted-foreground">Sin resultados</li>
          )}
          {results.map((c, i) => (
            <li key={c.href}>
              <button
                onMouseEnter={() => setActive(i)}
                onClick={() => go(i)}
                className={`flex w-full items-center rounded-md px-3 py-2 text-left text-sm ${
                  i === active ? 'bg-accent text-accent-foreground' : ''
                }`}
              >
                {c.label}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
