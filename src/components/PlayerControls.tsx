interface Props {
  onCommand: (cmd: string, args?: Record<string, unknown>) => void;
}

export default function PlayerControls({ onCommand }: Props) {
  return (
    <div className="player-controls">
      <button className="ctrl-btn" onClick={() => onCommand("play")} title="Play">
        ▶
      </button>
      <button className="ctrl-btn" onClick={() => onCommand("pause")} title="Pause">
        ⏸
      </button>
      <button className="ctrl-btn" onClick={() => onCommand("seek", { seconds: -10 })} title="Rewind 10s">
        ⏪
      </button>
      <button className="ctrl-btn" onClick={() => onCommand("seek", { seconds: 10 })} title="Forward 10s">
        ⏩
      </button>
    </div>
  );
}
