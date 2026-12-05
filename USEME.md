# FinCrew AI — Complete User, Operator & Developer Guide (`USEME.md`)

**FinCrew AI** is an autonomous 4-phase multi-agent financial research, ground-truth verification, adversarial debate, live 24/7 delta watcher, simulated paper trading, and hands-free voice cockpit (`"Hey Finley"`).

This guide explains **how to run the project**, **how to use every feature**, **how the modular codebase is structured**, **how to safely make changes**, and **how to troubleshoot common issues**.

---

## 1. Prerequisites & First-Time Setup

Make sure the following are installed on your machine:
- **Python 3.11+** (`python --version`)
- **Node.js 18+** & **npm** (`node -v`, `npm -v`)
- **Modern Chromium Browser** (Google Chrome, Microsoft Edge, or Brave — required for Web Speech API voice recognition & WebGL 2.0 3D stage)

### Install Backend Python Packages (One-Time)
```powershell
pip install fastapi uvicorn yfinance pandas feedparser
```
*(Optional: install `reportlab` and `python-pptx` if you want to re-run the PDF/PPTX academic report generator scripts.)*

### Install Frontend Node Packages (One-Time)
```powershell
cd C:\Users\papit\.gemini\antigravity\scratch\fincrew-ui
npm install
```

---

## 2. How to Run the Project Locally

FinCrew AI uses a **2-server architecture** (Python FastAPI backend + React/Vite frontend). Open **two separate PowerShell terminals**:

### Terminal 1 — Start the Python FastAPI Backend (Port `8000`)
```powershell
cd C:\Users\papit\.gemini\antigravity\scratch\fincrew-ui\backend
python server.py
```
- Runs at: `http://127.0.0.1:8000`
- Health check URL: `http://127.0.0.1:8000/api/health`
- Live quote test URL: `http://127.0.0.1:8000/api/market/RELIANCE`

#### Optional: Enable Google Gemini 2.0 Flash (Free Tier)
FinCrew AI works **100% free with zero API key** using its built-in live-grounded heuristic engine. If you want full Gemini LLM chat answers:
- **Option A (Recommended — Using the project `.env` file):**
  Open `.env` in the project root, set `GEMINI_API_KEY=your_actual_gemini_api_key_here`, and restart `python server.py` (automatically loaded by `backend/env_loader.py` with zero extra packages needed).
