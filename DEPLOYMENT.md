# FinCrew AI — Full-Stack Cloud Deployment Guide (Neon + Render + Vercel)

This guide deploys **FinCrew AI** on a **$0/month free-tier stack**:
- **Database:** [Neon](https://neon.tech) (Serverless PostgreSQL)
- **Backend API:** [Render](https://render.com) (FastAPI + Uvicorn ASGI)
- **Frontend UI:** [Vercel](https://vercel.com) (React 19 + Vite + Three.js over automatic HTTPS)

> **Why HTTPS on Vercel matters:** Modern browsers restrict the Web Speech API microphone (`"Hey Finley"` wake-word) to `localhost` or `https://`. Deploying the frontend on Vercel automatically provides HTTPS so voice features work from any device.

---

## Step 1 — Create Free PostgreSQL Database on Neon

1. Sign in to [console.neon.tech](https://console.neon.tech) and click **New Project**.
2. Name the project `fincrew-ai`, choose the region closest to you (e.g., `ap-southeast-1` Singapore), and click **Create Project**.
3. Open **Connection Details** → select **Pooled connection** → copy the connection string:
   ```text
   postgresql://<user>:<password>@<endpoint>-pooler.<region>.aws.neon.tech/neondb?sslmode=require
   ```
4. Keep this string handy for Render (`DATABASE_URL`). Never commit it to Git.

---

## Step 2 — Deploy FastAPI Backend on Render

1. Push your latest commits to GitHub (verify `.env` and `*.db` are **not** tracked via `git status`).
2. Sign in to [dashboard.render.com](https://dashboard.render.com).
3. Click **New +** → **Blueprint** (or **Web Service**) and select your `Fincrew-Ai` repository.
   - If using **Blueprint**, Render automatically reads [render.yaml](./render.yaml).
   - If using **Web Service** manually, configure:
     - **Root Directory:** `backend`
     - **Runtime:** `Python 3`
     - **Build Command:** `pip install -r requirements.txt`
     - **Start Command:** `uvicorn server:app --host 0.0.0.0 --port $PORT`
     - **Health Check Path:** `/api/health`
4. Under **Environment Variables**, set:
   | Variable | Value |
   | :--- | :--- |
   | `DATABASE_URL` | Your Neon pooled PostgreSQL connection string (`?sslmode=require`) |
   | `GEMINI_API_KEY` | Your Google AI Studio Gemini API key *(optional — rule-based fallback works if empty)* |
   | `GEMINI_MODEL` | `gemini-3.6-flash` *(or any supported Gemini model name)* |
   | `CORS_ALLOWED_ORIGINS` | `*` initially, then replace with your exact Vercel URL (e.g. `https://fincrew-ai.vercel.app`) |
   | `WATCHER_BG_ENABLED` | `false` *(keep false on Free tier to avoid unnecessary outbound polling while idle)* |
5. Click **Deploy**. Once live, open `https://<your-render-service>.onrender.com/api/health` and confirm:
   - `"status": "ok"`
   - `"database_ok": true`
   - `"database_dialect": "postgresql"`
   - `"gemini_model": "gemini-3.6-flash"`

---

## Step 3 — Deploy React + Three.js Frontend on Vercel

1. Sign in to [vercel.com/new](https://vercel.com/new) and import your `Fincrew-Ai` GitHub repository.
2. Vercel detects Vite automatically via [vercel.json](./vercel.json):
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Under **Environment Variables**, add:
   | Variable | Value |
   | :--- | :--- |
   | `VITE_API_BASE_URL` | `https://<your-render-service>.onrender.com` *(no trailing slash)* |
   | `VITE_DEFAULT_TICKER` | `NIFTY` |
   *(Do **not** set `VITE_GEMINI_API_KEY` on Vercel — keep your Gemini key safely on the Render backend!)*
4. Click **Deploy**.
5. Once live (e.g. `https://fincrew-ai.vercel.app`), return to **Render → Environment** and set:
   ```text
   CORS_ALLOWED_ORIGINS=https://fincrew-ai.vercel.app
   ```
   Save to redeploy Render with locked-down CORS.

---

## Step 4 — Live Production Verification Checklist

1. Open your Vercel `https://` URL and verify the top-right status pill turns green (`Live ...ms`).
2. Click **Run Pipeline** → confirm real SSE agent events stream into the **Event Bus Message Ledger** and real latencies populate **Analytics**.
3. Open **Paper Trade** → execute a BUY order, refresh the page (`F5`), and confirm holdings persist in Neon PostgreSQL.
4. Click **`.PDF`** in Financial Matrix → confirm `FinCrew_<SYMBOL>_Executive_Memo.pdf` downloads cleanly.
5. Click **Enable "Hey Finley"** → allow browser mic access over HTTPS and test `"Hey Finley, open debate"`.

> **Viva Demo Tip (Render Free Tier Cold Start):** Render free web services spin down after 15 minutes of inactivity (~30–50s cold wake-up). Open `https://<your-render-service>.onrender.com/api/health` 2 minutes before your project demo so the backend is warm and instant.

---

## Optional: Local One-Command Docker Run

```bash
docker compose up --build
```
- Backend: `http://127.0.0.1:8000/api/health`
- Frontend: `http://localhost:5173`
