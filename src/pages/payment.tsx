import { useMemo, useState } from "react";
import { Lock, Loader2, CreditCard } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { apiFetch } from "@/lib/api";
import { formatGHS } from "@/lib/formatters";
import { PageHeader } from "@/components/ui-helpers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

export default function CustomPaymentPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const initialAmount = useMemo(() => {
    const value = new URLSearchParams(window.location.search).get("amount");
    return value && Number(value) >= 5 ? String(value) : "";
  }, []);
  const [amount, setAmount] = useState(initialAmount);
  const [email, setEmail] = useState(user?.email || "");
  const [submitting, setSubmitting] = useState(false);
  const parsedAmount = Number(amount || 0);
  const fee = Number((parsedAmount * 0.03).toFixed(2));
  const total = Number((parsedAmount + fee).toFixed(2));

  const proceed = async () => {
    if (!user?.id) return;
    if (!Number.isFinite(parsedAmount) || parsedAmount < 5) {
      toast({ title: "Minimum top-up", description: "Enter at least GHS 5.", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const data = await apiFetch<{ authorizationUrl?: string; error?: string }>("/api/payments/paystack/initialize", {
        method: "POST",
        userId: user.id,
        body: JSON.stringify({ amount: parsedAmount, callbackUrl: `${window.location.origin}/payment-return` }),
      });
      if (!data.authorizationUrl) throw new Error(data.error || "Paystack did not return a checkout URL.");
      window.location.assign(data.authorizationUrl);
    } catch (error) {
      toast({
        title: "Payment initialization failed",
        description: error instanceof Error ? error.message : "Unable to open Paystack.",
        variant: "destructive",
      });
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Fund wallet" description="Use a secure Paystack card or mobile money checkout." icon={CreditCard} iconClassName="bg-orange-100 text-orange-600" />
      <div className="grid gap-6 md:grid-cols-[1fr_240px]">
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="space-y-2">
            <Label htmlFor="payment-email">Email</Label>
            <Input id="payment-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="payment-amount">Amount (GHS)</Label>
            <Input id="payment-amount" type="number" min="5" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" />
          </div>
          <Button type="button" onClick={() => void proceed()} disabled={submitting} className="h-12 w-full rounded-xl bg-orange-500 text-base font-semibold hover:bg-orange-600">
            {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Opening Paystack...</> : "Continue to Paystack"}
          </Button>
          <p className="flex items-center justify-center gap-2 text-xs text-slate-500"><Lock className="h-3.5 w-3.5" />Secured and processed by Paystack</p>
        </div>
        <div className="h-fit rounded-2xl bg-slate-900 p-5 text-white">
          <p className="text-sm text-slate-300">Payment summary</p>
          <div className="mt-5 space-y-3 text-sm">
            <div className="flex justify-between"><span className="text-slate-300">Wallet credit</span><span>{formatGHS(parsedAmount)}</span></div>
            <div className="flex justify-between"><span className="text-slate-300">Admin fee</span><span>{formatGHS(fee)}</span></div>
            <div className="flex justify-between border-t border-slate-700 pt-3 text-base font-bold"><span>Total</span><span>{formatGHS(total)}</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}
