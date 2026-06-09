import { useState } from "react";

interface Props {
  onJoined: (code: string) => void;
  onBack: () => void;
}

export default function JoinRoom({ onJoined, onBack }: Props) {
  const [code, setCode] = useState("");

  const join = () => {
    const trimmed = code.trim().toUpperCase();
    if (trimmed.length < 4) return;
    onJoined(trimmed);
  };

  return (
    <div className="card" style={{ textAlign: "center" }}>
      <h2>Join a Room</h2>
      <p style={{ color: "var(--text-dim)", marginBottom: 24, fontSize: "0.9rem" }}>
        Enter the 4-character code from the host
      </p>
      <input
        className="input"
        placeholder="e.g. XK4Z"
        maxLength={4}
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        onKeyDown={(e) => e.key === "Enter" && join()}
        autoFocus
      />
      <div className="btn-row" style={{ marginTop: 20, justifyContent: "center" }}>
        <button className="btn btn-primary" onClick={join}>Join</button>
      </div>
      <div style={{ marginTop: 12 }}>
        <button className="btn btn-ghost" onClick={onBack}>Back</button>
      </div>
    </div>
  );
}