- **Option B (Directly inside the Web UI):**
  Open the **Finley Chat Drawer** (bottom-right floating chat button) → click the **Key** icon → paste your Gemini API key (saved locally in your browser's `localStorage`).

### Terminal 2 — Start the React + Vite Frontend (Port `5173`)
```powershell
cd C:\Users\papit\.gemini\antigravity\scratch\fincrew-ui
npm run dev
```
- Open your browser and visit: **`http://localhost:5173`**
- Check the top-right header pill:
  - **`Live :8000 (XXms)` (Green):** Connected to the live Python `yfinance` + RSS backend.
  - **`Offline Fallback` (Amber):** Backend is not running; app continues safely in client-side fallback mode. Click the pill to re-ping the backend anytime.

---

## 3. How to Use Every Feature

### A. 3D Interactive Stage (`3D Stage` Tab)
- **Search Any Asset:** Type any NSE Indian ticker (`NIFTY`, `RELIANCE`, `TCS`, `INFY`, `HDFCBANK`, `TATAMOTORS`), US equity (`NVDA`, `TSLA`, `AAPL`, `MSFT`), or crypto (`BTC`, `ETH`, `SOL`) in the search bar or click a preset chip.
- **Run Full Pipeline:** Click **Run Pipeline** in the top header to watch all 4 autonomous phases execute sequentially with live voice narration and automatic 3D camera steering.
- **Inspect 3D Agent Nodes:** Click any floating 3D agent node (`Market Researcher`, `Data Analyst`, `Fact-Checker`, `Bull`, `Bear`, `Watcher`) to zoom the camera onto it and open its detail inspector.
- **Fullscreen Zen Mode:** Click **Full 3D Stage** (or press `Esc` to exit) to freely orbit (`drag`) and zoom (`scroll`) the 3D WebGL stage in 360°.

### B. Phase 1 — Ground-Truth Verification Workbench (`Verification` Tab)
- Displays live claim-by-claim verification metrics grounded in `yfinance`, Pandas TA, and Google News RSS.
- Click **Simulate Contradiction / Retry Loop** to inject an unverified rumor and watch the Fact-Checker flag it and restore confidence upon resolution.

### C. Phase 2 — Bull vs. Bear Debate Arena (`Debate Arena` Tab)
- Dynamically generates 3 dialectical rounds from the active asset's live metrics and headlines.
- Switch between **Round 1**, **Round 2**, and **Round 3**.
- Click **Narrate** to have Finley speak the active round aloud.
- Drag the **Thesis Weight Bias** slider (Bear 0% ↔ Bull 100%) to update the synthesized stance badge.
- Click **HTML Memo** (print-ready report for `Ctrl + P` → Save as PDF) or **Export .MD** to download an executive research memorandum.

### D. Phase 3 — Continuous 24/7 Watcher Radar (`24/7 Watcher` Tab)
- **Configure Guardrails:** Adjust **Price Movement Trigger Delta (`±0.5%` to `±10%`)**, **Sentiment Shift Delta (`±5%` to `±40%`)**, and **Polling Frequency (`15s` / `30s` / `60s`)**.
- **Start Live Radar:** Click **Start Live Radar** to continuously poll `/api/market/{symbol}` against your locked baseline price and fire automatic alerts + voice warnings strictly on material breaches.
- **Scan Now / Relock Baseline:** Manually refresh telemetry or anchor a new baseline snapshot at any time.
- **Simulate Shock:** Trigger an instant breach alert for live demonstrations or project reviews.

### E. Analytics & Technical Charts (`Analytics` Tab)
- Plots authentic `yfinance` historical OHLCV closing prices (`LIVE EXCHANGE OHLCV` badge) across **`1W`**, **`1M`**, **`3M`**, and **`6M`**.
- Hover across the chart for magnetic crosshairs showing exact historical Date, Price, 50-DMA, RSI, and Volume.
- Toggle **SMA 50** on/off, and use the **Scenario Simulator** sliders to estimate target price sensitivity.

### F. Simulated Paper Trading Terminal (`Paper Trade` Tab)
- Dual-currency virtual wallets saved automatically in `localStorage`:
  - **USD Wallet:** `$100,000.00` (for US equities & crypto)
  - **INR Wallet:** `₹10,00,000.00` (for Indian NSE stocks & indices)
- Select **BUY / LONG** or **SELL / EXIT**, choose quantity (`1x`, `5x`, `10x`, `25x`, or custom), and execute at verified live prices.
- Track open positions with live Unrealized P&L (`$` / `₹` and `%`), click **Close All** to exit a position, review the execution ledger, or click **Reset Virtual Wallet** to start fresh.

### G. Hands-Free Voice Companion (`"Hey Finley"`)
1. Click **Enable Mic** on the bottom Voice HUD and allow browser microphone permission.
2. Say **`"Hey Finley"`** followed by any command or question (wait ~1.4 seconds after speaking):

| Category | Example Voice Commands |
| :--- | :--- |
| **Navigation** | `"Open Phase 1"`, `"Open debate"`, `"Open watcher"`, `"Open charts"`, `"Open paper trading"`, `"Go to 3D stage"`, `"Show architecture"` |
| **Asset Switching** | `"Switch to Reliance"`, `"Switch to Nifty"`, `"Switch to Tesla"`, `"Switch to Bitcoin"` |
| **Compound Commands** | `"Switch to Reliance and run pipeline"`, `"Switch to Nvidia and open debate"` |
| **3D Camera & Zen** | `"Focus on Researcher"`, `"Focus on Analyst"`, `"Focus on Debate"`, `"Focus on Watcher"`, `"Reset camera"`, `"Go fullscreen"`, `"Exit fullscreen"` |
| **Paper Trading** | `"Buy 5 shares"`, `"Sell 2 shares"`, `"Buy 10 shares of Reliance"` |
| **Actions & Export** | `"Run pipeline"`, `"Export report"`, `"Check connection"`, `"Simulate price shock"`, `"Trigger retry loop"`, `"Mute voice"`, `"Unmute voice"` |
| **Financial Q&A** | `"What is RSI?"`, `"What is P/E ratio?"`, `"What is 50-DMA?"`, `"Explain Bull thesis"`, `"Explain Bear risks"`, `"What is the live price?"`, `"What is the latest news?"` |

---

## 4. Modular Project Architecture (Where Every Feature Lives)

The codebase is cleanly split into focused modules so bugs can be traced and fixed quickly:

```text
fincrew-ui/
├── USEME.md                              <-- This guide
├── package.json                          <-- Frontend dependencies & npm scripts
├── index.html                            <-- HTML entry & fonts
├── backend/
│   ├── server.py                         <-- FastAPI routes (/api/health, /api/market/{symbol}, /api/chat)
│   ├── quant_engine.py                   <-- Pandas RSI-14, 50-DMA, 6M drawdown, vol ratio & OHLCV history
│   └── sentiment_debate.py               <-- RSS financial lexicon scorer & data-driven Bull/Bear builder
└── src/
    ├── main.jsx                          <-- React DOM mount
    ├── App.jsx                           <-- Main layout, view routing & Zen Mode overlay
    ├── context/
    │   └── FinCrewContext.jsx            <-- Global state, backend health, paper trading & voice command router
    ├── hooks/
    │   └── useLiveWatcher.js             <-- Phase 3 live background polling hook & threshold detector
    ├── utils/
    │   ├── chartBuilder.js               <-- Slices real yfinance history or builds offline fallback curve
    │   ├── exportReport.js               <-- Markdown (.md) & print-ready HTML/PDF Executive Memo exporter
    │   └── soundEffects.js               <-- Web Audio API synthesized UI sound effects
    └── components/
        ├── canvas/
        │   ├── Scene3D.jsx               <-- Three.js Canvas, ErrorBoundary & tab-visibility frame throttling
        │   ├── cameraTargets.js          <-- Exact 3D camera coordinates for every section & agent node
        │   ├── FinleyCore.jsx            <-- Central 3D holographic Finley sphere
        │   ├── AgentNodes3D.jsx          <-- Floating 3D agent nodes & radar rings
        │   ├── DataStreamLasers.jsx      <-- Animated 3D data transfer beams
        │   ├── ParticleGrid.jsx          <-- 3D cyber grid floor
        │   ├── Floating3DDataPoints.jsx  <-- Ambient floating 3D price nodes
        │   └── FallingGoldArtifacts.jsx  <-- Ambient gold particle geometry
        ├── views/
        │   ├── Phase1VerificationView.jsx<-- Dynamic verification ledger & contradiction retry loop
        │   ├── Phase2DebateView.jsx      <-- Dynamic 3-round Bull vs Bear debate & bias synthesizer
        │   ├── Phase3WatcherStudio.jsx   <-- 24/7 Watcher Radar controls, baseline telemetry & alert log
        │   ├── InteractiveDashboardView.jsx <-- Real OHLCV SVG chart, SMA50 toggle & target simulator
        │   ├── PaperTradingView.jsx      <-- Dual-currency virtual portfolio & BUY/SELL order ticket
        │   └── ArchitectureGraphView.jsx <-- 4-phase system blueprint & open-source stack matrix
        └── ui/
            ├── Header.jsx                <-- Top navigation tabs, live backend status pill & Run CTA
            ├── FinleyVoiceHUD.jsx        <-- Bottom sticky voice bar, mic controls & quick prompts
            ├── FinleyChatDrawer.jsx      <-- Slide-out Finley AI chat & Gemini API key input
            ├── FinancialMatrix.jsx       <-- Live thesis summary, RSS headlines & Memo export buttons
            ├── EventBusStream.jsx        <-- Real-time scrolling multi-agent event bus log
            ├── AgentDetailModal.jsx      <-- Detailed inspector popup for each agent
            ├── VoiceCommandsModal.jsx    <-- Interactive clickable Voice Commands cheat-sheet
            ├── SpotlightCard.jsx         <-- Glassmorphic card with cursor spotlight glow
            ├── AnimatedCounter.jsx       <-- Smooth numeric ticker animation
            └── ErrorBoundary.jsx         <-- React Error Boundary protecting WebGL rendering
```

---

## 5. How to Make Changes & Customize Safely

### 1. Add New Stock / Crypto Ticker Shortcuts
- **Backend mapping:** Open `backend/server.py` → add your ticker to `SYMBOL_MAP`:
  ```python
  SYMBOL_MAP = {
      "WIPRO": "WIPRO.NS",
      "SBIN": "SBIN.NS",
      "MSFT": "MSFT",
      # ...
  }
  ```
- **Voice aliases:** Open `src/context/FinCrewContext.jsx` → add lowercase spoken names to `assetAliases` (inside `handleSpokenQuery`).
- **Quick preset buttons:** Edit `quickPresets` in `src/App.jsx` and `src/components/views/PaperTradingView.jsx`.

### 2. Change Technical Indicator Formulas (RSI Period, Moving Average Window)
- Open **`backend/quant_engine.py`**:
  - Change `period=14` in `calculate_rsi_series()` to adjust RSI length.
  - Change `window=50` in `close.rolling(window=50, ...)` to switch to 20-DMA or 200-DMA.

### 3. Customize Sentiment Keywords or Bull/Bear Debate Rules
- Open **`backend/sentiment_debate.py`**:
  - Add domain keywords to `POSITIVE_LEXICON` or `NEGATIVE_LEXICON`.
  - Modify `build_grounded_debate()` to add custom valuation rules (e.g., stricter P/E thresholds or custom thesis phrasing).

### 4. Change Starting Virtual Cash for Paper Trading
- Open **`src/context/FinCrewContext.jsx`** → update `DEFAULT_PORTFOLIO`:
  ```js
  const DEFAULT_PORTFOLIO = {
    cashUSD: 100000,
    cashINR: 1000000,
    holdings: {},
    tradeHistory: []
  };
  ```
  *(Then click **Reset Virtual Wallet** in the Paper Trade tab to apply to your browser.)*

### 5. Add a New Voice Command
1. Open **`src/context/FinCrewContext.jsx`** → locate `handleSpokenQuery`.
2. Add an `if (lower.includes('your phrase')) { ...; return; }` block.
3. *(Optional)* Add it to `commandCategories` in **`src/components/ui/VoiceCommandsModal.jsx`** so it appears in the Voice Guide popup.

### 6. Adjust 3D Camera Angles or Zoom Levels
- Open **`src/components/canvas/cameraTargets.js`** → tweak `[x, y, z]` values in `pos` (camera position) or `look` (focus point).

### 7. Change Gemini Model Version
- Open **`backend/server.py`** → inside `chat_with_finley`, edit the URL string:
  ```python
  url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={gemini_key}"
  ```

### 8. Build for Production Verification
Run this anytime after making edits to confirm zero syntax or bundling errors:
```powershell
cd C:\Users\papit\.gemini\antigravity\scratch\fincrew-ui
npm run build
```

---

## 6. Troubleshooting & Common Issues

| Issue | Likely Cause | Fix |
| :--- | :--- | :--- |
| Header says **`Offline Fallback`** | Python backend (`server.py`) is not running on port `8000`. | Open Terminal 1, run `cd backend` then `python server.py`, and click the status pill in the header to reconnect. |
| `ModuleNotFoundError: No module named 'yfinance'` (or `fastapi` / `feedparser`) | Python dependency not installed in active environment. | Run `pip install fastapi uvicorn yfinance pandas feedparser`. |
| **"Hey Finley" is not hearing me** | Browser microphone permission blocked, or unsupported browser (e.g., Firefox lacks full `webkitSpeechRecognition`). | Use **Google Chrome** or **Microsoft Edge**, click **Enable Mic** on the bottom HUD, and allow microphone access in the address bar lock icon. |
| **Finley replies with default answers instead of Gemini** | No `GEMINI_API_KEY` configured. | Either set `$env:GEMINI_API_KEY="..."` before starting `server.py`, or enter your key inside the **Finley Chat Drawer** (Key icon). |
| **Port `5173` or `8000` already in use** | A previous terminal session is still running. | Close old terminals or run `npx vite --port 5174` for the frontend. |
| **3D Stage looks slow on battery / laptop** | Browser hardware acceleration disabled. | The app automatically throttles 3D rendering when the tab is hidden; enable Hardware Acceleration in Chrome Settings for 60fps smooth WebGL. |

---

## 7. Academic Presentation & Documentation Files

Also included in the project root:
- **Review-1 PowerPoint Deck:** `FinCrew_AI_Review1_Presentation.pptx` (generator: `generate_presentation.py`)
- **Stage-I Documentation Report (Printable HTML → PDF):** `FinCrew_AI_Stage1_Documentation_Report.html` *(open in Chrome → click **Print / Save as PDF**)*
- **Automated ReportLab PDF Builder:** `generate_report_pdf.py`
