'use client';

import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import type { CategorySlice } from '@/lib/api/finance';

/** Gasto por categoría (barras horizontales). */
export function CategoryBar({ data }: { data: CategorySlice[] }) {
  const chartData = data.map((s) => ({ name: s.categoryName, total: s.totalCents / 100 }));

  if (chartData.length === 0) {
    return <p className="py-12 text-center text-sm text-muted-foreground">Sin datos</p>;
  }

  return (
    <ResponsiveContainer width="100%" height={Math.max(200, chartData.length * 40)}>
      <BarChart data={chartData} layout="vertical" margin={{ left: 24 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
        <XAxis type="number" fontSize={12} />
        <YAxis type="category" dataKey="name" fontSize={12} width={100} />
        <Tooltip />
        <Bar dataKey="total" fill="#3b82f6" radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
