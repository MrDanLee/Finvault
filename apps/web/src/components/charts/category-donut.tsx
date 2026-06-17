'use client';

import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from 'recharts';
import type { CategorySlice } from '@/lib/api/finance';

const COLORS = [
  '#3b82f6',
  '#f97316',
  '#a855f7',
  '#22c55e',
  '#ef4444',
  '#eab308',
  '#06b6d4',
  '#64748b',
];

/** Distribución de gasto por categoría (dona). */
export function CategoryDonut({ data }: { data: CategorySlice[] }) {
  const chartData = data.map((s) => ({ name: s.categoryName, value: s.totalCents / 100 }));

  if (chartData.length === 0) {
    return <p className="py-12 text-center text-sm text-muted-foreground">Sin datos</p>;
  }

  return (
    <ResponsiveContainer width="100%" height={280}>
      <PieChart>
        <Pie
          data={chartData}
          dataKey="value"
          nameKey="name"
          innerRadius={60}
          outerRadius={100}
          paddingAngle={2}
        >
          {chartData.map((_, i) => (
            <Cell key={i} fill={COLORS[i % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  );
}
