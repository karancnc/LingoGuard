"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function SimpleBarChart({ data, x, y, label }: { data: Record<string, string | number>[]; x: string; y: string; label: string }) {
  if (data.length === 0) return <p className="text-sm text-muted-foreground">No {label} yet.</p>;
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid stroke="#e2e8f2" vertical={false} />
          <XAxis dataKey={x} tick={{ fontSize: 12 }} interval={0} angle={data.length > 6 ? -30 : 0} height={data.length > 6 ? 60 : 30} />
          <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
          <Tooltip />
          <Bar dataKey={y} fill="#3e4ed8" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
