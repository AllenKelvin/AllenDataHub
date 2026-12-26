import { useEffect, useMemo, useState } from "react";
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
    return value && Number(value) >= 2 ? String(value) : "";
  }, []);
  const [amount, setAmount] = useState(initialAmount);
  const [email, setEmail] = useState(user?.email || "");
  const [submitting, setSubmitting] = useState(false);
  const [minDeposit, setMinDeposit] = useState(2);
  const [network, setNetwork] = useState<"mtn" | "vod" | "atl">("mtn");
  const [phone, setPhone] = useState(user?.momo || user?.phone || "");
  const [otp, setOtp] = useState("");
  const [phase, setPhase] = useState<"form" | "otp" | "waiting">("form");
  const [reference, setReference] = useState("");
  const [seconds, setSeconds] = useState(180);
  const [hint, setHint] = useState("");
  const parsedAmount = Number(amount || 0);
  const fee = Number((parsedAmount * 0.03).toFixed(2));
  const total = Number((parsedAmount + fee).toFixed(2));

  useEffect(() => {
    void apiFetch<{ config?: { minDeposit?: number } }>("/api/payment-config")
      .then((data) => setMinDeposit(Number(data.config?.minDeposit ?? 2)))
      .catch(() => setMinDeposit(2));
  }, []);

  useEffect(() => {
    setPhone(user?.momo || user?.phone || "");
  }, [user?.momo, user?.phone]);

  useEffect(() => {
    if (phase !== "waiting" || !reference) return;
    const started = Date.now();
    const timer = window.setInterval(() => setSeconds(Math.max(0, 180 - Math.floor((Date.now() - started) / 1000))), 500);
    const poll = window.setInterval(async () => {
      try {
        const data = await apiFetch<{ status?: string; reason?: string }>("/api/payments/paystack/momo/status", {
          method: "POST",
          userId: user?.id,
          body: JSON.stringify({ reference }),
        });
        if (data.status === "success") {
          window.clearInterval(timer);
          window.clearInterval(poll);
          window.location.assign("/payment-return");
        }
        if (data.status === "failed") {
          window.clearInterval(timer);
          window.clearInterval(poll);
          setPhase("form");
          setReference("");
          setSubmitting(false);
          toast({
            title: "Payment failed",
            description: data.reason === "timeout" ? "The payment approval timed out." : "The mobile-money payment was declined.",
            variant: "destructive",
          });
        }
      } catch {
        // Keep waiting while the server or network is temporarily unavailable.
      }
    }, 3000);
    return () => {
      window.clearInterval(timer);
      window.clearInterval(poll);
    };
  }, [phase, reference, user?.id]);

  const proceed = async () => {
    if (!user?.id) return;
    if (!Number.isFinite(parsedAmount) || parsedAmount < minDeposit) {
      toast({ title: "Minimum top-up", description: `Enter at least GHS ${minDeposit.toFixed(2)}.`, variant: "destructive" });
      return;
    }
    if (!phone.trim()) {
      toast({ title: "Mobile money number required", description: "Enter the number that should receive the Paystack prompt.", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const data = await apiFetch<{ status?: "send_otp" | "pay_offline"; reference?: string; displayText?: string; error?: string }>("/api/payments/paystack/momo/charge", {
        method: "POST",
        userId: user.id,
        body: JSON.stringify({ amount: parsedAmount, phone, provider: network }),
      });
      if (!data.reference) throw new Error(data.error || "Paystack did not return a payment reference.");
      setReference(data.reference);
      setHint(data.displayText || "Approve the prompt on your phone.");
      setSeconds(180);
      setPhase(data.status === "send_otp" ? "otp" : "waiting");
      setSubmitting(false);
    } catch (error) {
      toast({
        title: "Payment initialization failed",
        description: error instanceof Error ? error.message : "Unable to open Paystack.",
        variant: "destructive",
      });
      setSubmitting(false);
    }
  };

  const submitOtp = async () => {
    if (!otp.trim() || !reference) return;
    setSubmitting(true);
    try {
      const data = await apiFetch<{ status?: "send_otp" | "pay_offline" | "failed"; reason?: string; displayText?: string }>("/api/payments/paystack/momo/otp", {
        method: "POST",
        userId: user?.id,
        body: JSON.stringify({ reference, otp: otp.trim() }),
      });
      if (data.status === "failed") {
        toast({ title: "Wrong code", description: "The OTP was not accepted.", variant: "destructive" });
        setOtp("");
        return;
      }
      setHint(data.displayText || "Code accepted. Approve the prompt on your phone.");
      setPhase("waiting");
      setSubmitting(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Pay" description="Secure custom mobile-money checkout." icon={CreditCard} iconClassName="bg-orange-100 text-orange-600" />

      {phase === "waiting" ? (
        <div className="flex min-h-[420px] flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="flex h-24 w-24 items-center justify-center rounded-full bg-amber-100 text-4xl font-bold text-slate-900">
            {network === "mtn" ? "MTN" : network === "vod" ? "VOD" : "AT"}
          </div>
          <h2 className="mt-6 text-2xl font-bold">Check your phone</h2>
          <p className="mt-2 max-w-md text-sm text-slate-500">{hint || `Approve the request for ${formatGHS(total)} on ${phone}.`}</p>
          <p className="mt-3 text-xs text-slate-500">Dial *170#, *110# or *500# and open Approvals if no prompt appears.</p>
          <div className="mt-5 rounded-full bg-slate-100 px-5 py-2 text-sm font-bold">Expires in {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</div>
          <Button type="button" variant="outline" onClick={() => {
            setPhase("form");
            setReference("");
            setOtp("");
            setSubmitting(false);
          }} className="mt-5">
            Cancel payment
          </Button>
        </div>
      ) : (
      <div className="grid gap-6 md:grid-cols-[1fr_240px]">
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {phase === "otp" ? (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-bold">Enter your code</h2>
                <p className="mt-1 text-sm text-slate-500">{hint || "We sent a code to your phone."}</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="payment-otp">OTP code</Label>
                <Input id="payment-otp" inputMode="numeric" maxLength={8} value={otp} onChange={(event) => setOtp(event.target.value)} placeholder="123456" />
              </div>
              <Button type="button" onClick={() => void submitOtp()} disabled={submitting || !otp.trim()} className="h-12 w-full rounded-xl bg-orange-500 hover:bg-orange-600">
                {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Confirming...</> : "Confirm code"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setPhase("form")} className="w-full">Use a different number</Button>
            </div>
          ) : (
            <>
          <div className="space-y-2">
            <Label>Pay with</Label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: "mtn" as const, label: "MTN", short: "MTN", active: "border-amber-400 bg-amber-50" },
                { key: "vod" as const, label: "Telecel", short: "VOD", active: "border-red-400 bg-red-50" },
                { key: "atl" as const, label: "AirtelTigo", short: "AT", active: "border-blue-400 bg-blue-50" },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setNetwork(item.key)}
                  className={`h-20 rounded-2xl border-2 text-sm font-bold ${network === item.key ? item.active : "border-slate-200 bg-white"}`}
                >
                  <span className="block text-base">{item.short}</span>
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="payment-email">Email</Label>
            <Input id="payment-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="payment-amount">Amount (GHS)</Label>
            <Input id="payment-amount" type="number" min={minDeposit} step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="payment-phone">Mobile money number</Label>
            <Input id="payment-phone" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="024 412 3456" />
            <p className="text-xs text-slate-500">Minimum top-up: GHS {minDeposit.toFixed(2)}. A prompt will be sent to this number.</p>
          </div>
          <Button type="button" onClick={() => void proceed()} disabled={submitting} className="h-12 w-full rounded-xl bg-orange-500 text-base font-semibold hover:bg-orange-600">
            {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Opening Paystack...</> : "Continue to Paystack"}
          </Button>
          <p className="flex items-center justify-center gap-2 text-xs text-slate-500"><Lock className="h-3.5 w-3.5" />Secured and processed by Paystack</p>
            </>
          )}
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
      )}
    </div>
  );
}
