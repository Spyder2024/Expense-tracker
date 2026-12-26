"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  Plus,
  Trash2,
  Calendar,
  Tag,
  X,
  Loader2,
  Wallet,
  Building2,
  FileText,
  Zap,
  Users,
  Check,
  Undo2,
  ShoppingBag,
} from "lucide-react";
import { ExpenseDashboardCharts } from "@/components/ExpenseDashboardCharts";
import { AccountSummaryCard, type BankAccountSummary } from "@/components/AccountSummaryCard";
import {
  EXPENSE_CATEGORIES,
  DEFAULT_CATEGORY,
  getCategoryIcon,
} from "@/lib/constants/categories";

interface PersonalExpense {
  id: string;
  user_id: string;
  amount: number;
  paid_total: number | null;
  category: string;
  account_type: "Cash" | "Bank";
  bank_account_id: string | null;
  description: string | null;
  date: string;
  created_at: string;
}

interface QuickPreset {
  id: string;
  label: string;
  amount: number;
  category: string;
  account_type: "Cash" | "Bank";
  bank_account_id: string | null;
  sort_order: number;
}

interface FriendOption {
  id: string;
  name: string;
  friend_code: string;
}

interface ToastState {
  expense: PersonalExpense;
  label: string;
  amount: number;
}

export default function HomePage() {
  const [expenses, setExpenses] = useState<PersonalExpense[]>([]);
  const [presets, setPresets] = useState<QuickPreset[]>([]);
  const [friends, setFriends] = useState<FriendOption[]>([]);
  const [cashBalance, setCashBalance] = useState(0);
  const [legacyBankBalance, setLegacyBankBalance] = useState(0);
  const [bankAccounts, setBankAccounts] = useState<BankAccountSummary[]>([]);
  const [netOwedToMe, setNetOwedToMe] = useState(0);
  const [netIOwe, setNetIOwe] = useState(0);
  const [loading, setLoading] = useState(true);

  const [loggingPresetId, setLoggingPresetId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<number | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  // Add Expense form state
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(DEFAULT_CATEGORY);
  const [accountType, setAccountType] = useState<"Cash" | "Bank">("Bank");
  const [selectedBankId, setSelectedBankId] = useState<string>("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Split-on-Expense state
  const [isSplit, setIsSplit] = useState(false);
  const [splitMode, setSplitMode] = useState<"equal" | "custom">("equal");
  const [selectedFriendIds, setSelectedFriendIds] = useState<string[]>([]);
  const [customShares, setCustomShares] = useState<Record<string, string>>({});
  const [customMyShare, setCustomMyShare] = useState("");

  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    loadDashboard();
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  async function loadDashboard() {
    setLoading(true);
    const { data: userResponse } = await supabase.auth.getUser();
    const user = userResponse.user;
    if (!user) {
      setLoading(false);
      return;
    }

    const userId = user.id;

    const [expRes, debtRes, accRes, banksRes, presetsRes, friendshipsRes] = await Promise.all([
      supabase
        .from("personal_expenses")
        .select("id, user_id, amount, paid_total, category, account_type, bank_account_id, description, date, created_at")
        .order("date", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("debts")
        .select("lender_id, borrower_id, amount")
        .or(`lender_id.eq.${userId},borrower_id.eq.${userId}`)
        .eq("status", "Pending"),
      supabase
        .from("user_accounts")
        .select("cash_balance, bank_balance")
        .eq("user_id", userId)
        .maybeSingle(),
      supabase
        .from("bank_accounts")
        .select("id, name, balance")
        .eq("user_id", userId)
        .order("created_at", { ascending: true }),
      supabase
        .from("quick_presets")
        .select("id, label, amount, category, account_type, bank_account_id, sort_order")
        .eq("user_id", userId)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase.from("friendships").select("friend_id").eq("user_id", userId),
    ]);

    if (!expRes.error && expRes.data) {
      setExpenses(expRes.data as PersonalExpense[]);
    }

    if (!debtRes.error && debtRes.data) {
      let owed = 0;
      let owe = 0;
      for (const d of debtRes.data) {
        if (d.lender_id === userId) owed += Number(d.amount);
        if (d.borrower_id === userId) owe += Number(d.amount);
      }
      setNetOwedToMe(owed);
      setNetIOwe(owe);
    }

    setCashBalance(Number(accRes.data?.cash_balance ?? 0));
    setLegacyBankBalance(Number(accRes.data?.bank_balance ?? 0));

    const banks = (banksRes.data ?? []).map((b) => ({
      id: b.id,
      name: b.name,
      balance: Number(b.balance ?? 0),
    }));
    setBankAccounts(banks);
    if (banks.length > 0 && !selectedBankId) {
      setSelectedBankId(banks[0].id);
    }

    if (!presetsRes.error && presetsRes.data) {
      setPresets(presetsRes.data as QuickPreset[]);
    }

    const friendIds = (friendshipsRes.data ?? []).map((f) => f.friend_id);
    if (friendIds.length > 0) {
      const { data: friendUsers } = await supabase
        .from("users")
        .select("id, name, friend_code")
        .in("id", friendIds)
        .order("name", { ascending: true });
      setFriends((friendUsers ?? []) as FriendOption[]);
    } else {
      setFriends([]);
    }

    setLoading(false);
  }

  function applyBalanceDelta(
    accType: "Cash" | "Bank",
    bankId: string | null,
    delta: number
  ) {
    if (accType === "Cash") {
      setCashBalance((prev) => prev + delta);
    } else if (bankId) {
      setBankAccounts((prev) =>
        prev.map((b) => (b.id === bankId ? { ...b, balance: b.balance + delta } : b))
      );
    } else {
      setLegacyBankBalance((prev) => prev + delta);
    }
  }

  function showToast(state: ToastState) {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast(state);
    toastTimer.current = window.setTimeout(() => setToast(null), 5000);
  }

  async function handleQuickLog(preset: QuickPreset) {
    if (loggingPresetId) return;
    setPageError(null);
    setLoggingPresetId(preset.id);

    const amt = Number(preset.amount);
    const today = new Date().toISOString().split("T")[0];

    const { data: inserted, error } = await supabase.rpc("record_expense", {
      p_amount: amt,
      p_category: preset.category,
      p_account_type: preset.account_type,
      p_bank_account_id: preset.account_type === "Bank" ? preset.bank_account_id : null,
      p_description: preset.label,
      p_date: today,
    });

    setLoggingPresetId(null);

    if (error || !inserted) {
      setPageError(error?.message || "Could not log quick expense.");
      return;
    }

    const exp = inserted as PersonalExpense;
    setExpenses((prev) => [exp, ...prev]);
    applyBalanceDelta(preset.account_type, preset.bank_account_id, -amt);
    showToast({ expense: exp, label: preset.label, amount: amt });
  }

  async function handleUndoToast() {
    if (!toast) return;
    const exp = toast.expense;
    setToast(null);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    await handleDeleteExpense(exp);
  }

  function toggleFriend(id: string) {
    setSelectedFriendIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  // Exact integer-paise equal split calculation (remainder goes to payer)
  const splitPreview = useMemo(() => {
    const total = parseFloat(amount);
    if (!isSplit || Number.isNaN(total) || total <= 0 || selectedFriendIds.length === 0) {
      return null;
    }

    const totalPaise = Math.round(total * 100);

    if (splitMode === "equal") {
      const count = selectedFriendIds.length + 1;
      const basePaise = Math.floor(totalPaise / count);
      const remainder = totalPaise - basePaise * count;
      const myShare = (basePaise + remainder) / 100;
      const friendShare = basePaise / 100;
      const splits = selectedFriendIds.map((fid) => ({
        friend_id: fid,
        amount: friendShare,
      }));
      return {
        total: totalPaise / 100,
        myShare,
        splits,
        valid: friendShare > 0 && myShare >= 0,
        diff: 0,
      };
    }

    const myShareNum = parseFloat(customMyShare);
    const safeMy = Number.isNaN(myShareNum) ? 0 : myShareNum;
    const myPaise = Math.round(safeMy * 100);
    let friendPaiseSum = 0;
    const splits = selectedFriendIds.map((fid) => {
      const val = parseFloat(customShares[fid] || "0");
      const p = Number.isNaN(val) ? 0 : Math.round(val * 100);
      friendPaiseSum += p;
      return { friend_id: fid, amount: p / 100 };
    });

    const diffPaise = totalPaise - (myPaise + friendPaiseSum);
    const allPositive = splits.every((s) => s.amount > 0);
    return {
      total: totalPaise / 100,
      myShare: myPaise / 100,
      splits,
      valid: myPaise >= 0 && allPositive && diffPaise === 0,
      diff: diffPaise / 100,
    };
  }, [amount, isSplit, splitMode, selectedFriendIds, customShares, customMyShare]);

  function resetExpenseForm() {
    setAmount("");
    setCategory(DEFAULT_CATEGORY);
    setDescription("");
    setDate(new Date().toISOString().split("T")[0]);
    setIsSplit(false);
    setSplitMode("equal");
    setSelectedFriendIds([]);
    setCustomShares({});
    setCustomMyShare("");
    setErrorMsg(null);
  }

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const parsedAmount = parseFloat(amount);
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg("Enter an amount greater than ₹0.");
      return;
    }

    const bankIdToUse = accountType === "Bank" && selectedBankId ? selectedBankId : null;

    if (isSplit) {
      if (selectedFriendIds.length === 0) {
        setErrorMsg("Select at least one saved friend to split with.");
        return;
      }
      if (!splitPreview || !splitPreview.valid) {
        setErrorMsg(
          splitPreview && splitPreview.diff !== 0
            ? `Shares must add up to ₹${parsedAmount.toFixed(2)} (off by ₹${Math.abs(splitPreview.diff).toFixed(2)}).`
            : "Every friend's share must be greater than ₹0."
        );
        return;
      }

      setSubmitting(true);
      const { data, error } = await supabase.rpc("record_split_expense", {
        p_total_amount: splitPreview.total,
        p_my_share: splitPreview.myShare,
        p_category: category,
        p_account_type: accountType,
        p_bank_account_id: bankIdToUse,
        p_description: description.trim() || null,
        p_date: date,
        p_splits: splitPreview.splits,
      });

      setSubmitting(false);
      if (error || !data) {
        setErrorMsg(error?.message || "Failed to record split expense.");
        return;
      }

      const payload = data as unknown as { expense: PersonalExpense };
      if (payload.expense) {
        setExpenses((prev) => [payload.expense, ...prev]);
      }
      applyBalanceDelta(accountType, bankIdToUse, -splitPreview.total);
      const owedAdded = splitPreview.splits.reduce((sum, s) => sum + s.amount, 0);
      setNetOwedToMe((prev) => prev + owedAdded);
      setIsModalOpen(false);
      resetExpenseForm();
      return;
    }

    setSubmitting(true);
    const { data: inserted, error } = await supabase.rpc("record_expense", {
      p_amount: parsedAmount,
      p_category: category,
      p_account_type: accountType,
      p_bank_account_id: bankIdToUse,
      p_description: description.trim() || null,
      p_date: date,
    });

    setSubmitting(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }

    if (inserted) {
      setExpenses((prev) => [inserted as PersonalExpense, ...prev]);
    }
    applyBalanceDelta(accountType, bankIdToUse, -parsedAmount);

    setIsModalOpen(false);
    resetExpenseForm();
  }

  async function handleDeleteExpense(expense: PersonalExpense) {
    setPageError(null);
    setDeletingId(expense.id);
    const { error } = await supabase.rpc("delete_expense_with_refund", {
      p_expense_id: expense.id,
    });
    setDeletingId(null);

    if (error) {
      setPageError(error.message);
      return;
    }

    const paidTotal = Number(expense.paid_total ?? expense.amount);
    const myShare = Number(expense.amount);
    setExpenses((prev) => prev.filter((item) => item.id !== expense.id));
    applyBalanceDelta(expense.account_type, expense.bank_account_id, paidTotal);
    if (paidTotal > myShare) {
      setNetOwedToMe((prev) => Math.max(0, prev - (paidTotal - myShare)));
    }
  }

  const bankNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of bankAccounts) map.set(b.id, b.name);
    return map;
  }, [bankAccounts]);

  const { totalSpentThisMonth, totalSpentOverall } = useMemo(() => {
    const monthPrefix = new Date().toISOString().slice(0, 7);
    let monthTotal = 0;
    let allTotal = 0;
    for (const exp of expenses) {
      const amt = Number(exp.amount);
      allTotal += amt;
      if (exp.date?.startsWith(monthPrefix)) monthTotal += amt;
    }
    return { totalSpentThisMonth: monthTotal, totalSpentOverall: allTotal };
  }, [expenses]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-[-0.025em] text-fg-primary">
            Overview
          </h1>
          <p className="text-[13px] text-fg-muted mt-1 tabular-nums">
            This month:{" "}
            <strong className="font-semibold text-fg-primary">
              ₹{totalSpentThisMonth.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </strong>{" "}
            · All time: ₹{totalSpentOverall.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-brand-accent hover:bg-brand-accent-hover active:scale-[0.98] text-brand-accent-fg text-sm font-semibold transition-all min-h-[42px] shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Add expense</span>
        </button>
      </header>

      {pageError && (
        <div className="p-3.5 rounded-2xl bg-negative-soft text-negative text-xs font-medium flex items-center justify-between gap-3">
          <span>{pageError}</span>
          <button
            type="button"
            onClick={() => setPageError(null)}
            aria-label="Dismiss error"
            className="p-1 rounded-lg hover:opacity-75"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <AccountSummaryCard
        cashBalance={cashBalance}
        legacyBankBalance={legacyBankBalance}
        bankAccounts={bankAccounts}
        netOwedToMe={netOwedToMe}
        netIOwe={netIOwe}
        loading={loading}
      />

      {/* 1-Tap UPI Quick Log Presets */}
      <section className="flex items-center gap-2 overflow-x-auto pb-1">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-fg-muted shrink-0 pr-1">
          <Zap className="w-3.5 h-3.5 text-brand-accent" />
          Quick log
        </span>
        {presets.map((preset) => {
          const busy = loggingPresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleQuickLog(preset)}
              disabled={Boolean(loggingPresetId)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface border border-border-subtle hover:border-brand-accent hover:bg-butter-soft active:scale-[0.96] text-[13px] font-medium text-fg-primary transition-all shrink-0 disabled:opacity-50 min-h-[38px]"
            >
              {busy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-accent" />
              ) : (
                <span>{preset.label}</span>
              )}
              <span className="text-fg-muted tabular-nums font-semibold">
                ₹{Number(preset.amount).toFixed(0)}
              </span>
            </button>
          );
        })}
        <Link
          href="/profile#presets"
          className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-surface-sunken hover:opacity-85 text-xs font-semibold text-brand-accent transition-opacity shrink-0 min-h-[38px]"
        >
          + Manage
        </Link>
      </section>

      <ExpenseDashboardCharts expenses={expenses} />

      {/* Recent Transactions (Apple Grouped List) */}
      <section className="rounded-[20px] border border-border-subtle bg-surface overflow-hidden">
        <div className="px-6 py-4 border-b border-border-subtle flex items-baseline justify-between">
          <h2 className="text-[15px] font-semibold tracking-tight text-fg-primary">
            Recent transactions
          </h2>
          <span className="text-xs text-fg-muted tabular-nums font-medium">
            {expenses.length} {expenses.length === 1 ? "entry" : "entries"}
          </span>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 rounded-xl bg-surface-sunken animate-pulse" />
            ))}
          </div>
        ) : expenses.length === 0 ? (
          <div className="text-center py-12 px-6">
            <ShoppingBag className="w-7 h-7 mx-auto text-fg-muted mb-2 opacity-60" />
            <p className="text-sm font-semibold text-fg-primary">No expenses yet</p>
            <p className="text-xs text-fg-muted mt-1">
              Tap a Quick Log chip above or add your first expense.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border-subtle">
            {expenses.map((expense) => {
              const Icon = getCategoryIcon(expense.category);
              const accountLabel =
                expense.account_type === "Cash"
                  ? "Cash"
                  : expense.bank_account_id
                  ? bankNameMap.get(expense.bank_account_id) || "Bank"
                  : "Online";
              const isSplitRow =
                expense.paid_total !== null &&
                Number(expense.paid_total) > Number(expense.amount);

              return (
                <div
                  key={expense.id}
                  className="px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-surface-sunken/40 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-[12px] bg-surface-sunken flex items-center justify-center text-fg-primary shrink-0">
                      <Icon className="w-[18px] h-[18px]" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-[14px] font-semibold text-fg-primary truncate">
                          {expense.description || expense.category}
                        </p>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-surface-sunken text-fg-muted">
                          {accountLabel}
                        </span>
                        {isSplitRow && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-butter-soft text-brand-accent">
                            Split
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-fg-muted flex items-center gap-1.5 mt-0.5 tabular-nums flex-wrap">
                        <span>{expense.category}</span>
                        <span>·</span>
                        <span>{expense.date}</span>
                        {isSplitRow && (
                          <>
                            <span>·</span>
                            <span>Paid ₹{Number(expense.paid_total).toFixed(2)}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[14px] md:text-[15px] font-semibold text-negative tabular-nums">
                      -₹{Number(expense.amount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <button
                      onClick={() => handleDeleteExpense(expense)}
                      disabled={deletingId === expense.id}
                      aria-label="Delete expense and refund balance"
                      title="Delete & refund balance"
                      className="p-2 rounded-lg text-fg-muted hover:text-negative hover:bg-negative-soft transition-colors min-h-[38px] min-w-[38px] flex items-center justify-center"
                    >
                      {deletingId === expense.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Quick Log Undo Toast */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-[#1D1D1F] dark:bg-[#2C2C2E] text-[#F5F5F7] border border-[#38383A] flex items-center gap-3 text-[13px] font-medium whitespace-nowrap">
          <span className="tabular-nums">
            Logged {toast.label} ₹{toast.amount.toFixed(0)}
          </span>
          <button
            type="button"
            onClick={handleUndoToast}
            className="inline-flex items-center gap-1 text-[#0A84FF] font-semibold hover:opacity-80"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Undo
          </button>
        </div>
      )}

      {/* Add Expense Modal (with Split-on-Expense) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-md bg-surface border border-border-subtle rounded-[22px] p-6 space-y-4 my-8 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <h3 className="text-[17px] font-semibold tracking-tight text-fg-primary">
                Add expense
              </h3>
              <button
                onClick={() => {
                  setIsModalOpen(false);
                  resetExpenseForm();
                }}
                aria-label="Close dialog"
                className="p-2 rounded-full text-fg-muted hover:bg-surface-sunken transition-colors min-h-[38px] min-w-[38px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-negative-soft text-negative text-xs font-medium">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleAddExpense} className="space-y-4">
              {/* Account Type */}
              <div>
                <span className="block text-xs font-medium text-fg-muted mb-1.5">Paid from</span>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[12px] bg-surface-sunken">
                  <button
                    type="button"
                    onClick={() => setAccountType("Bank")}
                    className={`py-2 px-3 text-xs font-semibold rounded-[9px] transition-all flex items-center justify-center gap-1.5 ${
                      accountType === "Bank"
                        ? "bg-surface text-fg-primary"
                        : "text-fg-muted hover:text-fg-primary"
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Bank / UPI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountType("Cash")}
                    className={`py-2 px-3 text-xs font-semibold rounded-[9px] transition-all flex items-center justify-center gap-1.5 ${
                      accountType === "Cash"
                        ? "bg-surface text-positive"
                        : "text-fg-muted hover:text-fg-primary"
                    }`}
                  >
                    <Wallet className="w-3.5 h-3.5" />
                    <span>Cash</span>
                  </button>
                </div>
              </div>

              {accountType === "Bank" && bankAccounts.length > 0 && (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-fg-muted">Bank account</span>
                  <select
                    value={selectedBankId}
                    onChange={(e) => setSelectedBankId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-surface-sunken border border-transparent focus:border-brand-accent focus:outline-hidden text-fg-primary min-h-[42px]"
                  >
                    <option value="">General Online (₹{legacyBankBalance.toFixed(2)})</option>
                    {bankAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} (₹{acc.balance.toFixed(2)})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {/* Total Paid Amount */}
              <label className="block space-y-1">
                <span className="text-xs font-medium text-fg-muted">
                  {isSplit ? "Total paid (₹)" : "Amount (₹)"}
                </span>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-semibold text-fg-muted text-base">
                    ₹
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full pl-8 pr-3.5 py-2.5 text-lg font-semibold rounded-xl bg-surface-sunken border border-transparent focus:border-brand-accent focus:outline-hidden text-fg-primary tabular-nums min-h-[46px]"
                  />
                </div>
              </label>

              {/* Split with Friends Toggle */}
              <div className="rounded-2xl bg-surface-sunken p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-fg-primary">
                    <Users className="w-4 h-4 text-brand-accent" />
                    Split with friends
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isSplit}
                    onClick={() => setIsSplit((v) => !v)}
                    className={`w-11 h-6 rounded-full transition-colors relative ${
                      isSplit ? "bg-brand-accent" : "bg-border-strong"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
                        isSplit ? "left-[22px]" : "left-0.5"
                      }`}
                    />
                  </button>
                </div>

                {isSplit && (
                  <div className="space-y-3 pt-1">
                    {friends.length === 0 ? (
                      <p className="text-xs text-fg-muted">
                        No saved friends yet.{" "}
                        <Link href="/debts" className="text-brand-accent font-semibold underline">
                          Add a friend by ID
                        </Link>{" "}
                        first.
                      </p>
                    ) : (
                      <>
                        <div className="flex flex-wrap gap-1.5">
                          {friends.map((f) => {
                            const active = selectedFriendIds.includes(f.id);
                            return (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => toggleFriend(f.id)}
                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                                  active
                                    ? "bg-brand-accent text-brand-accent-fg"
                                    : "bg-surface text-fg-primary border border-border-subtle"
                                }`}
                              >
                                {active && <Check className="w-3 h-3" />}
                                {f.name}
                              </button>
                            );
                          })}
                        </div>

                        {selectedFriendIds.length > 0 && (
                          <>
                            <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[10px] bg-surface border border-border-subtle">
                              <button
                                type="button"
                                onClick={() => setSplitMode("equal")}
                                className={`py-1.5 text-xs font-semibold rounded-[8px] transition-colors ${
                                  splitMode === "equal"
                                    ? "bg-butter-soft text-brand-accent"
                                    : "text-fg-muted"
                                }`}
                              >
                                Equal split
                              </button>
                              <button
                                type="button"
                                onClick={() => setSplitMode("custom")}
                                className={`py-1.5 text-xs font-semibold rounded-[8px] transition-colors ${
                                  splitMode === "custom"
                                    ? "bg-butter-soft text-brand-accent"
                                    : "text-fg-muted"
                                }`}
                              >
                                Custom amounts
                              </button>
                            </div>

                            {splitMode === "custom" && (
                              <div className="space-y-2">
                                <div className="flex items-center justify-between gap-3 text-xs">
                                  <span className="font-medium text-fg-primary">Your share</span>
                                  <input
                                    type="number"
                                    step="0.01"
                                    placeholder="0.00"
                                    value={customMyShare}
                                    onChange={(e) => setCustomMyShare(e.target.value)}
                                    className="w-24 px-2.5 py-1.5 rounded-lg bg-surface border border-border-subtle text-right font-semibold tabular-nums text-fg-primary"
                                  />
                                </div>
                                {selectedFriendIds.map((fid) => {
                                  const f = friends.find((x) => x.id === fid);
                                  return (
                                    <div key={fid} className="flex items-center justify-between gap-3 text-xs">
                                      <span className="text-fg-muted truncate">{f?.name}</span>
                                      <input
                                        type="number"
                                        step="0.01"
                                        placeholder="0.00"
                                        value={customShares[fid] || ""}
                                        onChange={(e) =>
                                          setCustomShares((prev) => ({ ...prev, [fid]: e.target.value }))
                                        }
                                        className="w-24 px-2.5 py-1.5 rounded-lg bg-surface border border-border-subtle text-right font-semibold tabular-nums text-fg-primary"
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {splitPreview && (
                              <p
                                className={`text-[11px] font-medium leading-relaxed tabular-nums ${
                                  splitPreview.valid ? "text-fg-muted" : "text-negative"
                                }`}
                              >
                                {splitPreview.valid
                                  ? `${accountType === "Cash" ? "Cash" : "Bank"} deducted: ₹${splitPreview.total.toFixed(2)} · Your spend: ₹${splitPreview.myShare.toFixed(2)} · ${selectedFriendIds.length} ${selectedFriendIds.length === 1 ? "friend owes" : "friends owe"} you ₹${(splitPreview.total - splitPreview.myShare).toFixed(2)}`
                                  : splitPreview.diff !== 0
                                  ? `Shares off by ₹${Math.abs(splitPreview.diff).toFixed(2)} (must equal ₹${splitPreview.total.toFixed(2)})`
                                  : "Each friend's share must be greater than ₹0."}
                              </p>
                            )}
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Category */}
              <label className="block space-y-1">
                <span className="text-xs font-medium text-fg-muted">Category</span>
                <div className="relative">
                  <Tag className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-muted" />
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl bg-surface-sunken border border-transparent focus:border-brand-accent focus:outline-hidden text-fg-primary min-h-[42px]"
                  >
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat.name} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </label>

              {/* Description & Date side by side */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-fg-muted">Note (optional)</span>
                  <div className="relative">
                    <FileText className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" />
                    <input
                      type="text"
                      placeholder="e.g. Canteen lunch"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl bg-surface-sunken border border-transparent focus:border-brand-accent focus:outline-hidden text-fg-primary placeholder:text-fg-muted/70 min-h-[42px]"
                    />
                  </div>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-fg-muted">Date</span>
                  <div className="relative">
                    <Calendar className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" />
                    <input
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl bg-surface-sunken border border-transparent focus:border-brand-accent focus:outline-hidden text-fg-primary tabular-nums min-h-[42px]"
                    />
                  </div>
                </label>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    resetExpenseForm();
                  }}
                  className="px-4 py-2.5 text-sm font-medium rounded-full text-fg-muted hover:bg-surface-sunken transition-colors min-h-[42px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 text-sm font-semibold rounded-full bg-brand-accent hover:bg-brand-accent-hover active:scale-[0.98] text-brand-accent-fg transition-all flex items-center gap-2 disabled:opacity-50 min-h-[42px]"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>{isSplit ? "Save split" : "Save expense"}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
