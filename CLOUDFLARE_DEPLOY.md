# Deploying Solis Goods to Cloudflare Pages via GitHub

This project includes both:
- **Static React/Vite storefront** built to `dist/` with SPA routing (`public/_redirects`)
- **Cloudflare Pages Function backend** at `functions/api/[[path]].ts` implementing all `/api/*` routes for **Cloudflare D1**

The local Express preview server (`server.ts`) remains intact for AI Studio preview and local development.

## 1. Create and initialize the Cloudflare D1 database
1. In the Cloudflare Dashboard, open **Storage & Databases → D1 SQL Database** and create a database (for example, `solis-goods-db`).
2. Run `schema.sql` against your database either from the D1 **Console** tab (paste the contents of `schema.sql`) or with Wrangler:
   ```bash
   npx wrangler d1 execute solis-goods-db --remote --file=./schema.sql
   ```
   The first request to `/api/bootstrap` automatically seeds the starter products, editable menus, all 5 About Us policy pages, payment methods, settings, and sample orders if the tables are empty.

## 2. Connect GitHub to Cloudflare Pages
1. Push this repository to GitHub (`.env*`, `data/`, and `.wrangler/` are already ignored).
2. In Cloudflare Dashboard, go to **Workers & Pages → Create → Pages → Connect to Git**.
3. Select your repository and configure:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`

## 3. Bind D1 & Add Environment Variables
In **Settings → Functions → D1 database bindings**, add:
- **Variable name**: `DB` → select your `solis-goods-db` database.

In **Settings → Variables and Secrets**, add (mark secrets as **Encrypted / Secret**):
- `SESSION_SECRET` *(Secret, recommended)* — long random string used to sign admin and customer session tokens.
- `ADMIN_PASSCODE` *(Secret, recommended)* — passcode for `/admin` (if omitted, the first visitor to `/admin` claims a password once).
- `CLOUDFLARE_ACCOUNT_ID` *(Optional if `DB` binding is set)* — required only if using the D1 REST API instead of the native `DB` binding.
- `CLOUDFLARE_D1_DATABASE_ID` *(Optional if `DB` binding is set)* — your D1 database ID.
- `CLOUDFLARE_API_TOKEN` *(Secret, optional if `DB` binding is set)* — API token with D1 Edit permission.
- `GEMINI_API_KEY` *(Secret, optional)* — only needed if you later enable server-side Gemini API features.
- `APP_URL` *(Optional)* — your production Cloudflare Pages URL (e.g. `https://solis-goods.pages.dev`).

## 4. Deploy
Save your variables and trigger a deployment in Cloudflare Pages. All storefront pages, menus, products, About Us policy pages, live location reverse geocoding, payment methods, customer profiles, orders, and printable shipping labels will run on Cloudflare's edge with D1 persistence.
