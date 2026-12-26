"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  Plus,
  Trash2,
  Calendar,
  Tag,
  X,
  Loader2,
  ShoppingBag,
  Utensils,
  BookOpen,
  Film,
  Bus,
  MoreHorizontal,
  Wallet,
  Building2,
  FileText,
} from "lucide-react";
import { ExpenseDashboardCharts } from "@/components/ExpenseDashboardCharts";
import { AccountSummaryCard, type BankAccountSummary } from "@/components/AccountSummaryCard";

interface PersonalExpense {
  id: string;
  user_id: string;
  amount: number;
  category: string;
  account_type: "Cash" | "Bank";
  bank_account_id: string | null;
  description: string | null;
  date: string;
  created_at: string;
}

const CATEGORIES = [
  { name: "Food & Dining", icon: Utensils },
  { name: "Books & Supplies", icon: BookOpen },
  { name: "Shopping", icon: ShoppingBag },
  { name: "Transportation", icon: Bus },
  { name: "Entertainment", icon: Film },
  { name: "Other", icon: MoreHorizontal },
];

export default function HomePage() {
  const [expenses, setExpenses] = useState<PersonalExpense[]>([]);
  const [cashBalance, setCashBalance] = useState(0);
  const [legacyBankBalance, setLegacyBankBalance] = useState(0);
  const [bankAccounts, setBankAccounts] = useState<BankAccountSummary[]>([]);
  const [netOwedToMe, setNetOwedToMe] = useState(0);
  const [netIOwe, setNetIOwe] = useState(0);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Form state
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Food & Dining");
  const [accountType, setAccountType] = useState<"Cash" | "Bank">("Bank");
  const [selectedBankId, setSelectedBankId] = useState<string>("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    loadDashboard();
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

    // Fetch everything in parallel — single round trip instead of sequential waterfall
    const [expRes, debtRes, accRes, banksRes] = await Promise.all([
      supabase
        .from("personal_expenses")
        .select("id, user_id, amount, category, account_type, bank_account_id, description, date, created_at")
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

    // Strictly default to 0 — never fabricate fake balances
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

    setLoading(false);
  }

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const parsedAmount = parseFloat(amount);
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg("Enter an amount greater than ₹0.");
      return;
    }

    const bankIdToUse =
      accountType === "Bank" && selectedBankId ? selectedBankId : null;

    setSubmitting(true);
    const { data: inserted, error } = await supabase.rpc("record_expense", {
      p_amount: parsedAmount,
      p_category: category,
      p_account_type: accountType,
      p_bank_account_id: bankIdToUse,
      p_description: description.trim() || null,
      p_date: date,
    });

    if (error) {
      setErrorMsg(error.message);
      setSubmitting(false);
      return;
    }

    // Instant local state update (no extra re-fetch needed!)
    if (inserted) {
      setExpenses((prev) => [inserted as PersonalExpense, ...prev]);
    }
    if (accountType === "Cash") {
      setCashBalance((prev) => prev - parsedAmount);
    } else if (bankIdToUse) {
      setBankAccounts((prev) =>
        prev.map((b) =>
          b.id === bankIdToUse ? { ...b, balance: b.balance - parsedAmount } : b
        )
      );
    } else {
      setLegacyBankBalance((prev) => prev - parsedAmount);
    }

    setAmount("");
    setCategory("Food & Dining");
    setDescription("");
    setDate(new Date().toISOString().split("T")[0]);
    setIsModalOpen(false);
    setSubmitting(false);
  }

  async function handleDeleteExpense(expense: PersonalExpense) {
    setDeletingId(expense.id);
    const { error } = await supabase.rpc("delete_expense_with_refund", {
      p_expense_id: expense.id,
    });

    if (!error) {
      const amt = Number(expense.amount);
      setExpenses((prev) => prev.filter((item) => item.id !== expense.id));

      // Mirror the atomic refund locally immediately
      if (expense.account_type === "Cash") {
        setCashBalance((prev) => prev + amt);
      } else if (expense.bank_account_id) {
        setBankAccounts((prev) =>
          prev.map((b) =>
            b.id === expense.bank_account_id ? { ...b, balance: b.balance + amt } : b
          )
        );
      } else {
        setLegacyBankBalance((prev) => prev + amt);
      }
    }
    setDeletingId(null);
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
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-fg-primary">
            Overview
          </h1>
          <p className="text-sm text-fg-muted mt-1 tabular-nums">
            Spent this month:{" "}
            <strong className="font-semibold text-fg-primary">
              ₹{totalSpentThisMonth.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </strong>{" "}
            · All time: ₹{totalSpentOverall.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-fg text-sm font-semibold transition-colors min-h-[44px] shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Add expense</span>
        </button>
      </header>

      <AccountSummaryCard
        cashBalance={cashBalance}
        legacyBankBalance={legacyBankBalance}
        bankAccounts={bankAccounts}
        netOwedToMe={netOwedToMe}
        netIOwe={netIOwe}
        loading={loading}
      />

      <ExpenseDashboardCharts expenses={expenses} />

      {/* Recent Ledger Transactions */}
      <section className="p-6 rounded-2xl border border-border-subtle bg-surface space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-base font-semibold tracking-tight text-fg-primary">
            Recent transactions
          </h2>
          <span className="text-xs text-fg-muted tabular-nums font-medium">
            {expenses.length} {expenses.length === 1 ? "entry" : "entries"}
          </span>
        </div>

        {loading ? (
          <div className="space-y-3 py-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-surface-sunken animate-pulse" />
            ))}
          </div>
        ) : expenses.length === 0 ? (
          <div className="text-center py-10 px-4 rounded-xl bg-surface-sunken/50 border border-dashed border-border-subtle">
            <ShoppingBag className="w-7 h-7 mx-auto text-fg-muted mb-2 opacity-70" />
            <p className="text-sm font-semibold text-fg-primary">No expenses yet</p>
            <p className="text-xs text-fg-muted mt-1">
              Add your first expense to track spending and auto-update your balances.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border-subtle">
            {expenses.map((expense) => {
              const catObj = CATEGORIES.find((c) => c.name === expense.category) || CATEGORIES[5];
              const Icon = catObj.icon;
              const accountLabel =
                expense.account_type === "Cash"
                  ? "Cash"
                  : expense.bank_account_id
                  ? bankNameMap.get(expense.bank_account_id) || "Bank"
                  : "Online";

              return (
                <div
                  key={expense.id}
                  className="py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-surface-sunken border border-border-subtle flex items-center justify-center text-fg-primary shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-fg-primary truncate">
                          {expense.category}
                        </p>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-butter-soft text-fg-primary">
                          {accountLabel}
                        </span>
                      </div>
                      {expense.description && (
                        <p className="text-xs text-fg-muted truncate mt-0.5">
                          {expense.description}
                        </p>
                      )}
                      <p className="text-xs text-fg-muted flex items-center gap-1 mt-0.5 tabular-nums">
                        <Calendar className="w-3 h-3" />
                        <span>{expense.date}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm md:text-base font-semibold text-negative tabular-nums">
                      -₹{Number(expense.amount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <button
                      onClick={() => handleDeleteExpense(expense)}
                      disabled={deletingId === expense.id}
                      aria-label="Delete expense and refund balance"
                      title="Delete & refund balance"
                      className="p-2 rounded-lg text-fg-muted hover:text-negative hover:bg-negative-soft transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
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

      {/* Add Expense Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-surface border border-border-subtle rounded-2xl p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <h3 className="text-lg font-semibold tracking-tight text-fg-primary">
                Add expense
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                aria-label="Close dialog"
                className="p-2 rounded-lg text-fg-muted hover:bg-surface-sunken transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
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
                <span className="block text-xs font-medium text-fg-muted mb-1.5">
                  Paid from
                </span>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-surface-sunken border border-border-subtle">
                  <button
                    type="button"
                    onClick={() => setAccountType("Bank")}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                      accountType === "Bank"
                        ? "bg-surface text-fg-primary border border-border-subtle"
                        : "text-fg-muted hover:text-fg-primary"
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Bank / Online</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountType("Cash")}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                      accountType === "Cash"
                        ? "bg-surface text-positive border border-border-subtle"
                        : "text-fg-muted hover:text-fg-primary"
                    }`}
                  >
                    <Wallet className="w-3.5 h-3.5" />
                    <span>Cash</span>
                  </button>
                </div>
              </div>

              {/* Specific Bank Account Picker */}
              {accountType === "Bank" && bankAccounts.length > 0 && (
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-fg-muted">Select bank account</span>
                  <select
                    value={selectedBankId}
                    onChange={(e) => setSelectedBankId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-surface-sunken border border-border-subtle focus:border-border-strong focus:outline-hidden text-fg-primary min-h-[44px]"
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

              {/* Amount */}
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-fg-muted">Amount (₹)</span>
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
                    className="w-full pl-8 pr-3.5 py-2.5 text-lg font-semibold rounded-xl bg-surface-sunken border border-border-subtle focus:border-border-strong focus:outline-hidden text-fg-primary tabular-nums min-h-[46px]"
                  />
                </div>
              </label>

              {/* Category */}
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-fg-muted">Category</span>
                <div className="relative">
                  <Tag className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-muted" />
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl bg-surface-sunken border border-border-subtle focus:border-border-strong focus:outline-hidden text-fg-primary min-h-[44px]"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat.name} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </label>

              {/* Description */}
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-fg-muted">Note (optional)</span>
                <div className="relative">
                  <FileText className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-muted" />
                  <input
                    type="text"
                    placeholder="e.g. Canteen lunch with friends"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl bg-surface-sunken border border-border-subtle focus:border-border-strong focus:outline-hidden text-fg-primary placeholder:text-fg-muted/70 min-h-[44px]"
                  />
                </div>
              </label>

              {/* Date */}
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-fg-muted">Date</span>
                <div className="relative">
                  <Calendar className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-muted" />
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl bg-surface-sunken border border-border-subtle focus:border-border-strong focus:outline-hidden text-fg-primary tabular-nums min-h-[44px]"
                  />
                </div>
              </label>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 text-sm font-medium rounded-xl text-fg-muted hover:bg-surface-sunken transition-colors min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 text-sm font-semibold rounded-xl bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-fg transition-colors flex items-center gap-2 disabled:opacity-50 min-h-[44px]"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Save expense</span>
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
