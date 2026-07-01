import express from "express";
import path from "path";
import { createServer as createHttpServer } from "http";
import { Server, Socket } from "socket.io";
import { createServer as createViteServer } from "vite";

// Define the game constants
const WIDTH = 800;
const HEIGHT = 450;
const PADDLE_HEIGHT = 80;
const PADDLE_WIDTH = 15;
const BALL_RADIUS = 8;
const INITIAL_SPEED = 5;
const MAX_SPEED = 12;
const WINNING_SCORE = 7;

interface ServerPaddle {
  y: number;
  score: number;
  id: string | null;
}

interface ServerBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
}

interface MatchRoom {
  id: string;
  isQuickMatch: boolean;
  p1: string; // Socket ID of Player 1 (Left)
  p2: string | null; // Socket ID of Player 2 (Right)
  ball: ServerBall;
  p1Paddle: ServerPaddle;
  p2Paddle: ServerPaddle;
  state: "waiting" | "playing" | "gameover";
  winner: "p1" | "p2" | null;
  intervalId: NodeJS.Timeout | null;
}

async function startServer() {
  const app = express();
  const httpServer = createHttpServer(app);
  const PORT = 3000;

  // Initialize Socket.io
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  // Store active rooms
  const rooms = new Map<string, MatchRoom>();
  // Matchmaking queue for Quick Matches
  let quickMatchQueue: string[] = [];

  // Helper: Reset Ball
  function resetBall(ball: ServerBall, direction: number) {
    ball.x = WIDTH / 2;
    ball.y = HEIGHT / 2;
    ball.speed = INITIAL_SPEED;
    
    // Serve ball in scoring direction with slightly random vertical velocity
    const angle = (Math.random() * 2 - 1) * (Math.PI / 6); // Max 30 degrees
    ball.vx = direction * ball.speed * Math.cos(angle);
    ball.vy = ball.speed * Math.sin(angle);
  }

  // Authoritative physics loop for a room
  function runGameTick(room: MatchRoom) {
    if (room.state !== "playing") return;

    const ball = room.ball;
    const p1 = room.p1Paddle;
    const p2 = room.p2Paddle;

    // Move Ball
    ball.x += ball.vx;
    ball.y += ball.vy;

    // Bounce off Top and Bottom Walls
    if (ball.y - BALL_RADIUS <= 0) {
      ball.y = BALL_RADIUS;
      ball.vy = -ball.vy;
    } else if (ball.y + BALL_RADIUS >= HEIGHT) {
      ball.y = HEIGHT - BALL_RADIUS;
      ball.vy = -ball.vy;
    }

    // Left Paddle Collision (x: 20 to 20 + PADDLE_WIDTH)
    const p1X = 20;
    if (
      ball.vx < 0 &&
      ball.x - BALL_RADIUS <= p1X + PADDLE_WIDTH &&
      ball.x + BALL_RADIUS >= p1X &&
      ball.y >= p1.y &&
      ball.y <= p1.y + PADDLE_HEIGHT
    ) {
      // Calculate bounce angle based on where it hit the paddle
      const relativeIntersectY = (p1.y + PADDLE_HEIGHT / 2) - ball.y;
      const normalizedIntersectY = relativeIntersectY / (PADDLE_HEIGHT / 2);
      const bounceAngle = normalizedIntersectY * (Math.PI / 3); // Max 60 degrees

      ball.speed = Math.min(ball.speed + 0.5, MAX_SPEED);
      ball.vx = ball.speed * Math.cos(bounceAngle);
      ball.vy = -ball.speed * Math.sin(bounceAngle);
      
      // Push ball out of paddle to avoid double collision
      ball.x = p1X + PADDLE_WIDTH + BALL_RADIUS;
    }

    // Right Paddle Collision (x: WIDTH - 20 - PADDLE_WIDTH to WIDTH - 20)
    const p2X = WIDTH - 20 - PADDLE_WIDTH;
    if (
      ball.vx > 0 &&
      ball.x + BALL_RADIUS >= p2X &&
      ball.x - BALL_RADIUS <= p2X + PADDLE_WIDTH &&
      ball.y >= p2.y &&
      ball.y <= p2.y + PADDLE_HEIGHT
    ) {
      // Calculate bounce angle
      const relativeIntersectY = (p2.y + PADDLE_HEIGHT / 2) - ball.y;
      const normalizedIntersectY = relativeIntersectY / (PADDLE_HEIGHT / 2);
      const bounceAngle = normalizedIntersectY * (Math.PI / 3); // Max 60 degrees

      ball.speed = Math.min(ball.speed + 0.5, MAX_SPEED);
      ball.vx = -ball.speed * Math.cos(bounceAngle);
      ball.vy = -ball.speed * Math.sin(bounceAngle);
      
      // Push ball out
      ball.x = p2X - BALL_RADIUS;
    }

    // Out of bounds - Point Scored
    if (ball.x - BALL_RADIUS < 0) {
      // Right Player (P2) scores
      p2.score++;
      if (p2.score >= WINNING_SCORE) {
        room.state = "gameover";
        room.winner = "p2";
        io.to(room.id).emit("game_over", { winner: "p2", score: { p1: p1.score, p2: p2.score } });
        if (room.intervalId) clearInterval(room.intervalId);
      } else {
        resetBall(ball, 1); // Serve towards Player 1
        io.to(room.id).emit("score_update", { p1: p1.score, p2: p2.score });
      }
    } else if (ball.x + BALL_RADIUS > WIDTH) {
      // Left Player (P1) scores
      p1.score++;
      if (p1.score >= WINNING_SCORE) {
        room.state = "gameover";
        room.winner = "p1";
        io.to(room.id).emit("game_over", { winner: "p1", score: { p1: p1.score, p2: p2.score } });
        if (room.intervalId) clearInterval(room.intervalId);
      } else {
        resetBall(ball, -1); // Serve towards Player 2
        io.to(room.id).emit("score_update", { p1: p1.score, p2: p2.score });
      }
    }

    // Broadcast positions
    io.to(room.id).emit("state_update", {
      ball: { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy },
      leftPaddleY: p1.y,
      rightPaddleY: p2.y,
    });
  }

  // Socket Connection handler
  io.on("connection", (socket: Socket) => {
    console.log(`Player connected: ${socket.id}`);

    // Handler: Join Queue
    socket.on("join_quick_match", () => {
      // Remove from any existing rooms/queues
      quickMatchQueue = quickMatchQueue.filter(id => id !== socket.id);
      
      if (quickMatchQueue.length > 0) {
        // Match found!
        const opponentId = quickMatchQueue.shift()!;
        const roomId = `room_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
        
        const room: MatchRoom = {
          id: roomId,
          isQuickMatch: true,
          p1: opponentId,
          p2: socket.id,
          ball: { x: WIDTH / 2, y: HEIGHT / 2, vx: 0, vy: 0, speed: INITIAL_SPEED },
          p1Paddle: { y: HEIGHT / 2 - PADDLE_HEIGHT / 2, score: 0, id: opponentId },
          p2Paddle: { y: HEIGHT / 2 - PADDLE_HEIGHT / 2, score: 0, id: socket.id },
          state: "playing",
          winner: null,
          intervalId: null
        };

        resetBall(room.ball, Math.random() > 0.5 ? 1 : -1);
        rooms.set(roomId, room);

        // Put both players in the room
        const oppSocket = io.sockets.sockets.get(opponentId);
        if (oppSocket) oppSocket.join(roomId);
        socket.join(roomId);

        // Tell clients game started
        io.to(roomId).emit("match_started", {
          roomId,
          role: "p2", // Socket joining now is right player
          opponent: opponentId,
          p1Score: 0,
          p2Score: 0,
        });

        if (oppSocket) {
          oppSocket.emit("match_started", {
            roomId,
            role: "p1", // Left player
            opponent: socket.id,
            p1Score: 0,
            p2Score: 0,
          });
        }

        // Start Server authoratitive tick loop (60 FPS / ~16ms)
        room.intervalId = setInterval(() => runGameTick(room), 16);
      } else {
        // Join queue
        quickMatchQueue.push(socket.id);
        socket.emit("waiting_for_match");
      }
    });

    // Handler: Create Custom Room
    socket.on("create_custom_room", () => {
      // Generate standard 4-digit numeric code
      let roomCode = "";
      do {
        roomCode = Math.floor(1000 + Math.random() * 9000).toString();
      } while (rooms.has(roomCode));

      const room: MatchRoom = {
        id: roomCode,
        isQuickMatch: false,
        p1: socket.id,
        p2: null,
        ball: { x: WIDTH / 2, y: HEIGHT / 2, vx: 0, vy: 0, speed: INITIAL_SPEED },
        p1Paddle: { y: HEIGHT / 2 - PADDLE_HEIGHT / 2, score: 0, id: socket.id },
        p2Paddle: { y: HEIGHT / 2 - PADDLE_HEIGHT / 2, score: 0, id: null },
        state: "waiting",
        winner: null,
        intervalId: null
      };

      rooms.set(roomCode, room);
      socket.join(roomCode);
      socket.emit("custom_room_created", { roomCode });
    });

    // Handler: Join Custom Room
    socket.on("join_custom_room", (roomCode: string) => {
      const room = rooms.get(roomCode);
      if (!room) {
        socket.emit("error_message", { message: "Room not found. Please verify the code." });
        return;
      }

      if (room.p2 !== null) {
        socket.emit("error_message", { message: "Room is already full." });
        return;
      }

      // Join room
      room.p2 = socket.id;
      room.p2Paddle.id = socket.id;
      room.state = "playing";
      socket.join(roomCode);

      resetBall(room.ball, Math.random() > 0.5 ? 1 : -1);

      // Start tick loop
      io.to(roomCode).emit("match_started", {
        roomId: roomCode,
        role: "p2",
        opponent: room.p1,
        p1Score: 0,
        p2Score: 0,
      });

      const oppSocket = io.sockets.sockets.get(room.p1);
      if (oppSocket) {
        oppSocket.emit("match_started", {
          roomId: roomCode,
          role: "p1",
          opponent: socket.id,
          p1Score: 0,
          p2Score: 0,
        });
      }

      room.intervalId = setInterval(() => runGameTick(room), 16);
    });

    // Handler: Paddle input
    socket.on("paddle_move", (data: { roomId: string; role: "p1" | "p2"; y: number }) => {
      const room = rooms.get(data.roomId);
      if (!room || room.state !== "playing") return;

      if (data.role === "p1" && socket.id === room.p1) {
        // Enforce boundary checks on the server
        room.p1Paddle.y = Math.max(0, Math.min(HEIGHT - PADDLE_HEIGHT, data.y));
      } else if (data.role === "p2" && socket.id === room.p2) {
        room.p2Paddle.y = Math.max(0, Math.min(HEIGHT - PADDLE_HEIGHT, data.y));
      }
    });

    // Handler: Disconnect
    socket.on("disconnect", () => {
      console.log(`Player disconnected: ${socket.id}`);
      quickMatchQueue = quickMatchQueue.filter(id => id !== socket.id);

      // Find any rooms involving this socket
      rooms.forEach((room, roomId) => {
        if (room.p1 === socket.id || room.p2 === socket.id) {
          if (room.intervalId) clearInterval(room.intervalId);
          
          const opponentId = room.p1 === socket.id ? room.p2 : room.p1;
          if (opponentId) {
            io.to(opponentId).emit("opponent_disconnected", {
              message: "Your opponent disconnected. You win by forfeit!"
            });
          }
          rooms.delete(roomId);
        }
      });
    });
  });

  // Serve Static assets or mount Vite dev server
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

  // Listen exclusively on port 3000
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start full-stack server:", err);
});
