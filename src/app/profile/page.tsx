"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  LogOut,
  Mail,
  Shield,
  Loader2,
  Copy,
  Check,
  Wallet,
  Building2,
  Plus,
  Trash2,
  Users,
  Save,
} from "lucide-react";

interface UserProfile {
  id: string;
  name: string;
  email: string;
  friend_code: string;
}

interface BankAccount {
  id: string;
  name: string;
  balance: number;
}

interface FriendItem {
  id: string;
  name: string;
  friend_code: string;
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [cashInput, setCashInput] = useState("0");
  const [legacyBankInput, setLegacyBankInput] = useState("0");
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [bankDrafts, setBankDrafts] = useState<Record<string, { name: string; balance: string }>>({});
  const [friends, setFriends] = useState<FriendItem[]>([]);

  // New bank account form
  const [newBankName, setNewBankName] = useState("");
  const [newBankBalance, setNewBankBalance] = useState("0");
  const [addingBank, setAddingBank] = useState(false);

  // Status states
  const [loading, setLoading] = useState(true);
  const [savingBalances, setSavingBalances] = useState(false);
  const [savingBankId, setSavingBankId] = useState<string | null>(null);
  const [deletingBankId, setDeletingBankId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    loadProfileData();
  }, []);

  async function loadProfileData() {
    setLoading(true);
    const { data: authData } = await supabase.auth.getUser();
    const user = authData.user;
    if (!user) {
      setLoading(false);
      return;
    }

    // Fetch all profile data in parallel (single round trip!)
    const [profileRes, accRes, banksRes, friendshipsRes] = await Promise.all([
      supabase.from("users").select("id, name, email, friend_code").eq("id", user.id).maybeSingle(),
      supabase.from("user_accounts").select("cash_balance, bank_balance").eq("user_id", user.id).maybeSingle(),
      supabase.from("bank_accounts").select("id, name, balance").eq("user_id", user.id).order("created_at", { ascending: true }),
      supabase.from("friendships").select("friend_id").eq("user_id", user.id),
    ]);

    if (profileRes.data) {
      setProfile(profileRes.data as UserProfile);
    } else {
      setProfile({
        id: user.id,
        name: user.user_metadata?.name || user.email?.split("@")[0] || "Student",
        email: user.email || "",
        friend_code: "—",
      });
    }

    setCashInput(String(Number(accRes.data?.cash_balance ?? 0)));
    setLegacyBankInput(String(Number(accRes.data?.bank_balance ?? 0)));

    const banks = (banksRes.data ?? []) as BankAccount[];
    setBankAccounts(banks);
    const drafts: Record<string, { name: string; balance: string }> = {};
    for (const b of banks) {
      drafts[b.id] = { name: b.name, balance: String(Number(b.balance ?? 0)) };
    }
    setBankDrafts(drafts);

    const friendIds = (friendshipsRes.data ?? []).map((f) => f.friend_id);
    if (friendIds.length > 0) {
      const { data: friendUsers } = await supabase
        .from("users")
        .select("id, name, friend_code")
        .in("id", friendIds)
        .order("name", { ascending: true });
      setFriends((friendUsers ?? []) as FriendItem[]);
    } else {
      setFriends([]);
    }

    setLoading(false);
  }

  function flash(type: "ok" | "err", text: string) {
    setStatusMsg({ type, text });
    window.setTimeout(() => setStatusMsg(null), 3500);
  }

  async function handleCopyId() {
    if (!profile?.friend_code || profile.friend_code === "—") return;
    try {
      await navigator.clipboard.writeText(profile.friend_code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      flash("err", "Could not copy Friend ID. Copy it manually.");
    }
  }

  async function handleSaveBaseBalances(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;

    const cash = parseFloat(cashInput);
    const bank = parseFloat(legacyBankInput);
    if (Number.isNaN(cash) || Number.isNaN(bank)) {
      flash("err", "Enter valid numbers for Cash and General Online balance.");
      return;
    }

    setSavingBalances(true);
    const { error } = await supabase.from("user_accounts").upsert({
      user_id: profile.id,
      cash_balance: cash,
      bank_balance: bank,
      updated_at: new Date().toISOString(),
    });
    setSavingBalances(false);

    if (error) {
      flash("err", error.message);
    } else {
      flash("ok", "Balances saved.");
    }
  }

  async function handleAddBankAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;

    const trimmedName = newBankName.trim();
    const parsedBalance = parseFloat(newBankBalance);
    if (!trimmedName) {
      flash("err", "Enter a name for the bank account (e.g. HDFC Savings).");
      return;
    }
    if (Number.isNaN(parsedBalance)) {
      flash("err", "Enter a valid starting balance.");
      return;
    }

    setAddingBank(true);
    const { data, error } = await supabase
      .from("bank_accounts")
      .insert({
        user_id: profile.id,
        name: trimmedName,
        balance: parsedBalance,
      })
      .select("id, name, balance")
      .single();
    setAddingBank(false);

    if (error) {
      flash("err", error.message);
      return;
    }

    const created = data as BankAccount;
    setBankAccounts((prev) => [...prev, created]);
    setBankDrafts((prev) => ({
      ...prev,
      [created.id]: { name: created.name, balance: String(Number(created.balance)) },
    }));
    setNewBankName("");
    setNewBankBalance("0");
    flash("ok", `Added ${created.name}.`);
  }

  async function handleSaveBankAccount(id: string) {
    const draft = bankDrafts[id];
    if (!draft) return;

    const trimmedName = draft.name.trim();
    const parsedBalance = parseFloat(draft.balance);
    if (!trimmedName || Number.isNaN(parsedBalance)) {
      flash("err", "Provide a valid account name and balance.");
      return;
    }

    setSavingBankId(id);
    const { error } = await supabase
      .from("bank_accounts")
      .update({
        name: trimmedName,
        balance: parsedBalance,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);
    setSavingBankId(null);

    if (error) {
      flash("err", error.message);
      return;
    }

    setBankAccounts((prev) =>
      prev.map((b) => (b.id === id ? { ...b, name: trimmedName, balance: parsedBalance } : b))
    );
    flash("ok", `Updated ${trimmedName}.`);
  }

  async function handleDeleteBankAccount(id: string, name: string) {
    setDeletingBankId(id);
    const { error } = await supabase.from("bank_accounts").delete().eq("id", id);
    setDeletingBankId(null);

    if (error) {
      flash("err", error.message);
      return;
    }

    setBankAccounts((prev) => prev.filter((b) => b.id !== id));
    flash("ok", `Removed ${name}.`);
  }

  async function handleRemoveFriend(friendId: string, name: string) {
    if (!profile) return;
    const { error } = await supabase
      .from("friendships")
      .delete()
      .eq("user_id", profile.id)
      .eq("friend_id", friendId);

    if (error) {
      flash("err", error.message);
      return;
    }

    setFriends((prev) => prev.filter((f) => f.id !== friendId));
    flash("ok", `Removed ${name} from your friends.`);
  }

  async function handleSignOut() {
    setLoggingOut(true);
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-28 rounded-2xl border border-border-subtle bg-surface animate-pulse" />
        <div className="h-44 rounded-2xl border border-border-subtle bg-surface animate-pulse" />
        <div className="h-56 rounded-2xl border border-border-subtle bg-surface animate-pulse" />
      </div>
    );
  }

  const totalBankBalance =
    (parseFloat(legacyBankInput) || 0) +
    bankAccounts.reduce((sum, b) => sum + Number(b.balance || 0), 0);

  return (
    <div className="space-y-6 max-w-3xl">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-fg-primary">
            Profile & Accounts
          </h1>
          <p className="text-sm text-fg-muted mt-1">
            Manage your starting balances, bank accounts, and Expense Tracker Friend ID.
          </p>
        </div>
        {statusMsg && (
          <span
            className={`text-xs font-semibold px-3 py-1.5 rounded-full ${
              statusMsg.type === "ok"
                ? "bg-positive-soft text-positive"
                : "bg-negative-soft text-negative"
            }`}
          >
            {statusMsg.text}
          </span>
        )}
      </header>

      {/* Identity + Friend ID */}
      <section className="p-6 rounded-2xl border border-border-subtle bg-surface space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-butter-soft border border-border-subtle flex items-center justify-center text-fg-primary font-semibold text-xl shrink-0">
              {profile?.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold tracking-tight text-fg-primary truncate">
                {profile?.name}
              </h2>
              <p className="text-xs text-fg-muted flex items-center gap-1.5 mt-0.5 truncate">
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{profile?.email}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 p-2 pl-3.5 rounded-xl bg-surface-sunken border border-border-subtle shrink-0">
            <div>
              <span className="block text-[11px] font-medium text-fg-muted">
                Your Friend ID
              </span>
              <span className="font-mono text-sm font-semibold tracking-wide text-fg-primary tabular-nums">
                {profile?.friend_code}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyId}
              className="ml-2 px-3 py-2 rounded-lg bg-brand-accent text-brand-accent-fg text-xs font-semibold hover:bg-brand-accent-hover transition-colors flex items-center gap-1.5 min-h-[38px]"
              aria-label="Copy Friend ID"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Cash & Default Online Balance */}
      <section className="p-6 rounded-2xl border border-border-subtle bg-surface space-y-4">
        <div className="flex items-center gap-2.5">
          <Wallet className="w-4 h-4 text-fg-muted" />
          <h2 className="text-base font-semibold tracking-tight text-fg-primary">
            Cash & primary online balance
          </h2>
        </div>

        <form onSubmit={handleSaveBaseBalances} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-fg-muted">Liquid cash (₹)</span>
            <input
              type="number"
              step="0.01"
              value={cashInput}
              onChange={(e) => setCashInput(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-sunken border border-border-subtle focus:border-border-strong focus:outline-hidden text-sm font-semibold text-fg-primary tabular-nums min-h-[44px]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-fg-muted">General online / UPI balance (₹)</span>
            <input
              type="number"
              step="0.01"
              value={legacyBankInput}
              onChange={(e) => setLegacyBankInput(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-sunken border border-border-subtle focus:border-border-strong focus:outline-hidden text-sm font-semibold text-fg-primary tabular-nums min-h-[44px]"
            />
          </label>

          <div className="sm:col-span-2 flex items-center justify-between pt-1">
            <p className="text-xs text-fg-muted tabular-nums">
              Total online across all accounts:{" "}
              <span className="font-semibold text-fg-primary">
                ₹{totalBankBalance.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </p>
            <button
              type="submit"
              disabled={savingBalances}
              className="px-4 py-2.5 rounded-xl bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-fg text-sm font-semibold transition-colors flex items-center gap-2 disabled:opacity-50 min-h-[44px]"
            >
              {savingBalances ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Save balances</span>
            </button>
          </div>
        </form>
      </section>

      {/* Multiple Bank Accounts */}
      <section className="p-6 rounded-2xl border border-border-subtle bg-surface space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-4 h-4 text-fg-muted" />
            <h2 className="text-base font-semibold tracking-tight text-fg-primary">
              Bank accounts
            </h2>
          </div>
          <span className="text-xs font-medium text-fg-muted tabular-nums">
            {bankAccounts.length} {bankAccounts.length === 1 ? "account" : "accounts"}
          </span>
        </div>

        {bankAccounts.length > 0 && (
          <div className="divide-y divide-border-subtle">
            {bankAccounts.map((acc) => {
              const draft = bankDrafts[acc.id] ?? { name: acc.name, balance: String(acc.balance) };
              return (
                <div key={acc.id} className="py-3 first:pt-0 flex flex-col sm:flex-row sm:items-center gap-3">
                  <input
                    type="text"
                    value={draft.name}
                    onChange={(e) =>
                      setBankDrafts((prev) => ({
                        ...prev,
                        [acc.id]: { ...draft, name: e.target.value },
                      }))
                    }
                    aria-label="Account name"
                    className="flex-1 px-3 py-2 rounded-xl bg-surface-sunken border border-border-subtle focus:border-border-strong focus:outline-hidden text-sm font-medium text-fg-primary min-h-[42px]"
                  />
                  <div className="flex items-center gap-2">
                    <div className="relative w-36">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-fg-muted font-semibold">
                        ₹
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        value={draft.balance}
                        onChange={(e) =>
                          setBankDrafts((prev) => ({
                            ...prev,
                            [acc.id]: { ...draft, balance: e.target.value },
                          }))
                        }
                        aria-label="Account balance"
                        className="w-full pl-6 pr-3 py-2 rounded-xl bg-surface-sunken border border-border-subtle focus:border-border-strong focus:outline-hidden text-sm font-semibold text-fg-primary tabular-nums min-h-[42px]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSaveBankAccount(acc.id)}
                      disabled={savingBankId === acc.id}
                      className="px-3 py-2 rounded-xl border border-border-subtle bg-surface hover:bg-butter-soft text-fg-primary text-xs font-semibold transition-colors min-h-[42px] flex items-center gap-1"
                    >
                      {savingBankId === acc.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      <span>Save</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBankAccount(acc.id, acc.name)}
                      disabled={deletingBankId === acc.id}
                      aria-label={`Remove ${acc.name}`}
                      className="p-2 rounded-xl text-fg-muted hover:text-negative hover:bg-negative-soft transition-colors min-h-[42px] min-w-[42px] flex items-center justify-center"
                    >
                      {deletingBankId === acc.id ? (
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

        {/* Add New Bank Account */}
        <form
          onSubmit={handleAddBankAccount}
          className="pt-4 border-t border-border-subtle grid grid-cols-1 sm:grid-cols-[1fr_10rem_auto] gap-3 items-end"
        >
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-fg-muted">Add bank / wallet account</span>
            <input
              type="text"
              placeholder="e.g. HDFC Savings, SBI, Paytm"
              value={newBankName}
              onChange={(e) => setNewBankName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-sunken border border-border-subtle focus:border-border-strong focus:outline-hidden text-sm text-fg-primary placeholder:text-fg-muted/70 min-h-[44px]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-fg-muted">Starting balance (₹)</span>
            <input
              type="number"
              step="0.01"
              value={newBankBalance}
              onChange={(e) => setNewBankBalance(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-sunken border border-border-subtle focus:border-border-strong focus:outline-hidden text-sm font-semibold text-fg-primary tabular-nums min-h-[44px]"
            />
          </label>
          <button
            type="submit"
            disabled={addingBank}
            className="px-4 py-2.5 rounded-xl bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-fg text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 min-h-[44px]"
          >
            {addingBank ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            <span>Add</span>
          </button>
        </form>
      </section>

      {/* Saved Friends */}
      <section className="p-6 rounded-2xl border border-border-subtle bg-surface space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Users className="w-4 h-4 text-fg-muted" />
            <h2 className="text-base font-semibold tracking-tight text-fg-primary">
              Saved friends
            </h2>
          </div>
          <span className="text-xs font-medium text-fg-muted tabular-nums">
            {friends.length} {friends.length === 1 ? "friend" : "friends"}
          </span>
        </div>

        {friends.length === 0 ? (
          <p className="text-sm text-fg-muted">
            No friends added yet. Share your Friend ID above or add a friend by their ID on the Debts page.
          </p>
        ) : (
          <div className="divide-y divide-border-subtle">
            {friends.map((f) => (
              <div key={f.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-butter-soft text-fg-primary font-semibold text-xs flex items-center justify-center shrink-0">
                    {f.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-fg-primary truncate">{f.name}</p>
                    <p className="text-xs font-mono text-fg-muted">{f.friend_code}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveFriend(f.id, f.name)}
                  className="text-xs font-medium text-fg-muted hover:text-negative transition-colors px-2.5 py-1.5 rounded-lg hover:bg-negative-soft"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Account & Security */}
      <section className="p-6 rounded-2xl border border-border-subtle bg-surface space-y-4">
        <h2 className="text-base font-semibold tracking-tight text-fg-primary">
          Session & security
        </h2>

        <div className="flex items-center justify-between py-2 border-b border-border-subtle text-sm">
          <span className="flex items-center gap-2 text-fg-primary font-medium">
            <Shield className="w-4 h-4 text-fg-muted" />
            Session status
          </span>
          <span className="text-xs font-semibold text-positive px-2.5 py-1 rounded-full bg-positive-soft">
            Authenticated
          </span>
        </div>

        <button
          onClick={handleSignOut}
          disabled={loggingOut}
          className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold border border-border-subtle bg-negative-soft text-negative hover:opacity-90 transition-opacity flex items-center justify-center gap-2 disabled:opacity-50 min-h-[44px]"
        >
          {loggingOut ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
          <span>Sign out</span>
        </button>
      </section>
    </div>
  );
}
