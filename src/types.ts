export type GameTheme = 'soccer' | 'neon' | 'cyberpunk' | 'pro';
export type AIDifficulty = 'easy' | 'medium' | 'hard';
export type GameMode = 'ai' | 'local' | 'online' | 'cup26';
export type GameState = 'menu' | 'lobby' | 'playing' | 'paused' | 'gameover' | 'cup26' | 'shop';

export interface DailyMission {
  id: string;
  title: string;
  description: string;
  targetType: 'win_matches' | 'play_rounds' | 'play_matches';
  targetValue: number;
  currentValue: number;
  rewardCoins: number;
  rewardDiamonds: number;
  completed: boolean;
  claimed: boolean;
}

export interface UserProfile {
  name: string;
  coins: number;
  diamonds: number;
  points: number;
  unlockedColors: string[];
  unlockedThemes: string[];
  selectedColor: string;
  winCount: number;
  lossCount: number;
  hasReset1?: boolean;
  hasReset2?: boolean;
}

export interface DashboardColor {
  id: string;
  name: string;
  desc: string;
  bgGradient: string;
  accentColor: string;
  glowColor: string;
  priceCoins: number;
  priceDiamonds: number;
  isPremium: boolean;
}

export interface TournamentMatch {
  id: string;
  round: 'group1' | 'group2' | 'group3' | 'r32' | 'r16' | 'qf' | 'sf' | 'final';
  opponent: string;
  played: boolean;
  userScore?: number;
  opponentScore?: number;
  winner?: 'user' | 'opponent';
}

export interface TournamentState {
  selectedTeam: string;
  groupName: string; // Group A - L
  groupTeams: string[]; // 4 teams in their group
  currentStage: 'group' | 'r32' | 'r16' | 'qf' | 'sf' | 'final' | 'champion' | 'eliminated';
  currentMatchIndex: number; // 0 to 2 for group matches
  matches: TournamentMatch[];
  groupStandings: { team: string; played: number; won: number; drawn: number; lost: number; points: number }[];
}

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

export interface Paddle {
  y: number;
  height: number;
  width: number;
  score: number;
}

export interface GameDimensions {
  width: number;
  height: number;
}

export interface ServerGameState {
  ball: Ball;
  leftPaddle: Paddle;
  rightPaddle: Paddle;
  p1Score: number;
  p2Score: number;
  state: 'playing' | 'gameover';
  winner: 'p1' | 'p2' | null;
}

export interface NetworkPayload {
  ball: { x: number; y: number; vx: number; vy: number };
  leftPaddleY: number;
  rightPaddleY: number;
  p1Score: number;
  p2Score: number;
  state: 'playing' | 'gameover';
  winner: 'p1' | 'p2' | null;
}

export type RoomPhase = 'lobby' | 'ready' | 'countdown' | 'playing' | 'paused' | 'gameover';
export type Side = 'left' | 'right' | 'spectator';
export type Role = 'p1' | 'p2' | 'spectator';

export interface RoomSettings {
  maxScore: number;
  paddleSpeed: number;
  ballSpeed: number;
}

export interface GameStateSnapshot {
  ball: Ball;
  leftPaddleY: number;
  rightPaddleY: number;
  p1Score: number;
  p2Score: number;
  state: 'playing' | 'gameover';
  winner: 'p1' | 'p2' | null;
  serverTime: number;
}
