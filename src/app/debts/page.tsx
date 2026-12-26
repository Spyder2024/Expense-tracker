"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  Plus,
  Search,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ArrowDownLeft,
  X,
  Loader2,
  FileText,
  Wallet,
  Building2,
  UserPlus,
  Copy,
  Check,
} from "lucide-react";

interface PeerProfile {
  id: string;
  name: string;
  friend_code: string;
}

interface BankAccountOption {
  id: string;
  name: string;
  balance: number;
}

interface DebtItem {
  id: string;
  lender_id: string;
  borrower_id: string;
  amount: number;
  status: "Pending" | "Settled";
  description: string | null;
  created_at: string;
  lender?: PeerProfile;
  borrower?: PeerProfile;
}

export default function DebtsPage() {
  const [currentUser, setCurrentUser] = useState<PeerProfile | null>(null);
  const [debts, setDebts] = useState<DebtItem[]>([]);
  const [friends, setFriends] = useState<PeerProfile[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccountOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"owed_to_me" | "i_owe">("owed_to_me");
  const [showSettled, setShowSettled] = useState(false);

  // Add Friend by ID inline state
  const [friendIdInput, setFriendIdInput] = useState("");
  const [addingFriend, setAddingFriend] = useState(false);
  const [friendMsg, setFriendMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  // Add Debt Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [debtType, setDebtType] = useState<"lender" | "borrower">("lender");
  const [friendSearch, setFriendSearch] = useState("");
  const [selectedPeer, setSelectedPeer] = useState<PeerProfile | null>(null);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Settle Up Modal state
  const [settleModalDebt, setSettleModalDebt] = useState<DebtItem | null>(null);
  const [settleAccountType, setSettleAccountType] = useState<"Cash" | "Bank">("Bank");
  const [settleBankId, setSettleBankId] = useState("");
  const [settlingId, setSettlingId] = useState<string | null>(null);

  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    initData();
  }, []);

  async function initData() {
    setLoading(true);
    const { data: authData } = await supabase.auth.getUser();
    const user = authData.user;
    if (!user) {
      setLoading(false);
      return;
    }

    const userId = user.id;

    // Parallel fetch — single fast round trip
    const [meRes, debtsRes, friendshipsRes, banksRes] = await Promise.all([
      supabase.from("users").select("id, name, friend_code").eq("id", userId).maybeSingle(),
      supabase
        .from("debts")
        .select("id, lender_id, borrower_id, amount, status, description, created_at")
        .or(`lender_id.eq.${userId},borrower_id.eq.${userId}`)
        .order("created_at", { ascending: false }),
      supabase.from("friendships").select("friend_id").eq("user_id", userId),
      supabase
        .from("bank_accounts")
        .select("id, name, balance")
        .eq("user_id", userId)
        .order("created_at", { ascending: true }),
    ]);

    const me: PeerProfile = (meRes.data as PeerProfile) ?? {
      id: userId,
      name: user.user_metadata?.name || "Me",
      friend_code: "—",
    };
    setCurrentUser(me);

    const banks = (banksRes.data ?? []).map((b) => ({
      id: b.id,
      name: b.name,
      balance: Number(b.balance ?? 0),
    }));
    setBankAccounts(banks);
    if (banks.length > 0) setSettleBankId(banks[0].id);

    const friendIds = (friendshipsRes.data ?? []).map((f) => f.friend_id);
    const debtRows = debtsRes.data ?? [];
    const neededUserIds = Array.from(
      new Set([
        ...friendIds,
        ...debtRows.flatMap((d) => [d.lender_id, d.borrower_id]),
      ])
    ).filter((id) => id !== userId);

    const userMap = new Map<string, PeerProfile>([[userId, me]]);
    if (neededUserIds.length > 0) {
      const { data: usersData } = await supabase
        .from("users")
        .select("id, name, friend_code")
        .in("id", neededUserIds);
      for (const u of usersData ?? []) {
        userMap.set(u.id, u as PeerProfile);
      }
    }

    const friendList = friendIds
      .map((id) => userMap.get(id))
      .filter((u): u is PeerProfile => Boolean(u))
      .sort((a, b) => a.name.localeCompare(b.name));
    setFriends(friendList);

    setDebts(
      debtRows.map((d) => ({
        ...d,
        status: d.status as "Pending" | "Settled",
        lender: userMap.get(d.lender_id),
        borrower: userMap.get(d.borrower_id),
      }))
    );

    setLoading(false);
  }

  async function handleCopyMyId() {
    if (!currentUser?.friend_code || currentUser.friend_code === "—") return;
    try {
      await navigator.clipboard.writeText(currentUser.friend_code);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // ignore
    }
  }

  async function handleAddFriendById(e: React.FormEvent) {
    e.preventDefault();
    const code = friendIdInput.trim().toUpperCase();
    if (!code) return;

    setAddingFriend(true);
    setFriendMsg(null);
    const { data, error } = await supabase.rpc("add_friend_by_code", { p_code: code });
    setAddingFriend(false);

    if (error) {
      setFriendMsg({ type: "err", text: error.message });
      return;
    }

    const added = (Array.isArray(data) ? data[0] : data) as PeerProfile | undefined;
    if (added) {
      setFriends((prev) =>
        prev.some((f) => f.id === added.id)
          ? prev
          : [...prev, added].sort((a, b) => a.name.localeCompare(b.name))
      );
      setSelectedPeer(added);
      setFriendIdInput("");
      setFriendMsg({ type: "ok", text: `Added ${added.name} (${added.friend_code}).` });
    }
  }

  async function handleAddDebt(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedPeer) {
      setErrorMsg("Select a saved friend first (or add one using their Friend ID).");
      return;
    }

    const parsedAmount = parseFloat(amount);
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg("Enter an amount greater than ₹0.");
      return;
    }

    if (!currentUser) return;

    setSubmitting(true);
    const lender_id = debtType === "lender" ? currentUser.id : selectedPeer.id;
    const borrower_id = debtType === "lender" ? selectedPeer.id : currentUser.id;

    const { data, error } = await supabase
      .from("debts")
      .insert({
        lender_id,
        borrower_id,
        amount: parsedAmount,
        description: description.trim() || null,
        status: "Pending",
      })
      .select("id, lender_id, borrower_id, amount, status, description, created_at")
      .single();

    if (error) {
      setErrorMsg(error.message);
    } else if (data) {
      setDebts((prev) => [
        {
          ...data,
          status: data.status as "Pending" | "Settled",
          lender: debtType === "lender" ? currentUser : selectedPeer,
          borrower: debtType === "lender" ? selectedPeer : currentUser,
        },
        ...prev,
      ]);
      setIsModalOpen(false);
      resetModalForm();
    }
    setSubmitting(false);
  }

  async function handleConfirmSettleUp() {
    if (!settleModalDebt || !currentUser) return;
    if (settleModalDebt.lender_id !== currentUser.id) {
      setErrorMsg("Only the lender can confirm receipt of repayment.");
      setSettleModalDebt(null);
      return;
    }

    const debtId = settleModalDebt.id;
    setSettlingId(debtId);

    const { error } = await supabase.rpc("settle_debt", {
      p_debt_id: debtId,
      p_account_type: settleAccountType,
      p_bank_account_id: settleAccountType === "Bank" && settleBankId ? settleBankId : null,
    });

    if (error) {
      setErrorMsg(error.message);
    } else {
      setDebts((prev) =>
        prev.map((item) => (item.id === debtId ? { ...item, status: "Settled" } : item))
      );
      if (settleAccountType === "Bank" && settleBankId) {
        setBankAccounts((prev) =>
          prev.map((b) =>
            b.id === settleBankId
              ? { ...b, balance: b.balance + Number(settleModalDebt.amount) }
              : b
          )
        );
      }
    }

    setSettlingId(null);
    setSettleModalDebt(null);
  }

  function resetModalForm() {
    setFriendSearch("");
    setSelectedPeer(null);
    setAmount("");
    setDescription("");
    setDebtType("lender");
    setErrorMsg(null);
  }

  const filteredFriends = useMemo(() => {
    const q = friendSearch.trim().toLowerCase();
    if (!q) return friends;
    return friends.filter(
      (f) => f.name.toLowerCase().includes(q) || f.friend_code.toLowerCase().includes(q)
    );
  }, [friends, friendSearch]);

  const { owedToMeDebts, iOweDebts, totalOwedToMe, totalIOwe } = useMemo(() => {
    const owedList: DebtItem[] = [];
    const oweList: DebtItem[] = [];
    let owedSum = 0;
    let oweSum = 0;

    for (const d of debts) {
      if (d.lender_id === currentUser?.id) {
        owedList.push(d);
        if (d.status === "Pending") owedSum += Number(d.amount);
      } else if (d.borrower_id === currentUser?.id) {
        oweList.push(d);
        if (d.status === "Pending") oweSum += Number(d.amount);
      }
    }
    return {
      owedToMeDebts: owedList,
      iOweDebts: oweList,
      totalOwedToMe: owedSum,
      totalIOwe: oweSum,
    };
  }, [debts, currentUser?.id]);

  const activeDebtsList = activeTab === "owed_to_me" ? owedToMeDebts : iOweDebts;
  const filteredDebts = activeDebtsList.filter((d) => showSettled || d.status === "Pending");

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-fg-primary">
            Debts & Friends
          </h1>
          <p className="text-sm text-fg-muted mt-1">
            Add a friend once by Friend ID, then tag them by name anytime.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-fg text-sm font-semibold transition-colors min-h-[44px] shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Log debt</span>
        </button>
      </header>

      {/* Totals Strip */}
      <div className="grid grid-cols-2 gap-4">
        <div className="p-5 rounded-2xl border border-border-subtle bg-positive-soft">
          <span className="text-xs font-semibold text-positive flex items-center gap-1">
            <ArrowDownLeft className="w-3.5 h-3.5" />
            Owed to me
          </span>
          <p className="text-2xl md:text-3xl font-semibold tracking-tight tabular-nums mt-1 text-positive">
            +₹{totalOwedToMe.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>

        <div className="p-5 rounded-2xl border border-border-subtle bg-negative-soft">
          <span className="text-xs font-semibold text-negative flex items-center gap-1">
            <ArrowUpRight className="w-3.5 h-3.5" />
            I owe
          </span>
          <p className="text-2xl md:text-3xl font-semibold tracking-tight tabular-nums mt-1 text-negative">
            -₹{totalIOwe.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      {/* Add Friend by ID Bar */}
      <section className="p-5 rounded-2xl border border-border-subtle bg-surface space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-fg-muted" />
            <h2 className="text-sm font-semibold text-fg-primary">Add a friend by ID</h2>
          </div>
          {currentUser?.friend_code && currentUser.friend_code !== "—" && (
            <button
              type="button"
              onClick={handleCopyMyId}
              className="inline-flex items-center gap-1.5 text-xs text-fg-muted hover:text-fg-primary transition-colors"
            >
              <span>Your ID:</span>
              <code className="font-mono font-semibold text-fg-primary bg-butter-soft px-2 py-0.5 rounded-md">
                {currentUser.friend_code}
              </code>
              {copiedId ? <Check className="w-3.5 h-3.5 text-positive" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>

        <form onSubmit={handleAddFriendById} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            placeholder="Enter friend's ID (e.g. SMT-ABC123)"
            value={friendIdInput}
            onChange={(e) => setFriendIdInput(e.target.value.toUpperCase())}
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-surface-sunken border border-border-subtle focus:border-border-strong focus:outline-hidden text-sm font-mono uppercase tracking-wide text-fg-primary placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-fg-muted/70 min-h-[44px]"
          />
          <button
            type="submit"
            disabled={addingFriend || !friendIdInput.trim()}
            className="px-4 py-2.5 rounded-xl bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-fg text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 min-h-[44px] shrink-0"
          >
            {addingFriend ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
            <span>Add friend</span>
          </button>
        </form>

        {friendMsg && (
          <p
            className={`text-xs font-medium ${
              friendMsg.type === "ok" ? "text-positive" : "text-negative"
            }`}
          >
            {friendMsg.text}
          </p>
        )}
      </section>

      {/* Ledger Tabs & List */}
      <section className="p-6 rounded-2xl border border-border-subtle bg-surface space-y-4">
        <div className="flex p-1 rounded-xl bg-surface-sunken border border-border-subtle">
          <button
            onClick={() => setActiveTab("owed_to_me")}
            className={`flex-1 py-2.5 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
              activeTab === "owed_to_me"
                ? "bg-surface text-positive border border-border-subtle"
                : "text-fg-muted hover:text-fg-primary"
            }`}
          >
            <span>Owed to me</span>
            <span className="tabular-nums opacity-80">(₹{totalOwedToMe.toFixed(0)})</span>
          </button>
          <button
            onClick={() => setActiveTab("i_owe")}
            className={`flex-1 py-2.5 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
              activeTab === "i_owe"
                ? "bg-surface text-negative border border-border-subtle"
                : "text-fg-muted hover:text-fg-primary"
            }`}
          >
            <span>I owe</span>
            <span className="tabular-nums opacity-80">(₹{totalIOwe.toFixed(0)})</span>
          </button>
        </div>

        <div className="flex items-center justify-end">
          <label className="flex items-center gap-2 text-xs font-medium text-fg-muted cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showSettled}
              onChange={(e) => setShowSettled(e.target.checked)}
              className="rounded border-border-subtle h-3.5 w-3.5"
            />
            <span>Show settled records</span>
          </label>
        </div>

        {loading ? (
          <div className="space-y-3 py-2">
            {[1, 2].map((i) => (
              <div key={i} className="h-16 rounded-xl bg-surface-sunken animate-pulse" />
            ))}
          </div>
        ) : filteredDebts.length === 0 ? (
          <div className="text-center py-10 px-4 rounded-xl bg-surface-sunken/50 border border-dashed border-border-subtle">
            <Clock className="w-7 h-7 mx-auto text-fg-muted mb-2 opacity-70" />
            <p className="text-sm font-semibold text-fg-primary">
              No {activeTab === "owed_to_me" ? "debts owed to you" : "debts you owe"}
            </p>
            <p className="text-xs text-fg-muted mt-1">
              Click &quot;Log debt&quot; to record a shared expense with a saved friend.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border-subtle">
            {filteredDebts.map((debt) => {
              const isLender = debt.lender_id === currentUser?.id;
              const peer = isLender ? debt.borrower : debt.lender;
              const isSettled = debt.status === "Settled";

              return (
                <div
                  key={debt.id}
                  className={`py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isSettled ? "opacity-55" : ""
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold text-sm shrink-0 border border-border-subtle ${
                        isSettled
                          ? "bg-surface-sunken text-fg-muted"
                          : isLender
                          ? "bg-positive-soft text-positive"
                          : "bg-negative-soft text-negative"
                      }`}
                    >
                      {(peer?.name || "?").charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-fg-primary truncate">
                        {peer?.name || "Unknown peer"}
                      </p>
                      <p className="text-xs text-fg-muted font-mono">
                        {peer?.friend_code || "—"}
                      </p>
                      {debt.description && (
                        <p className="text-xs text-fg-muted truncate mt-0.5">{debt.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <div className="text-left sm:text-right">
                      <span
                        className={`text-base font-semibold tabular-nums ${
                          isSettled
                            ? "text-fg-muted line-through"
                            : isLender
                            ? "text-positive"
                            : "text-negative"
                        }`}
                      >
                        {isLender ? "+" : "-"}₹{Number(debt.amount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      <span className="block text-[11px] font-medium text-fg-muted">
                        {isSettled ? "Settled" : "Pending"}
                      </span>
                    </div>

                    {!isSettled &&
                      (isLender ? (
                        <button
                          onClick={() => setSettleModalDebt(debt)}
                          disabled={settlingId === debt.id}
                          className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-positive hover:bg-positive-hover text-positive-fg transition-colors flex items-center gap-1.5 disabled:opacity-50 min-h-[40px] shrink-0"
                        >
                          {settlingId === debt.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          <span>Confirm received</span>
                        </button>
                      ) : (
                        <span className="text-[11px] font-medium text-fg-muted bg-surface-sunken border border-border-subtle px-2.5 py-1.5 rounded-lg shrink-0">
                          Awaiting lender
                        </span>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Settle Up Modal (Lender Only) */}
      {settleModalDebt && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-surface border border-border-subtle rounded-2xl p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <h3 className="text-lg font-semibold tracking-tight text-fg-primary">
                Confirm repayment received
              </h3>
              <button
                onClick={() => setSettleModalDebt(null)}
                aria-label="Close dialog"
                className="p-2 rounded-lg text-fg-muted hover:bg-surface-sunken transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <p className="text-sm text-fg-muted">
                Receiving{" "}
                <strong className="font-semibold text-fg-primary tabular-nums">
                  ₹{Number(settleModalDebt.amount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </strong>{" "}
                from <strong className="font-semibold text-fg-primary">{settleModalDebt.borrower?.name || "friend"}</strong>.
              </p>

              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-surface-sunken border border-border-subtle">
                <button
                  type="button"
                  onClick={() => setSettleAccountType("Bank")}
                  className={`py-2.5 px-3 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                    settleAccountType === "Bank"
                      ? "bg-surface text-fg-primary border border-border-subtle"
                      : "text-fg-muted"
                  }`}
                >
                  <Building2 className="w-4 h-4" />
                  <span>Bank / Online</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSettleAccountType("Cash")}
                  className={`py-2.5 px-3 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                    settleAccountType === "Cash"
                      ? "bg-surface text-positive border border-border-subtle"
                      : "text-fg-muted"
                  }`}
                >
                  <Wallet className="w-4 h-4" />
                  <span>Cash</span>
                </button>
              </div>

              {settleAccountType === "Bank" && bankAccounts.length > 0 && (
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-fg-muted">Deposit into account</span>
                  <select
                    value={settleBankId}
                    onChange={(e) => setSettleBankId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-surface-sunken border border-border-subtle focus:border-border-strong focus:outline-hidden text-fg-primary min-h-[44px]"
                  >
                    <option value="">General Online</option>
                    {bankAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} (₹{acc.balance.toFixed(2)})
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setSettleModalDebt(null)}
                className="px-4 py-2.5 text-sm font-medium rounded-xl text-fg-muted hover:bg-surface-sunken transition-colors min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSettleUp}
                disabled={settlingId === settleModalDebt.id}
                className="px-5 py-2.5 text-sm font-semibold rounded-xl bg-positive hover:bg-positive-hover text-positive-fg transition-colors flex items-center gap-2 disabled:opacity-50 min-h-[44px]"
              >
                {settlingId === settleModalDebt.id ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Settling...</span>
                  </>
                ) : (
                  <span>Confirm settlement</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Log Debt Modal (Search saved friends by name!) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-surface border border-border-subtle rounded-2xl p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <h3 className="text-lg font-semibold tracking-tight text-fg-primary">
                Log peer debt
              </h3>
              <button
                onClick={() => {
                  setIsModalOpen(false);
                  resetModalForm();
                }}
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

            <form onSubmit={handleAddDebt} className="space-y-4">
              {/* Direction */}
              <div>
                <span className="block text-xs font-medium text-fg-muted mb-1.5">Direction</span>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-surface-sunken border border-border-subtle">
                  <button
                    type="button"
                    onClick={() => setDebtType("lender")}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors ${
                      debtType === "lender"
                        ? "bg-surface text-positive border border-border-subtle"
                        : "text-fg-muted"
                    }`}
                  >
                    They owe me
                  </button>
                  <button
                    type="button"
                    onClick={() => setDebtType("borrower")}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors ${
                      debtType === "borrower"
                        ? "bg-surface text-negative border border-border-subtle"
                        : "text-fg-muted"
                    }`}
                  >
                    I owe them
                  </button>
                </div>
              </div>

              {/* Saved Friend Picker (Search by Name!) */}
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-fg-muted">Friend</span>
                {selectedPeer ? (
                  <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-butter-soft border border-border-subtle">
                    <div>
                      <p className="text-sm font-semibold text-fg-primary">{selectedPeer.name}</p>
                      <p className="text-xs font-mono text-fg-muted">{selectedPeer.friend_code}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedPeer(null)}
                      className="text-xs font-semibold text-negative hover:underline"
                    >
                      Change
                    </button>
                  </div>
                ) : friends.length === 0 ? (
                  <p className="text-xs text-fg-muted p-3 rounded-xl bg-surface-sunken border border-dashed border-border-subtle">
                    You haven&apos;t added any friends yet. Close this dialog and add a friend using their Friend ID first.
                  </p>
                ) : (
                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-muted" />
                      <input
                        type="text"
                        placeholder="Search saved friends by name..."
                        value={friendSearch}
                        onChange={(e) => setFriendSearch(e.target.value)}
                        className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl bg-surface-sunken border border-border-subtle focus:border-border-strong focus:outline-hidden text-fg-primary placeholder:text-fg-muted/70 min-h-[44px]"
                      />
                    </div>
                    <div className="max-h-36 overflow-y-auto rounded-xl border border-border-subtle divide-y divide-border-subtle bg-surface">
                      {filteredFriends.length === 0 ? (
                        <p className="p-3 text-xs text-fg-muted text-center">No matching friends</p>
                      ) : (
                        filteredFriends.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              setSelectedPeer(f);
                              setFriendSearch("");
                            }}
                            className="w-full px-3.5 py-2.5 text-left hover:bg-surface-sunken transition-colors flex items-center justify-between text-sm"
                          >
                            <span className="font-medium text-fg-primary">{f.name}</span>
                            <span className="text-xs font-mono text-fg-muted">{f.friend_code}</span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Amount */}
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-fg-muted">Amount (₹)</span>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-semibold text-fg-muted">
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

              {/* Note */}
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-fg-muted">Note (optional)</span>
                <div className="relative">
                  <FileText className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-muted" />
                  <input
                    type="text"
                    placeholder="e.g. Split dinner bill"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl bg-surface-sunken border border-border-subtle focus:border-border-strong focus:outline-hidden text-fg-primary placeholder:text-fg-muted/70 min-h-[44px]"
                  />
                </div>
              </label>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    resetModalForm();
                  }}
                  className="px-4 py-2.5 text-sm font-medium rounded-xl text-fg-muted hover:bg-surface-sunken transition-colors min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !selectedPeer}
                  className="px-5 py-2.5 text-sm font-semibold rounded-xl bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-fg transition-colors flex items-center gap-2 disabled:opacity-50 min-h-[44px]"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Save record</span>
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
