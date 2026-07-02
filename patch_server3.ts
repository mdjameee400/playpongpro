import fs from 'fs';
let content = fs.readFileSync('server.ts', 'utf8');

// 1. Add serverTime to GAME_STATE
content = content.replace(
    'winner: room.winner\n    });',
    'winner: room.winner,\n      serverTime: Date.now()\n    });'
);

// 2. Fix 4-digit room code generation for CREATE_ROOM
content = content.replace(
    'const roomId = generateId();',
    'let roomId = "";\n          do {\n            roomId = Math.floor(1000 + Math.random() * 9000).toString();\n          } while (rooms.has(roomId));'
);

// 3. Add CHAT and PING handling
const leaveRoomIndex = content.indexOf('else if (type === "LEAVE_ROOM")');
if (leaveRoomIndex !== -1) {
    const additionalLogic = `
        else if (type === "CHAT") {
          for (const room of rooms.values()) {
            if (room.p1 === clientId || room.p2 === clientId) {
              broadcastToRoom(room.id, "CHAT", payload);
              break;
            }
          }
        }
        else if (type === "PING") {
          ws.send(JSON.stringify({ type: "PONG", payload: { t: payload?.t || Date.now() } }));
        }
    `;
    content = content.slice(0, leaveRoomIndex) + additionalLogic + content.slice(leaveRoomIndex);
}

fs.writeFileSync('server.ts', content);
