# OMLV Fleet & Operations Management — Deployment, Stack & Infrastructure Guide

This document outlines the complete technology stack used in the **OMLV** application, what is required to take the project live, accurate hosting and Firebase database comparisons (Free vs. Paid), security and data retention details, and actionable steps to improve application speed.

---

## 1. Technology Stack Used in This Project

| Layer | Technology / Package | Version (from `package.json`) | Purpose |
| :--- | :--- | :--- | :--- |
| **UI Framework** | React & React DOM | `^19.2.8` | Component-based Single Page Application (SPA) |
| **Build Tool** | Vite (`@vitejs/plugin-react`) | `^8.3.0` (`^6.1.1`) | Fast dev server & static production bundler (`dist/`) |
| **Styling** | CSS Modules + CSS Variables | Native | Scoped component styling with Light & Dark themes |
| **Icons** | `lucide-react` | `^1.46.0` | Vector UI icons across dashboards, chat, and masters |
| **Excel Engine** | `xlsx` | `^0.18.5` | Client-side Excel import, sample templates, and `.xlsx` exports |
| **PDF Parsing** | `pdf-parse` | `^2.4.5` | Parsing uploaded PDF statements/documents |
| **Database & Backend** | Firebase JS SDK | `^12.19.0` | **Cloud Firestore** (NoSQL DB), **Firebase Auth**, **Firebase Storage** |
| **Linting** | `oxlint` | `^1.81.0` | Static code analysis & lint checks |

### How the Database Connection Works (`src/config/firebase.js`)
- The app initializes **Firebase App**, **Cloud Firestore** (`db`), **Firebase Storage** (`storage`), and **Firebase Authentication** (`auth`) using `VITE_FIREBASE_*` environment variables.
- If Firebase environment variables are missing, the app falls back to browser `localStorage` mode; for live multi-user production, all `VITE_FIREBASE_*` keys must be configured in your hosting provider's environment variables.

---

## 2. What You Need to Purchase to Go Live

### Phase 1: Launch Setup (Minimum Cost — Can Start Free)
1. **Domain Name (Recommended for Client Branding)**
   - **Cost:** ~₹600 – ₹1,200 / year for `.in` or `.com` (via Cloudflare Registrar, Namecheap, GoDaddy, etc.).
   - *Note:* Free subdomains like `*.pages.dev`, `*.netlify.app`, or `*.web.app` work immediately at **$0**, so a domain is optional for staging but recommended for client launch.
2. **Frontend Hosting**
   - **Cost:** **$0 / month** on **Cloudflare Pages (Free)** or **Firebase Hosting (Spark)** or **Netlify (Free)**.
3. **Database (Firebase Cloud Firestore)**
   - **Cost:** **$0 / month** on the **Firebase Spark (Free) Plan** to start.

### Phase 2: Production Scale-Up (Recommended Once Active Daily Operations Begin)
1. **Firebase Blaze Plan (Pay-As-You-Go)**
   - Still **$0 / month** as long as daily usage stays inside the free quota, with automatic scaling and **scheduled daily database backups** (which are not available on the Free plan).
   - Set a **Google Cloud Billing Budget Alert** (e.g., $5–$10/month) to prevent unexpected overages.
2. **Paid Hosting (Only If Needed Later)**
   - Only needed if you exceed free bandwidth/build limits, require multiple paid developer team seats, or want enterprise WAF/compliance controls.

---

## 3. Frontend Hosting Options & Current Pricing

Because this project builds into a static client-side bundle (`npm run build` → `dist/`), you do **not** need an expensive VPS or backend server.

