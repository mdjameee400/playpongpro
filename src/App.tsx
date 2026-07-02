import { useState, useEffect } from 'react';
import { io, Socket } from 'socket.io-client';
import { motion, AnimatePresence } from 'motion/react';
import { GameTheme, AIDifficulty, GameMode, UserProfile, TournamentState, TournamentMatch, DailyMission } from './types';
import GameCanvas from './components/GameCanvas';
import ThemeSelector from './components/ThemeSelector';
import DifficultySelector from './components/DifficultySelector';
import OnlineLobby from './components/OnlineLobby';
import ShopPanel, { DASHBOARD_COLORS } from './components/ShopPanel';
import CupTournament, { CUP_GROUPS, getTeamFlag } from './components/CupTournament';
import HeaderModals from './components/HeaderModals';
import DailyMissions from './components/DailyMissions';
import { Swords, User, Users, Trophy, Play, Keyboard, Cpu, AlertCircle, Sparkles, ShoppingBag, Coins, Settings, Award, Volume2, VolumeX, MousePointer2 } from 'lucide-react';
import { soundEngine } from './utils/soundEngine';

const COUNTRY_CODES = [
  'USA', 'MEX', 'CAN', 'BRA', 'ARG', 'FRA', 'GER', 'ENG',
  'ESP', 'ITA', 'NED', 'POR', 'BEL', 'CRO', 'URU', 'COL',
  'SEN', 'MAR', 'JPN', 'KOR', 'AUS', 'SUI', 'SWE', 'DEN',
  'POL', 'AUT', 'UKR', 'TUR', 'SCO'
];

