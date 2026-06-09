export interface VlcStatus {
  state: string;
  position: number;
  time: number;
  length: number;
  volume: number;
}

export type PeerState = "connecting" | "connected" | "disconnected";

export interface SyncMessage {
  type: "play" | "pause" | "seek" | "sync" | "ping";
  position?: number;
  time?: number;
  ts: number;
}
