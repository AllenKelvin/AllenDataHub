import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, DollarSign, Gift, KeyRound, Loader2, MessageSquare, Shield, Users, Wallet } from "lucide-react";
import { apiFetch, getApiBase } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatGHS, shortenId } from "@/lib/formatters";
import type { User } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

function matchesWalletSearch(entry: Pick<User, "fullName" | "email" | "phone" | "whatsapp" | "momo" | "role">, query: string) {
  const searchable = [entry.fullName, entry.email, entry.phone, entry.whatsapp, entry.momo, entry.role]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return searchable.includes(query);
}

export default function AdminPage() {
  const { user, users, updateUserById } = useAuth();
  const [activeTab, setActiveTab] = useState("overview");
  const [processingStoreWithdrawal, setProcessingStoreWithdrawal] = useState<{ id: string; action: "approve" | "reject" } | null>(null);
  const [walletAction, setWalletAction] = useState<{ userId: string; type: "credit" | "debit"; amount: string }>({
    userId: users.find((entry) => entry.role !== "admin")?.id ?? "",
    type: "credit",
    amount: "50",
  });
  const [apiRequests, setApiRequests] = useState<Array<{ id: string; email?: string; requestType?: string; createdAt?: string; status?: string }>>([]);
  const [storeWithdrawals, setStoreWithdrawals] = useState<Array<{
    id: string;
    amount: number;
    status: string;
    createdAt: string;
    approvedAt?: string;
    approvedAmount?: number;
    walletBalanceAfter?: number;
    agent?: { fullName?: string; username?: string; email?: string } | null;
  }>>([]);
  const [storeCommissions, setStoreCommissions] = useState<Array<{
    id: string;
    orderId?: string;
    reference?: string;
    amount: number;
    createdAt?: string;
    agent?: { fullName?: string; username?: string; email?: string } | null;
    order?: { status?: string; network?: string; size?: string; recipient?: string } | null;
  }>>([]);
  const [payouts, setPayouts] = useState<Array<{
    id: string;
    agentId: string;
    amount: number;
    status: string;
    note?: string;
    holdReason?: string;
    createdAt: string;
    approvedAt?: string;
    heldAt?: string;
    agent?: { fullName?: string; username?: string; email?: string; phone?: string } | null;
  }>>([]);
  const [payoutForm, setPayoutForm] = useState({ agentId: "", amount: "", note: "" });
  const [processingPayout, setProcessingPayout] = useState<{ id: string; action: "approve" | "hold" } | null>(null);
  const [payoutAgents, setPayoutAgents] = useState<Array<{ id: string; fullName?: string; email?: string; commissionBalance?: number }>>([]);
  const [paymentLimits, setPaymentLimits] = useState({ minDeposit: 2, minWithdrawal: 2 });
  const [apiAccounts, setApiAccounts] = useState<Array<{
    id: string;
    fullName?: string;
    email?: string;
    role?: string;
    apiPricing: Record<string, number>;
    keys: Array<{ id: string; name?: string; keyPreview?: string; status?: string; lastUsed?: string | null }>;
  }>>([]);
  const [apiProducts, setApiProducts] = useState<Array<{
    id: string;
    name: string;
    network: string;
    size: string;
    userPrice: number;
    agentPrice: number;
  }>>([]);
  const [selectedApiAccountId, setSelectedApiAccountId] = useState("");
  const [editingApiProducts, setEditingApiProducts] = useState<Set<string>>(new Set());
  const [allOrders, setAllOrders] = useState<Array<{ id: string; userId?: string; username?: string; recipient: string; network: string; size: string; amount: number; status: string; date?: string; createdAt?: string; source?: string; balBefore?: number; balAfter?: number }>>([]);
  const [walletSearch, setWalletSearch] = useState("");
  const [orderSearch, setOrderSearch] = useState("");
  const [accountRestrictions, setAccountRestrictions] = useState<Record<string, { accountDisabled: boolean; hubnetOrdersDisabled: boolean }>>({});
  const [savingAccountRestriction, setSavingAccountRestriction] = useState<{ userId: string; setting: "accountDisabled" | "hubnetOrdersDisabled" } | null>(null);
  const [disabledNetworks, setDisabledNetworks] = useState<string[]>([]);
  const [savingNetwork, setSavingNetwork] = useState<string | null>(null);
  const [priceForm, setPriceForm] = useState({ userPrice: "4", agentPrice: "3.5", network: "MTN", label: "1GB" });
  const [apiSettings, setApiSettings] = useState({ enabled: true, note: "API access active" });
  const [summary, setSummary] = useState({ users: 0, orders: 0, refunds: 0, notifications: 0, apiKeys: 0, products: 0, networkSettings: 0, disabledNetworks: [] as string[] });
  const [smsMessage, setSmsMessage] = useState("");
  const [smsRecipientCount, setSmsRecipientCount] = useState(0);
  const [smsConfigured, setSmsConfigured] = useState(false);
  const [sendingSms, setSendingSms] = useState(false);
  const [smsResult, setSmsResult] = useState<{ sent: number; failed: number; recipientCount: number } | null>(null);
  const [giveawayCodes, setGiveawayCodes] = useState<Array<{ id: string; code: string; gb: number; network?: string; enabled: boolean; maxUses: number; uses: number; expiresAt?: string | null; createdAt?: string }>>([]);
  const [giveawayForm, setGiveawayForm] = useState({ code: "", gb: "5", network: "MTN", maxUses: "1", expiresAt: "", enabled: true });
  const [creatingGiveaway, setCreatingGiveaway] = useState(false);
  const [togglingGiveaway, setTogglingGiveaway] = useState<string | null>(null);

  useEffect(() => {
    const loadAdminData = async () => {
      if (!user?.id) return;
      try {
        const [overviewData, requestsData, networkData, configData, ordersData, accountsData, productsData, withdrawalsData, commissionsData, payoutsData, giveawayData] = await Promise.all([
          apiFetch<{ summary?: typeof summary }>('/api/admin/overview', { userId: user.id }),
          apiFetch<{ requests?: Array<{ id: string; email?: string; requestType?: string; createdAt?: string; status?: string }> }>('/api/admin/requests', { userId: user.id }),
          apiFetch<{ settings?: Array<{ network: string; enabled?: boolean }> }>('/api/network-settings', { userId: user.id }),
          apiFetch<{ config?: { enabled?: boolean; note?: string; minDeposit?: number; minWithdrawal?: number } }>('/api/admin/api-config', { userId: user.id }),
          apiFetch<{ orders?: Array<{ id: string; userId?: string; username?: string; recipient: string; network: string; size: string; amount: number; status: string; date?: string; createdAt?: string; source?: string; balBefore?: number; balAfter?: number }> }>('/api/orders', { userId: user.id }),
          apiFetch<{ accounts?: typeof apiAccounts }>('/api/admin/api-accounts', { userId: user.id }),
          apiFetch<{ products?: typeof apiProducts }>('/api/admin/api-products', { userId: user.id }),
          apiFetch<{ withdrawals?: typeof storeWithdrawals }>('/api/admin/store-withdrawals', { userId: user.id }),
          apiFetch<{ commissions?: typeof storeCommissions }>('/api/admin/store-commissions', { userId: user.id }),
          apiFetch<{ payouts?: typeof payouts; agents?: typeof payoutAgents }>('/api/admin/payouts', { userId: user.id }),
          apiFetch<{ codes?: typeof giveawayCodes }>('/api/admin/giveaway-codes', { userId: user.id }),
        ]);

        setSummary(overviewData.summary || { users: 0, orders: 0, refunds: 0, notifications: 0, apiKeys: 0, products: 0, networkSettings: 0, disabledNetworks: [] });
        setApiRequests(Array.isArray(requestsData.requests) ? requestsData.requests : []);
        setAllOrders(Array.isArray(ordersData.orders) ? ordersData.orders : []);
        const nextDisabled = Array.isArray(networkData?.settings)
          ? networkData.settings.filter((entry) => entry.enabled === false).map((entry) => entry.network)
          : [];
        setDisabledNetworks(nextDisabled);
        setApiSettings({
          enabled: !!configData?.config?.enabled,
          note: String(configData?.config?.note ?? "API access active"),
        });
        setApiAccounts(Array.isArray(accountsData?.accounts) ? accountsData.accounts : []);
        setApiProducts(Array.isArray(productsData?.products) ? productsData.products : []);
        setStoreWithdrawals(Array.isArray(withdrawalsData?.withdrawals) ? withdrawalsData.withdrawals : []);
        setStoreCommissions(Array.isArray(commissionsData?.commissions) ? commissionsData.commissions : []);
        setPayouts(Array.isArray(payoutsData?.payouts) ? payoutsData.payouts : []);
        setGiveawayCodes(Array.isArray(giveawayData?.codes) ? giveawayData.codes : []);
        const serverPayoutAgents = Array.isArray(payoutsData?.agents) ? payoutsData.agents : [];
        setPayoutAgents(serverPayoutAgents.length
          ? serverPayoutAgents
          : users.filter((entry) => entry.role === "agent").map((entry) => ({
              id: entry.id,
              fullName: entry.fullName,
              email: entry.email,
              commissionBalance: 0,
            })));
        setPaymentLimits({
          minDeposit: Number(configData?.config?.minDeposit ?? 2),
          minWithdrawal: Number(configData?.config?.minWithdrawal ?? 2),
        });
        if (!selectedApiAccountId && accountsData?.accounts?.[0]?.id) {
          setSelectedApiAccountId(accountsData.accounts[0].id);
        }
      } catch {
        setApiRequests([]);
        setDisabledNetworks([]);
      }
    };
    void loadAdminData();
  }, [selectedApiAccountId, user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    void apiFetch<{ recipientCount?: number; configured?: boolean }>("/api/admin/sms/recipients", { userId: user.id })
      .then((data) => {
        setSmsRecipientCount(Number(data.recipientCount || 0));
        setSmsConfigured(data.configured === true);
      })
      .catch(() => {
        setSmsRecipientCount(0);
        setSmsConfigured(false);
      });
  }, [user?.id]);

  const referralSummary = useMemo(() => {
    return users.map((entry) => ({
      ...entry,
      referred: users.filter((person) => person.referredBy === entry.referralCode).length,
    }));
  }, [users]);

  if (!user || user.role !== "admin") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="p-8 text-center">
            <Shield className="mx-auto h-10 w-10 text-violet-600" />
            <h2 className="mt-4 text-2xl font-bold">Admin Access Required</h2>
            <p className="mt-2 text-sm text-slate-500">You need to sign in as an administrator to view this page.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const toggleNetworkLock = async (network: string) => {
    if (!user?.id || savingNetwork) return;
    setSavingNetwork(network);
    const isCurrentlyDisabled = disabledNetworks.includes(network);
    const next = disabledNetworks.includes(network)
      ? disabledNetworks.filter((item) => item !== network)
      : [...disabledNetworks, network];
    try {
      const response = await fetch(`${getApiBase()}/api/admin/network-settings/${encodeURIComponent(network)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-user-id": user.id },
        body: JSON.stringify({ enabled: isCurrentlyDisabled }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.error || "Unable to update network lock.");
      }
      setDisabledNetworks(next);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Unable to update network lock.");
    } finally {
      setSavingNetwork(null);
    }
  };

  const createGiveawayCode = async () => {
    if (!user?.id || creatingGiveaway) return;
    setCreatingGiveaway(true);
    try {
      const response = await fetch(`${getApiBase()}/api/admin/giveaway-codes`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-user-id": user.id },
        body: JSON.stringify({
          code: giveawayForm.code,
          gb: Number(giveawayForm.gb),
          network: giveawayForm.network,
          maxUses: Number(giveawayForm.maxUses),
          expiresAt: giveawayForm.expiresAt,
          enabled: giveawayForm.enabled,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.error || "Unable to create giveaway code.");
      setGiveawayCodes((current) => [payload.code, ...current]);
      setGiveawayForm({ code: "", gb: "5", network: "MTN", maxUses: "1", expiresAt: "", enabled: true });
      window.alert(`Giveaway code created: ${payload.code.code}`);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Unable to create giveaway code.");
    } finally {
      setCreatingGiveaway(false);
    }
  };

  const toggleGiveawayCode = async (codeId: string, enabled: boolean) => {
    if (!user?.id || togglingGiveaway) return;
    setTogglingGiveaway(codeId);
    try {
      const response = await fetch(`${getApiBase()}/api/admin/giveaway-codes/${encodeURIComponent(codeId)}/enabled`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-user-id": user.id },
        body: JSON.stringify({ enabled }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.error || "Unable to update giveaway code.");
      setGiveawayCodes((current) => current.map((entry) => entry.id === codeId ? payload.code : entry));
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Unable to update giveaway code.");
    } finally {
      setTogglingGiveaway(null);
    }
  };

  const refundOrder = async (orderId: string) => {
    if (!user?.id) return;
    const apiBase = (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_URL) || "http://127.0.0.1:4000";
    const response = await fetch(`${apiBase}/api/orders/${encodeURIComponent(orderId)}/refund`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-user-id": user.id },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      window.alert(payload?.error || "Unable to refund this order.");
      return;
    }
    setAllOrders((current) => current.map((order) => order.id === orderId ? { ...order, status: "Refunded" } : order));
    window.alert(`Refund processed for order ${orderId}.`);
  };

  const handleStoreWithdrawal = async (withdrawalId: string, action: "approve" | "reject") => {
    if (!user?.id || processingStoreWithdrawal) return;
    setProcessingStoreWithdrawal({ id: withdrawalId, action });
    try {
      const result = await apiFetch<{ status?: string; error?: string }>(
        `/api/admin/store-withdrawals/${encodeURIComponent(withdrawalId)}/${action}`,
        {
          method: "POST",
          userId: user.id,
          body: JSON.stringify(action === "reject" ? { reason: "Rejected by administrator" } : {}),
        },
      );
      if (result?.error) throw new Error(result.error);
      const response = await apiFetch<{ withdrawals?: typeof storeWithdrawals }>("/api/admin/store-withdrawals", { userId: user.id });
      setStoreWithdrawals(Array.isArray(response.withdrawals) ? response.withdrawals : []);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Unable to update commission withdrawal.");
    } finally {
      setProcessingStoreWithdrawal(null);
    }
  };

  const createPayout = async () => {
    const amount = Number(payoutForm.amount);
    if (!payoutForm.agentId || !Number.isFinite(amount) || amount <= 0) {
      window.alert("Select an agent and enter a valid payout amount.");
      return;
    }
    try {
      await apiFetch("/api/admin/payouts", {
        method: "POST",
        userId: user.id,
        body: JSON.stringify({ agentId: payoutForm.agentId, amount, note: payoutForm.note }),
      });
      setPayoutForm({ agentId: "", amount: "", note: "" });
      const response = await apiFetch<{ payouts?: typeof payouts; agents?: typeof payoutAgents }>("/api/admin/payouts", { userId: user.id });
      setPayouts(Array.isArray(response.payouts) ? response.payouts : []);
      setPayoutAgents(Array.isArray(response.agents) ? response.agents : []);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Unable to create payout.");
    }
  };

  const handlePayout = async (payoutId: string, action: "approve" | "hold") => {
    if (!user?.id || processingPayout) return;
    let reason = "";
    if (action === "hold") {
      reason = window.prompt("Enter a reason for holding this payout:", "")?.trim() || "";
      if (!reason) return;
    }
    setProcessingPayout({ id: payoutId, action });
    try {
      await apiFetch(`/api/admin/payouts/${encodeURIComponent(payoutId)}/${action}`, {
        method: "POST",
        userId: user.id,
        body: JSON.stringify(action === "hold" ? { reason } : {}),
      });
      const response = await apiFetch<{ payouts?: typeof payouts; agents?: typeof payoutAgents }>("/api/admin/payouts", { userId: user.id });
      setPayouts(Array.isArray(response.payouts) ? response.payouts : []);
      setPayoutAgents(Array.isArray(response.agents) ? response.agents : []);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Unable to update payout.");
    } finally {
      setProcessingPayout(null);
    }
  };

  const savePaymentLimits = async () => {
    if (!user?.id) return;
    const minDeposit = Number(paymentLimits.minDeposit);
    const minWithdrawal = Number(paymentLimits.minWithdrawal);
    if (minDeposit < 0.01 || minWithdrawal < 0.01) {
      window.alert("Both minimum amounts must be at least GHS 0.01.");
      return;
    }
    try {
      const response = await apiFetch<{ config?: { minDeposit?: number; minWithdrawal?: number } }>("/api/admin/api-config", {
        method: "PUT",
        userId: user.id,
        body: JSON.stringify({ minDeposit, minWithdrawal }),
      });
      setPaymentLimits({
        minDeposit: Number(response.config?.minDeposit ?? minDeposit),
        minWithdrawal: Number(response.config?.minWithdrawal ?? minWithdrawal),
      });
      window.alert("Payment limits updated.");
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Unable to update payment limits.");
    }
  };

  const sendSmsBroadcast = async () => {
    const message = smsMessage.trim();
    if (!message) {
      window.alert("Enter an SMS message.");
      return;
    }
    if (message.length > 306) {
      window.alert("SMS message cannot exceed 306 characters.");
      return;
    }
    if (!window.confirm(`Send this SMS to ${smsRecipientCount} database phone number(s)?`)) return;
    setSendingSms(true);
    setSmsResult(null);
    try {
      const result = await apiFetch<{ sent: number; failed: number; recipientCount: number }>("/api/admin/sms/broadcast", {
        method: "POST",
        userId: user.id,
        body: JSON.stringify({ message }),
      });
      setSmsResult(result);
      setSmsMessage("");
      window.alert(`SMS campaign complete: ${result.sent} sent, ${result.failed} failed.`);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Unable to send SMS campaign.");
    } finally {
      setSendingSms(false);
    }
  };

  const handleWalletUpdate = async () => {
    const amount = Number(walletAction.amount || 0);
    if (!walletAction.userId || !amount || Number.isNaN(amount)) return;

    const target = users.find((item) => item.id === walletAction.userId);
    if (!target) return;

    const apiBase = (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_URL) || "http://127.0.0.1:4000";
    try {
      const response = await fetch(`${apiBase}/api/admin/wallet`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-user-id": user.id },
        body: JSON.stringify({
          userId: target.id,
          type: walletAction.type,
          amount,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        window.alert(payload?.error || "Unable to update wallet balance.");
        return;
      }

      const updatedBalance = Number(payload.walletBalance ?? target.walletBalance);
      updateUserById(target.id, { walletBalance: updatedBalance });
      window.alert(`Wallet ${walletAction.type === "credit" ? "credited" : "debited"} successfully.`);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Unable to update wallet balance.");
    }
  };

  const addPackage = async () => {
    if (!user?.id) return;
    const apiBase = (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_URL) || "http://127.0.0.1:4000";
    const response = await fetch(`${apiBase}/api/admin/packages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-user-id": user.id },
      body: JSON.stringify({
        network: priceForm.network,
        label: priceForm.label,
        size: priceForm.label,
        userPrice: Number(priceForm.userPrice || 0),
        agentPrice: Number(priceForm.agentPrice || 0),
        validity: "30 Days",
      }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      window.alert(data?.error || "Unable to create package.");
      return;
    }
    setPriceForm({ userPrice: "4", agentPrice: "3.5", network: "MTN", label: "1GB" });
    window.alert("Package created successfully.");
  };

  const saveApiSettings = async () => {
    if (!user?.id) return;
    const apiBase = (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_URL) || "http://127.0.0.1:4000";
    const response = await fetch(`${apiBase}/api/admin/api-config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-user-id": user.id },
      body: JSON.stringify({ enabled: apiSettings.enabled, note: apiSettings.note }),
    });
    if (response.ok) {
      window.alert("API access settings saved.");
    }
  };

  const saveAccountProductPrice = async (accountId: string, productId: string, value: string) => {
    if (!user?.id) return;
    const price = Number(value);
    if (!Number.isFinite(price) || price < 0) return;
    try {
      const response = await fetch(`${(import.meta.env.VITE_API_URL as string | undefined) || "http://127.0.0.1:4000"}/api/admin/api-accounts/${encodeURIComponent(accountId)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-user-id": user.id },
        body: JSON.stringify({ productId, price }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || "Unable to save API price.");
      setApiAccounts((current) => current.map((account) => account.id === accountId ? {
        ...account,
        apiPricing: { ...account.apiPricing, [productId]: Number(data.price ?? price) },
      } : account));
      setEditingApiProducts((current) => {
        const next = new Set(current);
        next.delete(productId);
        return next;
      });
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Unable to save API price.");
    }
  };

  const toggleAccountRestriction = async (accountId: string, setting: "accountDisabled" | "hubnetOrdersDisabled") => {
    if (!user?.id || savingAccountRestriction) return;
    const account = users.find((entry) => entry.id === accountId);
    if (!account) return;
    const currentValue = accountRestrictions[accountId]?.[setting] ?? account[setting] === true;
    const nextValue = !currentValue;
    setSavingAccountRestriction({ userId: accountId, setting });
    try {
      const response = await fetch(`${getApiBase()}/api/admin/accounts/${encodeURIComponent(accountId)}/restrictions`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-user-id": user.id },
        body: JSON.stringify({ [setting]: nextValue }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.error || "Unable to update account restrictions.");
      const updated = payload.user as typeof account;
      setAccountRestrictions((current) => ({
        ...current,
        [accountId]: {
          accountDisabled: updated.accountDisabled === true,
          hubnetOrdersDisabled: updated.hubnetOrdersDisabled === true,
        },
      }));
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Unable to update account restrictions.");
    } finally {
      setSavingAccountRestriction(null);
    }
  };

  // Filter non-admin users for display
  const nonAdminUsers = useMemo(() => users.filter((u) => u.role !== "admin"), [users]);
  const filteredWalletUsers = useMemo(() => {
    const query = walletSearch.trim().toLowerCase();
    if (!query) return nonAdminUsers;
    return nonAdminUsers.filter((entry) => matchesWalletSearch(entry, query));
  }, [nonAdminUsers, walletSearch]);

  const handleWalletSearchChange = (value: string) => {
    setWalletSearch(value);
    const query = value.trim().toLowerCase();
    if (!query) return;
    const match = nonAdminUsers.find((entry) => matchesWalletSearch(entry, query));
    setWalletAction((current) => ({ ...current, userId: match?.id ?? "" }));
  };

  useEffect(() => {
    setWalletAction((current) => {
      const nextUserId = filteredWalletUsers[0]?.id ?? "";
      if (filteredWalletUsers.some((entry) => entry.id === current.userId) || current.userId === nextUserId) return current;
      return { ...current, userId: nextUserId };
    });
  }, [filteredWalletUsers]);

  const filteredOrders = useMemo(() => {
    const query = orderSearch.trim().toLowerCase();
    if (!query) return allOrders;
    return allOrders.filter((order) => {
      const searchable = [order.id, order.username, order.recipient, order.network, order.size, String(order.amount), String(order.status), String(order.userId)]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return searchable.includes(query);
    });
  }, [allOrders, orderSearch]);

  const selectedApiAccount = apiAccounts.find((account) => account.id === selectedApiAccountId);

  const getDisplayedApiPrice = (product: typeof apiProducts[number]) => {
    if (!selectedApiAccount) return product.userPrice;
    const override = selectedApiAccount.apiPricing?.[product.id];
    if (Number.isFinite(Number(override))) return Number(override);
    return selectedApiAccount.role === "agent" ? product.agentPrice : product.userPrice;
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-slate-500">Accounts</p>
            <p className="mt-2 text-3xl font-bold">{summary.users || users.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-slate-500">Orders</p>
            <p className="mt-2 text-3xl font-bold">{summary.orders}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-slate-500">Referrals</p>
            <p className="mt-2 text-3xl font-bold">{users.reduce((sum, userItem) => sum + userItem.totalReferrals, 0)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-slate-500">Network Locks</p>
            <p className="mt-2 text-3xl font-bold">{summary.disabledNetworks.length || disabledNetworks.length}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-xl p-1 sm:grid-cols-4 lg:grid-cols-9">
          <TabsTrigger className="w-full min-w-0 px-2 py-2 text-xs sm:text-sm" value="overview">Overview</TabsTrigger>
          <TabsTrigger className="w-full min-w-0 px-2 py-2 text-xs sm:text-sm" value="users">Users</TabsTrigger>
          <TabsTrigger className="w-full min-w-0 px-2 py-2 text-xs sm:text-sm" value="orders">Orders</TabsTrigger>
          <TabsTrigger className="w-full min-w-0 px-2 py-2 text-xs sm:text-sm" value="commissions">Commissions</TabsTrigger>
          <TabsTrigger className="w-full min-w-0 px-2 py-2 text-xs sm:text-sm" value="withdrawals">Payouts</TabsTrigger>
          <TabsTrigger className="w-full min-w-0 px-2 py-2 text-xs sm:text-sm" value="controls">Controls</TabsTrigger>
          <TabsTrigger className="w-full min-w-0 px-2 py-2 text-xs sm:text-sm" value="giveaways">Giveaways</TabsTrigger>
          <TabsTrigger className="w-full min-w-0 px-2 py-2 text-xs sm:text-sm" value="sms">SMS</TabsTrigger>
          <TabsTrigger className="w-full min-w-0 px-2 py-2 text-xs sm:text-sm" value="api">API</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5" /> Referral overview</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {referralSummary.map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between rounded-xl border p-3">
                    <div>
                      <p className="font-medium">{entry.fullName}</p>
                      <p className="text-xs text-slate-500">Code: {entry.referralCode}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Referred</p>
                      <p className="font-semibold">{entry.referred}</p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><DollarSign className="h-5 w-5" /> Set pricing & create packages</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Network</Label>
                  <select value={priceForm.network} onChange={(event) => setPriceForm((current) => ({ ...current, network: event.target.value }))} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3">
                    <option value="MTN">MTN</option>
                    <option value="AirtelTigo">AirtelTigo</option>
                    <option value="Telecel">Telecel</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Package</Label>
                  <Input value={priceForm.label} onChange={(event) => setPriceForm((current) => ({ ...current, label: event.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>User Price</Label>
                  <Input value={priceForm.userPrice} onChange={(event) => setPriceForm((current) => ({ ...current, userPrice: event.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Agent Price</Label>
                  <Input value={priceForm.agentPrice} onChange={(event) => setPriceForm((current) => ({ ...current, agentPrice: event.target.value }))} />
                </div>
                <Button className="w-full" onClick={addPackage}>Create package</Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="commissions" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><DollarSign className="h-5 w-5" /> Mini-store commissions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {storeCommissions.length === 0 ? <p className="text-sm text-slate-500">No mini-store commissions have been earned.</p> : (
                <div className="overflow-auto rounded-xl border border-slate-200">
                  <table className="min-w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-600"><tr><th className="px-3 py-2">Agent</th><th className="px-3 py-2">Order</th><th className="px-3 py-2">Package</th><th className="px-3 py-2">Recipient</th><th className="px-3 py-2">Commission</th><th className="px-3 py-2">Earned</th></tr></thead>
                    <tbody>{storeCommissions.map((entry) => <tr key={entry.id} className="border-t border-slate-200">
                      <td className="px-3 py-2">{entry.agent?.fullName || entry.agent?.username || entry.agent?.email || "Agent"}</td>
                      <td className="px-3 py-2">{shortenId(entry.orderId || entry.reference || entry.id)}</td>
                      <td className="px-3 py-2">{entry.order ? `${entry.order.network || ""} ${entry.order.size || ""}`.trim() : "Mini-store order"}</td>
                      <td className="px-3 py-2">{entry.order?.recipient || "-"}</td>
                      <td className="px-3 py-2 font-semibold">{formatGHS(entry.amount)}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-slate-500">{entry.createdAt ? new Date(entry.createdAt).toLocaleString() : "-"}</td>
                    </tr>)}</tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="withdrawals" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><DollarSign className="h-5 w-5" /> Create agent payout</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-[1fr_180px_1fr_auto] md:items-end">
              <div className="space-y-2">
                <Label>Agent</Label>
                <select
                  value={payoutForm.agentId}
                  onChange={(event) => setPayoutForm((current) => ({ ...current, agentId: event.target.value }))}
                  className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="">Select an agent</option>
                  {payoutAgents.map((entry) => (
                    <option key={entry.id} value={entry.id}>{entry.fullName || entry.email} — {formatGHS(entry.commissionBalance || 0)} available</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>Amount (GHS)</Label>
                <Input type="number" min="0.01" step="0.01" value={payoutForm.amount} onChange={(event) => setPayoutForm((current) => ({ ...current, amount: event.target.value }))} />
                {payoutForm.agentId && (
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-slate-500">
                      Available: {formatGHS(payoutAgents.find((entry) => entry.id === payoutForm.agentId)?.commissionBalance || 0)}
                    </p>
                    <button
                      type="button"
                      className="text-xs font-semibold text-violet-600"
                      onClick={() => {
                        const available = payoutAgents.find((entry) => entry.id === payoutForm.agentId)?.commissionBalance || 0;
                        setPayoutForm((current) => ({ ...current, amount: String(Number(available.toFixed(2))) }));
                      }}
                    >
                      Payout all
                    </button>
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <Label>Note</Label>
                <Input value={payoutForm.note} onChange={(event) => setPayoutForm((current) => ({ ...current, note: event.target.value }))} placeholder="Commission payout" />
              </div>
              <Button onClick={() => void createPayout()}><DollarSign className="mr-2 h-4 w-4" />Create payout</Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Wallet className="h-5 w-5" /> Agent payouts</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {payouts.length === 0 ? <p className="text-sm text-slate-500">No agent payouts.</p> : (
                <div className="overflow-auto rounded-xl border border-slate-200">
                  <table className="min-w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-600"><tr><th className="px-3 py-2">Agent</th><th className="px-3 py-2">Amount</th><th className="px-3 py-2">Note</th><th className="px-3 py-2">Created</th><th className="px-3 py-2">Status / reason</th><th className="px-3 py-2 text-right">Actions</th></tr></thead>
                    <tbody>{payouts.map((entry) => <tr key={entry.id} className="border-t border-slate-200">
                      <td className="px-3 py-2">{entry.agent?.fullName || entry.agent?.username || entry.agent?.email || "Agent"}</td>
                      <td className="px-3 py-2">{formatGHS(entry.amount)}</td>
                      <td className="px-3 py-2">{entry.note || "-"}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-slate-500">{new Date(entry.createdAt).toLocaleString()}</td>
                      <td className="px-3 py-2"><Badge variant={entry.status === "Approved" ? "default" : entry.status === "Held" ? "destructive" : "secondary"}>{entry.status}</Badge>{entry.holdReason && <p className="mt-1 max-w-xs text-xs text-rose-600">{entry.holdReason}</p>}</td>
                      <td className="space-x-2 px-3 py-2 text-right">
                        {entry.status === "Pending" && <>
                          <Button size="sm" disabled={processingPayout !== null} onClick={() => void handlePayout(entry.id, "approve")}>
                            {processingPayout?.id === entry.id && processingPayout.action === "approve" ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Approving...</> : "Approve"}
                          </Button>
                          <Button size="sm" variant="outline" disabled={processingPayout !== null} onClick={() => void handlePayout(entry.id, "hold")}>
                            {processingPayout?.id === entry.id && processingPayout.action === "hold" ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Holding...</> : "Hold"}
                          </Button>
                        </>}
                      </td>
                    </tr>)}</tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Users Tab */}
        <TabsContent value="users" className="space-y-6">
          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" /> All accounts ({nonAdminUsers.length})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 max-h-[500px] overflow-y-auto">
                {nonAdminUsers.length === 0 ? (
                  <p className="text-sm text-slate-500">No users yet.</p>
                ) : (
                  nonAdminUsers.map((entry) => (
                    <div key={entry.id} className="rounded-xl border p-3">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold">{entry.fullName}</p>
                          <p className="text-xs text-slate-500">{entry.email}</p>
                        </div>
                        <Badge variant={entry.role === "agent" ? "default" : "secondary"}>{entry.role}</Badge>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Badge variant={(accountRestrictions[entry.id]?.accountDisabled ?? entry.accountDisabled) ? "destructive" : "outline"}>
                          {(accountRestrictions[entry.id]?.accountDisabled ?? entry.accountDisabled) ? "Account disabled" : "Account active"}
                        </Badge>
                        <Badge variant={(accountRestrictions[entry.id]?.hubnetOrdersDisabled ?? entry.hubnetOrdersDisabled) ? "destructive" : "outline"}>
                          {(accountRestrictions[entry.id]?.hubnetOrdersDisabled ?? entry.hubnetOrdersDisabled) ? "Hubnet orders blocked" : "Hubnet orders allowed"}
                        </Badge>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-sm">
                        <span className="text-slate-500">Wallet</span>
                        <span className="font-semibold">{formatGHS(entry.walletBalance)}</span>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                        <span>Referral: {entry.referralCode}</span>
                        <span>Created: {new Date(entry.createdAt ?? Date.now()).toLocaleDateString()}</span>
                      </div>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        <Button
                          size="sm"
                          variant={(accountRestrictions[entry.id]?.accountDisabled ?? entry.accountDisabled) ? "outline" : "destructive"}
                          disabled={savingAccountRestriction !== null}
                          onClick={() => void toggleAccountRestriction(entry.id, "accountDisabled")}
                        >
                          {savingAccountRestriction?.userId === entry.id && savingAccountRestriction.setting === "accountDisabled"
                            ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</>
                            : (accountRestrictions[entry.id]?.accountDisabled ?? entry.accountDisabled) ? "Enable account" : "Disable account"}
                        </Button>
                        <Button
                          size="sm"
                          variant={(accountRestrictions[entry.id]?.hubnetOrdersDisabled ?? entry.hubnetOrdersDisabled) ? "outline" : "secondary"}
                          disabled={savingAccountRestriction !== null}
                          onClick={() => void toggleAccountRestriction(entry.id, "hubnetOrdersDisabled")}
                        >
                          {savingAccountRestriction?.userId === entry.id && savingAccountRestriction.setting === "hubnetOrdersDisabled"
                            ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</>
                            : (accountRestrictions[entry.id]?.hubnetOrdersDisabled ?? entry.hubnetOrdersDisabled) ? "Allow Hubnet orders" : "Block Hubnet orders"}
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Wallet className="h-5 w-5" /> Wallet actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Search user</Label>
                  <Input
                    value={walletSearch}
                    onChange={(event) => handleWalletSearchChange(event.target.value)}
                    placeholder="Search by name or email"
                    className="h-11"
                  />
                </div>

                <div className="space-y-2">
                  <Label>User</Label>
                  <select
                    value={walletAction.userId}
                    onChange={(e) => setWalletAction((current) => ({ ...current, userId: e.target.value }))}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3"
                  >
                    {filteredWalletUsers.length === 0 ? (
                      <option value="">No matching user</option>
                    ) : (
                      filteredWalletUsers.map((entry) => (
                        <option key={entry.id} value={entry.id}>{entry.fullName}</option>
                      ))
                    )}
                  </select>
                  {walletAction.userId && (
                    <p className="text-xs text-slate-500">
                      Selected: {nonAdminUsers.find((entry) => entry.id === walletAction.userId)?.fullName || "No account selected"}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Button onClick={() => setWalletAction((current) => ({ ...current, type: "credit" }))} variant={walletAction.type === "credit" ? "default" : "outline"}>Credit</Button>
                  <Button onClick={() => setWalletAction((current) => ({ ...current, type: "debit" }))} variant={walletAction.type === "debit" ? "default" : "outline"}>Debit</Button>
                </div>

                <div className="space-y-2">
                  <Label>Amount</Label>
                  <Input value={walletAction.amount} onChange={(e) => setWalletAction((current) => ({ ...current, amount: e.target.value }))} />
                </div>

                <Button className="w-full" onClick={handleWalletUpdate}>Apply Wallet {walletAction.type}</Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Orders Tab */}
        <TabsContent value="orders" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><DollarSign className="h-5 w-5" /> Platform orders</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2">
                <Label>Search orders</Label>
                <Input
                  value={orderSearch}
                  onChange={(event) => setOrderSearch(event.target.value)}
                  placeholder="Search by order number, recipient, or user name"
                  className="h-11"
                />
              </div>

              {filteredOrders.length === 0 ? (
                <p className="text-sm text-slate-500">No matching orders found.</p>
              ) : (
                <div className="max-h-[560px] overflow-auto rounded-xl border border-slate-200">
                  <table className="min-w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2">Order</th>
                        <th className="px-3 py-2">User</th>
                        <th className="px-3 py-2">Date / time</th>
                        <th className="px-3 py-2">Recipient</th>
                        <th className="px-3 py-2">Network</th>
                        <th className="px-3 py-2">Amount</th>
                        <th className="px-3 py-2">Balance before</th>
                        <th className="px-3 py-2">Balance after</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredOrders.map((order) => (
                        <tr key={order.id} className="border-t border-slate-200">
                          <td className="px-3 py-2 font-medium text-violet-600" title={order.id}>{shortenId(order.id)}</td>
                          <td className="px-3 py-2">{order.username || "—"}</td>
                          <td className="whitespace-nowrap px-3 py-2 text-slate-500">{new Date(order.createdAt || order.date || Date.now()).toLocaleString()}</td>
                          <td className="px-3 py-2">{order.recipient}</td>
                          <td className="px-3 py-2">{order.network}</td>
                          <td className="px-3 py-2">{formatGHS(order.amount)}</td>
                          <td className="px-3 py-2">{formatGHS(order.balBefore ?? 0)}</td>
                          <td className="px-3 py-2">{formatGHS(order.balAfter ?? 0)}</td>
                          <td className="px-3 py-2"><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-700">{order.status}</span></td>
                          <td className="px-3 py-2 text-right">
                            <Button
                              size="sm"
                              variant={order.status === "Cancelled" || order.status === "Refunded" ? "secondary" : "destructive"}
                              onClick={() => refundOrder(order.id)}
                              disabled={order.status === "Cancelled" || order.status === "Refunded"}
                            >
                              {order.status === "Cancelled" || order.status === "Refunded" ? "Refunded" : "Refund"}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Controls Tab */}
        <TabsContent value="controls" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Payment limits</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
              <div className="space-y-2">
                <Label>Minimum deposit (GHS)</Label>
                <Input type="number" min="0.01" step="0.01" value={paymentLimits.minDeposit} onChange={(event) => setPaymentLimits((current) => ({ ...current, minDeposit: Number(event.target.value) }))} />
              </div>
              <div className="space-y-2">
                <Label>Minimum withdrawal (GHS)</Label>
                <Input type="number" min="0.01" step="0.01" value={paymentLimits.minWithdrawal} onChange={(event) => setPaymentLimits((current) => ({ ...current, minWithdrawal: Number(event.target.value) }))} />
              </div>
              <Button onClick={() => void savePaymentLimits()}>Save limits</Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5" /> Network controls</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {['MTN', 'AirtelTigo', 'Telecel'].map((network) => (
                <div key={network} className="flex items-center justify-between rounded-xl border p-3">
                  <span className="font-medium">{network}</span>
                  <Button
                    variant={disabledNetworks.includes(network) ? "destructive" : "outline"}
                    disabled={savingNetwork !== null}
                    onClick={() => toggleNetworkLock(network)}
                  >
                    {savingNetwork === network ? "Saving..." : disabledNetworks.includes(network) ? "Disabled" : "Enabled"}
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="giveaways" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Gift className="h-5 w-5" /> Create giveaway code</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
              <div className="space-y-2">
                <Label>Code (optional)</Label>
                <Input value={giveawayForm.code} onChange={(event) => setGiveawayForm((current) => ({ ...current, code: event.target.value.toUpperCase() }))} placeholder="Leave blank to generate" />
              </div>
              <div className="space-y-2">
                <Label>GB amount</Label>
                <Input type="number" min="0.1" step="0.1" value={giveawayForm.gb} onChange={(event) => setGiveawayForm((current) => ({ ...current, gb: event.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Network</Label>
                <Select value={giveawayForm.network} onValueChange={(network) => setGiveawayForm((current) => ({ ...current, network }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MTN">MTN</SelectItem>
                    <SelectItem value="AirtelTigo">AirtelTigo</SelectItem>
                    <SelectItem value="Telecel">Telecel</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Maximum uses</Label>
                <Input type="number" min="1" step="1" value={giveawayForm.maxUses} onChange={(event) => setGiveawayForm((current) => ({ ...current, maxUses: event.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Expiry (optional)</Label>
                <Input type="datetime-local" value={giveawayForm.expiresAt} onChange={(event) => setGiveawayForm((current) => ({ ...current, expiresAt: event.target.value }))} />
              </div>
              <Button className="self-end" disabled={creatingGiveaway} onClick={() => void createGiveawayCode()}>
                {creatingGiveaway ? "Creating..." : "Create code"}
              </Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Giveaway codes</CardTitle>
            </CardHeader>
            <CardContent>
              {giveawayCodes.length === 0 ? (
                <p className="text-sm text-slate-500">No giveaway codes created yet.</p>
              ) : (
                <div className="space-y-3">
                  {giveawayCodes.map((entry) => (
                    <div key={entry.id} className="flex flex-col gap-3 rounded-xl border p-4 md:flex-row md:items-center md:justify-between">
                      <div>
                        <p className="font-mono font-semibold text-violet-700">{entry.code}</p>
                        <p className="mt-1 text-sm text-slate-500">{entry.gb}GB · {entry.network || "ALL"} · {entry.uses}/{entry.maxUses} uses · {entry.expiresAt ? `Expires ${new Date(entry.expiresAt).toLocaleString()}` : "No expiry"}</p>
                      </div>
                      <Button
                        variant={entry.enabled ? "outline" : "destructive"}
                        disabled={togglingGiveaway !== null}
                        onClick={() => void toggleGiveawayCode(entry.id, !entry.enabled)}
                      >
                        {togglingGiveaway === entry.id ? "Saving..." : entry.enabled ? "Enabled · Disable" : "Disabled · Enable"}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sms" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><MessageSquare className="h-5 w-5" /> Broadcast SMS</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border p-4">
                  <p className="text-xs text-slate-500">Unique recipients</p>
                  <p className="mt-1 text-2xl font-bold">{smsRecipientCount}</p>
                </div>
                <div className="rounded-xl border p-4 sm:col-span-2">
                  <p className="text-xs text-slate-500">SMS provider</p>
                  <p className={`mt-1 font-semibold ${smsConfigured ? "text-emerald-600" : "text-amber-600"}`}>
                    {smsConfigured ? "Arkesel configured" : "Arkesel not configured"}
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="sms-message">Message</Label>
                  <span className="text-xs text-slate-500">{smsMessage.length}/306</span>
                </div>
                <Textarea
                  id="sms-message"
                  value={smsMessage}
                  onChange={(event) => setSmsMessage(event.target.value)}
                  maxLength={306}
                  placeholder="Type the SMS message to send to every database number..."
                  className="min-h-32"
                />
              </div>
              {smsResult && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                  Last campaign: {smsResult.sent} sent, {smsResult.failed} failed, {smsResult.recipientCount} recipients.
                </div>
              )}
              <Button
                className="w-full sm:w-auto"
                disabled={sendingSms || !smsConfigured || smsRecipientCount === 0}
                onClick={() => void sendSmsBroadcast()}
              >
                {sendingSms ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Sending SMS...</> : <><MessageSquare className="mr-2 h-4 w-4" />Send to all numbers</>}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* API Tab */}
        <TabsContent value="api" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5" /> API access & pricing</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2 md:col-span-1">
                  <Label>API access</Label>
                  <select
                    value={apiSettings.enabled ? "enabled" : "disabled"}
                    onChange={(event) => setApiSettings((current) => ({ ...current, enabled: event.target.value === "enabled" }))}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3"
                  >
                    <option value="enabled">Enabled</option>
                    <option value="disabled">Disabled</option>
                  </select>
                </div>
                <div className="space-y-2 md:col-span-1">
                  <Label>Status note</Label>
                  <Input
                    value={apiSettings.note}
                    onChange={(event) => setApiSettings((current) => ({ ...current, note: event.target.value }))}
                  />
                </div>
                <div className="md:col-span-3 flex justify-end">
                  <Button onClick={saveApiSettings}>Save API settings</Button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">API requests</h3>
                <div className="mt-3 space-y-2 max-h-[400px] overflow-y-auto">
                  {apiRequests.length === 0 ? (
                    <p className="text-sm text-slate-500">No API requests yet.</p>
                  ) : (
                    apiRequests.slice(0, 20).map((request) => (
                      <div key={request.id} className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
                        <div>
                          <p className="font-medium text-slate-800">{request.requestType || "API request"}</p>
                          <p className="text-xs text-slate-500">{request.email || request.id}</p>
                        </div>
                        <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">
                          {request.status || "Pending"}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="border-b border-slate-200 bg-white px-4 py-3">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">API accounts and product pricing</h3>
                  <p className="mt-1 text-xs text-slate-500">Select an account and set the final API price for every MTN, Telecel, and AirtelTigo product.</p>
                </div>
                <div className="border-b border-slate-200 bg-slate-50 p-4">
                  <Label htmlFor="api-account">Account</Label>
                  <select
                    id="api-account"
                    value={selectedApiAccountId}
                    onChange={(event) => setSelectedApiAccountId(event.target.value)}
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3"
                  >
                    {apiAccounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.fullName || account.id} ({account.role || "user"})
                      </option>
                    ))}
                  </select>
                  {selectedApiAccount && (
                    <p className="mt-2 text-xs text-slate-500">
                      {selectedApiAccount.email || selectedApiAccount.id} · {selectedApiAccount.keys.length} API key(s)
                    </p>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Network</th>
                        <th className="px-4 py-3">Product</th>
                        <th className="px-4 py-3">Standard price</th>
                        <th className="px-4 py-3">Account API price</th>
                        <th className="px-4 py-3">Save</th>
                      </tr>
                    </thead>
                    <tbody>
                      {apiProducts.map((product) => (
                        <tr key={product.id} className="border-t border-slate-100 bg-white">
                          <td className="px-4 py-3 font-medium">{product.network}</td>
                          <td className="px-4 py-3">{product.name} · {product.size}</td>
                          <td className="px-4 py-3 text-slate-500">GHS {selectedApiAccount?.role === "agent" ? product.agentPrice.toFixed(2) : product.userPrice.toFixed(2)}</td>
                          <td className="px-4 py-3">
                            <Input
                              aria-label={`${product.name} API price`}
                              value={String(getDisplayedApiPrice(product))}
                              disabled={!editingApiProducts.has(product.id)}
                              min="0"
                              step="0.01"
                              type="number"
                              className="h-9 w-32 rounded-lg"
                              onChange={(event) => {
                                const nextPrice = Number(event.target.value || 0);
                                setApiAccounts((current) => current.map((account) => account.id === selectedApiAccountId ? {
                                  ...account,
                                  apiPricing: { ...account.apiPricing, [product.id]: nextPrice },
                                } : account));
                              }}
                            />
                          </td>
                          <td className="px-4 py-3">
                            <Button
                              size="sm"
                              className="rounded-lg"
                              disabled={!selectedApiAccount}
                              onClick={() => {
                                if (!editingApiProducts.has(product.id)) {
                                  setEditingApiProducts((current) => new Set(current).add(product.id));
                                  return;
                                }
                                void saveAccountProductPrice(selectedApiAccountId, product.id, String(getDisplayedApiPrice(product)));
                              }}
                            >
                              {editingApiProducts.has(product.id) ? "Save" : "Edit"}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {apiAccounts.length === 0 && <p className="px-4 py-4 text-sm text-slate-500">No user or agent API accounts found.</p>}
                {apiAccounts.length > 0 && apiProducts.length === 0 && <p className="px-4 py-4 text-sm text-slate-500">No products found.</p>}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
