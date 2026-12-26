import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import type { FailReason, NetworkKey } from '@/lib/payments';

// ---------------------------------------------------------------------------
// Wallet store (demo). In production the BALANCE and HISTORY come from your server; keep this only as a cache.
// ---------------------------------------------------------------------------

export type Withdrawal = {
  id: string;
  reference: string;
  amount: number;
  fee: number;
  network: NetworkKey;
  phone: string;
  status: 'processing' | 'success' | 'failed';
  at: number;
};

type WalletState = { balance: number; history: Withdrawal[] };
const KEY = 'univille.wallet.v1';
let state: WalletState = { balance: 248.5, history: [] };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const set = (next: WalletState) => {
  state = next;
  emit();
  AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
};

AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (raw) {
      state = JSON.parse(raw) as WalletState;
      emit();
    }
  })
  .catch(() => {});

export function useWallet(): WalletState {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; },
    () => state,
  );
}

/** Take the money out of the balance as soon as a withdrawal starts, so it cannot be spent twice. */
export function holdFunds(w: Withdrawal) {
  set({ balance: Math.round((state.balance - w.amount) * 100) / 100, history: [w, ...state.history].slice(0, 20) });
}
export function settleWithdrawal(id: string, status: 'success' | 'failed') {
  const w = state.history.find((h) => h.id === id);
  if (!w) return;
  set({
    balance: status === 'failed' ? Math.round((state.balance + w.amount) * 100) / 100 : state.balance, // failed: funds go back
    history: state.history.map((h) => (h.id === id ? { ...h, status } : h)),
  });
}

// last result for the result pages (never passed through route params)
export type WithdrawResult = { ok: boolean; pending?: boolean; w: Withdrawal; reason?: FailReason | 'invalid_account' | 'service' };
let last: WithdrawResult | null = null;
export const setWithdrawResult = (r: WithdrawResult | null) => { last = r; };
export const getWithdrawResult = () => last;
