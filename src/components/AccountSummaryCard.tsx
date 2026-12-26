"use client";

import Link from "next/link";
import { Wallet, Building2, Settings2 } from "lucide-react";

export interface BankAccountSummary {
  id: string;
  name: string;
  balance: number;
}

interface AccountSummaryCardProps {
  cashBalance: number;
  legacyBankBalance: number;
  bankAccounts: BankAccountSummary[];
  netOwedToMe: number;
  netIOwe: number;
  loading?: boolean;
}

function fmt(value: number) {
  return value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function AccountSummaryCard({
  cashBalance,
  legacyBankBalance,
  bankAccounts,
  netOwedToMe,
  netIOwe,
  loading = false,
}: AccountSummaryCardProps) {
  const totalOnline =
    legacyBankBalance + bankAccounts.reduce((sum, acc) => sum + Number(acc.balance || 0), 0);
  const netWorth = cashBalance + totalOnline + netOwedToMe - netIOwe;

  return (
    <section className="space-y-4">
      {/* Primary Balance Strip */}
      <div className="p-6 md:p-7 rounded-2xl border border-border-subtle bg-surface flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-fg-muted">Total net worth</p>
          {loading ? (
            <div className="h-10 w-44 rounded-lg bg-surface-sunken animate-pulse mt-2" />
          ) : (
            <p className="text-3xl md:text-4xl font-semibold tracking-tight tabular-nums text-fg-primary mt-1">
              ₹{fmt(netWorth)}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-xs text-fg-muted tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-positive" />
              Cash: <strong className="font-semibold text-fg-primary">₹{fmt(cashBalance)}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-fg-muted" />
              Online: <strong className="font-semibold text-fg-primary">₹{fmt(totalOnline)}</strong>
            </span>
            {(netOwedToMe > 0 || netIOwe > 0) && (
              <span>
                Net peers:{" "}
                <strong
                  className={`font-semibold ${
                    netOwedToMe - netIOwe >= 0 ? "text-positive" : "text-negative"
                  }`}
                >
                  {netOwedToMe - netIOwe >= 0 ? "+" : "-"}₹{fmt(Math.abs(netOwedToMe - netIOwe))}
                </strong>
              </span>
            )}
          </div>
        </div>

        <Link
          href="/profile"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-border-subtle bg-surface-sunken hover:border-border-strong text-fg-primary text-xs font-semibold transition-colors min-h-[42px] shrink-0"
        >
          <Settings2 className="w-3.5 h-3.5 text-fg-muted" />
          <span>Edit accounts</span>
        </Link>
      </div>

      {/* Individual Bank Accounts Row (only when multiple accounts exist) */}
      {bankAccounts.length > 0 && (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {bankAccounts.map((acc) => (
            <div
              key={acc.id}
              className="min-w-[170px] px-4 py-3 rounded-xl border border-border-subtle bg-surface flex items-center justify-between gap-4 shrink-0"
            >
              <span className="text-xs font-medium text-fg-muted truncate">{acc.name}</span>
              <span className="text-sm font-semibold tabular-nums text-fg-primary shrink-0">
                ₹{fmt(Number(acc.balance || 0))}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
