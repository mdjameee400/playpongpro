import express from "express";
import path from "path";
import { WebSocketServer, WebSocket } from "ws";
import { createServer as createViteServer } from "vite";
import http from "http";

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.get("/health", (req, res) => {
  res.json({ status: "ok", uptime: process.uptime() });
});

async function startServer() {
  const httpServer = http.createServer(app);

  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  // Game types
  type MatchRoom = {
    id: string;
    isQuickMatch: boolean;
    hostId: string;
    guestId: string | null;
    p1: string | null;
    p2: string | null;
    ball: { x: number; y: number; vx: number; vy: number; speed: number };
    p1Paddle: { y: number; score: number; id: string | null };
    p2Paddle: { y: number; score: number; id: string | null };
    state: "waiting" | "ready" | "playing" | "gameover" | "paused";
    p1Ready: boolean;
    p2Ready: boolean;
    winner: "p1" | "p2" | null;
    intervalId: NodeJS.Timeout | null;
  };

  const rooms = new Map<string, MatchRoom>();
  const clients = new Map<string, WebSocket>();
  let quickMatchQueue: string[] = [];
  const clientRoomMap = new Map<string, string>();

  const WIDTH = 800;
  const HEIGHT = 450;
  const PADDLE_HEIGHT = 80;
  const PADDLE_WIDTH = 15;
  const BALL_RADIUS = 8;
  const INITIAL_SPEED = 5.5;
  const MAX_SPEED = 14;
  const WINNING_SCORE = 7;

  function generateId() {
    return Math.random().toString(36).substr(2, 8);
  }

  function resetBall(ball: MatchRoom["ball"], direction: number) {
    ball.x = WIDTH / 2;
    ball.y = HEIGHT / 2;
    ball.speed = INITIAL_SPEED;
    const angle = (Math.random() * 2 - 1) * (Math.PI / 6);
    ball.vx = direction * ball.speed * Math.cos(angle);
    ball.vy = ball.speed * Math.sin(angle);
  }

  function broadcastToRoom(roomId: string, type: string, payload: any) {
    const room = rooms.get(roomId);
    if (!room) return;
    const msg = JSON.stringify({ type, payload });
    if (room.hostId && clients.has(room.hostId)) clients.get(room.hostId)!.send(msg);
    if (room.guestId && clients.has(room.guestId)) clients.get(room.guestId)!.send(msg);
  }

  function broadcastRoomUpdate(room: MatchRoom) {
    broadcastToRoom(room.id, "ROOM_UPDATE", {
      roomId: room.id,
      hostId: room.hostId,
      guestId: room.guestId,
      p1: room.p1,
      p2: room.p2,
      p1Ready: room.p1Ready,
      p2Ready: room.p2Ready,
      state: room.state
    });
  }

  function runGameTick(room: MatchRoom) {
    if (room.state !== "playing") return;

    const ball = room.ball;
    const p1 = room.p1Paddle;
    const p2 = room.p2Paddle;

    ball.x += ball.vx;
    ball.y += ball.vy;

    if (ball.y - BALL_RADIUS <= 0) {
      ball.y = BALL_RADIUS;
      ball.vy = -ball.vy;
    } else if (ball.y + BALL_RADIUS >= HEIGHT) {
      ball.y = HEIGHT - BALL_RADIUS;
      ball.vy = -ball.vy;
    }

    const p1X = 20;
    if (
      ball.vx < 0 &&
      ball.x - BALL_RADIUS <= p1X + PADDLE_WIDTH &&
      ball.x + BALL_RADIUS >= p1X &&
      ball.y >= p1.y &&
      ball.y <= p1.y + PADDLE_HEIGHT
    ) {
      const relativeIntersectY = (p1.y + PADDLE_HEIGHT / 2) - ball.y;
      const normalizedIntersectY = relativeIntersectY / (PADDLE_HEIGHT / 2);
      const bounceAngle = normalizedIntersectY * (Math.PI / 3);
      ball.speed = Math.min(ball.speed + 0.5, MAX_SPEED);
      ball.vx = ball.speed * Math.cos(bounceAngle);
      ball.vy = -ball.speed * Math.sin(bounceAngle);
      ball.x = p1X + PADDLE_WIDTH + BALL_RADIUS;
    }

    const p2X = WIDTH - 20 - PADDLE_WIDTH;
    if (
      ball.vx > 0 &&
      ball.x + BALL_RADIUS >= p2X &&
      ball.x - BALL_RADIUS <= p2X + PADDLE_WIDTH &&
      ball.y >= p2.y &&
      ball.y <= p2.y + PADDLE_HEIGHT
    ) {
      const relativeIntersectY = (p2.y + PADDLE_HEIGHT / 2) - ball.y;
      const normalizedIntersectY = relativeIntersectY / (PADDLE_HEIGHT / 2);
      const bounceAngle = normalizedIntersectY * (Math.PI / 3);
      ball.speed = Math.min(ball.speed + 0.5, MAX_SPEED);
      ball.vx = -ball.speed * Math.cos(bounceAngle);
      ball.vy = -ball.speed * Math.sin(bounceAngle);
      ball.x = p2X - BALL_RADIUS;
    }

    if (ball.x - BALL_RADIUS < 0) {
      p2.score++;
      if (p2.score >= WINNING_SCORE) {
        room.state = "gameover";
        room.winner = "p2";
        broadcastToRoom(room.id, "PHASE_CHANGED", { phase: "gameover", winner: "p2" });
        if (room.intervalId) clearInterval(room.intervalId);
      } else {
        resetBall(ball, 1);
      }
    } else if (ball.x + BALL_RADIUS > WIDTH) {
      p1.score++;
      if (p1.score >= WINNING_SCORE) {
        room.state = "gameover";
        room.winner = "p1";
        broadcastToRoom(room.id, "PHASE_CHANGED", { phase: "gameover", winner: "p1" });
        if (room.intervalId) clearInterval(room.intervalId);
      } else {
        resetBall(ball, -1);
      }
    }

    broadcastToRoom(room.id, "GAME_STATE", {
      ball: { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy },
      leftPaddleY: p1.y,
      rightPaddleY: p2.y,
      p1Score: p1.score,
      p2Score: p2.score,
      state: room.state,
      winner: room.winner,
      serverTime: Date.now()
    });
  }

  wss.on("connection", (ws) => {
    const clientId = generateId();
    clients.set(clientId, ws);
    console.log(`Player connected: ${clientId}`);

    ws.send(JSON.stringify({ type: "WELCOME", payload: { id: clientId } }));

    ws.on("message", (message) => {
      try {
        const { type, payload } = JSON.parse(message.toString());

        if (type === "FIND_MATCH") {
          quickMatchQueue = quickMatchQueue.filter(id => id !== clientId);
          
          if (quickMatchQueue.length > 0) {
            const opponentId = quickMatchQueue.shift()!;
            const roomId = `room_${Date.now()}_${generateId()}`;
            
            const room: MatchRoom = {
              id: roomId,
              isQuickMatch: true,
              hostId: opponentId,
              guestId: clientId,
              p1: null,
              p2: null,
              ball: { x: WIDTH / 2, y: HEIGHT / 2, vx: 0, vy: 0, speed: INITIAL_SPEED },
              p1Paddle: { y: HEIGHT / 2 - PADDLE_HEIGHT / 2, score: 0, id: null },
              p2Paddle: { y: HEIGHT / 2 - PADDLE_HEIGHT / 2, score: 0, id: null },
              state: "ready",
              p1Ready: false,
              p2Ready: false,
              winner: null,
              intervalId: null
            };
            
            rooms.set(roomId, room);
            clientRoomMap.set(opponentId, roomId);
            clientRoomMap.set(clientId, roomId);

            clients.get(opponentId)?.send(JSON.stringify({ type: "MATCH_FOUND", payload: { roomId, role: null } }));
            ws.send(JSON.stringify({ type: "MATCH_FOUND", payload: { roomId, role: null } }));

            broadcastRoomUpdate(room);
          } else {
            quickMatchQueue.push(clientId);
            ws.send(JSON.stringify({ type: "QUEUED" }));
          }
        }
        else if (type === "CREATE_ROOM") {
          let roomId = "";
          do {
            roomId = Math.floor(1000 + Math.random() * 9000).toString();
          } while (rooms.has(roomId));
          const room: MatchRoom = {
            id: roomId,
            isQuickMatch: false,
            hostId: clientId,
            guestId: null,
            p1: null,
            p2: null,
            ball: { x: WIDTH / 2, y: HEIGHT / 2, vx: 0, vy: 0, speed: INITIAL_SPEED },
            p1Paddle: { y: HEIGHT / 2 - PADDLE_HEIGHT / 2, score: 0, id: null },
            p2Paddle: { y: HEIGHT / 2 - PADDLE_HEIGHT / 2, score: 0, id: null },
            state: "waiting",
            p1Ready: false,
            p2Ready: false,
            winner: null,
            intervalId: null
          };
          rooms.set(roomId, room);
          clientRoomMap.set(clientId, roomId);
          console.log(`Room created: ${roomId} by ${clientId}`);
          ws.send(JSON.stringify({ type: "ROOM_CREATED", payload: { roomId } }));
          
          broadcastRoomUpdate(room);
        }
        else if (type === "JOIN_ROOM") {
          console.log(`Join request: ${payload.roomId} from ${clientId}`);
          const room = rooms.get(payload.roomId);
          if (!room) {
            console.log(`Room not found: ${payload.roomId}`);
            ws.send(JSON.stringify({ type: "ERROR", payload: { message: "Room not found" } }));
            return;
          }
          if (room.guestId !== null) {
            console.log(`Room full: ${payload.roomId}`);
            ws.send(JSON.stringify({ type: "ERROR", payload: { message: "Room full" } }));
            return;
          }
          room.guestId = clientId;
          room.state = "ready";
          clientRoomMap.set(clientId, room.id);
          console.log(`Joined room: ${room.id} by ${clientId}. Awaiting side selection.`);
          
          ws.send(JSON.stringify({ type: "JOINED_ROOM", payload: { roomId: room.id, role: null } }));
          clients.get(room.hostId)?.send(JSON.stringify({ type: "MATCH_FOUND", payload: { roomId: room.id, role: null } }));
          
          broadcastRoomUpdate(room);
        }
        else if (type === "GET_ROOM_UPDATE") {
          const rId = clientRoomMap.get(clientId);
          if (rId) {
            const room = rooms.get(rId);
            if (room) {
              ws.send(JSON.stringify({
                type: "ROOM_UPDATE",
                payload: {
                  roomId: room.id,
                  hostId: room.hostId,
                  guestId: room.guestId,
                  p1: room.p1,
                  p2: room.p2,
                  p1Ready: room.p1Ready,
                  p2Ready: room.p2Ready,
                  state: room.state
                }
              }));
            }
          }
        }
        else if (type === "SELECT_SIDE") {
          const rId = clientRoomMap.get(clientId);
          if (rId) {
            const room = rooms.get(rId);
            if (room) {
              const selectedSide = payload.side; // 'left' or 'right'
              if (selectedSide === 'left') {
                if (room.p1 === null) {
                  room.p1 = clientId;
                  room.p1Paddle.id = clientId;
                  if (room.p2 === clientId) {
                    room.p2 = null;
                    room.p2Paddle.id = null;
                    room.p2Ready = false;
                  }
                  console.log(`[SELECT_SIDE] Client ${clientId} selected Left side`);
                } else if (room.p1 !== clientId) {
                  ws.send(JSON.stringify({ type: "ERROR", payload: { message: "Left side is already taken!" } }));
                }
              } else if (selectedSide === 'right') {
                if (room.p2 === null) {
                  room.p2 = clientId;
                  room.p2Paddle.id = clientId;
                  if (room.p1 === clientId) {
                    room.p1 = null;
                    room.p1Paddle.id = null;
                    room.p1Ready = false;
                  }
                  console.log(`[SELECT_SIDE] Client ${clientId} selected Right side`);
                } else if (room.p2 !== clientId) {
                  ws.send(JSON.stringify({ type: "ERROR", payload: { message: "Right side is already taken!" } }));
                }
              }

              broadcastRoomUpdate(room);
            }
          }
        }
        else if (type === "READY") {
          let foundRoom: MatchRoom | undefined;
          const rId = clientRoomMap.get(clientId);
          if (rId) {
            foundRoom = rooms.get(rId);
            if (foundRoom) {
              if (foundRoom.p1 === clientId) {
                foundRoom.p1Ready = true;
              } else if (foundRoom.p2 === clientId) {
                foundRoom.p2Ready = true;
              } else {
                ws.send(JSON.stringify({ type: "ERROR", payload: { message: "Please select a side before getting ready!" } }));
                return;
              }
              
              broadcastRoomUpdate(foundRoom);

              if (foundRoom.p1 && foundRoom.p2 && foundRoom.p1Ready && foundRoom.p2Ready && foundRoom.state === "ready") {
                console.log(`Starting room ${foundRoom.id}`);
                foundRoom.state = "playing";
                
                if (foundRoom.intervalId) clearInterval(foundRoom.intervalId);
                
                resetBall(foundRoom.ball, Math.random() > 0.5 ? 1 : -1);
                
                broadcastToRoom(foundRoom.id, "PHASE_CHANGED", { phase: "playing" });
                foundRoom.intervalId = setInterval(() => runGameTick(foundRoom!), 16);
              }
            }
          }
        }
        else if (type === "PADDLE_MOVE") {
          const rId = clientRoomMap.get(clientId);
          if (rId) {
            const room = rooms.get(rId);
            if (room) {
              if (room.p1 === clientId) {
                room.p1Paddle.y = Math.max(0, Math.min(HEIGHT - PADDLE_HEIGHT, payload.y));
              } else if (room.p2 === clientId) {
                room.p2Paddle.y = Math.max(0, Math.min(HEIGHT - PADDLE_HEIGHT, payload.y));
              }
            }
          }
        }
        
        else if (type === "RECONNECT") {
          const { roomId, clientId: oldClientId } = payload;
          const room = rooms.get(roomId);
          if (room) {
            if (room.hostId === oldClientId || room.guestId === oldClientId) {
              // Update client mapping
              clients.set(oldClientId, ws);
              clientRoomMap.set(clientId, roomId);
              clientRoomMap.set(oldClientId, roomId);
              
              if (room.state === "paused") {
                room.state = "playing";
                broadcastToRoom(room.id, "PHASE_CHANGED", { phase: "playing" });
                room.intervalId = setInterval(() => runGameTick(room!), 16);
              }
            }
          }
        }
    
        else if (type === "CHAT") {
          const rId = clientRoomMap.get(clientId);
          if (rId) {
            broadcastToRoom(rId, "CHAT", payload);
          }
        }
        else if (type === "PING") {
          ws.send(JSON.stringify({ type: "PONG", payload: { t: payload?.t || Date.now() } }));
        }
        else if (type === "LEAVE_ROOM") {
          const rId = clientRoomMap.get(clientId);
          if (rId) {
            const room = rooms.get(rId);
            if (room) {
              if (room.intervalId) clearInterval(room.intervalId);
              const oppId = room.hostId === clientId ? room.guestId : room.hostId;
              if (oppId) {
                clients.get(oppId)?.send(JSON.stringify({ type: "PHASE_CHANGED", payload: { phase: "paused", winner: null } }));
                clientRoomMap.delete(oppId);
              }
              clientRoomMap.delete(clientId);
              rooms.delete(rId);
            }
          }
        }
      } catch (err) {
        console.error("Message parse error", err);
      }
    });

    ws.on("close", () => {
      console.log(`Player disconnected: ${clientId}`);
      clients.delete(clientId);
      quickMatchQueue = quickMatchQueue.filter(id => id !== clientId);

      const rId = clientRoomMap.get(clientId);
      if (rId) {
        const room = rooms.get(rId);
        if (room) {
          if (room.intervalId) {
            clearInterval(room.intervalId);
            room.intervalId = null;
          }
          const opponentId = room.hostId === clientId ? room.guestId : room.hostId;
          if (opponentId) {
             clients.get(opponentId)?.send(JSON.stringify({ type: "PEER_DISCONNECTED", payload: { graceMs: 5000 } }));
             clients.get(opponentId)?.send(JSON.stringify({ type: "PHASE_CHANGED", payload: { phase: "paused" } }));
          }
          room.state = "paused";
          
          // Clean up room after 15 seconds if reconnect is not established
          setTimeout(() => {
            const currentRoom = rooms.get(rId);
            if (currentRoom && currentRoom.state === "paused") {
              if (currentRoom.hostId) clientRoomMap.delete(currentRoom.hostId);
              if (currentRoom.guestId) clientRoomMap.delete(currentRoom.guestId);
              if (currentRoom.intervalId) clearInterval(currentRoom.intervalId);
              rooms.delete(rId);
              console.log(`Cleaned up stale paused room: ${rId}`);
            }
          }, 15000);
        }
      }
    });
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch(console.error);
