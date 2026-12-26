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
  Zap,
} from "lucide-react";
import { EXPENSE_CATEGORIES, DEFAULT_CATEGORY } from "@/lib/constants/categories";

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

interface QuickPreset {
  id: string;
  label: string;
  amount: number;
  category: string;
  account_type: "Cash" | "Bank";
  bank_account_id: string | null;
  sort_order: number;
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
  const [presets, setPresets] = useState<QuickPreset[]>([]);
  const [presetDrafts, setPresetDrafts] = useState<
    Record<string, { label: string; amount: string; category: string; account_type: "Cash" | "Bank"; bank_account_id: string }>
  >({});
  const [friends, setFriends] = useState<FriendItem[]>([]);

  // New bank form
  const [newBankName, setNewBankName] = useState("");
  const [newBankBalance, setNewBankBalance] = useState("0");
  const [addingBank, setAddingBank] = useState(false);

  // New preset form
  const [newPresetLabel, setNewPresetLabel] = useState("");
  const [newPresetAmount, setNewPresetAmount] = useState("");
  const [newPresetCategory, setNewPresetCategory] = useState(DEFAULT_CATEGORY);
  const [newPresetAccountType, setNewPresetAccountType] = useState<"Cash" | "Bank">("Bank");
  const [newPresetBankId, setNewPresetBankId] = useState("");
  const [addingPreset, setAddingPreset] = useState(false);

  const [loading, setLoading] = useState(true);
  const [savingBalances, setSavingBalances] = useState(false);
  const [savingBankId, setSavingBankId] = useState<string | null>(null);
  const [deletingBankId, setDeletingBankId] = useState<string | null>(null);
  const [savingPresetId, setSavingPresetId] = useState<string | null>(null);
  const [deletingPresetId, setDeletingPresetId] = useState<string | null>(null);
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

    const [profileRes, accRes, banksRes, presetsRes, friendshipsRes] = await Promise.all([
      supabase.from("users").select("id, name, email, friend_code").eq("id", user.id).maybeSingle(),
      supabase.from("user_accounts").select("cash_balance, bank_balance").eq("user_id", user.id).maybeSingle(),
      supabase.from("bank_accounts").select("id, name, balance").eq("user_id", user.id).order("created_at", { ascending: true }),
      supabase
        .from("quick_presets")
        .select("id, label, amount, category, account_type, bank_account_id, sort_order")
        .eq("user_id", user.id)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase.from("friendships").select("friend_id").eq("user_id", user.id),
    ]);

    setProfile(
      (profileRes.data as UserProfile) ?? {
        id: user.id,
        name: user.user_metadata?.name || user.email?.split("@")[0] || "Student",
        email: user.email || "",
        friend_code: "—",
      }
    );

    setCashInput(String(Number(accRes.data?.cash_balance ?? 0)));
    setLegacyBankInput(String(Number(accRes.data?.bank_balance ?? 0)));

    const banks = (banksRes.data ?? []) as BankAccount[];
    setBankAccounts(banks);
    const bDrafts: Record<string, { name: string; balance: string }> = {};
    for (const b of banks) bDrafts[b.id] = { name: b.name, balance: String(Number(b.balance ?? 0)) };
    setBankDrafts(bDrafts);

