import { useEffect, useMemo, useState } from "react";
import { ArrowDownToLine, Loader2, Lock, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { apiFetch } from "@/lib/api";
import { formatGHS } from "@/lib/formatters";
import { PageHeader } from "@/components/ui-helpers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

type Withdrawal = {
  id: string;
  amount: number;
  fee: number;
  receiveAmount: number;
  phone: string;
  network: string;
  status: string;
  reason?: string;
  createdAt: string;
};

export default function WithdrawPage() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const [amount, setAmount] = useState("");
  const [phone, setPhone] = useState(user?.momo || user?.phone || "");
  const [network, setNetwork] = useState("MTN");
  const [submitting, setSubmitting] = useState(false);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [minWithdrawal, setMinWithdrawal] = useState(2);

  const parsedAmount = Number(amount || 0);
  const receiveAmount = useMemo(() => Math.max(0, parsedAmount - 1), [parsedAmount]);

  useEffect(() => {
    if (!user?.id) return;
    void refreshUser();
    void apiFetch<{ config?: { minWithdrawal?: number } }>("/api/payment-config")
      .then((data) => setMinWithdrawal(Number(data.config?.minWithdrawal ?? 2)))
      .catch(() => setMinWithdrawal(2));
    void apiFetch<{ withdrawals?: Withdrawal[] }>("/api/agent/withdrawals", { userId: user.id })
      .then((data) => setWithdrawals(Array.isArray(data.withdrawals) ? data.withdrawals : []))
      .catch(() => setWithdrawals([]));
  }, [user?.id]);

  useEffect(() => {
    setPhone(user?.momo || user?.phone || "");
  }, [user?.momo, user?.phone]);

  if (!user || user.role !== "agent") {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-amber-600" />
        <h1 className="mt-3 text-xl font-bold">Agent access required</h1>
        <p className="mt-2 text-sm text-slate-600">Only agent accounts can withdraw wallet funds.</p>
      </div>
    );
  }

  const submitWithdrawal = async () => {
    if (submitting) return;
    if (!Number.isFinite(parsedAmount) || parsedAmount < minWithdrawal || parsedAmount > 5000) {
      toast({ title: "Invalid amount", description: `Enter between GHS ${minWithdrawal.toFixed(2)} and GHS 5,000.`, variant: "destructive" });
      return;
    }
    if (!phone.trim()) {
      toast({ title: "Mobile money number required", description: "Enter the account that should receive the payout.", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const data = await apiFetch<{ ok?: boolean; withdrawal?: Withdrawal; error?: string }>("/api/agent/withdrawals", {
        method: "POST",
        userId: user.id,
        body: JSON.stringify({ amount: parsedAmount, phone, network }),
      });
      if (data.withdrawal) setWithdrawals((current) => [data.withdrawal as Withdrawal, ...current]);
      await refreshUser();
      setAmount("");
      toast({ title: "Withdrawal submitted", description: `${formatGHS(parsedAmount)} was sent for Paystack transfer processing.` });
    } catch (error) {
      toast({
        title: "Withdrawal failed",
        description: error instanceof Error ? error.message : "Unable to submit withdrawal.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Withdraw"
        description="Move approved payout funds from your wallet to mobile money."
        icon={ArrowDownToLine}
        iconClassName="bg-emerald-100 text-emerald-600"
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-3">
          <div className="mb-6 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 p-5 text-white">
            <p className="text-sm text-white/80">Available wallet balance</p>
            <p className="mt-2 text-3xl font-bold">{formatGHS(user.walletBalance || 0)}</p>
          </div>
          <div className="space-y-5">
            <div className="space-y-2">
              <Label>Network</Label>
              <div className="grid grid-cols-3 gap-2">
                {["MTN", "Telecel", "AirtelTigo"].map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setNetwork(option)}
                    className={`h-11 rounded-xl border text-sm font-semibold ${network === option ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-slate-200 text-slate-600"}`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="withdraw-phone">Mobile money number</Label>
              <Input id="withdraw-phone" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="024 123 4567" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="withdraw-amount">Amount (GHS)</Label>
              <Input id="withdraw-amount" type="number" min={minWithdrawal} max="5000" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" />
              <div className="flex flex-wrap gap-2 pt-1">
                {[minWithdrawal, 25, 50, 100].filter((value, index, values) => value <= (user.walletBalance || 0) && values.indexOf(value) === index).map((value) => (
                  <button key={value} type="button" onClick={() => setAmount(String(value))} className="h-9 rounded-full border border-slate-200 px-4 text-sm font-semibold hover:bg-slate-50">GH₵ {value}</button>
                ))}
                <button type="button" onClick={() => setAmount(String(Math.min(5000, user.walletBalance || 0)))} className="h-9 rounded-full border border-slate-200 px-4 text-sm font-semibold hover:bg-slate-50">Max</button>
              </div>
              <p className="text-xs text-slate-500">Minimum withdrawal: GHS {minWithdrawal.toFixed(2)}.</p>
            </div>
            {parsedAmount >= minWithdrawal && (
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                <div className="flex justify-between"><span>Transfer fee</span><span className="font-semibold">GHS 1.00</span></div>
                <div className="flex justify-between border-t pt-2 font-bold"><span>Amount received</span><span>{formatGHS(receiveAmount)}</span></div>
              </div>
            )}
            <Button type="button" className="h-12 w-full rounded-xl bg-emerald-600 hover:bg-emerald-700" disabled={submitting} onClick={() => void submitWithdrawal()}>
              {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Processing transfer...</> : "Withdraw with Paystack"}
            </Button>
            <p className="flex items-center justify-center gap-2 text-xs text-slate-500"><Lock className="h-3.5 w-3.5" />Secure Paystack transfer</p>
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold">Recent withdrawals</h2>
            <div className="mt-4 space-y-3">
              {withdrawals.length === 0 ? <p className="text-sm text-slate-500">No withdrawals yet.</p> : withdrawals.map((item) => (
                <div key={item.id} className="rounded-xl border border-slate-100 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-semibold">{formatGHS(item.amount)}</span>
                    <Badge variant={item.status === "Success" ? "default" : item.status === "Failed" ? "destructive" : "secondary"}>{item.status}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{item.network} · {item.phone} · {new Date(item.createdAt).toLocaleString()}</p>
                  {item.reason && <p className="mt-1 text-xs text-rose-600">{item.reason}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
