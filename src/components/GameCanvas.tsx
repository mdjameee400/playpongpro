import React, { useEffect, useRef, useState } from 'react';
import { GameTheme, AIDifficulty, GameMode, Ball, Paddle, GameStateSnapshot, RoomPhase } from '../types';
import { multiplayer } from '../utils/multiplayer';
import { Award, RotateCcw, Volume2, VolumeX, Pause, Play, Home, Activity, Wifi, WifiOff } from 'lucide-react';
import { getTeamFlag } from './CupTournament';

interface GameCanvasProps {
  key?: React.Key;
  mode: GameMode;
  theme: GameTheme;
  difficulty: AIDifficulty;
  roomId: string | null;
  role: 'p1' | 'p2' | null;
  p1ScoreOnline: number;
  p2ScoreOnline: number;
  isOnlineGameOver: boolean;
  onlineWinner: 'p1' | 'p2' | null;
  onLeaveGame: () => void;
  onGameFinished?: (winner: 'p1' | 'p2', scoreP1: number, scoreP2: number) => void;
  targetScore?: number;
  totalRounds?: number;
  userTeam?: string;
  opponentTeam?: string;
  controlType?: 'keyboard' | 'mouse';
}

// Fixed dimensions for physics calculation
const VIRTUAL_WIDTH = 800;
const VIRTUAL_HEIGHT = 450;

const PADDLE_HEIGHT = 80;
const PADDLE_WIDTH = 15;
const BALL_RADIUS = 8;
const INITIAL_BALL_SPEED = 5.5;
const MAX_BALL_SPEED = 14;
const PADDLE_SPEED = 9.5;
const WINNING_SCORE = 7;

