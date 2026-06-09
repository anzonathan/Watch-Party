# Watchparty

Sync VLC playback with friends over the internet. P2P via WebRTC. No server needed after setup.

One person controls play/pause/seek. Everyone's VLC follows along.

## How it works

```
You ──Watchparty app──→ VLC on your PC (via HTTP)
  │
  │ WebRTC (direct P2P, no middleman)
  │
Friend ──Watchparty app──→ VLC on their PC (via HTTP)
```

A free Cloudflare Worker handles the 5-second connection handshake. After that, data flows directly between users.

---

## For Users (Download & Use)

### Step 1: Install VLC

**Mac**: Download from [videolan.org/vlc](https://www.videolan.org/vlc/) → install

**Windows**: Download from [videolan.org/vlc](https://www.videolan.org/vlc/) → install

### Step 2: Enable VLC Web Interface

**Mac**:
1. Open VLC → **Tools** (top menu bar) → **Preferences**
2. In bottom-left, change "Show settings" from "Simple" to **All**
3. Click **Interface** → **Main interfaces**
4. Check the box: **Web**
5. Click **Save**
6. Quit and reopen VLC

**Windows**:
1. Open VLC → **Tools** → **Preferences**
2. In bottom-left, change "Show settings" from "Simple" to **All**
3. Click **Interface** → **Main interfaces**
4. Check the box: **Web**
5. Click **Save**
6. Quit and reopen VLC

### Step 3: Open your video file

Everyone opens the **same video file** in VLC. Each person plays it locally. Watchparty keeps everyone in sync.

### Step 4: Launch Watchparty

**Mac**: Open `Watchparty.app` (right-click → Open if Gatekeeper blocks it)

**Windows**: Run `Watchparty.exe` (click "More info" → "Run anyway" if Defender blocks it)

### Step 5: Connect to VLC in the app

- Port: `8080` (default, change if you set a custom one)
- Password: leave blank (unless you set one in VLC Web settings)
- Click **Connect**

The app should show VLC status (playing/paused) and progress bar.

### Step 6: Create or Join a room

**Host** (the person who wants to control playback):
- Click **Create Room**
- Share the 4-character code (e.g. "XK4Z") with your friends

**Friends**:
- Click **Join Room**
- Type the 4-character code from the host
- Wait for "Peer connected"

### Step 7: Watch together

- Host clicks Play/Pause/Seek in the Watchparty app
- Everyone's VLC follows along automatically
- If someone drifts >2 seconds, auto-sync corrects it
- All video data stays local — zero bandwidth used for video

---

## For Developers (Build & Deploy)

### Prerequisites

| Tool | Mac | Windows |
|------|-----|---------|
| Rust | `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs \| sh` | Download from [rustup.rs](https://rustup.rs/) |
| Node.js | `brew install node` or [nodejs.org](https://nodejs.org/) | Download from [nodejs.org](https://nodejs.org/) |
| Cloudflare account | Free at [dash.cloudflare.com](https://dash.cloudflare.com/) | Free at [dash.cloudflare.com](https://dash.cloudflare.com/) |

**Mac additional**: Xcode Command Line Tools
```bash
xcode-select --install
```

### 1. Deploy signaling relay (one-time, free, takes 2 minutes)

```bash
cd signal-worker
npm install
npx wrangler login
npx wrangler deploy
```

You'll get a URL like `https://watchparty-signal.YOUR-ACCOUNT.workers.dev`.

### 2. Update the URL in source code

Edit **two files** and replace the placeholder URL with your deployed worker URL:

File 1: `src/components/PartyRoom.tsx`
```js
const SIGNAL_URL = "wss://watchparty-signal.YOUR-ACCOUNT.workers.dev";
```

File 2: `src/components/CreateRoom.tsx`
```js
const SIGNAL_URL = "https://watchparty-signal.YOUR-ACCOUNT.workers.dev";
```

### 3. Build the desktop app

```bash
npm install
npm run tauri build
```

**Output on Mac**:
- `src-tauri/target/release/bundle/macos/Watchparty.app`
- `src-tauri/target/release/bundle/dmg/Watchparty_0.1.0_x64.dmg`

**Output on Windows**:
- `src-tauri/target/release/bundle/msi/Watchparty_0.1.0_x64.msi`
- `src-tauri/target/release/bundle/nsis/Watchparty_0.1.0_x64-setup.exe`

Send the installer to your friends. They only need VLC + the app.

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| "VLC conn fail" | Is VLC running? Is Web interface enabled? Restart VLC. |
| "Room not found" | Room codes expire when host disconnects. Create a new room. |
| Can't connect to peer | Both users need internet. NAT may block — try turning off VPN. |
| App won't open (Mac) | Right-click → Open (bypass Gatekeeper) |
| App won't open (Windows) | Click "More info" → "Run anyway" |

## Project structure

```
watchparty/
├── src/                    # React frontend
│   ├── components/         # UI pages
│   ├── hooks/              # WebRTC logic
│   └── App.tsx
├── src-tauri/              # Rust backend (VLC control)
│   └── src/
│       ├── vlc.rs          # VLC HTTP API client
│       └── lib.rs          # Tauri commands
└── signal-worker/          # Cloudflare Worker (signaling)
    └── src/index.ts
```