    const presetRows = (presetsRes.data ?? []) as QuickPreset[];
    setPresets(presetRows);
    const pDrafts: typeof presetDrafts = {};
    for (const p of presetRows) {
      pDrafts[p.id] = {
        label: p.label,
        amount: String(Number(p.amount)),
        category: p.category,
        account_type: p.account_type,
        bank_account_id: p.bank_account_id || "",
      };
    }
    setPresetDrafts(pDrafts);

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
      flash("err", "Could not copy Friend ID.");
    }
  }

  async function handleSaveBaseBalances(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    const cash = parseFloat(cashInput);
    const bank = parseFloat(legacyBankInput);
    if (Number.isNaN(cash) || Number.isNaN(bank)) {
      flash("err", "Enter valid numbers for Cash and Online balance.");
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
    flash(error ? "err" : "ok", error ? error.message : "Balances saved.");
  }

  async function handleAddBankAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    const trimmedName = newBankName.trim();
    const parsedBalance = parseFloat(newBankBalance);
    if (!trimmedName || Number.isNaN(parsedBalance)) {
      flash("err", "Enter a bank name and valid starting balance.");
      return;
    }

    setAddingBank(true);
    const { data, error } = await supabase
      .from("bank_accounts")
      .insert({ user_id: profile.id, name: trimmedName, balance: parsedBalance })
      .select("id, name, balance")
      .single();
    setAddingBank(false);

    if (error || !data) {
      flash("err", error?.message || "Could not add bank account.");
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
      flash("err", "Enter a valid name and balance.");
      return;
    }

    setSavingBankId(id);
    const { error } = await supabase
      .from("bank_accounts")
      .update({ name: trimmedName, balance: parsedBalance, updated_at: new Date().toISOString() })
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

  async function handleAddPreset(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    const label = newPresetLabel.trim();
    const amt = parseFloat(newPresetAmount);
    if (!label || Number.isNaN(amt) || amt <= 0) {
      flash("err", "Enter a preset label and amount greater than ₹0.");
      return;
    }

    setAddingPreset(true);
    const { data, error } = await supabase
      .from("quick_presets")
      .insert({
        user_id: profile.id,
        label,
        amount: amt,
        category: newPresetCategory,
        account_type: newPresetAccountType,
        bank_account_id: newPresetAccountType === "Bank" && newPresetBankId ? newPresetBankId : null,
        sort_order: presets.length + 1,
      })
      .select("id, label, amount, category, account_type, bank_account_id, sort_order")
      .single();
    setAddingPreset(false);

    if (error || !data) {
      flash("err", error?.message || "Could not create preset.");
      return;
    }

    const created = data as QuickPreset;
    setPresets((prev) => [...prev, created]);
    setPresetDrafts((prev) => ({
      ...prev,
      [created.id]: {
        label: created.label,
        amount: String(Number(created.amount)),
        category: created.category,
        account_type: created.account_type,
        bank_account_id: created.bank_account_id || "",
      },
    }));
    setNewPresetLabel("");
    setNewPresetAmount("");
    flash("ok", `Added preset "${created.label}".`);
  }

  async function handleSavePreset(id: string) {
    const draft = presetDrafts[id];
    if (!draft) return;
    const label = draft.label.trim();
    const amt = parseFloat(draft.amount);
    if (!label || Number.isNaN(amt) || amt <= 0) {
      flash("err", "Preset needs a label and amount > ₹0.");
      return;
    }

    setSavingPresetId(id);
    const { error } = await supabase
      .from("quick_presets")
      .update({
        label,
        amount: amt,
        category: draft.category,
        account_type: draft.account_type,
        bank_account_id: draft.account_type === "Bank" && draft.bank_account_id ? draft.bank_account_id : null,
      })
      .eq("id", id);
    setSavingPresetId(null);

    if (error) {
      flash("err", error.message);
      return;
    }

    setPresets((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              label,
              amount: amt,
              category: draft.category,
              account_type: draft.account_type,
              bank_account_id: draft.account_type === "Bank" && draft.bank_account_id ? draft.bank_account_id : null,
            }
          : p
      )
    );
    flash("ok", `Saved "${label}".`);
  }

  async function handleDeletePreset(id: string, label: string) {
    setDeletingPresetId(id);
    const { error } = await supabase.from("quick_presets").delete().eq("id", id);
    setDeletingPresetId(null);
    if (error) {
      flash("err", error.message);
      return;
    }
    setPresets((prev) => prev.filter((p) => p.id !== id));
    flash("ok", `Removed "${label}".`);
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
    flash("ok", `Removed ${name}.`);
  }

  async function handleSignOut() {
    setLoggingOut(true);
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  if (loading) {
    return (
      <div className="space-y-4 max-w-3xl">
        <div className="h-28 rounded-[20px] border border-border-subtle bg-surface animate-pulse" />
        <div className="h-44 rounded-[20px] border border-border-subtle bg-surface animate-pulse" />
        <div className="h-56 rounded-[20px] border border-border-subtle bg-surface animate-pulse" />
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
          <h1 className="text-2xl md:text-3xl font-semibold tracking-[-0.025em] text-fg-primary">
            Profile & Accounts
          </h1>
          <p className="text-[13px] text-fg-muted mt-1">
            Balances, bank accounts, UPI quick log presets, and your Friend ID.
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
      <section className="p-6 rounded-[20px] border border-border-subtle bg-surface">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-butter-soft flex items-center justify-center text-brand-accent font-semibold text-xl shrink-0">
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

          <div className="flex items-center gap-2 p-2 pl-3.5 rounded-2xl bg-surface-sunken shrink-0">
            <div>
              <span className="block text-[11px] font-medium text-fg-muted">Friend ID</span>
              <span className="font-mono text-sm font-semibold tracking-wide text-fg-primary">
                {profile?.friend_code}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyId}
              className="ml-2 px-3 py-2 rounded-xl bg-brand-accent text-brand-accent-fg text-xs font-semibold hover:bg-brand-accent-hover active:scale-[0.97] transition-all flex items-center gap-1.5 min-h-[36px]"
              aria-label="Copy Friend ID"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Cash & Primary Online Balance */}
      <section className="p-6 rounded-[20px] border border-border-subtle bg-surface space-y-4">
        <div className="flex items-center gap-2">
          <Wallet className="w-4 h-4 text-positive" />
          <h2 className="text-[15px] font-semibold tracking-tight text-fg-primary">
            Cash & primary online balance
          </h2>
        </div>

        <form onSubmit={handleSaveBaseBalances} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-fg-muted">Liquid cash (₹)</span>
            <input
              type="number"
              step="0.01"
              value={cashInput}
              onChange={(e) => setCashInput(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-sunken border border-transparent focus:border-brand-accent focus:outline-hidden text-sm font-semibold text-fg-primary tabular-nums min-h-[42px]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-fg-muted">General online / UPI (₹)</span>
            <input
              type="number"
              step="0.01"
              value={legacyBankInput}
              onChange={(e) => setLegacyBankInput(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-sunken border border-transparent focus:border-brand-accent focus:outline-hidden text-sm font-semibold text-fg-primary tabular-nums min-h-[42px]"
            />
          </label>

          <div className="sm:col-span-2 flex items-center justify-between pt-1">
            <p className="text-xs text-fg-muted tabular-nums">
              Total online:{" "}
              <strong className="font-semibold text-fg-primary">
                ₹{totalBankBalance.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </strong>
            </p>
            <button
              type="submit"
              disabled={savingBalances}
              className="px-4 py-2 rounded-full bg-brand-accent hover:bg-brand-accent-hover active:scale-[0.98] text-brand-accent-fg text-xs font-semibold transition-all flex items-center gap-1.5 disabled:opacity-50 min-h-[38px]"
            >
              {savingBalances ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Save balances</span>
            </button>
          </div>
        </form>
      </section>

      {/* Multiple Bank Accounts */}
      <section className="p-6 rounded-[20px] border border-border-subtle bg-surface space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-brand-accent" />
            <h2 className="text-[15px] font-semibold tracking-tight text-fg-primary">
              Bank accounts
            </h2>
          </div>
          <span className="text-xs text-fg-muted tabular-nums">{bankAccounts.length} saved</span>
        </div>

        {bankAccounts.length > 0 && (
          <div className="divide-y divide-border-subtle">
            {bankAccounts.map((acc) => {
              const draft = bankDrafts[acc.id] ?? { name: acc.name, balance: String(acc.balance) };
              return (
                <div key={acc.id} className="py-3 first:pt-0 flex flex-col sm:flex-row sm:items-center gap-2.5">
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
                    className="flex-1 px-3 py-2 rounded-xl bg-surface-sunken border border-transparent focus:border-brand-accent focus:outline-hidden text-sm font-medium text-fg-primary min-h-[40px]"
                  />
                  <div className="flex items-center gap-2">
                    <div className="relative w-32">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-fg-muted font-semibold">₹</span>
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
                        className="w-full pl-6 pr-2.5 py-2 rounded-xl bg-surface-sunken border border-transparent focus:border-brand-accent focus:outline-hidden text-sm font-semibold text-fg-primary tabular-nums min-h-[40px]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSaveBankAccount(acc.id)}
                      disabled={savingBankId === acc.id}
                      className="px-3 py-2 rounded-xl bg-butter-soft text-brand-accent text-xs font-semibold hover:opacity-85 transition-opacity min-h-[40px] flex items-center gap-1"
                    >
                      {savingBankId === acc.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Save"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBankAccount(acc.id, acc.name)}
                      disabled={deletingBankId === acc.id}
                      aria-label={`Remove ${acc.name}`}
                      className="p-2 rounded-xl text-fg-muted hover:text-negative hover:bg-negative-soft transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
                    >
                      {deletingBankId === acc.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <form
          onSubmit={handleAddBankAccount}
          className="pt-4 border-t border-border-subtle grid grid-cols-1 sm:grid-cols-[1fr_9rem_auto] gap-2.5 items-end"
        >
          <label className="block space-y-1">
            <span className="text-xs font-medium text-fg-muted">Add bank / wallet</span>
            <input
              type="text"
              placeholder="e.g. HDFC Savings, SBI"
              value={newBankName}
              onChange={(e) => setNewBankName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-sunken border border-transparent focus:border-brand-accent focus:outline-hidden text-sm text-fg-primary placeholder:text-fg-muted/70 min-h-[42px]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-fg-muted">Balance (₹)</span>
            <input
              type="number"
              step="0.01"
              value={newBankBalance}
              onChange={(e) => setNewBankBalance(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-sunken border border-transparent focus:border-brand-accent focus:outline-hidden text-sm font-semibold text-fg-primary tabular-nums min-h-[42px]"
            />
          </label>
          <button
            type="submit"
            disabled={addingBank}
            className="px-4 py-2.5 rounded-full bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-fg text-xs font-semibold transition-all flex items-center justify-center gap-1 disabled:opacity-50 min-h-[42px]"
          >
            {addingBank ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            <span>Add</span>
          </button>
        </form>
      </section>

      {/* Quick Log Presets Manager */}
      <section id="presets" className="p-6 rounded-[20px] border border-border-subtle bg-surface space-y-4 scroll-mt-20">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-brand-accent" />
            <h2 className="text-[15px] font-semibold tracking-tight text-fg-primary">
              Quick log presets
            </h2>
          </div>
          <span className="text-xs text-fg-muted tabular-nums">{presets.length} presets</span>
        </div>

        {presets.length > 0 && (
          <div className="divide-y divide-border-subtle">
            {presets.map((p) => {
              const draft = presetDrafts[p.id] ?? {
                label: p.label,
                amount: String(p.amount),
                category: p.category,
                account_type: p.account_type,
                bank_account_id: p.bank_account_id || "",
              };
              return (
                <div key={p.id} className="py-3 first:pt-0 space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_6.5rem_1fr] gap-2">
                    <input
                      type="text"
                      value={draft.label}
                      onChange={(e) =>
                        setPresetDrafts((prev) => ({ ...prev, [p.id]: { ...draft, label: e.target.value } }))
                      }
                      aria-label="Preset label"
                      className="px-3 py-2 rounded-xl bg-surface-sunken text-sm font-medium text-fg-primary min-h-[38px]"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={draft.amount}
                      onChange={(e) =>
                        setPresetDrafts((prev) => ({ ...prev, [p.id]: { ...draft, amount: e.target.value } }))
                      }
                      aria-label="Preset amount"
                      className="px-3 py-2 rounded-xl bg-surface-sunken text-sm font-semibold tabular-nums text-fg-primary min-h-[38px]"
                    />
                    <select
                      value={draft.category}
                      onChange={(e) =>
                        setPresetDrafts((prev) => ({ ...prev, [p.id]: { ...draft, category: e.target.value } }))
                      }
                      aria-label="Preset category"
                      className="px-3 py-2 rounded-xl bg-surface-sunken text-xs font-medium text-fg-primary min-h-[38px]"
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c.name} value={c.name}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <select
                        value={draft.account_type}
                        onChange={(e) =>
                          setPresetDrafts((prev) => ({
                            ...prev,
                            [p.id]: { ...draft, account_type: e.target.value as "Cash" | "Bank" },
                          }))
                        }
                        aria-label="Preset account type"
                        className="px-2.5 py-1.5 rounded-lg bg-surface-sunken text-xs font-medium text-fg-primary"
                      >
                        <option value="Bank">Bank / UPI</option>
                        <option value="Cash">Cash</option>
                      </select>
                      {draft.account_type === "Bank" && bankAccounts.length > 0 && (
                        <select
                          value={draft.bank_account_id}
                          onChange={(e) =>
                            setPresetDrafts((prev) => ({
                              ...prev,
                              [p.id]: { ...draft, bank_account_id: e.target.value },
                            }))
                          }
                          aria-label="Preset bank account"
                          className="px-2.5 py-1.5 rounded-lg bg-surface-sunken text-xs font-medium text-fg-primary"
                        >
                          <option value="">General Online</option>
                          {bankAccounts.map((b) => (
                            <option key={b.id} value={b.id}>{b.name}</option>
                          ))}
                        </select>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSavePreset(p.id)}
                        disabled={savingPresetId === p.id}
                        className="px-3 py-1.5 rounded-lg bg-butter-soft text-brand-accent text-xs font-semibold hover:opacity-85"
                      >
                        {savingPresetId === p.id ? "Saving..." : "Save"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePreset(p.id, p.label)}
                        disabled={deletingPresetId === p.id}
                        aria-label={`Delete preset ${p.label}`}
                        className="p-1.5 rounded-lg text-fg-muted hover:text-negative hover:bg-negative-soft"
                      >
                        {deletingPresetId === p.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <form onSubmit={handleAddPreset} className="pt-4 border-t border-border-subtle space-y-2.5">
          <p className="text-xs font-medium text-fg-muted">Add new preset</p>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_6.5rem_1fr] gap-2">
            <input
              type="text"
              placeholder="Label (e.g. Metro)"
              maxLength={30}
              value={newPresetLabel}
              onChange={(e) => setNewPresetLabel(e.target.value)}
              className="px-3 py-2 rounded-xl bg-surface-sunken text-sm text-fg-primary placeholder:text-fg-muted/70 min-h-[40px]"
            />
            <input
              type="number"
              step="0.01"
              placeholder="₹30"
              value={newPresetAmount}
              onChange={(e) => setNewPresetAmount(e.target.value)}
              className="px-3 py-2 rounded-xl bg-surface-sunken text-sm font-semibold tabular-nums text-fg-primary placeholder:text-fg-muted/70 min-h-[40px]"
            />
            <select
              value={newPresetCategory}
              onChange={(e) => setNewPresetCategory(e.target.value)}
              className="px-3 py-2 rounded-xl bg-surface-sunken text-xs font-medium text-fg-primary min-h-[40px]"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.name} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <select
                value={newPresetAccountType}
                onChange={(e) => setNewPresetAccountType(e.target.value as "Cash" | "Bank")}
                className="px-2.5 py-2 rounded-lg bg-surface-sunken text-xs font-medium text-fg-primary"
              >
                <option value="Bank">Bank / UPI</option>
                <option value="Cash">Cash</option>
              </select>
              {newPresetAccountType === "Bank" && bankAccounts.length > 0 && (
                <select
                  value={newPresetBankId}
                  onChange={(e) => setNewPresetBankId(e.target.value)}
                  className="px-2.5 py-2 rounded-lg bg-surface-sunken text-xs font-medium text-fg-primary"
                >
                  <option value="">General Online</option>
                  {bankAccounts.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              )}
            </div>
            <button
              type="submit"
              disabled={addingPreset}
              className="px-4 py-2 rounded-full bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-fg text-xs font-semibold flex items-center gap-1 disabled:opacity-50 min-h-[38px]"
            >
              {addingPreset ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              <span>Add preset</span>
            </button>
          </div>
        </form>
      </section>

      {/* Saved Friends */}
      <section className="p-6 rounded-[20px] border border-border-subtle bg-surface space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-fg-muted" />
            <h2 className="text-[15px] font-semibold tracking-tight text-fg-primary">
              Saved friends
            </h2>
          </div>
          <span className="text-xs text-fg-muted tabular-nums">{friends.length} friends</span>
        </div>

        {friends.length === 0 ? (
          <p className="text-[13px] text-fg-muted">
            No friends added yet. Share your Friend ID or add someone on the Debts page.
          </p>
        ) : (
          <div className="divide-y divide-border-subtle">
            {friends.map((f) => (
              <div key={f.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-butter-soft text-brand-accent font-semibold text-xs flex items-center justify-center shrink-0">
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

      {/* Session & Security */}
      <section className="p-6 rounded-[20px] border border-border-subtle bg-surface space-y-4">
        <h2 className="text-[15px] font-semibold tracking-tight text-fg-primary">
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
          className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold bg-negative-soft text-negative hover:opacity-85 transition-opacity flex items-center justify-center gap-2 disabled:opacity-50 min-h-[44px]"
        >
          {loggingOut ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
          <span>Sign out</span>
        </button>
      </section>
    </div>
  );
}
