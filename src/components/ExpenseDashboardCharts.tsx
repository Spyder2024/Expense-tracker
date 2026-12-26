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

const APPLE_PALETTE_LIGHT = [
  "#007AFF", // Blue
  "#34C759", // Green
  "#FF9500", // Orange
  "#AF52DE", // Purple
  "#FF3B30", // Red
  "#5AC8FA", // Cyan
  "#8E8E93", // Gray
];

const APPLE_PALETTE_DARK = [
  "#0A84FF", // Blue
  "#30D158", // Green
  "#FF9F0A", // Orange
  "#BF5AF2", // Purple
  "#FF453A", // Red
  "#64D2FF", // Cyan
  "#98989D", // Gray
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
      if (amt <= 0) continue;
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
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="h-60 rounded-[20px] border border-border-subtle bg-surface animate-pulse" />
        <div className="h-60 rounded-[20px] border border-border-subtle bg-surface animate-pulse" />
      </div>
    );
  }

  const isDark = resolvedTheme === "dark";
  const palette = isDark ? APPLE_PALETTE_DARK : APPLE_PALETTE_LIGHT;
  const strokeColor = isDark ? "#0A84FF" : "#0071E3";
  const tickColor = isDark ? "#98989D" : "#6E6E73";
  const gridColor = isDark ? "#38383A" : "#E5E5EA";
  const hasData = pieData.length > 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Category Allocation */}
      <section className="p-6 rounded-[20px] border border-border-subtle bg-surface flex flex-col">
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="text-[15px] font-semibold tracking-tight text-fg-primary">
            Spending by category
          </h2>
          <span className="text-xs font-medium text-fg-muted">
            {pieData.length} {pieData.length === 1 ? "category" : "categories"}
          </span>
        </div>

        {!hasData ? (
          <div className="h-44 flex items-center justify-center rounded-2xl bg-surface-sunken/70 text-[13px] text-fg-muted">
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
                    innerRadius={54}
                    outerRadius={80}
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
              {pieData.slice(0, 6).map((entry, idx) => (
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
      <section className="p-6 rounded-[20px] border border-border-subtle bg-surface flex flex-col">
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="text-[15px] font-semibold tracking-tight text-fg-primary">
            Daily trend
          </h2>
          <span className="text-xs font-medium text-fg-muted">Your share</span>
        </div>

        {!hasData ? (
          <div className="h-44 flex items-center justify-center rounded-2xl bg-surface-sunken/70 text-[13px] text-fg-muted">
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
                        <p className="text-brand-accent tabular-nums font-semibold mt-0.5">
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
