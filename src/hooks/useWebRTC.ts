import { useEffect, useRef, useState, useCallback } from "react";
import { PeerState, SyncMessage } from "../types";

interface UseWebRTCOptions {
  signalUrl: string;
  roomCode: string;
  isHost: boolean;
  onSyncMessage: (msg: SyncMessage) => void;
}

export default function useWebRTC({ signalUrl, roomCode, isHost, onSyncMessage }: UseWebRTCOptions) {
  const [peerState, setPeerState] = useState<PeerState>("disconnected");
  const dcRef = useRef<RTCDataChannel | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);

  const sendSync = useCallback((msg: SyncMessage) => {
    if (dcRef.current?.readyState === "open") {
      dcRef.current.send(JSON.stringify(msg));
    }
  }, []);

  useEffect(() => {
    if (!roomCode) return;

    const ws = new WebSocket(signalUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: "join", code: roomCode }));
    };

    const iceServers = [{ urls: "stun:stun.l.google.com:19302" }];

    ws.onmessage = async (event) => {
      const msg = JSON.parse(event.data);

      if (msg.type === "error") {
        setPeerState("disconnected");
        return;
      }

      if (msg.type === "joined") {
        setPeerState("connecting");
        if (msg.role === "host") {
          // Host: create offer
          const pc = new RTCPeerConnection({ iceServers });
          pcRef.current = pc;
          const dc = pc.createDataChannel("sync");
          dcRef.current = dc;
          dc.onopen = () => setPeerState("connected");
          dc.onclose = () => setPeerState("disconnected");
          dc.onmessage = (e) => {
            try { onSyncMessage(JSON.parse(e.data)); } catch {}
          };

          pc.onicecandidate = (e) => {
            if (e.candidate) {
              ws.send(JSON.stringify({ type: "signal", signal: { ice: e.candidate.toJSON() } }));
            }
          };

          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          ws.send(JSON.stringify({ type: "signal", signal: { sdp: pc.localDescription } }));
        }
      }

      if (msg.type === "peer_joined" && isHost) {
        // Peer joined, nothing extra needed
      }

      if (msg.type === "signal" && msg.signal) {
        if (!pcRef.current && !isHost) {
          // Peer: create answer
          const pc = new RTCPeerConnection({ iceServers });
          pcRef.current = pc;

          pc.ondatachannel = (event) => {
            const dc = event.channel;
            dcRef.current = dc;
            dc.onopen = () => setPeerState("connected");
            dc.onclose = () => setPeerState("disconnected");
            dc.onmessage = (e) => {
              try { onSyncMessage(JSON.parse(e.data)); } catch {}
            };
          };

          pc.onicecandidate = (e) => {
            if (e.candidate) {
              ws.send(JSON.stringify({ type: "signal", signal: { ice: e.candidate.toJSON() } }));
            }
          };
        }

        const pc = pcRef.current;
        if (!pc) return;

        if (msg.signal.sdp) {
          const desc = msg.signal.sdp;
          if (desc.type === "offer" && !isHost) {
            await pc.setRemoteDescription(new RTCSessionDescription(desc));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            ws.send(JSON.stringify({ type: "signal", signal: { sdp: pc.localDescription } }));
          } else if (desc.type === "answer" && isHost) {
            await pc.setRemoteDescription(new RTCSessionDescription(desc));
          }
        }

        if (msg.signal.ice) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(msg.signal.ice));
          } catch {}
        }
      }

      if (msg.type === "host_left" || msg.type === "peer_left") {
        setPeerState("disconnected");
      }
    };

    ws.onclose = () => setPeerState("disconnected");

    return () => {
      dcRef.current?.close();
      pcRef.current?.close();
      ws.close();
    };
  }, [roomCode, isHost, signalUrl, onSyncMessage]);

  return { peerState, sendSync };
}
