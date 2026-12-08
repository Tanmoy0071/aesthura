# Aesthura — Try the Look (Next.js)

Runway of two looks on a loop, one model per tee. The two tees (Spiderman and Spiderman, Black) are the only products; trousers and shoes are styling.

    npm install
    npm run dev        # http://localhost:3000
    npm run build && npm start

- `lib/data.ts`: looks, tees, prices, sizes (edit here)
- `public/tees/`: tee photos (front/back)
- `public/runway/*.webp`: the two cut-out model photos on the runway (cleaned from `public/model_tees`)
- `lib/runway.ts`: ring/line motion, look detail, bag (localStorage, no checkout)

Deploy: push to GitHub and import on Vercel, or `npx vercel`.

## Store backend (Supabase + Razorpay + Vichare)

1. Copy `.env.example` to `.env.local` and fill in:
   - `SUPABASE_SERVICE_ROLE_KEY`: Supabase dashboard > Project Settings > API Keys (secret, server only)
   - `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`: Razorpay dashboard > Account & Settings > API Keys (use Test Mode first)
   - `RAZORPAY_WEBHOOK_SECRET`: the secret you type when adding the webhook (step 3)
   - `VICHARE_API_URL` / `VICHARE_API_TOKEN`: from Vichare; then match the payload in `lib/vichare.ts` to their docs
2. Supabase dashboard > Authentication > URL Configuration: set Site URL to your domain and add
   `http://localhost:3000/**` and `https://YOUR-DOMAIN/**` to Redirect URLs.
3. Razorpay dashboard > Webhooks: URL `https://YOUR-DOMAIN/api/razorpay/webhook`,
   events `payment.captured`, `order.paid`, `payment.failed`.
4. `npm install` then `npm run dev`.

Flow: bag (this device) > /checkout (sign in, address) > `create_order` in the database prices the cart >
Razorpay order > customer pays > signature check + webhook > `mark_order_paid` (stock down, shipment row) >
Vichare shipment booked > customer sees status and AWB in /account.

## Going live on Hostinger (Node.js web app)

Needs a plan with Node.js web apps (Business Web Hosting or Cloud). A Premium/Single plan cannot run the login and payment server.

1. hPanel > Websites > Add Website > Node.js web app (Push your code, we host it) > Upload your files.
   If the domain already has a website on the plan, remove that site first.
2. Upload `aesthura-hostinger.zip` (from the `deploy` folder).
3. Settings: Framework `Next.js`, Node.js `22`, Package manager `npm`, Build command `build`, Output directory `.next`.
4. Environment variables (the keys are pre-filled from `.env.example`; fill the values):
   NEXT_PUBLIC_SITE_URL = https://YOUR-DOMAIN, plus the Supabase, Razorpay and Vichare values.
5. Deploy. Then:
   - Supabase > Authentication > URL Configuration: Site URL `https://YOUR-DOMAIN`, Redirect URL `https://YOUR-DOMAIN/**`
   - Razorpay > Webhooks: `https://YOUR-DOMAIN/api/razorpay/webhook` (payment.captured, order.paid, payment.failed)
   - Switch Razorpay to Live keys only after a test order works on the live domain.
