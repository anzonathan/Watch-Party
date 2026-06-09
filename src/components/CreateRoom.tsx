import { useState } from "react";

// TODO: replace with your deployed Cloudflare Worker URL (HTTPS, not WSS for fetch)
const SIGNAL_URL = "https://YOUR-WORKER-NAME.YOUR-ACCOUNT.workers.dev";

interface Props {
  onRoomCreated: (code: string) => void;
  onBack: () => void;
}

export default function CreateRoom({ onRoomCreated, onBack }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const create = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${SIGNAL_URL}/create`);
      const data = await res.json();
      onRoomCreated(data.code);
    } catch {
      setError("Could not reach signal server. Check URL in code.");
    }
    setLoading(false);
  };

  return (
    <div className="card" style={{ textAlign: "center" }}>
      <h2>Create a Room</h2>
      <p style={{ color: "var(--text-dim)", marginBottom: 24, fontSize: "0.9rem" }}>
        Start a party and share the code with friends
      </p>
      <button className="btn btn-primary" onClick={create} disabled={loading}>
        {loading ? "Creating..." : "Create Room"}
      </button>
      {error && <p className="error-msg" style={{ marginTop: 12 }}>{error}</p>}
      <div style={{ marginTop: 16 }}>
        <button className="btn btn-ghost" onClick={onBack}>Back</button>
      </div>
    </div>
  );
}
