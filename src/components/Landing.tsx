interface Props {
  onCreate: () => void;
  onJoin: () => void;
}

export default function Landing({ onCreate, onJoin }: Props) {
  return (
    <div className="landing">
      <h1>Watchparty</h1>
      <p className="subtitle">Sync VLC playback with friends over the internet</p>
      <p>Each person plays the same video file locally.<br />Watchparty keeps playback in sync.</p>
      <div className="btn-row" style={{ marginTop: 32 }}>
        <button className="btn btn-primary" onClick={onCreate}>Create Room</button>
        <button className="btn btn-secondary" onClick={onJoin}>Join Room</button>
      </div>
    </div>
  );
}
