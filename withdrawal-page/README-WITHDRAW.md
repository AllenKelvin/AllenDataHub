# UniVille wallet withdrawals (Paystack Transfers to mobile money)

Files
- src/app/wallet/withdraw.tsx, withdraw-success.tsx, withdraw-failed.tsx
- src/lib/withdraw.ts   limits, fee, backend client (demo mode when EXPO_PUBLIC_PAYMENTS_API_URL is empty)
- src/lib/wallet.ts     demo wallet store (balance GH₵ 248.50 + history). Replace with your server's balance.
- src/lib/payments.ts   (updated) each network now has bankCode: MTN / VOD / ATL
- vendor/earnings.tsx   "Cash out to MoMo" now opens /wallet/withdraw
- delivery/(tabs)/profile.tsx  new "Withdraw earnings" row
- Uses SwipeToPay, validation.ts and payments.ts from the payment-page package, plus expo-haptics.

Demo mode: code 123456; number ending 00 is rejected; ending 22 fails after sending (money returns); otherwise succeeds after ~5 s.

Your server (the Paystack SECRET key never goes in the app)
1. POST /wallet/withdraw {amountPesewas, phone, bankCode}
   - Authenticate the user. Read their balance from YOUR database. Check min/max and daily limits. Ignore any amount rule the app enforces.
   - POST https://api.paystack.co/transferrecipient {type:'mobile_money', name, account_number: phone, bank_code: 'MTN'|'VOD'|'ATL', currency:'GHS'}
   - Reserve the amount in the wallet (debit with a pending record), then send an SMS code and return {status:'otp_required', reference}.
2. POST /wallet/withdraw/confirm {reference, code}
   - Check the code (limit attempts), then POST https://api.paystack.co/transfer {source:'balance', amount, recipient, reference, reason, currency:'GHS'}.
   - Use your own unique reference so a retry cannot pay twice (idempotency). Return {status:'processing', reference}.
3. GET /wallet/withdraw/status/:reference -> {status:'processing'|'success'|'failed', reason?}
   - Set from Paystack webhooks: transfer.success, transfer.failed, transfer.reversed. On failed or reversed, credit the wallet back.
   - Verify the webhook signature (x-paystack-signature, HMAC SHA512 of the raw body with your secret key).

Things to check in your own Paystack account
- Your Paystack BALANCE must hold enough money. Transfers pay out of it. Top it up or the transfer fails.
- Transfers may need to be enabled and may ask for an OTP in the dashboard (Settings > Preferences). If it is on, your server finalizes with POST /transfer/finalize_transfer, or turn off the dashboard OTP and keep your own SMS check.
- Fee and limits: I found GH₵ 1 per mobile money transfer and a GH₵ 10 minimum on Paystack's help pages, but another page says GH₵ 1 minimum. MIN_WITHDRAW, MAX_WITHDRAW and WITHDRAW_FEE in withdraw.ts are placeholders. Confirm them with Paystack.
- Wallet balance and "who can withdraw" (for example only approved vendors and riders) are your rules, not Paystack's.

## Code entry (OtpInput)
- src/components/OtpInput.tsx : reusable 6-box code input. Centered, digit pop animation, red + shake + vibration when wrong, green + bounce when right.
- Auto-fill: iOS offers the SMS code above the keyboard (textContentType oneTimeCode). Android reads it through SMS autofill (autoComplete sms-otp). Pasting a full code works. It submits itself when the 6th digit lands.
- Use it anywhere: <OtpInput value onChange onComplete={submit} status={'idle'|'error'|'success'} />. After an error, clear the value and set status back to 'idle' (withdraw.tsx does this after 0.9 s).
- Auto-fill from a real SMS only works on a real phone build, not in Expo Go simulators, and the SMS must contain the code in a normal format (for example "Your UniVille code is 123456").
