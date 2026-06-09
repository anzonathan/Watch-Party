import { useState, useEffect, useCallback, useRef } from "react";
import useWebRTC from "../hooks/useWebRTC";
import { VlcStatus, SyncMessage } from "../types";
import PlayerControls from "./PlayerControls";

interface Props {
  roomCode: string;
  isHost: boolean;
  onLeave: () => void;
}

// TODO: replace with your deployed Cloudflare Worker URL
const SIGNAL_URL = "wss://YOUR-WORKER-NAME.YOUR-ACCOUNT.workers.dev";

async function tauriCmd(cmd: string, args?: Record<string, unknown>) {
  if (!window.__TAURI__) return null;
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke(cmd, args || {});
}

export default function PartyRoom({ roomCode, isHost, onLeave }: Props) {
  const [vlcPort, setVlcPort] = useState("8080");
  const [vlcPass, setVlcPass] = useState("");
  const [vlcStatus, setVlcStatus] = useState<VlcStatus | null>(null);
  const [vlcConnected, setVlcConnected] = useState(false);
  const [vlcError, setVlcError] = useState("");
  const mainStatusRef = useRef<VlcStatus | null>(null);

  const lastSyncRef = useRef(0);

  const handleSync = useCallback(async (msg: SyncMessage) => {
    switch (msg.type) {
      case "play": await tauriCmd("vlc_play"); break;
      case "pause": await tauriCmd("vlc_pause"); break;
      case "seek": {
        const cur = mainStatusRef.current;
        if (cur && msg.time != null) {
          const delta = msg.time - cur.time;
          if (Math.abs(delta) > 2) await tauriCmd("vlc_seek", { seconds: delta });
        }
        break;
      }
      case "sync": {
        if (isHost) break;
        const cur = mainStatusRef.current;
        if (!cur || msg.time == null) break;
        const now = Date.now();
        if (now - lastSyncRef.current < 3000) break;
        lastSyncRef.current = now;
        const delta = msg.time - cur.time;
        if (Math.abs(delta) > 2) await tauriCmd("vlc_seek", { seconds: delta });
        break;
      }
    }
  }, [isHost]);

  const { peerState, sendSync } = useWebRTC({
    signalUrl: SIGNAL_URL, roomCode, isHost,
    onSyncMessage: handleSync,
  });

  const connectVlc = async () => {
    if (!window.__TAURI__) { setVlcError("VLC control only works in desktop app"); return; }
    setVlcError("");
    try {
      await tauriCmd("connect_vlc", { port: parseInt(vlcPort), password: vlcPass });
      setVlcConnected(true);
    } catch (e) { setVlcError(String(e)); }
  };

  // Poll VLC status
  useEffect(() => {
    if (!vlcConnected || !window.__TAURI__) return;
    let cancelled = false;

    const poll = async () => {
      while (!cancelled) {
        try {
          const s = await tauriCmd("vlc_status") as VlcStatus;
          if (cancelled) break;
          setVlcStatus(s);
          mainStatusRef.current = s;

          // Host broadcasts sync periodically
          if (isHost && peerState === "connected" && s.state === "playing") {
            sendSync({ type: "sync", position: s.position, time: s.time, ts: Date.now() });
          }
          // Peer: if host sync shows drift > 2s, seek
          if (!isHost && peerState === "connected") {
            // Sync seeking is handled via incoming sync messages
          }
        } catch {
          if (!cancelled) { setVlcConnected(false); setVlcStatus(null); }
        }
        await new Promise(r => setTimeout(r, 1500));
      }
    };

    poll();
    return () => { cancelled = true; };
  }, [vlcConnected, isHost, peerState, sendSync]);

  const handleCommand = (cmd: string, args?: Record<string, unknown>) => {
    if (!window.__TAURI__) return;
    if (cmd === "play") { tauriCmd("vlc_play"); sendSync({ type: "play", ts: Date.now() }); }
    if (cmd === "pause") { tauriCmd("vlc_pause"); sendSync({ type: "pause", ts: Date.now() }); }
    if (cmd === "seek") {
      const cur = mainStatusRef.current;
      if (!cur) return;
      const delta = (args?.seconds as number) || 0;
      const newTime = Math.max(0, cur.time + delta);
      tauriCmd("vlc_seek", { seconds: delta });
      sendSync({ type: "seek", time: newTime, ts: Date.now() });
    }
  };

  return (
    <div className="party-room card">
      <div className="party-header">
        <span className="room-badge">#{roomCode}</span>
        <div className="peer-status">
          <span className={`peer-dot ${peerState}`} />
          <span>{peerState === "connected" ? "Peer connected" : peerState === "connecting" ? "Waiting for peer..." : "Disconnected"}</span>
        </div>
      </div>

      {!vlcConnected ? (
        <div className="vlc-connect-form">
          <h3>Connect to VLC</h3>
          <p style={{ color: "var(--text-dim)", fontSize: "0.85rem", marginBottom: 4 }}>
            Enable VLC Web: Tools → Preferences → Main interfaces → Web ✓
          </p>
          <div className="input-row">
            <input className="input" placeholder="Port (default: 8080)" value={vlcPort}
              onChange={(e) => setVlcPort(e.target.value)}
              style={{ letterSpacing: "normal", textTransform: "none" }} />
            <input className="input" placeholder="Password" type="password" value={vlcPass}
              onChange={(e) => setVlcPass(e.target.value)}
              style={{ letterSpacing: "normal", textTransform: "none", maxWidth: 120 }} />
          </div>
          <button className="btn btn-primary" onClick={connectVlc}>Connect</button>
          {vlcError && <p className="error-msg">{vlcError}</p>}
        </div>
      ) : (
        <>
          <div className="vlc-status">
            <div>
              <span className="state-label">Status</span>
              <div className="state-value">{vlcStatus?.state || "unknown"}</div>
            </div>
            {vlcStatus && (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", color: "var(--text-dim)" }}>
                  <span>{fmtTime(vlcStatus.time)}</span>
                  <span>{fmtTime(vlcStatus.length)}</span>
                </div>
                <div className="progress">
                  <div className="progress-fill" style={{ width: `${vlcStatus.position * 100}%` }} />
                </div>
              </>
            )}
          </div>
          <PlayerControls onCommand={handleCommand} />
          <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 8 }}>
            <span style={{ fontSize: "0.8rem", color: "var(--text-dim)" }}>
              {isHost ? "You are the host (control source)" : "Peer mode (receiving sync)"}
            </span>
          </div>
        </>
      )}

      <button className="btn btn-ghost" onClick={onLeave} style={{ marginTop: "auto", alignSelf: "center" }}>
        Leave Room
      </button>
    </div>
  );
}

function fmtTime(s: number): string {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
}
