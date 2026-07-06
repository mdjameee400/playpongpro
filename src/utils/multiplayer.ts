import { Role, Side, RoomPhase, GameStateSnapshot, Ball, Paddle, RoomSettings } from '../types';

export type MessageType =
  | 'JOIN_ROOM'
  | 'CREATE_ROOM'
  | 'FIND_MATCH'
  | 'LEAVE_ROOM'
  | 'READY'
  | 'GAME_STATE'
  | 'PADDLE_MOVE'
  | 'CHAT'
  | 'PING'
  | 'WELCOME'
  | 'PEER_JOINED'
  | 'PEER_LEFT'
  | 'JOINED_ROOM'
  | 'ROOM_CREATED'
  | 'MATCH_FOUND'
  | 'PHASE_CHANGED'
  | 'PONG'
  | 'ERROR'
  | 'QUEUED'
  | 'PEER_DISCONNECTED'
  | 'RECONNECT'
  | 'SELECT_SIDE'
  | 'GET_ROOM_UPDATE'
  | 'ROOM_UPDATE';

export interface MultiplayerEvent {
  type: MessageType;
  payload?: any;
}

type EventHandler = (payload: any) => void;

class MultiplayerClient {
  private socket: WebSocket | null = null;
  private clientId: string | null = null;
  private roomId: string | null = null;
  private handlers: Map<string, Set<EventHandler>> = new Map();
  private connectionPromise: Promise<void> | null = null;
  private resolveConnection: (() => void) | null = null;
  private rejectConnection: ((err: Error) => void) | null = null;

  public connect(customUrl?: string): Promise<void> {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = (import.meta as any).env.VITE_BACKEND_URL || window.location.host;
    const url = customUrl || `${protocol}//${host}/ws`;
    
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }

    if (this.connectionPromise) {
      return this.connectionPromise;
    }

    this.connectionPromise = new Promise((resolve, reject) => {
      this.resolveConnection = resolve;
      this.rejectConnection = reject;

      try {
        this.socket = new WebSocket(url);
      } catch (err) {
        this.connectionPromise = null;
        reject(err as Error);
        return;
      }

      this.socket.onopen = () => {
        console.log('[Multiplayer] WebSocket opened');
      };

      this.socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as MultiplayerEvent;
          
          if (data.type === 'WELCOME') {
            if (this.clientId && localStorage.getItem('clientId') === this.clientId) {
               // Keep the old one, we will use it for reconnecting
            } else {
               this.clientId = data.payload.id;
               localStorage.setItem('clientId', this.clientId!);
            }
            if (this.resolveConnection) {
              this.resolveConnection();
              this.resolveConnection = null;
              this.rejectConnection = null;
            }
          }

          if (data.type === 'JOINED_ROOM' || data.type === 'ROOM_CREATED' || data.type === 'MATCH_FOUND') {
            this.roomId = data.payload.roomId;
            if (this.roomId) {
              localStorage.setItem('roomId', this.roomId);
            }
          }

          this.emit(data.type, data.payload);
        } catch (e) {
          console.error('[Multiplayer] Failed to parse message', e);
        }
      };

      this.socket.onclose = () => {
        console.log('[Multiplayer] WebSocket closed');
        this.socket = null;
        this.connectionPromise = null;
        
        if (this.rejectConnection) {
          this.rejectConnection(new Error('WebSocket closed before WELCOME'));
          this.resolveConnection = null;
          this.rejectConnection = null;
        }

        // Handle reconnect if we have a clientId and roomId
        if (this.clientId && this.roomId) {
          setTimeout(() => {
            console.log('[Multiplayer] Attempting reconnect...');
            this.connect(url).then(() => {
              this.send('RECONNECT', { roomId: this.roomId, clientId: this.clientId });
            }).catch(console.error);
          }, 2000); // 2 second backoff
        }
      };

      this.socket.onerror = (error) => {
        console.error('[Multiplayer] WebSocket error', error);
      };
    });

    return this.connectionPromise;
  }

  public disconnect() {
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.connectionPromise = null;
    this.clientId = null;
    this.roomId = null;
  }

  public send(type: MessageType, payload?: any) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({ type, payload }));
    } else {
      console.warn(`[Multiplayer] Cannot send message ${type}, socket not open`);
    }
  }

  public on(type: MessageType, handler: EventHandler) {
    if (!this.handlers.has(type)) {
      this.handlers.set(type, new Set());
    }
    this.handlers.get(type)!.add(handler);
  }

  public off(type: MessageType, handler: EventHandler) {
    const set = this.handlers.get(type);
    if (set) {
      set.delete(handler);
    }
  }

  private emit(type: string, payload: any) {
    const set = this.handlers.get(type);
    if (set) {
      set.forEach((handler) => handler(payload));
    }
  }

  public getClientId() {
    return this.clientId;
  }
  
  public getRoomId() {
    return this.roomId;
  }
}

export const multiplayer = new MultiplayerClient();
