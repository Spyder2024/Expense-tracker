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
  ChevronDown,
  ChevronUp,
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

interface FriendNetSummary {
  friend: PeerProfile;
  theyOweMe: number;
  iOweThem: number;
  net: number;
  pendingDebts: DebtItem[];
}

export default function DebtsPage() {
  const [currentUser, setCurrentUser] = useState<PeerProfile | null>(null);
  const [debts, setDebts] = useState<DebtItem[]>([]);
  const [friends, setFriends] = useState<PeerProfile[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccountOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"by_friend" | "owed_to_me" | "i_owe">("by_friend");
  const [showSettled, setShowSettled] = useState(false);
  const [expandedFriendId, setExpandedFriendId] = useState<string | null>(null);

  // Add Friend by ID
  const [friendIdInput, setFriendIdInput] = useState("");
  const [addingFriend, setAddingFriend] = useState(false);
  const [friendMsg, setFriendMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  // Add Debt Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [debtType, setDebtType] = useState<"lender" | "borrower">("lender");
  const [friendSearch, setFriendSearch] = useState("");
  const [selectedPeer, setSelectedPeer] = useState<PeerProfile | null>(null);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Settle Single OR Settle Net Modal
  const [settleModalDebt, setSettleModalDebt] = useState<DebtItem | null>(null);
  const [settleNetTarget, setSettleNetTarget] = useState<FriendNetSummary | null>(null);
  const [settleAccountType, setSettleAccountType] = useState<"Cash" | "Bank">("Bank");
  const [settleBankId, setSettleBankId] = useState("");
  const [settlingKey, setSettlingKey] = useState<string | null>(null);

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
      new Set([...friendIds, ...debtRows.flatMap((d) => [d.lender_id, d.borrower_id])])
    ).filter((id) => id !== userId);

    const userMap = new Map<string, PeerProfile>([[userId, me]]);
    if (neededUserIds.length > 0) {
      const { data: usersData } = await supabase
        .from("users")
        .select("id, name, friend_code")
        .in("id", neededUserIds);
      for (const u of usersData ?? []) userMap.set(u.id, u as PeerProfile);
    }

    setFriends(
      friendIds
        .map((id) => userMap.get(id))
        .filter((u): u is PeerProfile => Boolean(u))
        .sort((a, b) => a.name.localeCompare(b.name))
    );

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
      setErrorMsg("Select a saved friend first (or add one by Friend ID).");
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

  async function handleConfirmSettlement() {
    if (!currentUser) return;
    const bankId = settleAccountType === "Bank" && settleBankId ? settleBankId : null;

    if (settleNetTarget) {
      const friendId = settleNetTarget.friend.id;
      setSettlingKey(`net:${friendId}`);
      const { error } = await supabase.rpc("settle_net_with_friend", {
        p_friend_id: friendId,
        p_account_type: settleAccountType,
        p_bank_account_id: bankId,
      });

      if (error) {
        setFriendMsg({ type: "err", text: error.message });
      } else {
        setDebts((prev) =>
          prev.map((d) => {
            const matches =
              d.status === "Pending" &&
              ((d.lender_id === currentUser.id && d.borrower_id === friendId) ||
                (d.borrower_id === currentUser.id && d.lender_id === friendId));
            return matches ? { ...d, status: "Settled" } : d;
          })
        );
        if (bankId) {
          setBankAccounts((prev) =>
            prev.map((b) =>
              b.id === bankId ? { ...b, balance: b.balance + settleNetTarget.net } : b
            )
          );
        }
        setFriendMsg({
          type: "ok",
          text: `Settled net ₹${settleNetTarget.net.toFixed(2)} with ${settleNetTarget.friend.name}.`,
        });
      }
      setSettlingKey(null);
      setSettleNetTarget(null);
      return;
    }

    if (settleModalDebt) {
      if (settleModalDebt.lender_id !== currentUser.id) return;
      const debtId = settleModalDebt.id;
      setSettlingKey(debtId);

      const { error } = await supabase.rpc("settle_debt", {
        p_debt_id: debtId,
        p_account_type: settleAccountType,
        p_bank_account_id: bankId,
      });

      if (error) {
        setFriendMsg({ type: "err", text: error.message });
      } else {
        setDebts((prev) =>
          prev.map((item) => (item.id === debtId ? { ...item, status: "Settled" } : item))
        );
        if (bankId) {
          setBankAccounts((prev) =>
            prev.map((b) =>
              b.id === bankId ? { ...b, balance: b.balance + Number(settleModalDebt.amount) } : b
            )
          );
        }
      }

      setSettlingKey(null);
      setSettleModalDebt(null);
    }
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

  const { owedToMeDebts, iOweDebts, totalOwedToMe, totalIOwe, friendSummaries } = useMemo(() => {
    const owedList: DebtItem[] = [];
    const oweList: DebtItem[] = [];
    let owedSum = 0;
    let oweSum = 0;
    const byFriend = new Map<string, FriendNetSummary>();

    for (const d of debts) {
      const isLender = d.lender_id === currentUser?.id;
      const isBorrower = d.borrower_id === currentUser?.id;
      if (isLender) {
        owedList.push(d);
        if (d.status === "Pending") owedSum += Number(d.amount);
      } else if (isBorrower) {
        oweList.push(d);
        if (d.status === "Pending") oweSum += Number(d.amount);
      }

      if (d.status === "Pending" && (isLender || isBorrower)) {
        const peer = isLender ? d.borrower : d.lender;
        if (!peer) continue;
        const entry =
          byFriend.get(peer.id) ?? {
            friend: peer,
            theyOweMe: 0,
            iOweThem: 0,
            net: 0,
            pendingDebts: [],
          };
        if (isLender) entry.theyOweMe += Number(d.amount);
        else entry.iOweThem += Number(d.amount);
        entry.net = Math.round((entry.theyOweMe - entry.iOweThem) * 100) / 100;
        entry.pendingDebts.push(d);
        byFriend.set(peer.id, entry);
      }
    }

    const summaries = Array.from(byFriend.values()).sort(
      (a, b) => Math.abs(b.net) - Math.abs(a.net)
    );

    return {
      owedToMeDebts: owedList,
      iOweDebts: oweList,
      totalOwedToMe: owedSum,
      totalIOwe: oweSum,
      friendSummaries: summaries,
    };
  }, [debts, currentUser?.id]);

  const activeDebtsList = activeTab === "owed_to_me" ? owedToMeDebts : iOweDebts;
  const filteredDebts = activeDebtsList.filter((d) => showSettled || d.status === "Pending");
  const isSettleDialogOpen = Boolean(settleModalDebt || settleNetTarget);

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-[-0.025em] text-fg-primary">
            Debts & Friends
          </h1>
          <p className="text-[13px] text-fg-muted mt-1">
            Track shared splits, view net balance per friend, and settle in one tap.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-brand-accent hover:bg-brand-accent-hover active:scale-[0.98] text-brand-accent-fg text-sm font-semibold transition-all min-h-[42px] shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Log debt</span>
        </button>
      </header>

      {/* Totals Strip */}
      <div className="grid grid-cols-2 gap-4">
        <div className="p-5 rounded-[20px] bg-positive-soft">
          <span className="text-xs font-semibold text-positive flex items-center gap-1">
            <ArrowDownLeft className="w-3.5 h-3.5" />
            Owed to me
          </span>
          <p className="text-2xl md:text-3xl font-semibold tracking-[-0.03em] tabular-nums mt-1 text-positive">
            +₹{totalOwedToMe.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>

        <div className="p-5 rounded-[20px] bg-negative-soft">
          <span className="text-xs font-semibold text-negative flex items-center gap-1">
            <ArrowUpRight className="w-3.5 h-3.5" />
            I owe
          </span>
          <p className="text-2xl md:text-3xl font-semibold tracking-[-0.03em] tabular-nums mt-1 text-negative">
            -₹{totalIOwe.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      {/* Add Friend by ID */}
      <section className="p-5 rounded-[20px] border border-border-subtle bg-surface space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-brand-accent" />
            <h2 className="text-sm font-semibold text-fg-primary">Add a friend by ID</h2>
          </div>
          {currentUser?.friend_code && currentUser.friend_code !== "—" && (
            <button
              type="button"
              onClick={handleCopyMyId}
              className="inline-flex items-center gap-1.5 text-xs text-fg-muted hover:text-fg-primary transition-colors"
            >
              <span>Your ID:</span>
              <code className="font-mono font-semibold text-brand-accent bg-butter-soft px-2 py-0.5 rounded-md">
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
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-surface-sunken border border-transparent focus:border-brand-accent focus:outline-hidden text-sm font-mono uppercase tracking-wide text-fg-primary placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-fg-muted/70 min-h-[42px]"
          />
          <button
            type="submit"
            disabled={addingFriend || !friendIdInput.trim()}
            className="px-4 py-2.5 rounded-full bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-fg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 min-h-[42px] shrink-0"
          >
            {addingFriend ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserPlus className="w-3.5 h-3.5" />}
            <span>Add friend</span>
          </button>
        </form>

        {friendMsg && (
          <p className={`text-xs font-medium ${friendMsg.type === "ok" ? "text-positive" : "text-negative"}`}>
            {friendMsg.text}
          </p>
        )}
      </section>

      {/* Tabs & Content */}
      <section className="rounded-[20px] border border-border-subtle bg-surface overflow-hidden">
        <div className="p-4 border-b border-border-subtle space-y-3">
          <div className="grid grid-cols-3 p-1 rounded-[12px] bg-surface-sunken">
            <button
              onClick={() => setActiveTab("by_friend")}
              className={`py-2 text-xs font-semibold rounded-[9px] transition-all ${
                activeTab === "by_friend"
                  ? "bg-surface text-fg-primary"
                  : "text-fg-muted hover:text-fg-primary"
              }`}
            >
              By friend ({friendSummaries.length})
            </button>
            <button
              onClick={() => setActiveTab("owed_to_me")}
              className={`py-2 text-xs font-semibold rounded-[9px] transition-all ${
                activeTab === "owed_to_me"
                  ? "bg-surface text-positive"
                  : "text-fg-muted hover:text-fg-primary"
              }`}
            >
              Owed to me
            </button>
            <button
              onClick={() => setActiveTab("i_owe")}
              className={`py-2 text-xs font-semibold rounded-[9px] transition-all ${
                activeTab === "i_owe"
                  ? "bg-surface text-negative"
                  : "text-fg-muted hover:text-fg-primary"
              }`}
            >
              I owe
            </button>
          </div>

          {activeTab !== "by_friend" && (
            <div className="flex justify-end px-1">
              <label className="flex items-center gap-2 text-xs font-medium text-fg-muted cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showSettled}
                  onChange={(e) => setShowSettled(e.target.checked)}
                  className="rounded border-border-subtle h-3.5 w-3.5"
                />
                <span>Show settled</span>
              </label>
            </div>
          )}
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-surface-sunken animate-pulse" />
            ))}
          </div>
        ) : activeTab === "by_friend" ? (
          friendSummaries.length === 0 ? (
            <div className="text-center py-12 px-6">
              <Clock className="w-7 h-7 mx-auto text-fg-muted mb-2 opacity-60" />
              <p className="text-sm font-semibold text-fg-primary">All settled up</p>
              <p className="text-xs text-fg-muted mt-1">
                No pending balances with any friends right now.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border-subtle">
              {friendSummaries.map((summary) => {
                const isExpanded = expandedFriendId === summary.friend.id;
                const isNetCreditor = summary.net > 0;
                const isEven = summary.net === 0;

                return (
                  <div key={summary.friend.id} className="px-6 py-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedFriendId(isExpanded ? null : summary.friend.id)
                        }
                        className="flex items-center gap-3.5 min-w-0 text-left flex-1"
                      >
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold text-sm shrink-0 ${
                            isEven
                              ? "bg-surface-sunken text-fg-muted"
                              : isNetCreditor
                              ? "bg-positive-soft text-positive"
                              : "bg-negative-soft text-negative"
                          }`}
                        >
                          {summary.friend.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-fg-primary truncate flex items-center gap-1.5">
                            <span>{summary.friend.name}</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5 text-fg-muted" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 text-fg-muted" />
                            )}
                          </p>
                          <p className="text-xs text-fg-muted tabular-nums">
                            {summary.pendingDebts.length}{" "}
                            {summary.pendingDebts.length === 1 ? "item" : "items"} ·{" "}
                            <span className="font-mono">{summary.friend.friend_code}</span>
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <div className="text-left sm:text-right">
                          <p
                            className={`text-[15px] font-semibold tabular-nums ${
                              isEven
                                ? "text-fg-muted"
                                : isNetCreditor
                                ? "text-positive"
                                : "text-negative"
                            }`}
                          >
                            {isEven
                              ? "₹0.00"
                              : isNetCreditor
                              ? `+₹${summary.net.toFixed(2)}`
                              : `-₹${Math.abs(summary.net).toFixed(2)}`}
                          </p>
                          <p className="text-[11px] text-fg-muted">
                            {isEven
                              ? "Even"
                              : isNetCreditor
                              ? "Owes you net"
                              : `You owe ₹${Math.abs(summary.net).toFixed(2)} net`}
                          </p>
                        </div>

                        {isNetCreditor ? (
                          <button
                            type="button"
                            onClick={() => setSettleNetTarget(summary)}
                            disabled={settlingKey === `net:${summary.friend.id}`}
                            className="px-3.5 py-2 text-xs font-semibold rounded-full bg-positive hover:bg-positive-hover text-positive-fg active:scale-[0.97] transition-all flex items-center gap-1.5 min-h-[38px] shrink-0"
                          >
                            {settlingKey === `net:${summary.friend.id}` ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            <span>Settle net</span>
                          </button>
                        ) : (
                          <span className="text-[11px] font-medium text-fg-muted bg-surface-sunken px-2.5 py-1.5 rounded-full shrink-0">
                            {isEven ? "Settled" : "Awaiting friend"}
                          </span>
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="ml-0 sm:ml-13 rounded-2xl bg-surface-sunken/70 divide-y divide-border-subtle overflow-hidden">
                        {summary.pendingDebts.map((d) => {
                          const iAmLender = d.lender_id === currentUser?.id;
                          return (
                            <div
                              key={d.id}
                              className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
                            >
                              <span className="text-fg-primary truncate">
                                {d.description || (iAmLender ? "Lent" : "Borrowed")}
                              </span>
                              <span
                                className={`font-semibold tabular-nums shrink-0 ${
                                  iAmLender ? "text-positive" : "text-negative"
                                }`}
                              >
                                {iAmLender ? "+" : "-"}₹{Number(d.amount).toFixed(2)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )
        ) : filteredDebts.length === 0 ? (
          <div className="text-center py-12 px-6">
            <Clock className="w-7 h-7 mx-auto text-fg-muted mb-2 opacity-60" />
            <p className="text-sm font-semibold text-fg-primary">
              No {activeTab === "owed_to_me" ? "debts owed to you" : "debts you owe"}
            </p>
            <p className="text-xs text-fg-muted mt-1">
              Click &quot;Log debt&quot; to add a record with a saved friend.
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
                  className={`px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isSettled ? "opacity-55" : ""
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold text-sm shrink-0 ${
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
                      <p className="text-xs text-fg-muted truncate">
                        {debt.description || peer?.friend_code || "—"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <div className="text-left sm:text-right">
                      <span
                        className={`text-[15px] font-semibold tabular-nums ${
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
                          disabled={settlingKey === debt.id}
                          className="px-3.5 py-2 text-xs font-semibold rounded-full bg-positive hover:bg-positive-hover text-positive-fg transition-all flex items-center gap-1.5 min-h-[38px] shrink-0"
                        >
                          {settlingKey === debt.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          <span>Confirm received</span>
                        </button>
                      ) : (
                        <span className="text-[11px] font-medium text-fg-muted bg-surface-sunken px-2.5 py-1.5 rounded-full shrink-0">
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

      {/* Unified Settle Modal (Single Debt OR Net with Friend) */}
      {isSettleDialogOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-surface border border-border-subtle rounded-[22px] p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <h3 className="text-[17px] font-semibold tracking-tight text-fg-primary">
                {settleNetTarget ? "Settle net balance" : "Confirm repayment received"}
              </h3>
              <button
                onClick={() => {
                  setSettleModalDebt(null);
                  setSettleNetTarget(null);
                }}
                aria-label="Close dialog"
                className="p-2 rounded-full text-fg-muted hover:bg-surface-sunken min-h-[38px] min-w-[38px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <p className="text-sm text-fg-muted">
                {settleNetTarget ? (
                  <>
                    Settling all {settleNetTarget.pendingDebts.length} pending records with{" "}
                    <strong className="font-semibold text-fg-primary">
                      {settleNetTarget.friend.name}
                    </strong>{" "}
                    and depositing net{" "}
                    <strong className="font-semibold text-positive tabular-nums">
                      ₹{settleNetTarget.net.toFixed(2)}
                    </strong>
                    .
                  </>
                ) : (
                  <>
                    Receiving{" "}
                    <strong className="font-semibold text-fg-primary tabular-nums">
                      ₹{Number(settleModalDebt?.amount || 0).toFixed(2)}
                    </strong>{" "}
                    from{" "}
                    <strong className="font-semibold text-fg-primary">
                      {settleModalDebt?.borrower?.name || "friend"}
                    </strong>
                    .
                  </>
                )}
              </p>

              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[12px] bg-surface-sunken">
                <button
                  type="button"
                  onClick={() => setSettleAccountType("Bank")}
                  className={`py-2 px-3 text-xs font-semibold rounded-[9px] transition-all flex items-center justify-center gap-1.5 ${
                    settleAccountType === "Bank"
                      ? "bg-surface text-fg-primary"
                      : "text-fg-muted"
                  }`}
                >
                  <Building2 className="w-4 h-4" />
                  <span>Bank / UPI</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSettleAccountType("Cash")}
                  className={`py-2 px-3 text-xs font-semibold rounded-[9px] transition-all flex items-center justify-center gap-1.5 ${
                    settleAccountType === "Cash"
                      ? "bg-surface text-positive"
                      : "text-fg-muted"
                  }`}
                >
                  <Wallet className="w-4 h-4" />
                  <span>Cash</span>
                </button>
              </div>

              {settleAccountType === "Bank" && bankAccounts.length > 0 && (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-fg-muted">Deposit into account</span>
                  <select
                    value={settleBankId}
                    onChange={(e) => setSettleBankId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-surface-sunken border border-transparent focus:border-brand-accent focus:outline-hidden text-fg-primary min-h-[42px]"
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

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setSettleModalDebt(null);
                  setSettleNetTarget(null);
                }}
                className="px-4 py-2.5 text-sm font-medium rounded-full text-fg-muted hover:bg-surface-sunken min-h-[42px]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSettlement}
                disabled={Boolean(settlingKey)}
                className="px-5 py-2.5 text-sm font-semibold rounded-full bg-positive hover:bg-positive-hover text-positive-fg flex items-center gap-2 disabled:opacity-50 min-h-[42px]"
              >
                {settlingKey ? (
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

      {/* Log Debt Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-surface border border-border-subtle rounded-[22px] p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <h3 className="text-[17px] font-semibold tracking-tight text-fg-primary">
                Log peer debt
              </h3>
              <button
                onClick={() => {
                  setIsModalOpen(false);
                  resetModalForm();
                }}
                aria-label="Close dialog"
                className="p-2 rounded-full text-fg-muted hover:bg-surface-sunken min-h-[38px] min-w-[38px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-negative-soft text-negative text-xs font-medium">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleAddDebt} className="space-y-4">
              <div>
                <span className="block text-xs font-medium text-fg-muted mb-1.5">Direction</span>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[12px] bg-surface-sunken">
                  <button
                    type="button"
                    onClick={() => setDebtType("lender")}
                    className={`py-2 px-3 text-xs font-semibold rounded-[9px] transition-all ${
                      debtType === "lender" ? "bg-surface text-positive" : "text-fg-muted"
                    }`}
                  >
                    They owe me
                  </button>
                  <button
                    type="button"
                    onClick={() => setDebtType("borrower")}
                    className={`py-2 px-3 text-xs font-semibold rounded-[9px] transition-all ${
                      debtType === "borrower" ? "bg-surface text-negative" : "text-fg-muted"
                    }`}
                  >
                    I owe them
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-fg-muted">Friend</span>
                {selectedPeer ? (
                  <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-butter-soft">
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
                  <p className="text-xs text-fg-muted p-3 rounded-xl bg-surface-sunken">
                    Add a friend by their Friend ID first.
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
                        className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl bg-surface-sunken border border-transparent focus:border-brand-accent focus:outline-hidden text-fg-primary min-h-[42px]"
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

              <label className="block space-y-1">
                <span className="text-xs font-medium text-fg-muted">Amount (₹)</span>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-semibold text-fg-muted">₹</span>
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

              <label className="block space-y-1">
                <span className="text-xs font-medium text-fg-muted">Note (optional)</span>
                <div className="relative">
                  <FileText className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-muted" />
                  <input
                    type="text"
                    placeholder="e.g. Split dinner bill"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl bg-surface-sunken border border-transparent focus:border-brand-accent focus:outline-hidden text-fg-primary min-h-[42px]"
                  />
                </div>
              </label>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    resetModalForm();
                  }}
                  className="px-4 py-2.5 text-sm font-medium rounded-full text-fg-muted hover:bg-surface-sunken min-h-[42px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !selectedPeer}
                  className="px-5 py-2.5 text-sm font-semibold rounded-full bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-fg flex items-center gap-2 disabled:opacity-50 min-h-[42px]"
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
