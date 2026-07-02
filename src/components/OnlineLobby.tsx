import React, { useState, useEffect } from 'react';
import { Users, Globe, Key, AlertCircle, ArrowLeft, Loader2, ArrowRight } from 'lucide-react';
import { soundEngine } from '../utils/soundEngine';
import { multiplayer } from '../utils/multiplayer';

interface OnlineLobbyProps {
  onBack: () => void;
  onMatchFound?: (data: any) => void;
}

export default function OnlineLobby({
  onBack,
  onMatchFound
}: OnlineLobbyProps) {
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lobbyState, setLobbyState] = useState<'options' | 'searching' | 'waiting_custom' | 'joining_custom'>('options');
  const [createdRoomCode, setCreatedRoomCode] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);

  useEffect(() => {
    multiplayer.connect().then(() => {
      setIsConnected(true);
    }).catch(err => {
      setErrorMessage(err.message);
    });

    const handleQueued = () => {
      setLobbyState('searching');
    };

    const handleRoomCreated = (data: { roomId: string }) => {
      setCreatedRoomCode(data.roomId);
      setLobbyState('waiting_custom');
    };

    const handleMatchFound = (data: any) => {
      if (onMatchFound) onMatchFound(data);
    };

    const handleError = (data: { message: string }) => {
      setErrorMessage(data.message);
      setLobbyState('options');
    };

    const handlePeerDisconnected = (data: { graceMs: number }) => {
      setIsReconnecting(true);
    };

    multiplayer.on('QUEUED', handleQueued);
    multiplayer.on('ROOM_CREATED', handleRoomCreated);
    multiplayer.on('MATCH_FOUND', handleMatchFound);
    multiplayer.on('JOINED_ROOM', handleMatchFound);
    multiplayer.on('ERROR', handleError);
    multiplayer.on('PEER_DISCONNECTED', handlePeerDisconnected);

    return () => {
      multiplayer.off('QUEUED', handleQueued);
      multiplayer.off('ROOM_CREATED', handleRoomCreated);
      multiplayer.off('MATCH_FOUND', handleMatchFound);
      multiplayer.off('JOINED_ROOM', handleMatchFound);
      multiplayer.off('ERROR', handleError);
      multiplayer.off('PEER_DISCONNECTED', handlePeerDisconnected);
    };
  }, [onMatchFound]);

  const handleStartQuickMatch = () => {
    setErrorMessage(null);
    multiplayer.send('FIND_MATCH', { settings: { maxScore: 7, paddleSpeed: 6.5, ballSpeed: 5.5 } });
  };

  const handleCreateRoom = () => {
    setErrorMessage(null);
    multiplayer.send('CREATE_ROOM', { settings: { maxScore: 7, paddleSpeed: 6.5, ballSpeed: 5.5 } });
  };

  const handleJoinRoomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const cleanedCode = roomCodeInput.trim();
    if (!cleanedCode) {
      setErrorMessage('Please enter a valid room code.');
      return;
    }
    console.log('[OnlineLobby] Sending JOIN_ROOM:', cleanedCode);
    multiplayer.send('JOIN_ROOM', { roomId: cleanedCode });
  };

  // If connection is dropped or not ready
  if (!isConnected) {
    return (
      <div className="flex flex-col items-center justify-center p-8 bg-[#111113]/80 border border-white/5 rounded-sm max-w-md w-full mx-auto text-center shadow-2xl backdrop-blur-md">
        <Loader2 className="w-8 h-8 text-white animate-spin mb-4" />
        <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-white mb-2">Connecting to Game Server</h3>
        <p className="text-[10px] text-white/40 tracking-wider leading-relaxed">
          Establishing real-time WebSocket connection to coordinate synchronized physics tick-rates.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-[#111113]/85 border border-white/5 rounded-sm max-w-md w-full mx-auto shadow-2xl overflow-hidden relative backdrop-blur-md">
      <div className="p-6">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6 border-b border-white/5 pb-4">
          <button
            onClick={() => {
              soundEngine.playSwipe();
              onBack();
            }}
            onMouseEnter={() => soundEngine.playHover()}
            className="p-1.5 hover:bg-white/5 transition rounded-sm text-white/60 cursor-pointer"
            title="Go Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-white leading-none">Online Multiplayer</h2>
            <p className="text-[9px] text-white/30 uppercase tracking-[0.2em] font-semibold mt-1.5">
              Authoritative Matchmaker
            </p>
          </div>
        </div>

        {/* Errors Block */}
        {errorMessage && (
          <div className="flex items-start gap-2 bg-red-950/20 border border-red-500/30 text-red-400 rounded-sm p-3 mb-4 text-[11px] uppercase tracking-wider">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>{errorMessage}</p>
          </div>
        )}

        {/* 1. STATE: STANDARD OPTIONS */}
        {lobbyState === 'options' && (
          <div className="flex flex-col gap-4">
            {/* Quick Match Option */}
            <button
              onClick={() => {
                soundEngine.playStartMatch();
                handleStartQuickMatch();
              }}
              onMouseEnter={() => soundEngine.playHover()}
              className="flex items-center gap-4 text-left p-4 bg-white hover:bg-white/95 text-black rounded-sm transition font-bold group shadow-lg cursor-pointer"
            >
              <div className="p-2 bg-black/5 rounded-sm">
                <Globe className="w-5 h-5 text-black" />
              </div>
              <div className="flex-grow">
                <div className="text-xs uppercase tracking-[0.15em] font-bold">Find Quick Match</div>
                <div className="text-[10px] text-black/60 font-normal mt-0.5 leading-normal">
                  Queue up with other active online players.
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-black group-hover:translate-x-1 transition shrink-0" />
            </button>

            <div className="flex items-center justify-center my-1">
              <div className="w-full h-[1px] bg-white/5" />
              <span className="text-[9px] uppercase font-bold tracking-[0.2em] text-white/30 px-3 shrink-0">
                Or Host/Join Private
              </span>
              <div className="w-full h-[1px] bg-white/5" />
            </div>

            {/* Private Room Options */}
            <div className="grid grid-cols-1 gap-3">
              <button
                onClick={() => {
                  soundEngine.playSelect();
                  handleCreateRoom();
                }}
                onMouseEnter={() => soundEngine.playHover()}
                className="flex items-center gap-3 text-left p-3.5 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-sm transition text-white/80 cursor-pointer"
              >
                <div className="p-2 bg-white/5 rounded-sm text-white/60">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white uppercase tracking-wider">Create Private Lobby</div>
                  <div className="text-[10px] text-white/40 mt-0.5">
                    Generate an invite code for a friend.
                  </div>
                </div>
              </button>

              <form
                onSubmit={(e) => {
                  soundEngine.playStartMatch();
                  handleJoinRoomSubmit(e);
                }}
                className="flex items-center gap-2 p-2.5 bg-white/5 border border-white/10 rounded-sm"
              >
                <div className="p-2 bg-white/5 rounded-sm text-white/60">
                  <Key className="w-4 h-4" />
                </div>
                <div className="flex-grow min-w-0">
                  <input
                    type="text"
                    maxLength={4}
                    value={roomCodeInput}
                    onChange={(e) => setRoomCodeInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="Lobby Code (e.g. 5240)"
                    className="w-full bg-transparent text-white text-xs font-bold outline-none border-none placeholder-white/20 px-1 font-mono tracking-widest uppercase"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!roomCodeInput}
                  onMouseEnter={() => {
                    if (roomCodeInput) soundEngine.playHover();
                  }}
                  className="px-4 py-2 bg-white text-black hover:bg-white/90 disabled:opacity-30 disabled:hover:bg-white text-xs font-bold rounded-sm transition cursor-pointer"
                >
                  Join
                </button>
              </form>
            </div>
          </div>
        )}

        {/* 2. STATE: SEARCHING/QUEUEING */}
        {lobbyState === 'searching' && (
          <div className="flex flex-col items-center justify-center py-6 text-center">
            <div className="relative mb-5 flex items-center justify-center">
              <div className="absolute inset-0 w-16 h-16 bg-white/10 rounded-full animate-ping" />
              <div className="p-4 bg-white/5 border border-white/10 text-white rounded-full relative z-10">
                <Globe className="w-6 h-6 animate-spin-slow" />
              </div>
            </div>

            <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-white mb-1">Searching for Opponents...</h3>
            <p className="text-[10px] text-white/40 tracking-wider mb-6 max-w-xs leading-relaxed">
              Matching on optimal server latency. Game starts automatically as soon as an opponent enters.
            </p>

            <button
              onClick={() => {
                soundEngine.playSwipe();
                onBack();
              }}
              onMouseEnter={() => soundEngine.playHover()}
              className="px-6 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 font-bold text-[10px] uppercase tracking-widest rounded-sm transition cursor-pointer"
            >
              Cancel Queue
            </button>
          </div>
        )}

        {/* 3. STATE: HOST WAITING */}
        {lobbyState === 'waiting_custom' && (
          <div className="flex flex-col items-center justify-center py-6 text-center">
            <div className="bg-white/5 px-6 py-4 rounded-sm border border-white/10 mb-5 w-full">
              <span className="text-[9px] text-white/40 font-bold uppercase tracking-[0.25em] block mb-2">
                Lobby Invite Code
              </span>
              <span className="text-3xl font-mono font-extrabold text-white tracking-[0.3em] block pl-3">
                {createdRoomCode}
              </span>
            </div>

            <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-white mb-1">Room Host Online</h3>
            <p className="text-[10px] text-white/40 tracking-wider mb-6 max-w-xs leading-relaxed">
              Share this 4-digit code. Match starts instantly when they submit.
            </p>

            <button
              onClick={() => {
                soundEngine.playSwipe();
                onBack();
              }}
              onMouseEnter={() => soundEngine.playHover()}
              className="px-6 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 font-bold text-[10px] uppercase tracking-widest rounded-sm transition cursor-pointer"
            >
              Close Room
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
