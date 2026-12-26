"use client";

import { useEffect, useMemo, useState } from "react";
import { useTheme } from "next-themes";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

interface ChartExpense {
  id: string;
  amount: number;
  category: string;
  date: string;
}

interface ExpenseDashboardChartsProps {
  expenses: ChartExpense[];
}

const BUTTER_PALETTE_LIGHT = [
  "#2C2415", // Espresso
  "#D49B1A", // Golden Butter
  "#286642", // Herb Sage
  "#A1352A", // Terracotta
  "#6E603B", // Warm Olive
  "#B89F5D", // Toasted Oat
];

const BUTTER_PALETTE_DARK = [
  "#F2CE63", // Cut Butter
  "#6EE7A0", // Fresh Sage
  "#F38679", // Soft Terracotta
  "#D8C596", // Oat Cream
  "#9E8C62", // Warm Brass
  "#FBF1CE", // Whipped Ivory
];

export function ExpenseDashboardCharts({ expenses }: ExpenseDashboardChartsProps) {
  const [mounted, setMounted] = useState(false);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    setMounted(true);
  }, []);

  const { pieData, lineData } = useMemo(() => {
    const categoryTotals: Record<string, number> = {};
    const trendMap: Record<string, number> = {};

    const sorted = [...expenses].sort((a, b) => a.date.localeCompare(b.date));

    for (const exp of sorted) {
      const amt = Number(exp.amount) || 0;
      categoryTotals[exp.category] = (categoryTotals[exp.category] || 0) + amt;

      const label = new Date(exp.date + "T00:00:00").toLocaleDateString("en-IN", {
        month: "short",
        day: "numeric",
      });
      trendMap[label] = (trendMap[label] || 0) + amt;
    }

    return {
      pieData: Object.entries(categoryTotals)
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value),
      lineData: Object.entries(trendMap).map(([date, amount]) => ({ date, amount })),
    };
  }, [expenses]);

  if (!mounted) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="h-60 rounded-2xl border border-border-subtle bg-surface animate-pulse" />
        <div className="h-60 rounded-2xl border border-border-subtle bg-surface animate-pulse" />
      </div>
    );
  }

  const isDark = resolvedTheme === "dark";
  const palette = isDark ? BUTTER_PALETTE_DARK : BUTTER_PALETTE_LIGHT;
  const strokeColor = isDark ? "#F2CE63" : "#2C2415";
  const tickColor = isDark ? "#B8A87E" : "#655A3E";
  const gridColor = isDark ? "#3D3322" : "#E2D39F";
  const hasData = expenses.length > 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Category Allocation */}
      <section className="p-6 rounded-2xl border border-border-subtle bg-surface flex flex-col">
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="text-base font-semibold tracking-tight text-fg-primary">
            Category allocation
          </h2>
          <span className="text-xs font-medium text-fg-muted">
            {pieData.length} {pieData.length === 1 ? "category" : "categories"}
          </span>
        </div>

        {!hasData ? (
          <div className="h-44 flex items-center justify-center rounded-xl bg-surface-sunken/60 text-sm text-fg-muted">
            Add an expense to see your breakdown
          </div>
        ) : (
          <>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={78}
                    paddingAngle={2}
                    dataKey="value"
                    stroke="none"
                  >
                    {pieData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={palette[index % palette.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const data = payload[0];
                      return (
                        <div className="px-3 py-2 rounded-xl bg-surface border border-border-strong text-xs">
                          <p className="font-semibold text-fg-primary">{data.name}</p>
                          <p className="text-fg-muted tabular-nums mt-0.5">
                            ₹{Number(data.value).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </p>
                        </div>
                      );
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-4 pt-3 border-t border-border-subtle flex flex-wrap gap-x-4 gap-y-2">
              {pieData.slice(0, 5).map((entry, idx) => (
                <div key={entry.name} className="flex items-center gap-1.5 text-xs text-fg-muted">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: palette[idx % palette.length] }}
                  />
                  <span>{entry.name}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Spending Velocity */}
      <section className="p-6 rounded-2xl border border-border-subtle bg-surface flex flex-col">
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="text-base font-semibold tracking-tight text-fg-primary">
            Spending velocity
          </h2>
          <span className="text-xs font-medium text-fg-muted">Daily total</span>
        </div>

        {!hasData ? (
          <div className="h-44 flex items-center justify-center rounded-xl bg-surface-sunken/60 text-sm text-fg-muted">
            Daily spending trends appear here
          </div>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lineData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fill: tickColor }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fill: tickColor }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const data = payload[0];
                    return (
                      <div className="px-3 py-2 rounded-xl bg-surface border border-border-strong text-xs">
                        <p className="text-fg-muted">{data.payload.date}</p>
                        <p className="text-negative tabular-nums font-semibold mt-0.5">
                          ₹{Number(data.value).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                      </div>
                    );
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="amount"
                  stroke={strokeColor}
                  strokeWidth={2.5}
                  dot={{ fill: strokeColor, r: 3 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}
