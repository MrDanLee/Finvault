'use client';

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import type { MonthlyPoint } from '@/lib/api/finance';

/** Gráfica de área: ingresos vs gastos por mes. Importes en unidades (no centavos). */
export function MonthlyChart({ data }: { data: MonthlyPoint[] }) {
  const chartData = data.map((p) => ({
    month: p.month,
    Ingresos: p.incomeCents / 100,
    Gastos: p.expenseCents / 100,
  }));

  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
        <defs>
          <linearGradient id="inc" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#22c55e" stopOpacity={0.4} />
            <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="exp" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.4} />
            <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
        <XAxis dataKey="month" fontSize={12} />
        <YAxis fontSize={12} width={48} />
        <Tooltip />
        <Legend />
        <Area type="monotone" dataKey="Ingresos" stroke="#22c55e" fill="url(#inc)" />
        <Area type="monotone" dataKey="Gastos" stroke="#ef4444" fill="url(#exp)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}
