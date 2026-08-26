import { WifiOff } from 'lucide-react';

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <WifiOff aria-hidden="true" className="h-12 w-12 text-muted-foreground" />
      <h1 className="text-2xl font-bold">Sin conexión</h1>
      <p className="max-w-sm text-muted-foreground">
        No hay internet ahora mismo. Puedes seguir viendo los datos que ya habías cargado; se
        sincronizarán cuando vuelva la conexión.
      </p>
    </div>
  );
}
