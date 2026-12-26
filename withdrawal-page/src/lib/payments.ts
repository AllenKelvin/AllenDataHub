import AsyncStorage from '@react-native-async-storage/async-storage';
import { useData } from '@/context/DataContext';

/** Draft order held in memory between checkout and the pay page (never sent through route params). */
export type OrderDraft = Parameters<ReturnType<typeof useData>['placeOrder']>[0];

export type NetworkKey = 'mtn' | 'telecel' | 'airteltigo';

export type Network = {
  key: NetworkKey;
  /** Name shown to the buyer. Also saved as the order's `payment` value. */
  label: string;
  short: string;
  /** Paystack provider code for mobile_money.provider (GHS only). */
  paystack: 'mtn' | 'vod' | 'atl';
  /** Paystack bank_code for transfer recipients (withdrawals). */
  bankCode: 'MTN' | 'VOD' | 'ATL';
  bg: string;
  fg: string;
  /** What the buyer approves on their handset. */
  ussd: string;
};

export const NETWORKS: Network[] = [
  { key: 'mtn', label: 'MTN MoMo', short: 'MTN', paystack: 'mtn', bankCode: 'MTN', bg: '#FFCC00', fg: '#1A1A1A', ussd: '*170#' },
  { key: 'telecel', label: 'Telecel Cash', short: 'Telecel', paystack: 'vod', bankCode: 'VOD', bg: '#E60000', fg: '#FFFFFF', ussd: '*110#' },
  { key: 'airteltigo', label: 'AirtelTigo Cash', short: 'AT', paystack: 'atl', bankCode: 'ATL', bg: '#0A4DA2', fg: '#FFFFFF', ussd: '*500#' },
];

export const networkByLabel = (label: string) => NETWORKS.find((n) => n.label === label);
export const networkByKey = (key: NetworkKey) => NETWORKS.find((n) => n.key === key)!;

/** Seconds the buyer has to approve the prompt. Paystack allows 180. */
export const APPROVAL_SECONDS = 180;

// ---------------------------------------------------------------------------
// Pending checkout + last result (in memory)
// ---------------------------------------------------------------------------

export type Pending = { draft: OrderDraft; total: number; defaultPhone?: string; email?: string };
let pending: Pending | null = null;
export const setPending = (p: Pending | null) => { pending = p; };
export const getPending = () => pending;

export type PayResult = {
  ok: boolean;
  reference: string;
  network: NetworkKey;
  phone: string;
  amount: number;
  reason?: FailReason;
  orderId?: string;
  at: number;
};
let lastResult: PayResult | null = null;
export const setLastResult = (r: PayResult | null) => { lastResult = r; };
export const getLastResult = () => lastResult;

export type FailReason = 'declined' | 'timeout' | 'insufficient' | 'wrong_otp' | 'network' | 'cancelled' | 'unknown';

export const FAIL_COPY: Record<FailReason, { title: string; body: string }> = {
  declined: { title: 'Payment declined', body: 'The request was declined on your phone, or the wrong PIN was entered. No money was taken.' },
  timeout: { title: 'Request timed out', body: 'We did not get your approval in time. No money was taken. Try again and approve the prompt quickly.' },
  insufficient: { title: 'Not enough balance', body: 'Your wallet balance is too low for this order. Top up and try again, or use another number.' },
  wrong_otp: { title: 'Wrong code', body: 'The code you entered was not accepted. No money was taken.' },
  network: { title: 'Connection problem', body: 'We could not reach the payment service. Check your internet and try again. If money left your wallet, it will be reversed.' },
  cancelled: { title: 'Payment cancelled', body: 'You cancelled this payment. No money was taken.' },
  unknown: { title: 'Payment failed', body: 'Something went wrong on the way. No money was taken. Try again or choose another network.' },
};

// ---------------------------------------------------------------------------
// Remember the last network + number
// ---------------------------------------------------------------------------

const PREF_KEY = 'univille.pay.prefs.v1';
export type PayPrefs = { network?: NetworkKey; phone?: string };

export async function loadPrefs(): Promise<PayPrefs> {
  try {
    const raw = await AsyncStorage.getItem(PREF_KEY);
    return raw ? (JSON.parse(raw) as PayPrefs) : {};
  } catch {
    return {};
  }
}
export async function savePrefs(p: PayPrefs) {
  try { await AsyncStorage.setItem(PREF_KEY, JSON.stringify(p)); } catch { /* ignore */ }
}

