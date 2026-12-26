"use client";

import Link from "next/link";
import { Wallet, Building2, ChevronRight } from "lucide-react";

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
  const netPeers = netOwedToMe - netIOwe;

  return (
    <section className="space-y-3">
      {/* Apple Wallet Primary Balance Card */}
      <div className="p-6 md:p-7 rounded-[22px] border border-border-subtle bg-surface flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium text-fg-muted">Net balance</p>
          {loading ? (
            <div className="h-11 w-48 rounded-xl bg-surface-sunken animate-pulse mt-2" />
          ) : (
            <p className="text-4xl md:text-[42px] font-semibold tracking-[-0.03em] tabular-nums text-fg-primary mt-1 leading-none">
              ₹{fmt(netWorth)}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-4 text-[13px] text-fg-muted tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-positive" />
              Cash <strong className="font-semibold text-fg-primary">₹{fmt(cashBalance)}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-brand-accent" />
              Online <strong className="font-semibold text-fg-primary">₹{fmt(totalOnline)}</strong>
            </span>
            {(netOwedToMe > 0 || netIOwe > 0) && (
              <span>
                Peers{" "}
                <strong
                  className={`font-semibold ${netPeers >= 0 ? "text-positive" : "text-negative"}`}
                >
                  {netPeers >= 0 ? "+" : "-"}₹{fmt(Math.abs(netPeers))}
                </strong>
              </span>
            )}
          </div>
        </div>

        <Link
          href="/profile"
          className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-full bg-surface-sunken hover:opacity-85 active:scale-[0.98] text-fg-primary text-[13px] font-semibold transition-all min-h-[38px] shrink-0"
        >
          <span>Accounts</span>
          <ChevronRight className="w-3.5 h-3.5 text-fg-muted" />
        </Link>
      </div>

      {/* Individual Bank Account Pills */}
      {bankAccounts.length > 0 && (
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {bankAccounts.map((acc) => (
            <div
              key={acc.id}
              className="min-w-[164px] px-4 py-3 rounded-[16px] border border-border-subtle bg-surface flex items-center justify-between gap-4 shrink-0"
            >
              <span className="text-[13px] font-medium text-fg-muted truncate">{acc.name}</span>
              <span className="text-[14px] font-semibold tabular-nums text-fg-primary shrink-0">
                ₹{fmt(Number(acc.balance || 0))}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
