# UniVille payments (mobile money)

Files
- src/lib/payments.ts        networks, provider codes, last-used number, backend client (demo mode when no API URL)
- src/lib/validation.ts      phone helpers (same file as in signup-code; keep one copy)
- src/components/SwipeToPay.tsx
- src/app/pay/index.tsx      pay page: network, change number, swipe, OTP, waiting + countdown
- src/app/pay/success.tsx, failed.tsx
- src/app/buyer/checkout.tsx patched: MTN / Telecel / AirtelTigo go to /pay; Card and Cash on delivery work as before
- src/data/mock.ts           "AT Money" renamed "AirtelTigo Cash"

Install: npx expo install expo-haptics

Demo mode (no env var): number ending 00 declined, 11 asks for code 123456, 22 low balance, 33 times out, else approved after ~5s.

Going live
1. Set EXPO_PUBLIC_PAYMENTS_API_URL to your server. The Paystack SECRET key stays on that server, never in the app.
2. POST /payments/momo/charge {phone, provider, amountPesewas, email}
   -> server calls Paystack POST /charge with mobile_money {phone, provider} and currency GHS
   -> returns {status: 'pay_offline' | 'send_otp' | 'failed', reference, displayText?, reason?}
   Providers: mtn, vod (Telecel), atl (AirtelTigo). Amount is in pesewas (x100).
3. POST /payments/momo/otp {reference, otp} -> same shape (Paystack POST /charge/submit_otp). Telecel may need this.
4. GET /payments/momo/status/:reference -> {status: 'pending' | 'success' | 'failed', reason?}
   Answer from the charge.success webhook; fall back to Paystack GET /transaction/verify/:reference.
5. The customer has 180 seconds to approve. The app polls every 3 s and creates the order only after status = success.
6. Add your login token to the fetch headers in payments.ts (TODO) and make the server check the amount against the real order.
Do not trust the app alone for "paid": for production, create the order on the server from the verified charge.
