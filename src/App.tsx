import { useState } from "react";
import Landing from "./components/Landing";
import CreateRoom from "./components/CreateRoom";
import JoinRoom from "./components/JoinRoom";
import PartyRoom from "./components/PartyRoom";

type View = "landing" | "create" | "join" | "party";

export default function App() {
  const [view, setView] = useState<View>("landing");
  const [roomCode, setRoomCode] = useState("");
  const [isHost, setIsHost] = useState(false);

  const handleCreate = (code: string) => {
    setRoomCode(code);
    setIsHost(true);
    setView("party");
  };

  const handleJoin = (code: string) => {
    setRoomCode(code);
    setIsHost(false);
    setView("party");
  };

  return (
    <div className="app">
      {view === "landing" && <Landing onCreate={() => setView("create")} onJoin={() => setView("join")} />}
      {view === "create" && <CreateRoom onRoomCreated={handleCreate} onBack={() => setView("landing")} />}
      {view === "join" && <JoinRoom onJoined={handleJoin} onBack={() => setView("landing")} />}
      {view === "party" && (
        <PartyRoom roomCode={roomCode} isHost={isHost} onLeave={() => setView("landing")} />
      )}
    </div>
  );
}
