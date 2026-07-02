import fs from 'fs';
let content = fs.readFileSync('server.ts', 'utf8');

content = content.replace(
    '          if (opponentId) {\n             clients.get(opponentId)?.send(JSON.stringify({ type: "PEER_DISCONNECTED", payload: { graceMs: 5000 } }));\n             clients.get(opponentId)?.send(JSON.stringify({ type: "PHASE_CHANGED", payload: { phase: "paused" } }));\n          }\n          rooms.delete(roomId);',
    '          if (opponentId) {\n             clients.get(opponentId)?.send(JSON.stringify({ type: "PEER_DISCONNECTED", payload: { graceMs: 5000 } }));\n             clients.get(opponentId)?.send(JSON.stringify({ type: "PHASE_CHANGED", payload: { phase: "paused" } }));\n          }\n          room.state = "paused";\n          // rooms.delete(roomId);'
);

fs.writeFileSync('server.ts', content);
