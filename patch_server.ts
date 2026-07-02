import fs from 'fs';
let content = fs.readFileSync('server.ts', 'utf8');

// Find the LEAVE_ROOM branch and add RECONNECT before it
const leaveRoomIndex = content.indexOf('else if (type === "LEAVE_ROOM")');
if (leaveRoomIndex !== -1) {
    const reconnectLogic = `
        else if (type === "RECONNECT") {
          const { roomId, clientId: oldClientId } = payload;
          const room = rooms.get(roomId);
          if (room) {
            if (room.p1 === oldClientId || room.p2 === oldClientId) {
              // Update client mapping
              clients.set(oldClientId, ws);
              // We don't delete the new clientId, just map the old one to the new ws
              
              if (room.state === "paused") {
                room.state = "playing";
                broadcastToRoom(room.id, "PHASE_CHANGED", { phase: "playing" });
                room.intervalId = setInterval(() => runGameTick(room!), 16);
              }
            }
          }
        }
    `;
    content = content.slice(0, leaveRoomIndex) + reconnectLogic + content.slice(leaveRoomIndex);
}

// Update the disconnect logic to not delete the room immediately, but set it to paused
const closeIndex = content.indexOf('rooms.delete(roomId);');
if (closeIndex !== -1) {
    // Instead of deleting, just set it to paused.
    // Wait, let's find the exact block.
}

fs.writeFileSync('server.ts', content);