export default function App() {
  const [activeScreen, setActiveScreen] = useState<'menu' | 'lobby' | 'playing' | 'cup26' | 'shop'>('menu');
  const [selectedMode, setSelectedMode] = useState<GameMode | null>(null);
  const [selectedTheme, setSelectedTheme] = useState<GameTheme>('soccer');
  const [selectedDifficulty, setSelectedDifficulty] = useState<AIDifficulty>('medium');
  const [controlType, setControlType] = useState<'keyboard' | 'mouse'>('keyboard');

  // Custom quick match parameters
  const [customTargetScore, setCustomTargetScore] = useState<number>(7);
  const [customTotalRounds, setCustomTotalRounds] = useState<number>(1);
  const [customUserTeam, setCustomUserTeam] = useState<string>('USA');
  const [customOpponentTeam, setCustomOpponentTeam] = useState<string>('GER');

  // Interactive Header Modals
  const [activeModal, setActiveModal] = useState<'arena' | 'controls' | null>(null);
  const [soundMuted, setSoundMuted] = useState<boolean>(() => soundEngine.getMutedState());

  // User Profile loaded from Local Storage
  const [userProfile, setUserProfile] = useState<UserProfile>(() => {
    const saved = localStorage.getItem('pong_pro_user_profile');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Ensure properties exist
        if (parsed.name && typeof parsed.coins === 'number') {
          if (!parsed.unlockedThemes) {
            parsed.unlockedThemes = ['soccer', 'neon'];
          } else {
            // Force lock for testing purposes, removing if present unless they legitimately unlocked it.
            // Actually, we'll let it persist, but if they want it locked they might clear cache.
            // To ensure they see it locked right now, let's reset it if hasReset2 is false.
          }
          // Force reset coins/diamonds/points as requested
          if (!parsed.hasReset1 || !parsed.hasReset2) {
            parsed.coins = 0;
            parsed.diamonds = 0;
            parsed.points = 0;
            parsed.unlockedThemes = ['soccer', 'neon'];
            parsed.hasReset1 = true;
            parsed.hasReset2 = true;
            localStorage.setItem('pong_pro_user_profile', JSON.stringify(parsed));
          }
          return parsed;
        }
      } catch (e) {
        console.error('Error loading user profile:', e);
      }
    }
    return {
      name: 'Striker',
      coins: 0,
      diamonds: 0,
      points: 0,
      unlockedColors: ['default', 'amber'],
      unlockedThemes: ['soccer', 'neon'],
      selectedColor: 'default',
      winCount: 0,
      lossCount: 0
    };
  });

  // Tournament State loaded from Local Storage
  const [tournament, setTournament] = useState<TournamentState | null>(() => {
    const saved = localStorage.getItem('pong_pro_tournament');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Error loading tournament:', e);
      }
    }
    return null;
  });

  // Daily Missions State loaded from Local Storage
  const [dailyMissions, setDailyMissions] = useState<DailyMission[]>(() => {
    const saved = localStorage.getItem('pong_pro_daily_missions');
    const savedDate = localStorage.getItem('pong_pro_daily_missions_date');
    const todayStr = new Date().toDateString();

    if (saved && savedDate === todayStr) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Error loading daily missions:', e);
      }
    }

    return [
      {
        id: 'play_3_matches',
        title: 'Daily Challenger',
        description: 'Play 3 complete matches of Pong (AI, Cup, or Local)',
        targetType: 'play_matches',
        targetValue: 3,
        currentValue: 0,
        rewardCoins: 10,
        rewardDiamonds: 1,
        completed: false,
        claimed: false,
      },
      {
        id: 'win_3_matches',
        title: 'Apex Victor',
        description: 'Win 3 matches against Computer AI, Local opponent, or in Cup 2026',
        targetType: 'win_matches',
        targetValue: 3,
        currentValue: 0,
        rewardCoins: 10,
        rewardDiamonds: 2,
        completed: false,
        claimed: false,
      },
      {
        id: 'play_10_rounds',
        title: 'Infinite Rally',
        description: 'Play 10 rounds (individual points scored/conceded) across any matches',
        targetType: 'play_rounds',
        targetValue: 10,
        currentValue: 0,
        rewardCoins: 10,
        rewardDiamonds: 1,
        completed: false,
        claimed: false,
      }
    ];
  });

  // Sync Daily Missions
  useEffect(() => {
    localStorage.setItem('pong_pro_daily_missions', JSON.stringify(dailyMissions));
    localStorage.setItem('pong_pro_daily_missions_date', new Date().toDateString());
  }, [dailyMissions]);

  // Mission progress tracker
  const updateMissionProgress = (type: 'win_matches' | 'play_rounds' | 'play_matches', incrementBy: number) => {
    setDailyMissions(prev =>
      prev.map(mission => {
        if (mission.targetType === type && !mission.completed) {
          const nextValue = Math.min(mission.targetValue, mission.currentValue + incrementBy);
          const completed = nextValue >= mission.targetValue;
          return {
            ...mission,
            currentValue: nextValue,
            completed
          };
        }
        return mission;
      })
    );
  };

  // Handle claim mission reward
  const handleClaimMissionReward = (missionId: string) => {
    const mission = dailyMissions.find(m => m.id === missionId);
    if (!mission || !mission.completed || mission.claimed) return;

    // Award Coins & Diamonds
    setUserProfile(prev => ({
      ...prev,
      coins: prev.coins + mission.rewardCoins,
      diamonds: prev.diamonds + mission.rewardDiamonds
    }));

    // Mark as claimed
    setDailyMissions(prev =>
      prev.map(m => m.id === missionId ? { ...m, claimed: true } : m)
    );
  };

  // Track active tournament match opponent
  const [activeTournamentMatchId, setActiveTournamentMatchId] = useState<string | null>(null);

  // Sync state to local storage
  useEffect(() => {
    localStorage.setItem('pong_pro_user_profile', JSON.stringify(userProfile));
  }, [userProfile]);

  useEffect(() => {
    if (tournament) {
      localStorage.setItem('pong_pro_tournament', JSON.stringify(tournament));
    } else {
      localStorage.removeItem('pong_pro_tournament');
    }
  }, [tournament]);

  // Online game synchronization state
  const [socket, setSocket] = useState<Socket | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [socketError, setSocketError] = useState<string | null>(null);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [role, setRole] = useState<'p1' | 'p2' | null>(null);
  const [opponentId, setOpponentId] = useState<string | null>(null);
  const [p1ScoreOnline, setP1ScoreOnline] = useState(0);
  const [p2ScoreOnline, setP2ScoreOnline] = useState(0);
  const [isOnlineGameOver, setIsOnlineGameOver] = useState(false);
  const [onlineWinner, setOnlineWinner] = useState<'p1' | 'p2' | null>(null);
  const [forfeitAlert, setForfeitAlert] = useState<string | null>(null);

  // Initialize Socket for online matchmaking
  const handleSelectOnlineMode = () => {
    soundEngine.playSelect();
    setSelectedMode('online');
    setActiveScreen('lobby');
    setForfeitAlert(null);
    setSocketError(null);

    // Create a new lazy socket connection with pure websocket transports to prevent HTTP polling 404 spam on static hosts like Vercel
    const newSocket = io({
      transports: ['websocket'],
      reconnectionAttempts: 2,
      timeout: 6000
    });
    setSocket(newSocket);

    newSocket.on('connect', () => {
      setSocketConnected(true);
      setSocketError(null);
    });

    newSocket.on('connect_error', (err) => {
      console.warn('Socket connection failed:', err.message);
      setSocketError('Unable to connect to game server. Note: If playing on static hosts like Vercel, real-time matchmaking is not supported.');
      setSocketConnected(false);
    });

    newSocket.on('disconnect', () => {
      setSocketConnected(false);
    });

    newSocket.on('match_started', (data: {
      roomId: string;
      role: 'p1' | 'p2';
      opponent: string;
      p1Score: number;
      p2Score: number;
    }) => {
      setRoomId(data.roomId);
      setRole(data.role);
      setOpponentId(data.opponent);
      setP1ScoreOnline(data.p1Score);
      setP2ScoreOnline(data.p2Score);
      setIsOnlineGameOver(false);
      setOnlineWinner(null);
      setActiveScreen('playing');
    });

    newSocket.on('opponent_disconnected', (data: { message: string }) => {
      setForfeitAlert(data.message);
      setIsOnlineGameOver(true);
      setOnlineWinner(role);
    });
  };

  // Clean disconnect on navigation back or unmount
  const handleLeaveGame = () => {
    soundEngine.playSwipe();
    if (socket) {
      socket.disconnect();
      setSocket(null);
      setSocketConnected(false);
    }
    setSocketError(null);
    setRoomId(null);
    setRole(null);
    setOpponentId(null);
    setP1ScoreOnline(0);
    setP2ScoreOnline(0);
    setIsOnlineGameOver(false);
    setOnlineWinner(null);
    setForfeitAlert(null);
    setActiveTournamentMatchId(null);
    
    // Return to the correct screen
    if (selectedMode === 'cup26') {
      setActiveScreen('cup26');
    } else {
      setActiveScreen('menu');
    }
  };

  const handleStartLocalGame = (mode: GameMode | null) => {
    soundEngine.playStartMatch();
    const finalMode = mode === 'local' ? 'local' : 'ai';
    setSelectedMode(finalMode);
    setActiveScreen('playing');
  };

  // Launch a Cup 26 playable match
  const handlePlayTournamentMatch = (opponent: string, matchId: string) => {
    soundEngine.playStartMatch();
    setSelectedMode('cup26');
    setSelectedTheme('soccer'); // Always soccer theme for World Cup!
    
    // Scale difficulty based on round stage
    if (tournament && (tournament.currentStage === 'group' || tournament.currentStage === 'r32')) {
      setSelectedDifficulty('medium');
    } else {
      setSelectedDifficulty('hard');
    }

    setActiveTournamentMatchId(matchId);
    setActiveScreen('playing');
  };

  // Process Rewards and Bracket Progression when game is over
  const handleGameFinished = (winner: 'p1' | 'p2', scoreP1: number, scoreP2: number) => {
    if (selectedMode === 'cup26' && tournament && activeTournamentMatchId) {
      const isUserWin = winner === 'p1';
      
      // Calculate earnings
      const coinsGained = isUserWin ? 10 : 2;
      const diamondsGained = isUserWin ? 1 : 0;
      let pointsGained = 0;
      if (isUserWin) {
        pointsGained = customTotalRounds === 1 ? 10 : 20;
      } else {
        pointsGained = -5;
      }

      const updatedProfile = {
        ...userProfile,
        coins: userProfile.coins + coinsGained,
        diamonds: Math.max(0, userProfile.diamonds + diamondsGained),
        points: Math.max(0, userProfile.points + pointsGained),
        winCount: userProfile.winCount + (isUserWin ? 1 : 0),
        lossCount: userProfile.lossCount + (isUserWin ? 0 : 1)
      };

      // Update match result in tournament matches array
      const nextMatches = tournament.matches.map(m => {
        if (m.id === activeTournamentMatchId) {
          return {
            ...m,
            played: true,
            userScore: scoreP1,
            opponentScore: scoreP2,
            winner: (isUserWin ? 'user' : 'opponent') as 'user' | 'opponent'
          };
        }
        return m;
      });

      // Update table if group stage
      let nextStandings = [...tournament.groupStandings];
      let nextStage = tournament.currentStage;
      let nextMatchIndex = tournament.currentMatchIndex;

      if (tournament.currentStage === 'group') {
        nextStandings = nextStandings.map(s => {
          if (s.team === tournament.selectedTeam) {
            return {
              ...s,
              played: s.played + 1,
              won: s.won + (isUserWin ? 1 : 0),
              lost: s.lost + (isUserWin ? 0 : 1),
              points: s.points + (isUserWin ? 3 : 0)
            };
          }
          if (s.team === nextMatches.find(m => m.id === activeTournamentMatchId)?.opponent) {
            return {
              ...s,
              played: s.played + 1,
              won: s.won + (isUserWin ? 0 : 1),
              lost: s.lost + (isUserWin ? 1 : 0),
              points: s.points + (isUserWin ? 0 : 3)
            };
          }
          return s;
        });

        // Simulating the parallel match in the group
        const opponents = tournament.groupTeams.filter(t => t !== tournament.selectedTeam);
        let oppA = opponents[1];
        let oppB = opponents[2];
        if (nextMatchIndex === 1) { oppA = opponents[0]; oppB = opponents[2]; }
        else if (nextMatchIndex === 2) { oppA = opponents[0]; oppB = opponents[1]; }

        const isAWon = Math.random() > 0.5;
        nextStandings = nextStandings.map(s => {
          if (s.team === oppA) {
            return {
              ...s,
              played: s.played + 1,
              won: s.won + (isAWon ? 1 : 0),
              lost: s.lost + (isAWon ? 0 : 1),
              points: s.points + (isAWon ? 3 : 0)
            };
          }
          if (s.team === oppB) {
            return {
              ...s,
              played: s.played + 1,
              won: s.won + (isAWon ? 0 : 1),
              lost: s.lost + (isAWon ? 1 : 0),
              points: s.points + (isAWon ? 0 : 3)
            };
          }
          return s;
        });

        nextMatchIndex += 1;
        if (nextMatchIndex >= 3) {
          // Check standings qualification (Top 2 qualify)
          const sorted = [...nextStandings].sort((a, b) => b.points - a.points || b.won - a.won);
          const rank = sorted.findIndex(s => s.team === tournament.selectedTeam);

          if (rank <= 1) {
            nextStage = 'r32';
            // Pre-add next knockout match
            const allOpponents = CUP_GROUPS.flatMap(g => g.teams).filter(t => t !== tournament.selectedTeam);
            const nextOpp = allOpponents[Math.floor(Math.random() * allOpponents.length)];
            nextMatches.push({
              id: 'r32',
              round: 'r32',
              opponent: nextOpp,
              played: false
            });
          } else {
            nextStage = 'eliminated';
          }
        }
      } else {
        // Knockout Match Progression
        if (isUserWin) {
          const allOpponents = CUP_GROUPS.flatMap(g => g.teams).filter(t => t !== tournament.selectedTeam);
          const nextOpp = allOpponents[Math.floor(Math.random() * allOpponents.length)];

          if (tournament.currentStage === 'r32') {
            nextStage = 'r16';
            nextMatches.push({ id: 'r16', round: 'r16', opponent: nextOpp, played: false });
          } else if (tournament.currentStage === 'r16') {
            nextStage = 'qf';
            nextMatches.push({ id: 'qf', round: 'qf', opponent: nextOpp, played: false });
          } else if (tournament.currentStage === 'qf') {
            nextStage = 'sf';
            nextMatches.push({ id: 'sf', round: 'sf', opponent: nextOpp, played: false });
          } else if (tournament.currentStage === 'sf') {
            nextStage = 'final';
            nextMatches.push({ id: 'final', round: 'final', opponent: nextOpp, played: false });
          } else if (tournament.currentStage === 'final') {
            nextStage = 'champion';
            // Grand Champion Bonus!
            // Grand Champion Bonus! (Points & Diamonds only)
            updatedProfile.diamonds += 30;
            updatedProfile.points += 500;
          }
        } else {
          // Instantly eliminated from knockouts
          nextStage = 'eliminated';
        }
      }

      setUserProfile(updatedProfile);
      setTournament({
        ...tournament,
        currentStage: nextStage,
        currentMatchIndex: nextMatchIndex,
        matches: nextMatches,
        groupStandings: nextStandings
      });

    } else if (selectedMode !== 'online') {
      // General match rewards calculation
      const isUserWin = winner === 'p1';
      const coinsGained = isUserWin ? 10 : 2;
      const diamondsGained = isUserWin ? 1 : 0;
      
      let pointsGained = 0;
      if (isUserWin) {
        pointsGained = customTotalRounds === 1 ? 10 : 20;
      } else {
        pointsGained = -5;
      }

      setUserProfile(prev => ({
        ...prev,
        coins: prev.coins + coinsGained,
        diamonds: Math.max(0, prev.diamonds + diamondsGained),
        points: Math.max(0, prev.points + pointsGained),
        winCount: prev.winCount + (isUserWin ? 1 : 0),
        lossCount: prev.lossCount + (isUserWin ? 0 : 1)
      }));
    }

    // Advance daily missions progress
    const isUserWin = winner === 'p1';
    updateMissionProgress('play_matches', 1);
    if (isUserWin) {
      updateMissionProgress('win_matches', 1);
    }
    updateMissionProgress('play_rounds', scoreP1 + scoreP2);
  };

  // Cleanup effect
  useEffect(() => {
    return () => {
      if (socket) socket.disconnect();
    };
  }, [socket]);

  // Determine dynamic gradient styling based on chosen dashboard color
  const getDashboardTheme = (colorId: string) => {
    const col = DASHBOARD_COLORS.find(c => c.id === colorId) || DASHBOARD_COLORS[0];
    return {
      bgGradient: col.bgGradient,
      accentColor: col.accentColor,
      glowColor: col.glowColor
    };
  };

  const themeStyle = getDashboardTheme(userProfile.selectedColor);

  return (
    <div className={`min-h-screen text-white flex flex-col justify-between font-sans antialiased overflow-x-hidden relative transition-all duration-300 bg-gradient-to-b ${themeStyle.bgGradient}`}>
      
      {/* Dynamic Background Overlays & Custom Dashboard Ambient Glow */}
      <div className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(circle at center, transparent 0%, rgba(0,0,0,0.7) 100%), ${themeStyle.glowColor}` }} />
      
      {/* Header Navigation with Interactive Modals links */}
      <header className="flex items-center justify-between px-6 md:px-10 h-20 border-b border-white/5 relative z-20">
        <div className="flex items-center gap-3">
          <div className="w-6 h-6 flex items-center justify-center rounded-sm" style={{ backgroundColor: themeStyle.accentColor }}>
            <div className="w-3.5 h-3.5 bg-black rounded-full" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm md:text-base font-bold tracking-[0.25em] uppercase text-white">Pong Pro</span>
            <span className="text-[8px] tracking-[0.2em] uppercase text-yellow-500/70">Beta Version</span>
          </div>
        </div>

        {/* Stats Summary & Customization Buttons shortcuts inside Header */}
        <div className="hidden md:flex items-center gap-4 text-xs font-bold tracking-widest text-white/50">
          <div className="flex items-center gap-1.5 px-2 py-1 bg-white/5 border border-white/5 rounded-sm">
            <User className="w-3.5 h-3.5 text-white/40" />
            <span className="text-white uppercase truncate max-w-[100px]">{userProfile.name}</span>
          </div>

          <button
            onClick={() => {
              soundEngine.playSelect();
              setActiveScreen('shop');
            }}
            onMouseEnter={() => soundEngine.playHover()}
            className="flex items-center gap-3 bg-black/40 border border-white/5 hover:border-white/20 px-3 py-1.5 rounded-sm transition cursor-pointer"
          >
            <span className="flex items-center gap-1 text-yellow-500 font-bold font-mono">
              <Coins className="w-3.5 h-3.5" /> {userProfile.coins}
            </span>
            <span className="flex items-center gap-1 text-cyan-400 font-bold font-mono">
              <Sparkles className="w-3.5 h-3.5" /> {userProfile.diamonds}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-4 md:gap-8 text-[10px] md:text-[11px] font-bold tracking-widest uppercase text-white/40 select-none">
          <button 
            className="hover:text-white transition cursor-pointer flex items-center gap-1.5 focus:outline-none" 
            onClick={() => {
              const nextMuted = soundEngine.toggleMute();
              setSoundMuted(nextMuted);
              if (!nextMuted) {
                setTimeout(() => soundEngine.playSelect(), 20);
              }
            }}
            onMouseEnter={() => soundEngine.playHover()}
            title={soundMuted ? "Unmute SFX" : "Mute SFX"}
          >
            {soundMuted ? (
              <>
                <VolumeX className="w-3.5 h-3.5 text-red-500" />
                <span className="text-red-500 font-black">MUTED</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 text-yellow-500" />
                <span className="text-white/80 font-black">SFX ON</span>
              </>
            )}
          </button>
          <span 
            className="hover:text-white transition cursor-pointer" 
            onClick={() => {
              soundEngine.playSelect();
              setActiveModal('arena');
            }}
            onMouseEnter={() => soundEngine.playHover()}
          >
            Arena
          </span>
          <span 
            className="hover:text-white transition cursor-pointer" 
            onClick={() => {
              soundEngine.playSelect();
              setActiveModal('controls');
            }}
            onMouseEnter={() => soundEngine.playHover()}
          >
            Controls
          </span>
        </div>
      </header>

      {/* Render Header Information Modal Components */}
      <HeaderModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        userProfile={userProfile}
      />

      <main className="flex-grow flex items-center justify-center p-4 relative z-10 my-4">
        <AnimatePresence mode="wait">
          
          {/* SCREEN 1: THE MAIN MENU */}
          {activeScreen === 'menu' && (
            <motion.div
              key="menu"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="max-w-2xl w-full flex flex-col items-center py-4"
            >
              {/* Clean game title banner */}
              <div className="text-center mb-10 relative select-none">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-sm bg-white/5 text-white/80 text-[10px] font-medium uppercase tracking-[0.25em] border border-white/10 mb-3">
                  Arcade Arena Reloaded
                </span>
                
                <h1 className="text-5xl md:text-7xl font-black text-white tracking-[0.15em] uppercase leading-none filter drop-shadow-[0_0_20px_rgba(255,255,255,0.15)] font-display">
                  PONG<span className="text-yellow-500 font-black">PRO</span>
                </h1>
                
                <p className="text-[11px] tracking-[0.25em] uppercase text-white/40 max-w-sm mx-auto mt-3">
                  Ultimate physics-driven simulation
                </p>
              </div>

              {/* Minimal Card Container for Modes and Customizations */}
              <div className="w-full bg-[#111113]/80 border border-white/5 rounded-sm p-6 md:p-8 shadow-2xl backdrop-blur-md flex flex-col gap-6">
                
                {/* Custom Shop & Tournament Launcher Banners */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-1">
                  
                  {/* Cup 26 Launcher */}
                  <button
                    onClick={() => { soundEngine.playSelect(); setActiveScreen('cup26'); }}
                    onMouseEnter={() => soundEngine.playHover()}
                    className="p-4 bg-gradient-to-r from-amber-950/20 to-yellow-950/20 hover:from-amber-950/40 hover:to-yellow-950/40 border border-yellow-500/15 hover:border-yellow-500/30 rounded-sm text-left transition duration-200 cursor-pointer flex items-center gap-4 group"
                  >
                    <div className="p-3 bg-yellow-500/10 text-yellow-500 rounded-sm group-hover:scale-105 transition">
                      <Trophy className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-[10px] font-bold text-yellow-500 uppercase tracking-[0.2em]">Play Cup 26</h4>
                      <p className="text-[9px] text-white/40 mt-0.5 leading-normal uppercase">Select a nation & win the World Cup</p>
                    </div>
                  </button>

                  {/* Profile & Custom Deck Shop */}
                  <button
                    onClick={() => { soundEngine.playSelect(); setActiveScreen('shop'); }}
                    onMouseEnter={() => soundEngine.playHover()}
                    className="p-4 bg-gradient-to-r from-blue-950/20 to-indigo-950/20 hover:from-blue-950/40 hover:to-indigo-950/40 border border-blue-500/15 hover:border-blue-500/30 rounded-sm text-left transition duration-200 cursor-pointer flex items-center gap-4 group"
                  >
                    <div className="p-3 bg-blue-500/10 text-blue-400 rounded-sm group-hover:scale-105 transition">
                      <ShoppingBag className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-[10px] font-bold text-blue-400 uppercase tracking-[0.2em]">Customization Shop</h4>
                      <p className="text-[9px] text-white/40 mt-0.5 leading-normal uppercase">Change nickname & buy dashboard colors</p>
                    </div>
                  </button>

                </div>

                {/* START MATCH & KEYBOARD CONTROLS (At the top of the menu card!) */}
                <div className="bg-white/[0.03] border border-white/10 p-4 rounded-sm flex flex-col md:flex-row items-center justify-between gap-4 mb-2 select-none shadow-[inset_0_0_12px_rgba(255,255,255,0.02)] font-display text-left">
                  <div className="flex items-center gap-3 text-left">
                    <div className="p-2.5 bg-white/5 rounded-sm border border-white/10 text-white/60 hidden sm:flex gap-2">
                      <Keyboard className="w-5 h-5 text-yellow-500 animate-pulse" />
                      <MousePointer2 className="w-5 h-5 text-yellow-500 animate-pulse" />
                    </div>
                    <div>
                      <div className="text-[9px] font-black text-yellow-500 uppercase tracking-[0.25em]">READY TO PLAY</div>
                      <div className="text-[10px] text-white/70 mt-1 leading-relaxed tracking-wider font-extrabold font-display">
                        Left: <span className="text-white font-black">W / S</span> • Right: <span className="text-white font-black">↑ / ↓</span> • <span className="text-white font-black">Mouse</span> • Touch to Slide.
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => handleStartLocalGame(selectedMode)}
                    onMouseEnter={() => soundEngine.playHover()}
                    className="w-full md:w-auto px-12 py-4 bg-white hover:bg-yellow-500 hover:text-black text-black font-black uppercase tracking-[0.2em] text-[11px] transition-all duration-200 shadow-[0_0_30px_rgba(255,255,255,0.2)] hover:shadow-[0_0_30px_rgba(234,179,8,0.45)] hover:scale-[1.04] rounded-sm cursor-pointer"
                  >
                    🚀 START MATCH NOW
                  </button>
                </div>

                {/* Section A: Mode selection */}
                <div>
                  <h3 className="text-[10px] font-bold text-white/40 uppercase tracking-[0.2em] mb-3 select-none text-left">Select Battle Arena</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    
                    {/* vs Computer AI */}
                    <button
                      onClick={() => { soundEngine.playSelect(); setSelectedMode('ai'); }}
                      onMouseEnter={() => soundEngine.playHover()}
                      className={`flex flex-col items-center justify-center p-5 rounded-sm border transition-all duration-200 cursor-pointer ${
                        selectedMode === 'ai'
                          ? 'bg-white border-white text-black shadow-[0_0_20px_rgba(255,255,255,0.15)] scale-[1.02]'
                          : 'bg-transparent border-white/10 hover:border-white/30 text-white/60 hover:text-white'
                      }`}
                    >
                      <div className={`p-2.5 rounded-sm mb-3 ${selectedMode === 'ai' ? 'bg-black/5 text-black' : 'bg-white/5 text-white/60'}`}>
                        <Cpu className="w-5 h-5" />
                      </div>
                      <span className="font-bold text-[11px] uppercase tracking-widest">VS Computer AI</span>
                      <span className={`text-[10px] text-center mt-1.5 ${selectedMode === 'ai' ? 'text-black/60' : 'text-white/40'}`}>Play solo against smart AI engines.</span>
                    </button>

                    {/* Local 2 Player */}
                    <button
                      onClick={() => { soundEngine.playSelect(); setSelectedMode('local'); }}
                      onMouseEnter={() => soundEngine.playHover()}
                      className={`flex flex-col items-center justify-center p-5 rounded-sm border transition-all duration-200 cursor-pointer ${
                        selectedMode === 'local'
                          ? 'bg-white border-white text-black shadow-[0_0_20px_rgba(255,255,255,0.15)] scale-[1.02]'
                          : 'bg-transparent border-white/10 hover:border-white/30 text-white/60 hover:text-white'
                      }`}
                    >
                      <div className={`p-2.5 rounded-sm mb-3 ${selectedMode === 'local' ? 'bg-black/5 text-black' : 'bg-white/5 text-white/60'}`}>
                        <Users className="w-5 h-5" />
                      </div>
                      <span className="font-bold text-[11px] uppercase tracking-widest">Local 2P Co-Op</span>
                      <span className={`text-[10px] text-center mt-1.5 ${selectedMode === 'local' ? 'text-black/60' : 'text-white/40'}`}>Share the screen and keyboard.</span>
                    </button>

                    {/* Online Realtime Multiplayer */}
                    <button
                      onClick={handleSelectOnlineMode}
                      onMouseEnter={() => soundEngine.playHover()}
                      className="flex flex-col items-center justify-center p-5 rounded-sm border border-white/10 hover:border-white/30 bg-transparent text-white/60 hover:text-white transition-all duration-200 cursor-pointer group"
                    >
                      <div className="p-2.5 rounded-sm mb-3 bg-white/5 text-white/60 group-hover:text-white transition">
                        <Swords className="w-5 h-5" />
                      </div>
                      <span className="font-bold text-[11px] uppercase tracking-widest">Online Matches</span>
                      <span className="text-[10px] text-white/40 text-center mt-1.5 group-hover:text-white/60">Authorized server-side matches.</span>
                    </button>
                    
                  </div>
                </div>

                {/* Section B: Dynamic AI Difficulty Selector & Match Settings */}
                {(selectedMode === 'ai' || selectedMode === 'local' || activeScreen === 'menu') && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="border-t border-white/5 pt-5 space-y-5"
                  >
                    {/* Control Scheme Selector */}
                    <div>
                      <h3 className="text-[10px] font-bold text-white/40 uppercase tracking-[0.2em] mb-3">Input Control System</h3>
                      <div className="flex gap-3">
                        <button
                          onClick={() => { soundEngine.playSelect(); setControlType('keyboard'); }}
                          className={`flex-1 p-3 rounded-sm border transition-all ${controlType === 'keyboard' ? 'bg-white text-black border-white' : 'bg-white/5 text-white/60 border-white/10 hover:border-white/20 cursor-pointer'}`}
                        >
                          <div className="font-bold text-xs uppercase tracking-wider mb-1 flex items-center justify-center gap-2">
                            <Keyboard className="w-4 h-4" /> Keyboard
                          </div>
                          <div className="text-[9px] opacity-70">W/S or Arrow Keys</div>
                        </button>
                        <button
                          onClick={() => { soundEngine.playSelect(); setControlType('mouse'); }}
                          className={`flex-1 p-3 rounded-sm border transition-all ${controlType === 'mouse' ? 'bg-white text-black border-white' : 'bg-white/5 text-white/60 border-white/10 hover:border-white/20 cursor-pointer'}`}
                        >
                          <div className="font-bold text-xs uppercase tracking-wider mb-1 flex items-center justify-center gap-2">
                            <MousePointer2 className="w-4 h-4" /> Mouse / Touch
                          </div>
                          <div className="text-[9px] opacity-70">Smooth Cursor Tracking</div>
                        </button>
                      </div>
                    </div>

                    {selectedMode === 'ai' && (
                      <DifficultySelector
                        selectedDifficulty={selectedDifficulty}
                        onSelectDifficulty={setSelectedDifficulty}
                      />
                    )}

                    {/* Arena Match Settings Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white/[0.02] border border-white/5 p-4 rounded-sm text-left">
                      {/* Target Score Selection */}
                      <div>
                        <label className="text-[9px] font-bold text-white/40 uppercase tracking-[0.2em] block mb-2">
                          Winning Point Goal
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {[3, 5, 7, 10, 15].map(pts => (
                            <button
                              key={pts}
                              onClick={() => {
                                soundEngine.playSelect();
                                setCustomTargetScore(pts);
                              }}
                              onMouseEnter={() => soundEngine.playHover()}
                              className={`px-3 py-1.5 rounded-sm border text-[10px] font-mono font-bold transition cursor-pointer ${
                                customTargetScore === pts
                                  ? 'bg-white border-white text-black'
                                  : 'bg-transparent border-white/10 text-white/60 hover:border-white/30 hover:text-white'
                              }`}
                            >
                              {pts} Pts
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Total Match Rounds */}
                      <div>
                        <label className="text-[9px] font-bold text-white/40 uppercase tracking-[0.2em] block mb-2">
                          Match Rounds (Best of)
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {[1, 3, 5].map(rounds => (
                            <button
                              key={rounds}
                              onClick={() => {
                                soundEngine.playSelect();
                                setCustomTotalRounds(rounds);
                              }}
                              onMouseEnter={() => soundEngine.playHover()}
                              className={`px-3 py-1.5 rounded-sm border text-[10px] font-mono font-bold transition cursor-pointer ${
                                customTotalRounds === rounds
                                  ? 'bg-white border-white text-black'
                                  : 'bg-transparent border-white/10 text-white/60 hover:border-white/30 hover:text-white'
                              }`}
                            >
                              {rounds === 1 ? '1 Round' : `Best of ${rounds}`}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* User Team Selector */}
                      <div>
                        <label className="text-[9px] font-bold text-white/40 uppercase tracking-[0.2em] block mb-2">
                          Your Country Code
                        </label>
                        <select
                          value={customUserTeam}
                          onChange={e => {
                            soundEngine.playSelect();
                            setCustomUserTeam(e.target.value);
                          }}
                          className="w-full bg-[#111113] border border-white/10 hover:border-white/20 text-white/80 rounded-sm p-2 text-xs font-bold tracking-wider outline-none cursor-pointer focus:border-white/40 transition"
                        >
                          {COUNTRY_CODES.map(code => (
                            <option key={code} value={code}>
                              {getTeamFlag(code)} {code}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Opponent Team Selector */}
                      <div>
                        <label className="text-[9px] font-bold text-white/40 uppercase tracking-[0.2em] block mb-2">
                          {selectedMode === 'ai' ? 'Opponent Country Code' : 'Player 2 Country Code'}
                        </label>
                        <select
                          value={customOpponentTeam}
                          onChange={e => {
                            soundEngine.playSelect();
                            setCustomOpponentTeam(e.target.value);
                          }}
                          className="w-full bg-[#111113] border border-white/10 hover:border-white/20 text-white/80 rounded-sm p-2 text-xs font-bold tracking-wider outline-none cursor-pointer focus:border-white/40 transition"
                        >
                          {COUNTRY_CODES.filter(code => code !== customUserTeam).map(code => (
                            <option key={code} value={code}>
                              {getTeamFlag(code)} {code}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* Section C: Theme Skin selection */}
                <div className="border-t border-white/5 pt-5">
                  <ThemeSelector selectedTheme={selectedTheme} onSelectTheme={setSelectedTheme} userProfile={userProfile} onUpdateProfile={setUserProfile} />
                </div>

                {/* Section D: Daily Missions */}
                <div className="border-t border-white/5 pt-5">
                  <DailyMissions missions={dailyMissions} onClaimReward={handleClaimMissionReward} />
                </div>

              </div>
            </motion.div>
          )}

          {/* SCREEN 2: ONLINE MATCHMAKING LOBBY */}
          {activeScreen === 'lobby' && (
            <motion.div
              key="lobby"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="w-full max-w-md"
            >
              <OnlineLobby
                socket={socket}
                socketConnected={socketConnected}
                onJoinQuickMatch={() => {
                  if (socket) socket.emit('join_quick_match');
                }}
                onCreateCustomRoom={() => {
                  if (socket) socket.emit('create_custom_room');
                }}
                onJoinCustomRoom={(code) => {
                  if (socket) socket.emit('join_custom_room', code);
                }}
                onBack={handleLeaveGame}
              />
            </motion.div>
          )}

          {/* SCREEN 3: SHOP DECK PANEL */}
          {activeScreen === 'shop' && (
            <motion.div
              key="shop"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="w-full"
            >
              <ShopPanel
                userProfile={userProfile}
                onUpdateProfile={(updated) => setUserProfile(prev => ({ ...prev, ...updated }))}
                onBack={() => setActiveScreen('menu')}
              />
            </motion.div>
          )}

          {/* SCREEN 4: FIFA CUP 26 TOURNAMENT PANEL */}
          {activeScreen === 'cup26' && (
            <motion.div
              key="cup26"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="w-full"
            >
              <CupTournament
                userProfile={userProfile}
                tournament={tournament}
                onUpdateProfile={(updated) => setUserProfile(prev => ({ ...prev, ...updated }))}
                onUpdateTournament={setTournament}
                onPlayMatch={handlePlayTournamentMatch}
                onPlayFriendly={(userTeam, opponentTeam, targetScore, totalRounds) => {
                  setSelectedMode('cup26');
                  setSelectedTheme('soccer');
                  setCustomUserTeam(userTeam);
                  setCustomOpponentTeam(opponentTeam);
                  setCustomTargetScore(targetScore);
                  setCustomTotalRounds(totalRounds);
                  setActiveTournamentMatchId(null);
                  setActiveScreen('playing');
                }}
                onBackToMenu={() => setActiveScreen('menu')}
              />
            </motion.div>
          )}

          {/* SCREEN 5: ACTIVE PLAYGROUND FIELD */}
          {activeScreen === 'playing' && (
            <motion.div
              key="playing"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="w-full"
            >
              {/* Forfeit Alert notification banner */}
              {forfeitAlert && (
                <div className="flex items-center gap-2.5 max-w-lg mx-auto bg-red-950/20 border border-red-500/30 text-red-400 rounded-sm px-4 py-3 mb-3 text-[11px] select-none uppercase tracking-wider">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <p className="font-semibold">{forfeitAlert}</p>
                </div>
              )}

              {(() => {
                let userTeamCode = 'USA';
                let opponentTeamCode = 'GER';
                let currentTargetScore = customTargetScore;
                let currentTotalRounds = customTotalRounds;

                if (selectedMode === 'cup26') {
                  if (activeTournamentMatchId && tournament) {
                    userTeamCode = tournament.selectedTeam;
                    const activeMatch = tournament.matches.find(m => m.id === activeTournamentMatchId);
                    opponentTeamCode = activeMatch ? activeMatch.opponent : 'GER';
                    currentTargetScore = 7; // tournament standard
                    currentTotalRounds = 1; // tournament standard
                  } else {
                    userTeamCode = customUserTeam;
                    opponentTeamCode = customOpponentTeam;
                    currentTargetScore = customTargetScore;
                    currentTotalRounds = customTotalRounds;
                  }
                } else {
                  userTeamCode = customUserTeam;
                  opponentTeamCode = customOpponentTeam;
                  currentTargetScore = customTargetScore;
                  currentTotalRounds = customTotalRounds;
                }

                return (
                  <GameCanvas
                    key={selectedTheme}
                    mode={selectedMode || 'ai'}
                    theme={selectedTheme}
                    difficulty={selectedDifficulty}
                    socket={socket}
                    roomId={roomId}
                    role={role}
                    p1ScoreOnline={p1ScoreOnline}
                    p2ScoreOnline={p2ScoreOnline}
                    isOnlineGameOver={isOnlineGameOver}
                    onlineWinner={onlineWinner}
                    onLeaveGame={handleLeaveGame}
                    onGameFinished={handleGameFinished}
                    userTeam={userTeamCode}
                    opponentTeam={opponentTeamCode}
                    targetScore={currentTargetScore}
                    totalRounds={currentTotalRounds}
                    controlType={controlType}
                  />
                );
              })()}
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* Footer copyright and latency monitors */}
      <footer className="h-20 bg-[#070708] border-t border-white/5 flex items-center justify-between px-6 md:px-10 z-10 text-[10px] text-white/40 tracking-[0.2em] uppercase select-none">
        <div>Pong Pro • Cup 26 Special Edition</div>
        <div className="hidden md:block">Latency: 14ms • Framerate: 120 FPS</div>
      </footer>

    </div>
  );
}