export default function GameCanvas({
  mode,
  theme,
  difficulty,
  roomId,
  role,
  p1ScoreOnline,
  p2ScoreOnline,
  isOnlineGameOver,
  onlineWinner,
  onLeaveGame,
  onGameFinished,
  targetScore = 7,
  totalRounds = 1,
  userTeam = 'USA',
  opponentTeam = 'GER',
  controlType = 'keyboard'
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Sound effects enabled/disabled
  const [muted, setMuted] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);

  // Local state for single player / local 2P
  const [gameState, setGameState] = useState<'playing' | 'paused' | 'gameover'>('playing');
  const [roomPhase, setRoomPhase] = useState<RoomPhase | null>(null);
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const [winner, setWinner] = useState<'p1' | 'p2' | null>(null);

  // Dynamic role assignment & full room details for online side-selection
  const [localRole, setLocalRole] = useState<'p1' | 'p2' | null>(role);
  const [onlineRoomState, setOnlineRoomState] = useState<{
    p1: string | null;
    p2: string | null;
    p1Ready: boolean;
    p2Ready: boolean;
    state: string;
  } | null>(null);

  useEffect(() => {
    setLocalRole(role);
  }, [role]);

  // Rounds state
  const [roundsWon, setRoundsWon] = useState({ p1: 0, p2: 0 });
  const [currentRoundNum, setCurrentRoundNum] = useState(1);
  const [roundBanner, setRoundBanner] = useState<string | null>(null);

  // Latency & Connection Telemetry States
  const [latency, setLatency] = useState<number | null>(null);
  const [latencyHistory, setLatencyHistory] = useState<number[]>([]);
  const [packetLoss, setPacketLoss] = useState<number>(0);
  const [jitter, setJitter] = useState<number>(0);

  // References to keep track of current physics state without trigger re-renders
  const ballRef = useRef<Ball>({ x: VIRTUAL_WIDTH / 2, y: VIRTUAL_HEIGHT / 2, vx: INITIAL_BALL_SPEED, vy: 2, radius: BALL_RADIUS });
  const leftPaddleRef = useRef<Paddle>({ y: VIRTUAL_HEIGHT / 2 - PADDLE_HEIGHT / 2, height: PADDLE_HEIGHT, width: PADDLE_WIDTH, score: 0 });
  const rightPaddleRef = useRef<Paddle>({ y: VIRTUAL_HEIGHT / 2 - PADDLE_HEIGHT / 2, height: PADDLE_HEIGHT, width: PADDLE_WIDTH, score: 0 });
  const ballTrailRef = useRef<{ x: number; y: number }[]>([]);
  const ballSpeedRef = useRef<number>(INITIAL_BALL_SPEED);

  // Control inputs mapping
  const keysPressedRef = useRef<Set<string>>(new Set());
  const touchLeftYRef = useRef<number | null>(null);
  const touchRightYRef = useRef<number | null>(null);

  // Particle effects on hit
  const particlesRef = useRef<{ x: number; y: number; vx: number; vy: number; color: string; size: number; alpha: number; decay: number }[]>([]);

  // Sound generator
  const playSound = (type: 'bounce' | 'score' | 'paddle' | 'win') => {
    if (muted) return;
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'bounce') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(150, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.15);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
      } else if (type === 'paddle') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(320, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(450, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.1);
        osc.start();
        osc.stop(ctx.currentTime + 0.1);
      } else if (type === 'score') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(180, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(360, ctx.currentTime + 0.4);
        gain.gain.setValueAtTime(0.25, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.4);
        osc.start();
        osc.stop(ctx.currentTime + 0.4);
      } else if (type === 'win') {
        // High pitched victory fanfare
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        osc.frequency.setValueAtTime(554, ctx.currentTime + 0.1);
        osc.frequency.setValueAtTime(659, ctx.currentTime + 0.2);
        osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.5);
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.55);
        osc.start();
        osc.stop(ctx.currentTime + 0.55);
      }
    } catch (e) {
      console.warn("Web Audio API failed or blocked", e);
    }
  };

  // Setup sound on interaction
  useEffect(() => {
    const handleInteraction = () => {
      if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
        audioContextRef.current.resume();
      }
    };
    window.addEventListener('click', handleInteraction);
    window.addEventListener('touchstart', handleInteraction);
    return () => {
      window.removeEventListener('click', handleInteraction);
      window.removeEventListener('touchstart', handleInteraction);
    };
  }, []);

  // Initialize and Reset Ball position
  const resetLocalBall = (dirX: number) => {
    ballRef.current.x = VIRTUAL_WIDTH / 2;
    ballRef.current.y = VIRTUAL_HEIGHT / 2;
    ballSpeedRef.current = INITIAL_BALL_SPEED;

    // Slight random angle (max 30 degrees)
    const angle = (Math.random() * 2 - 1) * (Math.PI / 6);
    ballRef.current.vx = dirX * ballSpeedRef.current * Math.cos(angle);
    ballRef.current.vy = ballSpeedRef.current * Math.sin(angle);
    ballTrailRef.current = [];
  };

  // Spawn visual collision particles
  const spawnParticles = (x: number, y: number, color: string) => {
    for (let i = 0; i < 12; i++) {
      particlesRef.current.push({
        x,
        y,
        vx: (Math.random() * 2 - 1) * 3,
        vy: (Math.random() * 2 - 1) * 3,
        color,
        size: Math.random() * 3 + 2,
        alpha: 1.0,
        decay: Math.random() * 0.05 + 0.02,
      });
    }
  };

  // Keyboard controls listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      keysPressedRef.current.add(e.key.toLowerCase());
      
      // Stop page scrolling for arrow keys
      if (['arrowup', 'arrowdown', ' '].includes(e.key.toLowerCase())) {
        e.preventDefault();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.key.toLowerCase());
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Sync Score for Online game
  useEffect(() => {
    if (mode === 'online') {
      setScores({ p1: p1ScoreOnline, p2: p2ScoreOnline });
      if (isOnlineGameOver && onlineWinner) {
        setWinner(onlineWinner);
        setGameState('gameover');
        playSound('win');
      }
    }
  }, [p1ScoreOnline, p2ScoreOnline, isOnlineGameOver, onlineWinner, mode]);

  // Main game loop (Local / VS AI)
  useEffect(() => {
    if (mode === 'online') return; // Server manages physics loop in Online mode

    let animationId: number;
    let lastTime = performance.now();

    const updatePhysics = (dt: number) => {
      if (gameState !== 'playing') return;

      const ball = ballRef.current;
      const leftPaddle = leftPaddleRef.current;
      const rightPaddle = rightPaddleRef.current;

      // --- Paddle Movement Inputs ---
      // Left Paddle Keyboard
      if (keysPressedRef.current.has('w')) {
        leftPaddle.y = Math.max(0, leftPaddle.y - PADDLE_SPEED);
      }
      if (keysPressedRef.current.has('s')) {
        leftPaddle.y = Math.min(VIRTUAL_HEIGHT - PADDLE_HEIGHT, leftPaddle.y + PADDLE_SPEED);
      }

      // Left Paddle Touch/Slide
      if (touchLeftYRef.current !== null) {
        leftPaddle.y = Math.max(0, Math.min(VIRTUAL_HEIGHT - PADDLE_HEIGHT, touchLeftYRef.current - PADDLE_HEIGHT / 2));
      }

      // Right Paddle Controls (Local 2P vs AI)
      if (mode === 'local') {
        if (keysPressedRef.current.has('arrowup')) {
          rightPaddle.y = Math.max(0, rightPaddle.y - PADDLE_SPEED);
        }
        if (keysPressedRef.current.has('arrowdown')) {
          rightPaddle.y = Math.min(VIRTUAL_HEIGHT - PADDLE_HEIGHT, rightPaddle.y + PADDLE_SPEED);
        }
        if (touchRightYRef.current !== null) {
          rightPaddle.y = Math.max(0, Math.min(VIRTUAL_HEIGHT - PADDLE_HEIGHT, touchRightYRef.current - PADDLE_HEIGHT / 2));
        }
      } else {
        // --- Human-like AI tracking logic ---
        const targetY = ball.y - PADDLE_HEIGHT / 2;
        const diff = targetY - rightPaddle.y;

        // Settings based on difficulty level
        let aiSpeed = 4.0;
        let predictionErrorMargin = 15;
        let responseZone = VIRTUAL_WIDTH * 0.6; // Only react when ball is past this X-coordinate (adds human delay)

        if (difficulty === 'easy') {
          aiSpeed = 3.0;
          predictionErrorMargin = 40;
          responseZone = VIRTUAL_WIDTH * 0.45;
        } else if (difficulty === 'medium') {
          aiSpeed = 5.2;
          predictionErrorMargin = 20;
          responseZone = VIRTUAL_WIDTH * 0.35;
        } else if (difficulty === 'hard') {
          aiSpeed = 8.5;
          predictionErrorMargin = 5;
          responseZone = 0; // Tracks from anywhere
        }

        // Apply visual delays: AI only moves if ball is moving towards it, or inside its response zone
        if (ball.vx > 0 || ball.x > responseZone) {
          // AI adds random drift to paddle target to simulate human imprecision
          const activeDiff = diff + (Math.sin(performance.now() / 300) * predictionErrorMargin);
          if (Math.abs(activeDiff) > 8) {
            rightPaddle.y += Math.max(-aiSpeed, Math.min(aiSpeed, activeDiff * 0.15));
            rightPaddle.y = Math.max(0, Math.min(VIRTUAL_HEIGHT - PADDLE_HEIGHT, rightPaddle.y));
          }
        }
      }

      // --- Ball Movement & Trails ---
      ball.x += ball.vx;
      ball.y += ball.vy;

      // Add to ball trail for neon effects
      ballTrailRef.current.push({ x: ball.x, y: ball.y });
      if (ballTrailRef.current.length > 8) {
        ballTrailRef.current.shift();
      }

      // Top/Bottom Wall Bounces
      if (ball.y - BALL_RADIUS <= 0) {
        ball.y = BALL_RADIUS;
        ball.vy = -ball.vy;
        playSound('bounce');
        spawnParticles(ball.x, ball.y, theme === 'neon' ? '#39ff14' : theme === 'cyberpunk' ? '#ffd700' : '#ffffff');
      } else if (ball.y + BALL_RADIUS >= VIRTUAL_HEIGHT) {
        ball.y = VIRTUAL_HEIGHT - BALL_RADIUS;
        ball.vy = -ball.vy;
        playSound('bounce');
        spawnParticles(ball.x, ball.y, theme === 'neon' ? '#39ff14' : theme === 'cyberpunk' ? '#ffd700' : '#ffffff');
      }

      // Left Paddle Collision
      const p1X = 25;
      if (
        ball.vx < 0 &&
        ball.x - BALL_RADIUS <= p1X + PADDLE_WIDTH &&
        ball.x + BALL_RADIUS >= p1X &&
        ball.y >= leftPaddle.y &&
        ball.y <= leftPaddle.y + PADDLE_HEIGHT
      ) {
        // Advanced bounce angle relative to intersection center
        const relativeIntersectY = (leftPaddle.y + PADDLE_HEIGHT / 2) - ball.y;
        const normalizedIntersectY = relativeIntersectY / (PADDLE_HEIGHT / 2);
        const bounceAngle = normalizedIntersectY * (Math.PI / 3.2); // max ~56 deg deflection

        ballSpeedRef.current = Math.min(ballSpeedRef.current + 0.6, MAX_BALL_SPEED);
        ball.vx = ballSpeedRef.current * Math.cos(bounceAngle);
        ball.vy = -ballSpeedRef.current * Math.sin(bounceAngle);
        ball.x = p1X + PADDLE_WIDTH + BALL_RADIUS; // resolve overlap

        playSound('paddle');
        spawnParticles(ball.x, ball.y, theme === 'soccer' ? '#22c55e' : theme === 'neon' ? '#00e5ff' : '#f97316');
      }

      // Right Paddle Collision
      const p2X = VIRTUAL_WIDTH - 25 - PADDLE_WIDTH;
      if (
        ball.vx > 0 &&
        ball.x + BALL_RADIUS >= p2X &&
        ball.x - BALL_RADIUS <= p2X + PADDLE_WIDTH &&
        ball.y >= rightPaddle.y &&
        ball.y <= rightPaddle.y + PADDLE_HEIGHT
      ) {
        const relativeIntersectY = (rightPaddle.y + PADDLE_HEIGHT / 2) - ball.y;
        const normalizedIntersectY = relativeIntersectY / (PADDLE_HEIGHT / 2);
        const bounceAngle = normalizedIntersectY * (Math.PI / 3.2);

        ballSpeedRef.current = Math.min(ballSpeedRef.current + 0.6, MAX_BALL_SPEED);
        ball.vx = -ballSpeedRef.current * Math.cos(bounceAngle);
        ball.vy = -ballSpeedRef.current * Math.sin(bounceAngle);
        ball.x = p2X - BALL_RADIUS; // resolve overlap

        playSound('paddle');
        spawnParticles(ball.x, ball.y, theme === 'soccer' ? '#22c55e' : theme === 'neon' ? '#ff007f' : '#d946ef');
      }

      // Goal Bounds Check (Point Scored)
      if (ball.x - BALL_RADIUS < 0) {
        // Player 2 scores
        const nextScoreP2 = scores.p2 + 1;
        setScores(prev => ({ ...prev, p2: nextScoreP2 }));
        playSound('score');

        if (nextScoreP2 >= targetScore) {
          const roundsNeeded = Math.ceil(totalRounds / 2);
          const nextRoundsWonP2 = roundsWon.p2 + 1;
          setRoundsWon(prev => ({ ...prev, p2: nextRoundsWonP2 }));

          if (nextRoundsWonP2 >= roundsNeeded) {
            setWinner('p2');
            setGameState('gameover');
            playSound('win');
          } else {
            setRoundBanner(`Round ${currentRoundNum} won by ${opponentTeam}!`);
            setCurrentRoundNum(prev => prev + 1);
            setScores({ p1: 0, p2: 0 });
            resetLocalBall(1); // Serve towards Player 1
            setTimeout(() => setRoundBanner(null), 2500);
          }
        } else {
          resetLocalBall(1); // Serve towards Player 1
        }
      } else if (ball.x + BALL_RADIUS > VIRTUAL_WIDTH) {
        // Player 1 scores
        const nextScoreP1 = scores.p1 + 1;
        setScores(prev => ({ ...prev, p1: nextScoreP1 }));
        playSound('score');

        if (nextScoreP1 >= targetScore) {
          const roundsNeeded = Math.ceil(totalRounds / 2);
          const nextRoundsWonP1 = roundsWon.p1 + 1;
          setRoundsWon(prev => ({ ...prev, p1: nextRoundsWonP1 }));

          if (nextRoundsWonP1 >= roundsNeeded) {
            setWinner('p1');
            setGameState('gameover');
            playSound('win');
          } else {
            setRoundBanner(`Round ${currentRoundNum} won by ${userTeam}!`);
            setCurrentRoundNum(prev => prev + 1);
            setScores({ p1: 0, p2: 0 });
            resetLocalBall(-1); // Serve towards Player 2
            setTimeout(() => setRoundBanner(null), 2500);
          }
        } else {
          resetLocalBall(-1); // Serve towards Player 2
        }
      }
    };

    const gameLoop = (timestamp: number) => {
      const dt = timestamp - lastTime;
      lastTime = timestamp;

      updatePhysics(dt);
      animationId = requestAnimationFrame(gameLoop);
    };

    animationId = requestAnimationFrame(gameLoop);
    return () => cancelAnimationFrame(animationId);
  }, [gameState, scores, mode, theme, difficulty]);

  // Online Socket Packet Receiver
  useEffect(() => {
    if (mode !== 'online' || !roomId) return;

    const handleGameState = (data: GameStateSnapshot) => {
      // Sync authoritative positions with interpolation
      const lerp = (a: number, b: number, n: number) => (1 - n) * a + n * b;
      
      const dx = data.ball.x - ballRef.current.x;
      const dy = data.ball.y - ballRef.current.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      
      if (dist > 100) {
        ballRef.current.x = data.ball.x;
        ballRef.current.y = data.ball.y;
      } else {
        ballRef.current.x = lerp(ballRef.current.x, data.ball.x, 0.35);
        ballRef.current.y = lerp(ballRef.current.y, data.ball.y, 0.35);
      }
      ballRef.current.vx = data.ball.vx;
      ballRef.current.vy = data.ball.vy;
      
      // Local paddle authority with server reconciliation (prevents self-paddles snapping back/glitching)
      if (localRole === 'p1') {
        const diffY = Math.abs(leftPaddleRef.current.y - data.leftPaddleY);
        if (diffY > 25) {
          leftPaddleRef.current.y = data.leftPaddleY;
        }
        rightPaddleRef.current.y = lerp(rightPaddleRef.current.y, data.rightPaddleY, 0.25);
      } else if (localRole === 'p2') {
        const diffY = Math.abs(rightPaddleRef.current.y - data.rightPaddleY);
        if (diffY > 25) {
          rightPaddleRef.current.y = data.rightPaddleY;
        }
        leftPaddleRef.current.y = lerp(leftPaddleRef.current.y, data.leftPaddleY, 0.25);
      } else {
        leftPaddleRef.current.y = lerp(leftPaddleRef.current.y, data.leftPaddleY, 0.25);
        rightPaddleRef.current.y = lerp(rightPaddleRef.current.y, data.rightPaddleY, 0.25);
      }
      
      // Score update
      if (scores.p1 !== data.p1Score || scores.p2 !== data.p2Score) {
        playSound('score');
        setScores({ p1: data.p1Score, p2: data.p2Score });
      }
    };

    const handlePhaseChanged = (data: { phase: RoomPhase; winner?: 'p1' | 'p2' }) => {
      setRoomPhase(data.phase);
      if (data.phase === 'gameover' && data.winner) {
        playSound('win');
        setWinner(data.winner);
        setGameState('gameover');
      } else if (data.phase === 'paused') {
        setGameState('paused');
      } else if (data.phase === 'playing') {
        setGameState('playing');
      }
    };

    const handleRoomUpdate = (data: any) => {
      setOnlineRoomState(data);
      setRoomPhase(data.state === 'waiting' ? 'lobby' : data.state);
      
      const myId = multiplayer.getClientId();
      if (data.p1 === myId) {
        setLocalRole('p1');
      } else if (data.p2 === myId) {
        setLocalRole('p2');
      } else {
        setLocalRole(null);
      }
    };

    multiplayer.on('GAME_STATE', handleGameState);
    multiplayer.on('PHASE_CHANGED', handlePhaseChanged);
    multiplayer.on('ROOM_UPDATE', handleRoomUpdate);

    // Fetch initial room configuration immediately to populate roles and state
    multiplayer.send('GET_ROOM_UPDATE', {});

    // Initial server serve direction setup
    resetLocalBall(1);

    return () => {
      multiplayer.off('GAME_STATE', handleGameState);
      multiplayer.off('PHASE_CHANGED', handlePhaseChanged);
      multiplayer.off('ROOM_UPDATE', handleRoomUpdate);
    };
  }, [mode, roomId, scores.p1, scores.p2, gameState, localRole]);

  // Latency & Connection Telemetry Monitoring
  useEffect(() => {
    if (mode !== 'online' || !roomId) {
      setLatency(null);
      setLatencyHistory([]);
      setPacketLoss(0);
      setJitter(0);
      return;
    }

    const activePings = new Map<number, number>(); // timestamp -> sent timestamp
    const rollingAttempts: boolean[] = []; // true = success, false = lost

    const handlePong = (payload: { t: number }) => {
      if (activePings.has(payload.t)) {
        activePings.delete(payload.t);
        const now = Date.now();
        const rtt = now - payload.t;

        // Record successful response
        setLatency(rtt);
        setLatencyHistory(prev => {
          const updated = [...prev, rtt].slice(-15);
          
          // Calculate jitter (average deviation)
          if (updated.length > 1) {
            let diffSum = 0;
            for (let i = 1; i < updated.length; i++) {
              diffSum += Math.abs(updated[i] - updated[i - 1]);
            }
            setJitter(Math.round(diffSum / (updated.length - 1)));
          } else {
            setJitter(0);
          }
          
          return updated;
        });

        // Add success to rolling history
        rollingAttempts.push(true);
        if (rollingAttempts.length > 15) rollingAttempts.shift();

        // Calculate packet loss percentage
        const lostCount = rollingAttempts.filter(x => !x).length;
        setPacketLoss(Math.round((lostCount / rollingAttempts.length) * 100));
      }
    };

    multiplayer.on('PONG', handlePong);

    const intervalId = setInterval(() => {
      const now = Date.now();

      // Check if any previous pings in the active map have timed out (> 2000ms)
      for (const [sentTime, _] of activePings.entries()) {
        if (now - sentTime > 2000) {
          activePings.delete(sentTime);
          
          // Add failure to rolling history
          rollingAttempts.push(false);
          if (rollingAttempts.length > 15) rollingAttempts.shift();
          
          // Calculate packet loss percentage
          const lostCount = rollingAttempts.filter(x => !x).length;
          setPacketLoss(Math.round((lostCount / rollingAttempts.length) * 100));
        }
      }

      // Send new ping request
      activePings.set(now, now);
      multiplayer.send('PING', { t: now });
    }, 1500); // 1.5s interval for lightweight heartbeat checking

    return () => {
      clearInterval(intervalId);
      multiplayer.off('PONG', handlePong);
    };
  }, [mode, roomId]);

  // Handle local keys and emit paddle moves online
  useEffect(() => {
    if (mode !== 'online' || !roomId || !localRole) return;

    const interval = setInterval(() => {
      const leftPaddle = leftPaddleRef.current;
      const rightPaddle = rightPaddleRef.current;
      let targetY = localRole === 'p1' ? leftPaddle.y : rightPaddle.y;

      // Listen for local keyboard inputs depending on player's online seat
      if (keysPressedRef.current.has('w') || keysPressedRef.current.has('arrowup')) {
        targetY = Math.max(0, targetY - PADDLE_SPEED * 1.2);
      }
      if (keysPressedRef.current.has('s') || keysPressedRef.current.has('arrowdown')) {
        targetY = Math.min(VIRTUAL_HEIGHT - PADDLE_HEIGHT, targetY + PADDLE_SPEED * 1.2);
      }

      // Support swipe touches as well
      const touchY = localRole === 'p1' ? touchLeftYRef.current : touchRightYRef.current;
      if (touchY !== null) {
        targetY = Math.max(0, Math.min(VIRTUAL_HEIGHT - PADDLE_HEIGHT, touchY - PADDLE_HEIGHT / 2));
      }

      // Instantly update local client side paddle position for buttery smooth zero-latency movement
      if (localRole === 'p1') {
        leftPaddle.y = targetY;
      } else if (localRole === 'p2') {
        rightPaddle.y = targetY;
      }

      // Send to server
      multiplayer.send('PADDLE_MOVE', { y: targetY });
    }, 16); // 60hz input capture

    return () => clearInterval(interval);
  }, [mode, roomId, localRole]);

  // Main Canvas Painter (Theme engine, visual particle updater, grid layout)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;

    const render = () => {
      // Clear with responsive bounding
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // Client-side prediction for online mode
      if (mode === 'online' && roomPhase === 'playing') {
        const ball = ballRef.current;
        ball.x += ball.vx;
        ball.y += ball.vy;

        // Bounce ball top/bottom walls locally to prevent visual jitter
        if (ball.y - BALL_RADIUS <= 0) {
          ball.y = BALL_RADIUS;
          ball.vy = -ball.vy;
        } else if (ball.y + BALL_RADIUS >= VIRTUAL_HEIGHT) {
          ball.y = VIRTUAL_HEIGHT - BALL_RADIUS;
          ball.vy = -ball.vy;
        }

        // Add to trail locally for extra butter smoothness
        ballTrailRef.current.push({ x: ball.x, y: ball.y });
        if (ballTrailRef.current.length > 8) {
          ballTrailRef.current.shift();
        }
      }
      
      // Setup relative sizing multipliers (800x450 coordinate mapping)
      const scaleX = canvas.width / VIRTUAL_WIDTH;
      const scaleY = canvas.height / VIRTUAL_HEIGHT;

      // 1. --- BACKGROUND & ARENA RENDER ---
      if (theme === 'soccer') {
        // Deep Minimal Pine/Moss Soccer Pitch
        ctx.fillStyle = '#0F1511';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Draw horizontal soccer field stripes
        ctx.fillStyle = '#0b0f0c';
        const stripeHeight = canvas.height / 8;
        for (let i = 0; i < 8; i += 2) {
          ctx.fillRect(0, i * stripeHeight, canvas.width, stripeHeight);
        }

        // Thin elegant field lines
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.lineWidth = 1.5;

        // Outer boundary rectangle
        ctx.strokeRect(10 * scaleX, 10 * scaleY, (VIRTUAL_WIDTH - 20) * scaleX, (VIRTUAL_HEIGHT - 20) * scaleY);

        // Half-way line
        ctx.beginPath();
        ctx.moveTo((VIRTUAL_WIDTH / 2) * scaleX, 10 * scaleY);
        ctx.lineTo((VIRTUAL_WIDTH / 2) * scaleX, (VIRTUAL_HEIGHT - 10) * scaleY);
        ctx.stroke();

        // Center Circle
        ctx.beginPath();
        ctx.arc((VIRTUAL_WIDTH / 2) * scaleX, (VIRTUAL_HEIGHT / 2) * scaleY, 65 * scaleX, 0, Math.PI * 2);
        ctx.stroke();

        // Center spot
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.beginPath();
        ctx.arc((VIRTUAL_WIDTH / 2) * scaleX, (VIRTUAL_HEIGHT / 2) * scaleY, 4 * scaleX, 0, Math.PI * 2);
        ctx.fill();

        // Goalpost arcs
        ctx.strokeRect(10 * scaleX, (VIRTUAL_HEIGHT / 2 - 90) * scaleY, 50 * scaleX, 180 * scaleY);
        ctx.strokeRect((VIRTUAL_WIDTH - 60) * scaleX, (VIRTUAL_HEIGHT / 2 - 90) * scaleY, 50 * scaleX, 180 * scaleY);

      } else if (theme === 'neon') {
        // Flat Obsidian Void
        ctx.fillStyle = '#040406';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Grid lines for perspective
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.04)'; // Cyan grid lines
        ctx.lineWidth = 1;
        const gridStep = 45 * scaleY;
        for (let x = 0; x < canvas.width; x += gridStep * 2) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, canvas.height);
          ctx.stroke();
        }
        for (let y = 0; y < canvas.height; y += gridStep) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(canvas.width, y);
          ctx.stroke();
        }

        // Center division line
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.25)'; // Glowing cyan split
        ctx.lineWidth = 2;
        ctx.setLineDash([8 * scaleY, 8 * scaleY]);
        ctx.beginPath();
        ctx.moveTo((VIRTUAL_WIDTH / 2) * scaleX, 0);
        ctx.lineTo((VIRTUAL_WIDTH / 2) * scaleX, canvas.height);
        ctx.stroke();
        ctx.setLineDash([]);

      } else if (theme === 'pro') {
        // Soccer Field Green
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // White border
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.strokeRect(10 * scaleX, 10 * scaleY, (VIRTUAL_WIDTH - 20) * scaleX, (VIRTUAL_HEIGHT - 20) * scaleY);

        // Center line & circle
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo((VIRTUAL_WIDTH / 2) * scaleX, 10 * scaleY);
        ctx.lineTo((VIRTUAL_WIDTH / 2) * scaleX, (VIRTUAL_HEIGHT - 10) * scaleY);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc((VIRTUAL_WIDTH / 2) * scaleX, (VIRTUAL_HEIGHT / 2) * scaleY, 50 * scaleY, 0, Math.PI * 2);
        ctx.stroke();

        // White goals
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        // Left goal
        ctx.strokeRect(10 * scaleX, (VIRTUAL_HEIGHT / 2 - 60) * scaleY, 15 * scaleX, 120 * scaleY);
        // Right goal
        ctx.strokeRect((VIRTUAL_WIDTH - 25) * scaleX, (VIRTUAL_HEIGHT / 2 - 60) * scaleY, 15 * scaleX, 120 * scaleY);

      } else {
        // Cyberpunk Grid Background
        ctx.fillStyle = '#080410';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Draw Cyberpunk Grid lines (electric pink/magenta)
        ctx.strokeStyle = 'rgba(236, 72, 153, 0.05)';
        ctx.lineWidth = 1;
        const gridSz = 40 * scaleX;
        for (let x = 0; x < canvas.width; x += gridSz) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, canvas.height);
          ctx.stroke();
        }
        for (let y = 0; y < canvas.height; y += gridSz) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(canvas.width, y);
          ctx.stroke();
        }

        // Glowing neon orange division line
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.2)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo((VIRTUAL_WIDTH / 2) * scaleX, 0);
        ctx.lineTo((VIRTUAL_WIDTH / 2) * scaleX, canvas.height);
        ctx.stroke();

        // Corner tech decals
        ctx.strokeStyle = 'rgba(236, 72, 153, 0.4)';
        ctx.lineWidth = 2;
        const dSize = 12 * scaleX;
        // Top-Left corner decal
        ctx.beginPath();
        ctx.moveTo(15 * scaleX, (15 + dSize) * scaleY);
        ctx.lineTo(15 * scaleX, 15 * scaleY);
        ctx.lineTo((15 + dSize) * scaleX, 15 * scaleY);
        ctx.stroke();
        // Top-Right
        ctx.beginPath();
        ctx.moveTo((VIRTUAL_WIDTH - 15 - dSize) * scaleX, 15 * scaleY);
        ctx.lineTo((VIRTUAL_WIDTH - 15) * scaleX, 15 * scaleY);
        ctx.lineTo((VIRTUAL_WIDTH - 15) * scaleX, (15 + dSize) * scaleY);
        ctx.stroke();
        // Bottom-Left
        ctx.beginPath();
        ctx.moveTo(15 * scaleX, (VIRTUAL_HEIGHT - 15 - dSize) * scaleY);
        ctx.lineTo(15 * scaleX, (VIRTUAL_HEIGHT - 15) * scaleY);
        ctx.lineTo((15 + dSize) * scaleX, (VIRTUAL_HEIGHT - 15) * scaleY);
        ctx.stroke();
        // Bottom-Right
        ctx.beginPath();
        ctx.moveTo((VIRTUAL_WIDTH - 15 - dSize) * scaleX, (VIRTUAL_HEIGHT - 15) * scaleY);
        ctx.lineTo((VIRTUAL_WIDTH - 15) * scaleX, (VIRTUAL_HEIGHT - 15) * scaleY);
        ctx.lineTo((VIRTUAL_WIDTH - 15) * scaleX, (VIRTUAL_HEIGHT - 15 - dSize) * scaleY);
        ctx.stroke();
      }

      // 2. --- DRAW BALL TRAIL ---
      ballTrailRef.current.forEach((pos, idx) => {
        const trailAlpha = (idx / ballTrailRef.current.length) * 0.22;
        if (theme === 'soccer') {
          ctx.fillStyle = `rgba(255, 255, 255, ${trailAlpha})`;
        } else if (theme === 'neon') {
          ctx.fillStyle = `rgba(6, 182, 212, ${trailAlpha})`; // neon cyan trail
        } else {
          ctx.fillStyle = idx % 2 === 0 ? `rgba(236, 72, 153, ${trailAlpha})` : `rgba(249, 115, 22, ${trailAlpha})`; // pink/orange ghost trail
        }
        ctx.beginPath();
        ctx.arc(pos.x * scaleX, pos.y * scaleY, BALL_RADIUS * scaleX, 0, Math.PI * 2);
        ctx.fill();
      });

      // 3. --- DRAW BALL ---
      const ball = ballRef.current;
      ctx.save();
      if (theme === 'soccer') {
        // Draw beautiful realistic retro leather soccer ball
        // White base circle
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ball.x * scaleX, ball.y * scaleY, BALL_RADIUS * scaleX, 0, Math.PI * 2);
        ctx.fill();

        // Draw classic black leather soccer shapes
        ctx.fillStyle = '#111827';
        const r = BALL_RADIUS * scaleX;
        const bx = ball.x * scaleX;
        const by = ball.y * scaleY;
        
        // Center small pentagon
        ctx.beginPath();
        ctx.arc(bx, by, r * 0.35, 0, Math.PI * 2);
        ctx.fill();

        // Pentagonal lines to edge
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 1.2 * scaleX;
        for (let angle = 0; angle < Math.PI * 2; angle += (Math.PI * 2) / 5) {
          const startX = bx + Math.cos(angle) * (r * 0.35);
          const startY = by + Math.sin(angle) * (r * 0.35);
          const endX = bx + Math.cos(angle) * r;
          const endY = by + Math.sin(angle) * r;
          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.lineTo(endX, endY);
          ctx.stroke();
        }
      } else if (theme === 'neon') {
        // Glowing Neon Gold-Yellow Arcade sphere
        ctx.fillStyle = '#ffff00';
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#ffff00';
        ctx.beginPath();
        ctx.arc(ball.x * scaleX, ball.y * scaleY, BALL_RADIUS * scaleX, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Glowing Pink Cyber core with digital target crosshair
        ctx.fillStyle = '#ec4899';
        ctx.shadowBlur = 12;
        ctx.shadowColor = '#ec4899';
        ctx.beginPath();
        ctx.arc(ball.x * scaleX, ball.y * scaleY, BALL_RADIUS * scaleX, 0, Math.PI * 2);
        ctx.fill();

        // Outer tech ring overlay
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.7)'; // Cyan outer target ring
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(ball.x * scaleX, ball.y * scaleY, BALL_RADIUS * 1.6 * scaleX, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // 4. --- DRAW PADDLES ---
      const leftPaddle = leftPaddleRef.current;
      const rightPaddle = rightPaddleRef.current;

      ctx.save();
      if (theme === 'soccer') {
        // Left Paddle: Red Soccer Team Goal Post
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(25 * scaleX, leftPaddle.y * scaleY, PADDLE_WIDTH * scaleX, PADDLE_HEIGHT * scaleY);
        ctx.fillStyle = '#ffffff';
        for (let i = 4; i < PADDLE_HEIGHT; i += 16) {
          ctx.fillRect(25 * scaleX, (leftPaddle.y + i) * scaleY, PADDLE_WIDTH * scaleX, 3 * scaleY);
        }

        // Right Paddle: Blue Soccer Team Goal Post
        ctx.fillStyle = '#3b82f6';
        ctx.fillRect((VIRTUAL_WIDTH - 25 - PADDLE_WIDTH) * scaleX, rightPaddle.y * scaleY, PADDLE_WIDTH * scaleX, PADDLE_HEIGHT * scaleY);
        ctx.fillStyle = '#ffffff';
        for (let i = 4; i < PADDLE_HEIGHT; i += 16) {
          ctx.fillRect((VIRTUAL_WIDTH - 25 - PADDLE_WIDTH) * scaleX, (rightPaddle.y + i) * scaleY, PADDLE_WIDTH * scaleX, 3 * scaleY);
        }

      } else if (theme === 'neon') {
        // Left Paddle: Neon Hot Pink Laser
        ctx.fillStyle = '#ff007f';
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#ff007f';
        ctx.fillRect(25 * scaleX, leftPaddle.y * scaleY, PADDLE_WIDTH * scaleX, PADDLE_HEIGHT * scaleY);

        // Right Paddle: Neon Cyan Laser
        ctx.fillStyle = '#00f0ff';
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#00f0ff';
        ctx.fillRect((VIRTUAL_WIDTH - 25 - PADDLE_WIDTH) * scaleX, rightPaddle.y * scaleY, PADDLE_WIDTH * scaleX, PADDLE_HEIGHT * scaleY);

      } else if (theme === 'pro') {
        // Left Paddle: Pro White
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(25 * scaleX, leftPaddle.y * scaleY, PADDLE_WIDTH * scaleX, PADDLE_HEIGHT * scaleY);

        // Right Paddle: Pro White
        ctx.fillStyle = '#ffffff';
        ctx.fillRect((VIRTUAL_WIDTH - 25 - PADDLE_WIDTH) * scaleX, rightPaddle.y * scaleY, PADDLE_WIDTH * scaleX, PADDLE_HEIGHT * scaleY);
      } else {
        // Cyberpunk Segmented Paddles
        // Left Paddle: Cyber segmented orange
        ctx.fillStyle = '#f97316';
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#f97316';
        const segCount = 4;
        const segHeight = PADDLE_HEIGHT / segCount;
        for (let i = 0; i < segCount; i++) {
          ctx.fillRect(
            25 * scaleX, 
            (leftPaddle.y + i * segHeight + 2) * scaleY, 
            PADDLE_WIDTH * scaleX, 
            (segHeight - 4) * scaleY
          );
        }

        // Right Paddle: Cyber segmented pink/violet
        ctx.fillStyle = '#d946ef';
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#d946ef';
        for (let i = 0; i < segCount; i++) {
          ctx.fillRect(
            (VIRTUAL_WIDTH - 25 - PADDLE_WIDTH) * scaleX, 
            (rightPaddle.y + i * segHeight + 2) * scaleY, 
            PADDLE_WIDTH * scaleX, 
            (segHeight - 4) * scaleY
          );
        }
      }
      ctx.restore();

      // 5. --- UPDATE & DRAW PARTICLES ---
      particlesRef.current.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x * scaleX, p.y * scaleY, p.size * scaleX, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      ctx.globalAlpha = 1.0;

      // Filter out dead particles
      particlesRef.current = particlesRef.current.filter(p => p.alpha > 0);

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [theme, mode, gameState, roomPhase]);

  // Handle Resize beautifully on viewport frame update
  useEffect(() => {
    const handleResize = () => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;

      const containerWidth = container.clientWidth;
      const containerHeight = container.clientHeight;

      // Keep 16:9 Aspect Ratio
      let targetWidth = containerWidth;
      let targetHeight = (containerWidth * 9) / 16;

      if (targetHeight > containerHeight) {
        targetHeight = containerHeight;
        targetWidth = (containerHeight * 16) / 9;
      }

      canvas.width = targetWidth;
      canvas.height = targetHeight;
    };

    handleResize();
    const observer = new ResizeObserver(handleResize);
    if (containerRef.current) observer.observe(containerRef.current);

    return () => observer.disconnect();
  }, []);

  // Touch handlers
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleY = VIRTUAL_HEIGHT / rect.height;

    for (let i = 0; i < e.touches.length; i++) {
      const t = e.touches[i];
      const relX = t.clientX - rect.left;
      const relY = (t.clientY - rect.top) * scaleY;

      if (mode === 'local') {
        if (relX < rect.width / 2) {
          touchLeftYRef.current = relY;
        } else {
          touchRightYRef.current = relY;
        }
      } else if (mode === 'online') {
        if (localRole === 'p1') touchLeftYRef.current = relY;
        else if (localRole === 'p2') touchRightYRef.current = relY;
      } else {
        touchLeftYRef.current = relY;
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleY = VIRTUAL_HEIGHT / rect.height;

    for (let i = 0; i < e.touches.length; i++) {
      const t = e.touches[i];
      const relX = t.clientX - rect.left;
      const relY = (t.clientY - rect.top) * scaleY;

      if (mode === 'local') {
        if (relX < rect.width / 2) {
          touchLeftYRef.current = relY;
        } else {
          touchRightYRef.current = relY;
        }
      } else if (mode === 'online') {
        if (localRole === 'p1') touchLeftYRef.current = relY;
        else if (localRole === 'p2') touchRightYRef.current = relY;
      } else {
        touchLeftYRef.current = relY;
      }
    }
  };

  // Global Mouse Move Handler for smooth gameplay even outside canvas bounds
  useEffect(() => {
    if (controlType !== 'mouse' || gameState !== 'playing') return;

    const handleGlobalMouseMove = (e: MouseEvent) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const scaleY = VIRTUAL_HEIGHT / rect.height;
      const relX = e.clientX - rect.left;
      
      // Clamp Y to canvas virtual bounds so the paddle doesn't go off-screen
      // but we allow tracking outside the physical boundaries.
      let relY = (e.clientY - rect.top) * scaleY;
      relY = Math.max(0, Math.min(VIRTUAL_HEIGHT, relY));

      if (mode === 'local') {
        if (relX < rect.width / 2) {
          touchLeftYRef.current = relY;
        } else {
          touchRightYRef.current = relY;
        }
      } else if (mode === 'online') {
        if (localRole === 'p1') {
          touchLeftYRef.current = relY;
        } else if (localRole === 'p2') {
          touchRightYRef.current = relY;
        }
      } else {
        // AI mode, player is always left paddle
        touchLeftYRef.current = relY;
      }
    };

    window.addEventListener('mousemove', handleGlobalMouseMove);
    return () => window.removeEventListener('mousemove', handleGlobalMouseMove);
  }, [controlType, gameState, mode, localRole]);

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    // If no fingers active, clear
    if (e.touches.length === 0) {
      touchLeftYRef.current = null;
      touchRightYRef.current = null;
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();

    let hasLeft = false;
    let hasRight = false;

    for (let i = 0; i < e.touches.length; i++) {
      const t = e.touches[i];
      const relX = t.clientX - rect.left;
      if (relX < rect.width / 2) hasLeft = true;
      else hasRight = true;
    }

    if (!hasLeft) touchLeftYRef.current = null;
    if (!hasRight) touchRightYRef.current = null;
  };

  const restartLocalGame = () => {
    setScores({ p1: 0, p2: 0 });
    setWinner(null);
    setGameState('playing');
    hasAwardedRef.current = false;
    leftPaddleRef.current.y = VIRTUAL_HEIGHT / 2 - PADDLE_HEIGHT / 2;
    rightPaddleRef.current.y = VIRTUAL_HEIGHT / 2 - PADDLE_HEIGHT / 2;
    resetLocalBall(Math.random() > 0.5 ? 1 : -1);
  };

  const togglePause = () => {
    if (gameState === 'playing') {
      setGameState('paused');
    } else if (gameState === 'paused') {
      setGameState('playing');
    }
  };

  const hasAwardedRef = useRef(false);

  // Trigger callback to host when game over state reached
  useEffect(() => {
    if (gameState === 'gameover' && winner && onGameFinished && !hasAwardedRef.current) {
      hasAwardedRef.current = true;
      onGameFinished(winner, scores.p1, scores.p2);
    }
  }, [gameState, winner, onGameFinished]);

  return (
    <div className="flex flex-col items-center justify-center w-full h-full max-w-5xl mx-auto px-2 md:px-4">
      {/* HUD Bar containing Score and Controllers */}
      <div className="flex items-center justify-between w-full bg-[#111113]/85 border-b border-white/5 rounded-t-sm px-4 py-3.5 shadow-lg select-none relative z-20 cursor-custom">
        {/* Left Side: Score & Player Labels */}
        <div className="flex flex-col">
          <div className="flex items-center gap-5">
            <div className="text-left">
              <div className="text-[9px] uppercase tracking-[0.2em] text-white/30 font-bold flex items-center gap-1">
                <span className="text-xs">{getTeamFlag(userTeam)}</span> {userTeam}
              </div>
              <div className="text-2xl font-light tracking-tighter tabular-nums text-white mt-1">
                {scores.p1.toString().padStart(2, '0')}
              </div>
            </div>

            <div className="text-white/20 font-light text-xs uppercase tracking-widest self-end pb-1">VS</div>

            <div className="text-right">
              <div className="text-[9px] uppercase tracking-[0.2em] text-white/30 font-bold flex items-center gap-1 justify-end">
                {opponentTeam} <span className="text-xs">{getTeamFlag(opponentTeam)}</span>
              </div>
              <div className="text-2xl font-light tracking-tighter tabular-nums text-white mt-1">
                {scores.p2.toString().padStart(2, '0')}
              </div>
            </div>
          </div>
          
          {totalRounds > 1 && (
            <div className="text-[9px] text-white/40 uppercase tracking-[0.2em] font-medium mt-1">
              Rounds Won: <span className="text-emerald-400 font-bold">{roundsWon.p1}</span> - <span className="text-emerald-400 font-bold">{roundsWon.p2}</span> <span className="text-white/20">(Best of {totalRounds})</span>
            </div>
          )}
        </div>

        {/* Center: Extra Mode Title */}
        <div className="hidden sm:block">
          <span className="text-[10px] font-bold px-3 py-1 bg-white/5 text-white/50 border border-white/5 rounded-sm uppercase tracking-[0.2em]">
            {mode === 'ai' ? `vs AI (${difficulty})` : mode === 'local' ? 'Local 2-Player' : 'Online Match'}
          </span>
        </div>

        {/* Right Side: Options (Pause, Audio, Quit) */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setMuted(!muted)}
            className="p-2 bg-white/5 hover:bg-white/10 border border-white/5 transition rounded-sm text-white/60 cursor-pointer"
            title={muted ? 'Unmute Sound' : 'Mute Sound'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {mode !== 'online' && gameState !== 'gameover' && (
            <button
              onClick={togglePause}
              className="p-2 bg-white/5 hover:bg-white/10 border border-white/5 transition rounded-sm text-white/60 cursor-pointer"
              title={gameState === 'paused' ? 'Resume Game' : 'Pause Game'}
            >
              {gameState === 'paused' ? <Play className="w-4 h-4 text-white" /> : <Pause className="w-4 h-4" />}
            </button>
          )}

          <button
            onClick={onLeaveGame}
            className="p-2 bg-white/5 hover:bg-white/10 border border-white/10 transition rounded-sm text-white/80 font-bold text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Exit</span>
          </button>
        </div>
      </div>

      {/* Canvas Box wrapper with responsiveness constraints */}
      <div
        ref={containerRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className={`relative flex items-center justify-center w-full flex-grow bg-black rounded-b-none overflow-hidden shadow-2xl border-x border-b border-white/5 min-h-[300px] md:min-h-[420px] touch-none select-none ${controlType === 'mouse' && gameState === 'playing' ? 'cursor-none' : 'cursor-custom'}`}
      >
        <canvas ref={canvasRef} className="block transition-all duration-150 shadow-inner" id="pong-canvas" />

        {/* Mobile touch slide visual controls overlay */}
        <div className="absolute inset-x-0 bottom-4 flex justify-between px-6 pointer-events-none opacity-40 select-none">
          <div className="text-[9px] text-white/30 bg-black/80 px-2.5 py-1 rounded-sm border border-white/5 sm:hidden uppercase tracking-wider">
            ← Slide Left Side To Move
          </div>
          {mode === 'local' && (
            <div className="text-[9px] text-white/30 bg-black/80 px-2.5 py-1 rounded-sm border border-white/5 sm:hidden uppercase tracking-wider">
              Slide Right Side To Move →
            </div>
          )}
        </div>

        {/* ROUND BANNER OVERLAY */}
        {roundBanner && (
          <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center backdrop-blur-sm z-30 animate-pulse">
            <div className="bg-[#111113]/95 border border-emerald-500/30 px-8 py-6 text-center max-w-sm rounded-sm shadow-2xl">
              <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-[0.25em] mb-1">Round Completed</div>
              <h3 className="text-sm font-semibold text-white tracking-widest uppercase">{roundBanner}</h3>
            </div>
          </div>
        )}

        {/* ROOM PHASE OVERLAY */}
        {mode === 'online' && roomPhase && ['lobby', 'ready', 'countdown', 'waiting'].includes(roomPhase) && (
          <div className="absolute inset-0 bg-black/95 flex flex-col items-center justify-center backdrop-blur-md transition-all animate-fade-in z-10 p-4">
            <div className="bg-[#111113]/98 border border-white/10 rounded-sm p-6 text-center max-w-md w-full shadow-2xl relative">
              
              {/* Header */}
              <div className="mb-6">
                <h2 className="text-xs font-bold text-white tracking-[0.25em] uppercase mb-1">
                  MATCH LOBBY & SIDE SELECTION
                </h2>
                <div className="flex justify-center items-center gap-2 text-[9px] uppercase tracking-wider text-white/40">
                  <span>ROOM CODE:</span>
                  <span className="font-mono text-cyan-400 font-bold bg-white/5 px-2 py-0.5 rounded-sm border border-white/5">
                    {roomId}
                  </span>
                </div>
              </div>

              {/* Side Selection Columns */}
              <div className="grid grid-cols-2 gap-4 mb-6">
                
                {/* LEFT SIDE (WEST) */}
                <div className={`p-4 rounded-sm border transition flex flex-col items-center min-h-[160px] justify-between ${
                  onlineRoomState?.p1 === multiplayer.getClientId() 
                    ? 'bg-emerald-500/5 border-emerald-500/40' 
                    : 'bg-white/5 border-white/10'
                }`}>
                  <div className="w-full">
                    <span className="text-[10px] font-bold text-white/50 tracking-widest uppercase block mb-1">LEFT SIDE (WEST)</span>
                    <div className="h-px bg-white/10 w-full mb-3" />
                  </div>

                  <div className="flex flex-col items-center justify-center flex-1 py-2 w-full">
                    {onlineRoomState?.p1 ? (
                      <div className="space-y-1">
                        <span className="text-xs font-semibold text-white tracking-wider block">
                          {onlineRoomState.p1 === multiplayer.getClientId() ? "★ YOU" : "OPPONENT"}
                        </span>
                        <span className="text-[8px] font-mono text-white/30 block tracking-tight truncate max-w-[120px]">
                          {onlineRoomState.p1}
                        </span>
                        <span className={`inline-block text-[8px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded-sm ${
                          onlineRoomState.p1Ready ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        }`}>
                          {onlineRoomState.p1Ready ? 'READY' : 'SELECTING...'}
                        </span>
                      </div>
                    ) : (
                      <p className="text-[10px] text-white/30 italic">Vacant</p>
                    )}
                  </div>

                  {/* Join Left Side Button */}
                  {onlineRoomState?.p1 !== multiplayer.getClientId() ? (
                    <button
                      onClick={() => {
                        playSound('paddle');
                        multiplayer.send('SELECT_SIDE', { side: 'left' });
                      }}
                      disabled={onlineRoomState?.p1 !== null && onlineRoomState?.p1 !== undefined}
                      className={`w-full py-1.5 text-[8px] uppercase tracking-[0.15em] font-bold rounded-sm border cursor-pointer transition ${
                        onlineRoomState?.p1 
                          ? 'bg-transparent border-white/5 text-white/20 cursor-not-allowed border-none' 
                          : 'bg-white/5 border-white/15 hover:bg-white/10 text-white'
                      }`}
                    >
                      {onlineRoomState?.p1 ? 'Taken' : 'Select Left'}
                    </button>
                  ) : (
                    <span className="text-[8px] uppercase tracking-wider font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-sm w-full block text-center">
                      Your Selected Side
                    </span>
                  )}
                </div>

                {/* RIGHT SIDE (EAST) */}
                <div className={`p-4 rounded-sm border transition flex flex-col items-center min-h-[160px] justify-between ${
                  onlineRoomState?.p2 === multiplayer.getClientId() 
                    ? 'bg-emerald-500/5 border-emerald-500/40' 
                    : 'bg-white/5 border-white/10'
                }`}>
                  <div className="w-full">
                    <span className="text-[10px] font-bold text-white/50 tracking-widest uppercase block mb-1">RIGHT SIDE (EAST)</span>
                    <div className="h-px bg-white/10 w-full mb-3" />
                  </div>

                  <div className="flex flex-col items-center justify-center flex-1 py-2 w-full">
                    {onlineRoomState?.p2 ? (
                      <div className="space-y-1">
                        <span className="text-xs font-semibold text-white tracking-wider block">
                          {onlineRoomState.p2 === multiplayer.getClientId() ? "★ YOU" : "OPPONENT"}
                        </span>
                        <span className="text-[8px] font-mono text-white/30 block tracking-tight truncate max-w-[120px]">
                          {onlineRoomState.p2}
                        </span>
                        <span className={`inline-block text-[8px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded-sm ${
                          onlineRoomState.p2Ready ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        }`}>
                          {onlineRoomState.p2Ready ? 'READY' : 'SELECTING...'}
                        </span>
                      </div>
                    ) : (
                      <p className="text-[10px] text-white/30 italic">Vacant</p>
                    )}
                  </div>

                  {/* Join Right Side Button */}
                  {onlineRoomState?.p2 !== multiplayer.getClientId() ? (
                    <button
                      onClick={() => {
                        playSound('paddle');
                        multiplayer.send('SELECT_SIDE', { side: 'right' });
                      }}
                      disabled={onlineRoomState?.p2 !== null && onlineRoomState?.p2 !== undefined}
                      className={`w-full py-1.5 text-[8px] uppercase tracking-[0.15em] font-bold rounded-sm border cursor-pointer transition ${
                        onlineRoomState?.p2 
                          ? 'bg-transparent border-white/5 text-white/20 cursor-not-allowed border-none' 
                          : 'bg-white/5 border-white/15 hover:bg-white/10 text-white'
                      }`}
                    >
                      {onlineRoomState?.p2 ? 'Taken' : 'Select Right'}
                    </button>
                  ) : (
                    <span className="text-[8px] uppercase tracking-wider font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-sm w-full block text-center">
                      Your Selected Side
                    </span>
                  )}
                </div>

              </div>

              {/* Ready / Start Control Section */}
              <div className="border-t border-white/5 pt-4">
                {(() => {
                  const myId = multiplayer.getClientId();
                  const amISelected = onlineRoomState?.p1 === myId || onlineRoomState?.p2 === myId;
                  const bothSelected = onlineRoomState?.p1 !== null && onlineRoomState?.p2 !== null && onlineRoomState?.p1 !== undefined && onlineRoomState?.p2 !== undefined;
                  const amIReady = onlineRoomState?.p1 === myId ? onlineRoomState?.p1Ready : (onlineRoomState?.p2 === myId ? onlineRoomState?.p2Ready : false);

                  if (!amISelected) {
                    return (
                      <p className="text-[10px] tracking-wider text-amber-400 font-bold uppercase animate-pulse">
                        Choose Left or Right Side to Join the Game!
                      </p>
                    );
                  }

                  if (!bothSelected) {
                    return (
                      <p className="text-[10px] tracking-wider text-white/40 uppercase animate-pulse">
                        Waiting for another player to connect and select a side...
                      </p>
                    );
                  }

                  if (amIReady) {
                    return (
                      <div className="space-y-2">
                        <p className="text-[10px] tracking-wider text-emerald-400 font-bold uppercase animate-pulse">
                          Waiting for opponent to get ready...
                        </p>
                        <p className="text-[9px] text-white/30 italic">
                          Kickoff begins immediately when both players are ready.
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div className="flex flex-col items-center gap-2">
                      <p className="text-[10px] tracking-wider text-white/60 mb-2 uppercase font-medium">
                        Both sides claimed! Click ready to lock in.
                      </p>
                      <button
                        onClick={() => {
                          playSound('score');
                          multiplayer.send('READY');
                        }}
                        className="px-8 py-2.5 bg-emerald-500 text-black hover:bg-emerald-400 font-bold text-[10px] uppercase tracking-[0.2em] rounded-sm transition cursor-pointer shadow-lg shadow-emerald-500/10"
                      >
                        I'm Ready
                      </button>
                    </div>
                  );
                })()}
              </div>

            </div>
          </div>
        )}

        {/* PAUSE OVERLAY */}
        {gameState === 'paused' && (
          <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center backdrop-blur-md transition-all animate-fade-in z-10">
            <div className="bg-[#111113]/95 border border-white/10 rounded-sm p-8 text-center max-w-sm w-full mx-4 shadow-2xl">
              <h2 className="text-xl font-bold text-white tracking-[0.2em] mb-2 uppercase">
                {roomPhase === 'paused' ? 'Opponent Disconnected' : 'Game Paused'}
              </h2>
              <p className="text-[10px] tracking-wider text-white/40 mb-6 leading-relaxed">
                {roomPhase === 'paused' 
                  ? 'Waiting for the opponent to reconnect...'
                  : 'Press the button below or Space to resume, or use W/S keys to control the left paddle.'}
              </p>
              
              {roomPhase !== 'paused' && (
                <div className="flex gap-3 justify-center">
                  <button
                    onClick={togglePause}
                    className="px-6 py-2.5 bg-white text-black font-bold text-[10px] uppercase tracking-[0.15em] rounded-sm transition cursor-pointer"
                  >
                    Resume
                  </button>
                  <button
                    onClick={restartLocalGame}
                    className="px-6 py-2.5 bg-transparent border border-white/15 text-white font-bold text-[10px] uppercase tracking-[0.15em] rounded-sm transition hover:bg-white/5 cursor-pointer"
                  >
                    Restart
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* GAME OVER OVERLAY */}
        {gameState === 'gameover' && (
          <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center backdrop-blur-md transition-all animate-fade-in z-10">
            <div className="bg-[#111113]/95 border border-white/10 rounded-sm p-8 text-center max-w-sm w-full mx-4 shadow-2xl relative overflow-hidden">
              <div className="inline-flex p-3 bg-white/5 text-white rounded-sm mb-4 border border-white/10">
                <Award className="w-6 h-6" />
              </div>

              <h2 className="text-2xl font-bold text-white tracking-[0.2em] mb-2 uppercase">
                {mode === 'ai' ? (
                  winner === 'p1' ? 'YOU WIN' : 'COMPUTER WINS'
                ) : mode === 'local' ? (
                  winner === 'p1' ? 'PLAYER 1 WINS' : 'PLAYER 2 WINS'
                ) : (
                  localRole === winner ? 'VICTORY' : 'DEFEAT'
                )}
              </h2>

              <p className="text-white/40 text-[10px] tracking-widest uppercase mb-6 leading-normal">
                Final Score: <span className="text-white font-bold">{scores.p1}</span> - <span className="text-white font-bold">{scores.p2}</span>
              </p>

              {(() => {
                const isLocalUserWinner = mode === 'online' ? (localRole === winner) : (winner === 'p1');
                const pointsDiff = mode === 'online' 
                  ? (isLocalUserWinner ? 15 : -5) 
                  : (isLocalUserWinner ? (totalRounds === 1 ? 10 : 20) : -5);
                const diamondsDiff = mode === 'online'
                  ? (isLocalUserWinner ? 2 : 0)
                  : (isLocalUserWinner ? 1 : 0);

                return mode !== 'local' ? (
                  <div className="flex justify-center gap-4 mb-6">
                    <div className="flex flex-col items-center p-3 bg-white/5 border border-white/10 rounded-sm w-24">
                      <span className="text-[9px] uppercase tracking-widest text-white/50 mb-1">Points</span>
                      <span className={`text-sm font-bold ${pointsDiff > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                        {pointsDiff > 0 ? `+${pointsDiff}` : pointsDiff}
                      </span>
                    </div>
                    <div className="flex flex-col items-center p-3 bg-white/5 border border-white/10 rounded-sm w-24">
                      <span className="text-[9px] uppercase tracking-widest text-white/50 mb-1">Diamonds</span>
                      <span className={`text-sm font-bold ${diamondsDiff > 0 ? 'text-cyan-400' : 'text-white/30'}`}>
                        +{diamondsDiff}
                      </span>
                    </div>
                  </div>
                ) : null;
              })()}

              <div className="flex flex-col gap-2">
                {mode !== 'online' ? (
                  <button
                    onClick={restartLocalGame}
                    className="w-full py-3.5 bg-white hover:bg-white/95 text-black font-bold uppercase tracking-[0.2em] text-[10px] rounded-sm transition"
                  >
                    Play Again
                  </button>
                ) : (
                  <p className="text-[10px] text-white/30 tracking-wider mb-2">Thank you for playing Online! Return to Lobby to match again.</p>
                )}
                
                <button
                  onClick={onLeaveGame}
                  className="w-full py-3 bg-transparent border border-white/10 hover:bg-white/5 text-white font-bold uppercase tracking-[0.2em] text-[10px] rounded-sm transition"
                >
                  Main Menu
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Real-time Connection Quality & Game Telemetry Footer */}
      <div className="w-full bg-[#0d0d0f]/90 border-x border-b border-white/5 rounded-b-sm px-4 py-2 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-[10px] text-white/50 select-none font-mono z-10">
        {/* Left Side: Connection Status / Mode / Room ID */}
        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start">
          <div className="flex items-center gap-1.5">
            {mode === 'online' ? (
              <>
                <span className="relative flex h-2 w-2">
                  <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                    latency === null ? 'bg-red-400' :
                    latency < 50 ? 'bg-emerald-400' :
                    latency < 120 ? 'bg-teal-400' :
                    latency < 220 ? 'bg-amber-400' : 'bg-red-500'
                  }`} />
                  <span className={`relative inline-flex rounded-full h-2 w-2 ${
                    latency === null ? 'bg-red-500' :
                    latency < 50 ? 'bg-emerald-500' :
                    latency < 120 ? 'bg-teal-500' :
                    latency < 220 ? 'bg-amber-500' : 'bg-red-600'
                  }`} />
                </span>
                <span className="text-white/70 font-semibold uppercase tracking-wider flex items-center gap-1">
                  {latency === null ? (
                    <>
                      <WifiOff className="w-3.5 h-3.5 text-red-400 animate-pulse" />
                      Connecting...
                    </>
                  ) : (
                    <>
                      <Wifi className={`w-3.5 h-3.5 ${
                        latency < 50 ? 'text-emerald-400' :
                        latency < 120 ? 'text-teal-400' :
                        latency < 220 ? 'text-amber-400' : 'text-red-400'
                      }`} />
                      {latency < 50 ? 'EXCELLENT' :
                       latency < 120 ? 'GOOD' :
                       latency < 220 ? 'FAIR' : 'POOR'}
                    </>
                  )}
                </span>
              </>
            ) : (
              <>
                <span className="relative flex h-2 w-2">
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500" />
                </span>
                <span className="text-white/70 font-semibold uppercase tracking-wider flex items-center gap-1">
                  <Activity className="w-3.5 h-3.5 text-indigo-400" />
                  LOCAL ENGINE
                </span>
              </>
            )}
          </div>

          <div className="h-3 w-px bg-white/10 hidden sm:block" />

          <span className="text-white/40">
            {mode === 'online' ? `ROOM: ${roomId?.substring(0, 8)}...` : `MODE: ${mode.toUpperCase()}`}
          </span>
        </div>

        {/* Center: Live Sparkline graph for online mode */}
        {mode === 'online' && latencyHistory.length > 0 && (
          <div className="flex items-center gap-2" title="Latency trends over last 15 packets">
            <span className="text-[9px] text-white/30 uppercase tracking-wider">Trend:</span>
            <div className="flex items-end gap-[2px] h-5 px-1 bg-white/[0.02] border border-white/5 rounded-[2px]">
              {latencyHistory.map((val, idx) => {
                // Normalize height between 2px and 16px (h-5 is 20px)
                const minVal = Math.min(...latencyHistory);
                const maxVal = Math.max(...latencyHistory);
                const range = maxVal - minVal || 1;
                const pct = (val - minVal) / range;
                const barHeight = 2 + pct * 14; // scale to 2px - 16px
                
                const barColor = 
                  val < 50 ? 'bg-emerald-500/60' :
                  val < 120 ? 'bg-teal-500/60' :
                  val < 220 ? 'bg-amber-500/60' : 'bg-red-500/60';

                return (
                  <div
                    key={idx}
                    className={`w-[3px] rounded-t-[1px] ${barColor} transition-all duration-300`}
                    style={{ height: `${barHeight}px` }}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* Right Side: Ping/Jitter/Loss Telemetry details */}
        <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end text-[9px] sm:text-[10px]">
          {mode === 'online' ? (
            <>
              <div className="flex items-center gap-1">
                <span className="text-white/30 uppercase">RTT:</span>
                <span className={`font-semibold tracking-tight ${
                  latency === null ? 'text-white/30' :
                  latency < 50 ? 'text-emerald-400' :
                  latency < 120 ? 'text-teal-400' :
                  latency < 220 ? 'text-amber-400' : 'text-red-400'
                }`}>
                  {latency !== null ? `${latency}ms` : '--'}
                </span>
              </div>

              <div className="h-2 w-px bg-white/5" />

              <div className="flex items-center gap-1" title="Variation in latency between packets">
                <span className="text-white/30 uppercase">JITTER:</span>
                <span className={`font-semibold tracking-tight ${
                  jitter < 15 ? 'text-emerald-400/80' :
                  jitter < 40 ? 'text-teal-400/80' :
                  jitter < 80 ? 'text-amber-400/80' : 'text-red-400/80'
                }`}>
                  {latency !== null ? `${jitter}ms` : '--'}
                </span>
              </div>

              <div className="h-2 w-px bg-white/5" />

              <div className="flex items-center gap-1" title="Percentage of lost packets">
                <span className="text-white/30 uppercase">LOSS:</span>
                <span className={`font-semibold tracking-tight ${
                  packetLoss === 0 ? 'text-emerald-400/80' :
                  packetLoss < 10 ? 'text-amber-400/80' : 'text-red-400 animate-pulse'
                }`}>
                  {packetLoss}%
                </span>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-1 text-white/30">
              <span>CONTROLS:</span>
              <span className="text-white/60 uppercase">{controlType}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
