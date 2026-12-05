# 🤖 FinCrew AI — Complete Autonomous 3D Multi-Agent Cockpit

A high-performance, futuristic 3D multi-agent financial command cockpit inspired by **Alex Bender's 3D Glassmorphic design**, built with **100% free and open-source tools**.

---

## 📁 Clean Project Structure

```text
fincrew-ui/
├── backend/                       # 🐍 BACKEND (Python 3)
│   ├── server.py                  # FastAPI Live Market Data Bridge (yfinance + RSS)
│   ├── phase1_core_crew.py        # Standalone Phase 1 Multi-Agent Engine
│   └── requirements.txt           # Free Python dependencies
│
├── src/                           # ⚛️ FRONTEND (React + Three.js + Tailwind)
│   ├── components/
│   │   ├── canvas/                # 🌌 3D WebGL / Three.js Scene Components
│   │   │   ├── Scene3D.jsx        # Main 3D Canvas with smooth camera
│   │   │   ├── FinleyCore.jsx     # Audio-reactive 3D AI companion reactor
│   │   │   ├── AgentNodes3D.jsx   # 3D multi-agent orbital nodes
│   │   │   ├── Floating3DDataPoints.jsx # 3D floating price/RSI metrics
│   │   │   ├── DataStreamLasers.jsx     # 3D data laser lines
│   │   │   └── ParticleGrid.jsx   # Cyber grid floor & particles
│   │   │
│   │   ├── ui/                    # 🪟 Overlaid Glassmorphic HUDs
│   │   │   ├── Header.jsx         # Universal ticker search & presets
│   │   │   ├── EventBusStream.jsx # Collapsible Event Bus terminal (< / >)
│   │   │   ├── FinancialMatrix.jsx# Collapsible KPI matrix & report exporter
│   │   │   ├── FinleyVoiceHUD.jsx # Voice companion HUD with barge-in
│   │   │   └── AgentDetailModal.jsx# Agent prompt & tool inspector
│   │   │
│   │   └── views/                 # 📑 Deep-Dive Phase Workbenches
│   │       ├── Phase1VerificationView.jsx # Claim verification ledger
│   │       ├── Phase2DebateView.jsx       # Bull vs Bear debate transcript
│   │       ├── Phase3WatcherStudio.jsx    # 24/7 continuous watcher radar
│   │       ├── Phase4VoiceStudio.jsx      # Voice studio & intent router
│   │       └── ArchitectureGraphView.jsx  # System architecture blueprint
│   │
│   ├── context/
│   │   └── FinCrewContext.jsx     # Master state store & live API bridge
│   ├── utils/
│   │   └── soundEffects.js        # Web Audio API sci-fi sound synthesizer
│   ├── App.jsx                    # Root application component
│   ├── main.jsx                   # React DOM entry point
│   └── index.css                  # Cyber glassmorphic Tailwind styles
│
├── start_backend.bat              # 🚀 1-Click launcher for Backend
├── start_frontend.bat             # 🚀 1-Click launcher for Frontend
├── package.json                   # Node.js dependencies
├── vite.config.js                 # Vite configuration
└── tailwind.config.js             # Tailwind CSS design system
```

---

## 🚀 How to Run

### 1. Launch the Frontend (3D UI)
* Double-click `start_frontend.bat` **OR** run in terminal:
  ```bash
  npm run dev
  ```
  Open **`http://localhost:5173/`** in your browser.

### 2. Launch the Backend (Live Market Data Bridge)
* Double-click `start_backend.bat` **OR** run in terminal:
  ```bash
  cd backend
  python server.py
  ```
  Runs on **`http://127.0.0.1:8000`**.

### 3. Run Standalone Phase 1 Terminal Test
```bash
cd backend
python phase1_core_crew.py NIFTY
```