| Provider | Free Tier Price | Commercial Use Allowed on Free? | Free Tier Limits | Paid / Pro Entry Price | Paid Tier Highlights |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Cloudflare Pages** *(Recommended #1)* | **$0 / mo** | **Yes** | **Unmetered bandwidth**, 500 builds/mo, 1 concurrent build, free SSL, up to 20,000 files/site | **$20–$25 / mo** (per domain zone) | Up to 100,000 files/site, advanced Web Application Firewall (WAF), higher build concurrency |
| **Firebase Hosting** *(Recommended #2)* | **$0 / mo** (Spark) | **Yes** | 10 GB storage, ~360 MB/day (~10 GB/mo) transfer, free SSL, custom domain *(hard stop if exceeded)* | **Pay-as-you-go** (Blaze) | No fixed monthly fee; keeps free allowance, ~$0.15/GB for extra transfer; unified with Firestore console |
| **Netlify** *(Currently used for preview)* | **$0 / mo** | **Yes** | **300 credits/mo** (~15 GB bandwidth equivalent) — *hard cap pauses site until next cycle* | **$9 / mo** (Personal) / **$20 / mo** (Pro) | Personal: 1,000 credits (1 user); Pro: unlimited team members + higher credit pool & observability |
| **Vercel** | **$0 / mo** (Hobby) | **No** *(Strictly personal / non-commercial)* | 100 GB bandwidth, 1M CDN requests, 1 seat | **$20 / mo** per developer seat | Commercial use permitted, $20 monthly usage credit, 1 TB transfer, 10M edge requests |

### Hosting Recommendation
- **Best Free Commercial Choice:** **Cloudflare Pages** — offers unmetered bandwidth on a global CDN at $0/month with commercial use allowed and custom domain + SSL included.
- **Best All-in-One Google Ecosystem Choice:** **Firebase Hosting** — keeps your frontend, Firestore database, and Auth under one Google Cloud project.
- **Avoid for Free Client Production:** **Vercel Hobby** (prohibits commercial/client usage on the free tier) and **Netlify Free** if traffic grows beyond ~15 GB/month (since Netlify enforces a hard credit cap that pauses the site).

---

## 4. Does Paid Hosting Improve Speed & Data Rendering?

### Short Answer: **No — Paid Hosting Will Not Make Firestore Data Load Faster**
- In a React + Vite SPA, the hosting provider (Cloudflare, Netlify, Firebase Hosting) **only serves the static HTML/JS/CSS files** on initial page load. All of these providers already serve static assets from global edge CDNs even on their **Free** plans.
- Once the app opens in the browser, **all live records (TTs, Freight, Ledgers, Chat, Reports) are fetched directly from Google Cloud Firestore**, not from your frontend host. Upgrading Netlify or Cloudflare from Free to Pro will **not** speed up database queries.

### What *Actually* Makes This App & Data Render Faster
1. **Select the Nearest Firestore Region (`asia-south1` — Mumbai):**
   - If your team is in India and Firestore is hosted in `us-central1`, every query takes ~180–250 ms round-trip. Hosting Firestore in **`asia-south1` (Mumbai)** reduces latency to ~25–45 ms. *(Note: Firestore region is chosen at database creation time.)*
2. **Code-Splitting the Vite Bundle:**
   - Currently `npm run build` generates a single ~3.2 MB (`~795 KB` gzipped) JavaScript bundle. Splitting heavy libraries (`xlsx`, `firebase`, and large views) using `React.lazy()` and `build.rolldownOptions` / `manualChunks` will make the initial login and page load noticeably faster, especially on mobile networks.
3. **Firestore Offline Persistence & Local Caching:**
   - Enabling Firestore `persistentLocalCache` lets the browser serve previously loaded master tables instantly while syncing only changed documents in the background.
4. **Move Media Out of Firestore Documents:**
   - Storing base64 images or voice notes directly inside Firestore documents slows down list queries (`1 MB` max document limit). Uploading attachments/voice notes to **Firebase Storage** and storing only the download URL in Firestore keeps queries fast and read sizes small.
5. **Query Pagination & Limits:**
   - Always query large collections (like Chat messages, Toll transactions, Daily Maintenance logs) with `limit()` and date-range `where()` filters + Firestore composite indexes rather than fetching entire collections.

---

## 5. Firebase Database: Free (Spark) vs. Paid (Blaze) Deep Dive

### A. Free Tier Quotas (Spark Plan)
Both **Spark** and **Blaze** include the exact same free daily/monthly quotas:

| Resource | Free Allowance | Behaviour When Exceeded on **Spark (Free)** | Excess Cost on **Blaze (Paid)** |
| :--- | :--- | :--- | :--- |
| **Firestore Reads** | **50,000 / day** | **Blocked (App errors until next day)** | ~$0.03 per 100,000 reads |
| **Firestore Writes** | **20,000 / day** | **Blocked (Cannot save entries until next day)** | ~$0.09 per 100,000 writes |
| **Firestore Deletes** | **20,000 / day** | **Blocked** | ~$0.01 per 100,000 deletes |
| **Firestore Storage** | **1 GiB total** | **Writes blocked** | ~$0.15 per GiB / month |
| **Network Egress** | **10 GiB / month** | **Blocked** | ~$0.12 per GiB |
| **Firebase Auth** | **50,000 MAUs / mo** | Blocked beyond limit *(Phone SMS Auth not available on Spark)* | Free up to 50k MAU (SMS billed per message) |

### B. How Long Does Free Data Stay? (Retention & Expiry)
- **Does data expire on the Free Plan?** **No.** Cloud Firestore does **not** delete your data after 30 or 90 days. Your records remain stored indefinitely as long as the project exists and total size stays under **1 GiB**.
- **Capacity Estimate:** 1 GiB of plain JSON/text records in Firestore easily holds **hundreds of thousands of operational rows** (TT trips, freight rates, ledgers, maintenance entries) — **unless** large base64 photos/audio/PDFs are stored directly inside documents.

### C. How Secure Is the Free Plan vs. Paid Plan?
- **Encryption & Security Rules are 100% identical** on both Spark and Blaze:
  - TLS/HTTPS encryption in transit and Google-managed encryption at rest.
  - **Firebase Security Rules** control who can read/write each collection.
- **Important Pre-Launch Security Checklist:**
  1. Never leave Firestore in `"test mode"` (`allow read, write: if true;`). Deploy proper Security Rules requiring `request.auth != null` and role/document checks.
  2. Avoid hardcoding admin passwords inside client-side JS bundles (`src/config/firebase.js` currently has a background `signInWithEmailAndPassword` fallback — for hardened production security, remove hardcoded credentials and rely on per-user Firebase Auth login or server-verified custom tokens).
  3. Restrict your Firebase Web API key in Google Cloud Console by HTTP referrer (only your production domain).

### D. What You Only Get on the Paid Plan (Blaze)
1. **Zero Downtime Beyond Free Quotas:** If a busy month-end audit or report spikes past 50,000 reads/day, your software keeps running smoothly instead of locking out staff.
2. **Automated Scheduled Backups & Point-in-Time Recovery (PITR):**
   - **Spark (Free) has NO automated backups.** If someone accidentally deletes a collection or master data, Google cannot roll it back.
   - **Blaze (Paid)** unlocks scheduled daily/weekly Firestore backups and restore capabilities (billed only for backup storage size).
3. **Firebase Storage & Cloud Functions:**
   - New Cloud Functions deployments and full Cloud Storage bucket scaling require Blaze (useful later if you add server-side PDF generation, automated WhatsApp/email alerts, or server-side role enforcement).

---

## 6. Recommended Go-Live Action Plan

1. **Right Now (Free Launch — $0/mo + Domain):**
   - Deploy `dist/` to **Cloudflare Pages** (set all `VITE_FIREBASE_*` environment variables in Cloudflare dashboard).
   - Connect your custom domain (e.g., `app.omlv.in` — ~₹800/yr).
   - Keep Firebase on **Spark (Free)** while onboarding the initial team and testing live workflows.
   - Lock down **Firestore Security Rules** and verify Firestore region is `asia-south1` (Mumbai) if creating a fresh production project.
2. **When Going Full Production with Client Data:**
   - Upgrade Firebase to **Blaze** (still ~$0/mo while under free quotas) with a **$5–$10/mo budget alert** and enable **Daily Scheduled Firestore Backups**.
   - Add Vite code-splitting (`React.lazy` + `manualChunks`) and move any heavy image/voice-note blobs to Firebase Storage for fast rendering.

---

## 7. Best-Performance Setup Under ₹6,000 – ₹7,000 / Year Budget

If the client's total annual budget is **₹6,000 – ₹7,000/year** (~₹500–₹580/month), **do not spend it on paid frontend hosting** (Netlify Pro / Vercel Pro cost ~$20/mo = ~₹20,000+/year and do not speed up Firestore). Instead, use this exact high-speed stack:

| Component | Recommended Choice | Annual Cost (Approx.) | Why It Gives Maximum Speed |
| :--- | :--- | :--- | :--- |
| **Frontend Hosting** | **Cloudflare Pages (Free)** | **₹0 / year** | Global Anycast CDN with multiple **India edge nodes** (Mumbai, Delhi, Chennai, Bengaluru, Hyderabad) — serves static assets in `<50 ms` with HTTP/3 & Brotli, unmetered bandwidth |
| **Custom Domain** | `.in` or `.com` (Cloudflare Registrar / Namecheap) | **₹700 – ₹1,100 / year** | Clean branded URL with free SSL & DNS proxy |
| **Database & Auth** | **Firebase Blaze** in **`asia-south1` (Mumbai)** | **₹0 – ₹3,000 / year** *(usage-based)* | **25–40 ms latency** across India (vs. 200+ ms on US servers). Includes **50k reads/day, 20k writes/day, 1 GiB storage free**; only minor overages + daily backup storage are billed |
| **Automated Backups** | **Firestore Daily Scheduled Backups** *(on Blaze)* | **Included in above (~₹100–₹500/yr for small DB)** | Protects financial ledgers & master records against accidental deletion |
| **Total Estimated Cost** | — | **~₹1,000 – ₹4,500 / year** *(Buffer left inside ₹6–7k)* | **Fastest possible speed within ₹6,000–₹7,000/year** |

### Extra Speed Boosts (₹0 Cost, Code-Level)
1. **Use `asia-south1` (Mumbai) for Firestore** — single biggest speed improvement for Indian users.
2. **Enable Vite Code-Splitting (`React.lazy` + `manualChunks`)** — breaks the `~3.2 MB` bundle into small on-demand chunks so login and first render feel instant.
3. **Enable Firestore `persistentLocalCache`** — loads previously viewed tables/masters instantly from local browser cache while syncing updates in the background.
4. **Store Photos & Voice Notes in Firebase Storage** — keeps Firestore documents lightweight so lists and chat load rapidly.