/** Guess the network from the number's prefix (a hint only: numbers can be ported). */
export function guessNetwork(e164: string): NetworkKey | null {
  const d = e164.replace(/^\+233/, '');
  const p = d.slice(0, 2);
  if (['24', '25', '53', '54', '55', '59'].includes(p)) return 'mtn';
  if (['20', '50'].includes(p)) return 'telecel';
  if (['26', '27', '56', '57'].includes(p)) return 'airteltigo';
  return null;
}

// ---------------------------------------------------------------------------
// Backend client
// ---------------------------------------------------------------------------
// The Paystack SECRET key lives on YOUR server only. The app talks to your API, and your API talks to Paystack.
// Leave PAYMENTS_API_URL empty to run the built-in demo (no money moves):
//   phone ending 00 -> declined, ending 11 -> asks for an OTP first, ending 22 -> insufficient balance,
//   ending 33 -> timeout, anything else -> approved after about 5 seconds.

export const PAYMENTS_API_URL = process.env.EXPO_PUBLIC_PAYMENTS_API_URL ?? '';

export type ChargeStart =
  | { status: 'pay_offline'; reference: string; displayText?: string }
  | { status: 'send_otp'; reference: string; displayText?: string }
  | { status: 'failed'; reference: string; reason: FailReason };

export type ChargeState = { status: 'pending' } | { status: 'success' } | { status: 'failed'; reason: FailReason };

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const demo = new Map<string, { phone: string; started: number; otpOk: boolean }>();

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${PAYMENTS_API_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

/**
 * Step 1. Ask your server to start a mobile money charge.
 * Your server calls Paystack POST /charge with { email, amount (pesewas), currency: 'GHS',
 * mobile_money: { phone, provider } } and returns the status plus the reference.
 * Send an auth token from your login so the server knows who is paying (TODO: add your header).
 */
export async function startCharge(args: { phone: string; network: Network; amount: number; email?: string }): Promise<ChargeStart> {
  if (!PAYMENTS_API_URL) {
    await sleep(900);
    const reference = `UV${Date.now().toString(36).toUpperCase()}`;
    const tail = args.phone.slice(-2);
    demo.set(reference, { phone: args.phone, started: Date.now(), otpOk: tail !== '11' });
    if (tail === '11') return { status: 'send_otp', reference, displayText: 'Enter the code we sent to your phone.' };
    return { status: 'pay_offline', reference, displayText: `Approve the prompt on your phone (${args.network.ussd}).` };
  }
  try {
    return await api<ChargeStart>('/payments/momo/charge', {
      method: 'POST',
      body: JSON.stringify({ phone: args.phone, provider: args.network.paystack, amountPesewas: Math.round(args.amount * 100), email: args.email }),
    });
  } catch {
    return { status: 'failed', reference: '', reason: 'network' };
  }
}

/** Step 2 (only when startCharge returned send_otp). Your server calls Paystack POST /charge/submit_otp. */
export async function submitOtp(reference: string, otp: string): Promise<ChargeStart> {
  if (!PAYMENTS_API_URL) {
    await sleep(700);
    if (otp !== '123456') return { status: 'failed', reference, reason: 'wrong_otp' };
    return { status: 'pay_offline', reference, displayText: 'Code accepted. Approve the prompt on your phone.' };
  }
  try {
    return await api<ChargeStart>('/payments/momo/otp', { method: 'POST', body: JSON.stringify({ reference, otp }) });
  } catch {
    return { status: 'failed', reference, reason: 'network' };
  }
}

/**
 * Step 3. Poll this every 3 seconds. Your server answers from the charge.success webhook, or, if it has not
 * arrived yet, from Paystack GET /transaction/verify/:reference. Never mark an order paid from the app alone.
 */
export async function checkCharge(reference: string): Promise<ChargeState> {
  if (!PAYMENTS_API_URL) {
    const d = demo.get(reference);
    if (!d) return { status: 'failed', reason: 'unknown' };
    const tail = d.phone.slice(-2);
    const elapsed = Date.now() - d.started;
    if (tail === '33') return { status: 'pending' }; // runs out the countdown
    if (elapsed < 5000) return { status: 'pending' };
    if (tail === '00') return { status: 'failed', reason: 'declined' };
    if (tail === '22') return { status: 'failed', reason: 'insufficient' };
    return { status: 'success' };
  }
  try {
    return await api<ChargeState>(`/payments/momo/status/${encodeURIComponent(reference)}`);
  } catch {
    return { status: 'pending' }; // a blip while polling is not a failure
  }
}
