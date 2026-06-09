interface Room {
	host: WebSocket | null;
	peer: WebSocket | null;
}

const rooms = new Map<string, Room>();

function genCode(): string {
	const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
	let code = "";
	for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
	return code;
}

function broadcast(room: Room, msg: string, sender: WebSocket): void {
	const targets = [room.host, room.peer].filter((ws): ws is WebSocket => ws !== null && ws !== sender);
	for (const ws of targets) {
		try { ws.send(msg); } catch {}
	}
}

export default {
	async fetch(req: Request): Promise<Response> {
		const upgrade = req.headers.get("Upgrade");
		if (upgrade !== "websocket") {
			const url = new URL(req.url);
			if (url.pathname === "/health") return new Response("ok");
			if (url.pathname === "/create") {
				const code = genCode();
				rooms.set(code, { host: null, peer: null });
				return new Response(JSON.stringify({ code }), {
					headers: { "Content-Type": "application/json" },
				});
			}
			return new Response("Watchparty signal relay", { status: 200 });
		}

		const pair = new WebSocketPair();
		const [client, server] = Object.values(pair);

		server.accept();

		let roomCode = "";
		let role: "host" | "peer" | null = null;

		server.addEventListener("message", (event) => {
			try {
				const msg = JSON.parse(event.data as string);

				switch (msg.type) {
					case "join": {
						const code = (msg.code as string).toUpperCase();
						const existing = rooms.get(code);
						if (!existing) {
							server.send(JSON.stringify({ type: "error", msg: "Room not found" }));
							server.close(1011, "Room not found");
							return;
						}

						if (!existing.host) {
							existing.host = server;
							roomCode = code;
							role = "host";
							server.send(JSON.stringify({ type: "joined", role: "host", code }));
						} else if (!existing.peer) {
							existing.peer = server;
							roomCode = code;
							role = "peer";
							server.send(JSON.stringify({ type: "joined", role: "peer", code }));
							if (existing.host) {
								existing.host.send(JSON.stringify({ type: "peer_joined" }));
							}
						} else {
							server.send(JSON.stringify({ type: "error", msg: "Room full" }));
							server.close(1011, "Room full");
						}
						break;
					}

					case "signal": {
						const room = rooms.get(roomCode);
						if (room) broadcast(room, JSON.stringify(msg), server);
						break;
					}
				}
			} catch {}
		});

		server.addEventListener("close", () => {
			const room = rooms.get(roomCode);
			if (!room) return;
			if (role === "host") {
				room.host = null;
				if (room.peer) {
					try { room.peer.send(JSON.stringify({ type: "host_left" })); room.peer.close(); } catch {}
				}
				rooms.delete(roomCode);
			} else if (role === "peer") {
				room.peer = null;
				if (room.host) {
					try { room.host.send(JSON.stringify({ type: "peer_left" })); } catch {}
				}
			}
			if (!room.host && !room.peer) rooms.delete(roomCode);
		});

		return new Response(null, { status: 101, webSocket: client });
	},
} satisfies ExportedHandler;
