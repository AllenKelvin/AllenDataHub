import type { Network } from '@/lib/payments';

/** Limits and fee. Check your own Paystack dashboard: limits and fees depend on your account and can change. */
export const MIN_WITHDRAW = 10;
export const MAX_WITHDRAW = 5000; // your own per-withdrawal cap (Paystack's own cap is higher)
export const WITHDRAW_FEE = 1; // GHS per mobile money transfer; taken out of the amount

export const feeFor = (_amount: number) => WITHDRAW_FEE;
export const receiveFor = (amount: number) => Math.max(0, Math.round((amount - feeFor(amount)) * 100) / 100);

export const PAYMENTS_API_URL = process.env.EXPO_PUBLIC_PAYMENTS_API_URL ?? '';

export type WithdrawFail = 'invalid_account' | 'insufficient' | 'limit' | 'service' | 'network';
export type WithdrawStart =
  | { status: 'otp_required'; reference: string; sentTo?: string }
  | { status: 'processing'; reference: string }
  | { status: 'failed'; reason: WithdrawFail };
export type WithdrawState = { status: 'processing' } | { status: 'success' } | { status: 'failed'; reason: WithdrawFail };

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const demo = new Map<string, { phone: string; started: number }>();

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${PAYMENTS_API_URL}${path}`, { ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

/**
 * Step 1. Ask YOUR server to start the withdrawal. The server must:
 *  - check the signed-in user's wallet balance and limits (never trust the amount from the app),
 *  - create a Paystack transfer recipient { type: 'mobile_money', name, account_number: phone, bank_code: network.bankCode, currency: 'GHS' },
 *  - reserve the amount in the wallet, then call Paystack POST /transfer { source: 'balance', amount (pesewas), recipient, reference, reason }.
 * Return otp_required if you add your own SMS check before sending (recommended for withdrawals).
 * Add your login token header here (TODO).
 */
export async function startWithdrawal(a: { amount: number; phone: string; network: Network }): Promise<WithdrawStart> {
  if (!PAYMENTS_API_URL) {
    await sleep(900);
    const tail = a.phone.slice(-2);
    if (tail === '00') return { status: 'failed', reason: 'invalid_account' };
    const reference = `WD${Date.now().toString(36).toUpperCase()}`;
    demo.set(reference, { phone: a.phone, started: Date.now() });
    return { status: 'otp_required', reference, sentTo: 'your registered number' };
  }
  try {
    return await api<WithdrawStart>('/wallet/withdraw', { method: 'POST', body: JSON.stringify({ amountPesewas: Math.round(a.amount * 100), phone: a.phone, bankCode: a.network.bankCode }) });
  } catch {
    return { status: 'failed', reason: 'network' };
  }
}

/** Step 2. Check the SMS code, then your server sends the transfer to Paystack. */
export async function confirmWithdrawal(reference: string, code: string): Promise<WithdrawStart | { status: 'wrong_code' }> {
  if (!PAYMENTS_API_URL) {
    await sleep(700);
    return code === '123456' ? { status: 'processing', reference } : { status: 'wrong_code' };
  }
  try {
    return await api('/wallet/withdraw/confirm', { method: 'POST', body: JSON.stringify({ reference, code }) });
  } catch {
    return { status: 'failed', reason: 'network' };
  }
}

/**
 * Step 3. Poll every 3 s. Your server answers from Paystack's transfer.success / transfer.failed / transfer.reversed webhooks.
 * On failed or reversed, your server must put the money back into the wallet.
 */
export async function checkWithdrawal(reference: string): Promise<WithdrawState> {
  if (!PAYMENTS_API_URL) {
    const d = demo.get(reference);
    if (!d) return { status: 'failed', reason: 'service' };
    if (Date.now() - d.started < 5000) return { status: 'processing' };
    if (d.phone.endsWith('22')) return { status: 'failed', reason: 'service' };
    return { status: 'success' };
  }
  try {
    return await api<WithdrawState>(`/wallet/withdraw/status/${encodeURIComponent(reference)}`);
  } catch {
    return { status: 'processing' };
  }
}

export const WITHDRAW_FAIL_COPY: Record<WithdrawFail, { title: string; body: string }> = {
  invalid_account: { title: 'Number not accepted', body: 'This mobile money number could not be used. Check the number and network, or try another. Your balance is unchanged.' },
  insufficient: { title: 'Not enough balance', body: 'Your wallet balance is lower than the amount. Enter a smaller amount.' },
  limit: { title: 'Over the limit', body: 'This amount is above the withdrawal limit. Try a smaller amount.' },
  service: { title: 'Transfer failed', body: 'The transfer did not go through. The money is back in your wallet. Try again in a few minutes.' },
  network: { title: 'Connection problem', body: 'We could not reach the server. Your balance is unchanged. Check your internet and try again.' },
};
