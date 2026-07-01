import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Trophy, Users, Shield, Calendar, Play, Lock, AlertTriangle, RefreshCw, Star, Coins, Sparkles, ChevronLeft } from 'lucide-react';
import { TournamentState, TournamentMatch, UserProfile } from '../types';
import { soundEngine } from '../utils/soundEngine';

// The actual Cup 2026 Groups based on the provided draw image
export const CUP_GROUPS = [
  { name: 'Group A', teams: ['MEX', 'RSA', 'KOR', 'UEF (D)'], flags: ['🇲🇽', '🇿🇦', '🇰🇷', '🇪🇺'] },
  { name: 'Group B', teams: ['CAN', 'UEF (A)', 'QAT', 'SUI'], flags: ['🇨🇦', '🇪🇺', '🇶🇦', '🇨🇭'] },
  { name: 'Group C', teams: ['BRA', 'MAR', 'HAI', 'SCO'], flags: ['🇧🇷', '🇲🇦', '🇭🇹', '🏴󠁧󠁢󠁳󠁣󠁴󠁿'] },
  { name: 'Group D', teams: ['USA', 'PAR', 'AUS', 'UEF (C)'], flags: ['🇺🇸', '🇵🇾', '🇦🇺', '🇪🇺'] },
  { name: 'Group E', teams: ['GER', 'CUW', 'CIV', 'ECU'], flags: ['🇩🇪', '🇨🇼', '🇨🇮', '🇪🇨'] },
  { name: 'Group F', teams: ['NED', 'JPN', 'UEF (B)', 'TUN'], flags: ['🇳🇱', '🇯🇵', '🇪🇺', '🇹🇳'] },
  { name: 'Group G', teams: ['BEL', 'EGY', 'IRN', 'NZL'], flags: ['🇧🇪', '🇪🇬', '🇮🇷', '🇳🇿'] },
  { name: 'Group H', teams: ['ESP', 'CPV', 'KSA', 'URU'], flags: ['🇪🇸', '🇨🇻', '🇸🇦', '🇺🇾'] },
  { name: 'Group I', teams: ['FRA', 'SEN', 'CUP (2)', 'NOR'], flags: ['🇫🇷', '🇸🇳', '🌐', '🇳🇴'] },
  { name: 'Group J', teams: ['ARG', 'ALG', 'AUT', 'JOR'], flags: ['🇦🇷', '🇩🇿', '🇦🇹', '🇯🇴'] },
  { name: 'Group K', teams: ['POR', 'CUP (1)', 'UZB', 'COL'], flags: ['🇵🇹', '🌐', '🇺🇿', '🇨🇴'] },
  { name: 'Group L', teams: ['ENG', 'CRO', 'GHA', 'PAN'], flags: ['🏴󠁧󠁢󠁥󠁮󠁧󠁿', '🇭🇷', '🇬🇭', '🇵🇦'] }
];

// Helper to get flag emoji for any country name
export const getTeamFlag = (team: string): string => {
  for (const group of CUP_GROUPS) {
    const idx = group.teams.indexOf(team);
    if (idx !== -1) return group.flags[idx];
  }
  if (team === 'USA') return '🇺🇸';
  if (team === 'MEX') return '🇲🇽';
  if (team === 'CAN') return '🇨🇦';
  if (team === 'BRA') return '🇧🇷';
  if (team === 'ARG') return '🇦🇷';
  if (team === 'FRA') return '🇫🇷';
  if (team === 'GER') return '🇩🇪';
  if (team === 'ESP') return '🇪🇸';
  if (team === 'ENG') return '🏴󠁧󠁢󠁥󠁮󠁧󠁿';
  if (team === 'ITA') return '🇮🇹';
  return '🌐';
};

interface CupTournamentProps {
  userProfile: UserProfile;
  tournament: TournamentState | null;
  onUpdateProfile: (updated: Partial<UserProfile>) => void;
  onUpdateTournament: (updated: TournamentState | null) => void;
  onPlayMatch: (opponent: string, matchId: string) => void;
  onPlayFriendly?: (userTeam: string, opponentTeam: string, targetScore: number, totalRounds: number) => void;
  onBackToMenu: () => void;
}

export default function CupTournament({
  userProfile,
  tournament,
  onUpdateProfile,
  onUpdateTournament,
  onPlayMatch,
  onPlayFriendly,
  onBackToMenu
}: CupTournamentProps) {
  const [selectedGroupIndex, setSelectedGroupIndex] = useState(0);
  const [shopError, setShopError] = useState<string | null>(null);
  
  // Custom Confirmation Dialog overlays for iframe compatibility
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [confirmAbandon, setConfirmAbandon] = useState(false);

  // Tournament screen sub-modes: Campaign vs Quick Match Friendly
  const [tournamentSubMode, setTournamentSubMode] = useState<'campaign' | 'friendly'>('campaign');
  const [friendlyUser, setFriendlyUser] = useState('USA');
  const [friendlyOpponent, setFriendlyOpponent] = useState('GER');
  const [friendlyTargetScore, setFriendlyTargetScore] = useState(7);
  const [friendlyTotalRounds, setFriendlyTotalRounds] = useState(1);

  const FRIENDLY_COUNTRIES = [
    'USA', 'MEX', 'CAN', 'BRA', 'ARG', 'FRA', 'GER', 'ENG',
    'ESP', 'ITA', 'NED', 'POR', 'BEL', 'CRO', 'URU', 'COL',
    'SEN', 'MAR', 'JPN', 'KOR', 'AUS', 'SUI', 'SWE', 'DEN',
    'POL', 'AUT', 'UKR', 'TUR', 'SCO'
  ];

  // Initialize a new tournament
  const handleSelectTeam = (teamName: string, groupName: string, groupTeams: string[]) => {
    // Generate the matches
    const opponents = groupTeams.filter(t => t !== teamName);
    const initialMatches: TournamentMatch[] = [
      { id: 'g1', round: 'group1', opponent: opponents[0], played: false },
      { id: 'g2', round: 'group2', opponent: opponents[1], played: false },
      { id: 'g3', round: 'group3', opponent: opponents[2], played: false }
    ];

    const initialStandings = groupTeams.map(t => ({
      team: t,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      points: 0
    }));

    const newState: TournamentState = {
      selectedTeam: teamName,
      groupName,
      groupTeams,
      currentStage: 'group',
      currentMatchIndex: 0,
      matches: initialMatches,
      groupStandings: initialStandings
    };

    onUpdateTournament(newState);
    setShopError(null);
  };

  const handleRestartTournament = () => {
    if (!tournament) return;
    handleSelectTeam(tournament.selectedTeam, tournament.groupName, tournament.groupTeams);
    setConfirmRestart(false);
  };

  const handleQuitTournament = () => {
    onUpdateTournament(null);
    setConfirmAbandon(false);
  };

  // Pay coins/diamonds to revive if eliminated or if they want a replay
  const handlePayWildcard = () => {
    if (userProfile.diamonds < 10 && userProfile.coins < 300) {
      setShopError('Wildcard access costs 10 Diamonds or 300 Coins.');
      return;
    }

    // Process payment
    if (userProfile.diamonds >= 10) {
      onUpdateProfile({ diamonds: userProfile.diamonds - 10 });
    } else {
      onUpdateProfile({ coins: userProfile.coins - 300 });
    }

    if (!tournament) return;

    // Advance user to Round of 32 anyway (Wildcard entry!)
    const knockoutMatches: TournamentMatch[] = [
      { id: 'r32', round: 'r32', opponent: getRandomKnockoutOpponent(), played: false }
    ];

    onUpdateTournament({
      ...tournament,
      currentStage: 'r32',
      matches: [...tournament.matches, ...knockoutMatches]
    });
    setShopError(null);
  };

  // Pay to retry a failed knockout match
  const handleBuyReplay = () => {
    if (userProfile.diamonds < 4 && userProfile.coins < 150) {
      setShopError('Match Replay Ticket costs 4 Diamonds or 150 Coins.');
      return;
    }

    // Process payment
    if (userProfile.diamonds >= 4) {
      onUpdateProfile({ diamonds: userProfile.diamonds - 4 });
    } else {
      onUpdateProfile({ coins: userProfile.coins - 150 });
    }

    if (!tournament) return;

    // Reset the last match so they can replay it
    const lastMatchIndex = tournament.matches.length - 1;
    const updatedMatches = [...tournament.matches];
    updatedMatches[lastMatchIndex] = {
      ...updatedMatches[lastMatchIndex],
      played: false,
      userScore: undefined,
      opponentScore: undefined,
      winner: undefined
    };

    onUpdateTournament({
      ...tournament,
      currentStage: tournament.currentStage === 'eliminated' ? getPrevStage(tournament.matches) : tournament.currentStage,
      matches: updatedMatches
    });
    setShopError(null);
  };

  const getPrevStage = (matches: TournamentMatch[]) => {
    const lastMatch = matches[matches.length - 1];
    if (lastMatch.round === 'group3') return 'group';
    return lastMatch.round as any;
  };

  const getRandomKnockoutOpponent = () => {
    const allOpponents = CUP_GROUPS.flatMap(g => g.teams).filter(t => t !== tournament?.selectedTeam);
    return allOpponents[Math.floor(Math.random() * allOpponents.length)];
  };

  // Helper to get active group index
  const activeGroup = CUP_GROUPS[selectedGroupIndex];

  // If tournament has not started, show Team Select screen
  if (!tournament) {
    return (
      <div className="max-w-4xl w-full mx-auto p-4 md:p-6 bg-[#111113]/90 border border-white/5 rounded-sm shadow-2xl backdrop-blur-md select-none font-display tracking-wide text-white">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-6">
          <button
            onClick={() => {
              soundEngine.playSwipe();
              onBackToMenu();
            }}
            onMouseEnter={() => soundEngine.playHover()}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/5 rounded-sm text-xs font-bold uppercase tracking-wider text-white/70 transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" /> Menu
          </button>
          <div className="text-center">
            <h2 className="text-base font-bold uppercase tracking-[0.25em] text-white flex items-center justify-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500 animate-pulse" /> Cup 26 Arena
            </h2>
            <p className="text-[9px] text-white/40 uppercase tracking-[0.15em] mt-0.5">World Edition</p>
          </div>
          <div className="w-16" /> {/* Spacer */}
        </div>

        {/* Sub-Mode Tabs */}
        <div className="flex gap-2 justify-center mb-6 border-b border-white/5 pb-4">
          <button
            onClick={() => {
              soundEngine.playSelect();
              setTournamentSubMode('campaign');
            }}
            onMouseEnter={() => soundEngine.playHover()}
            className={`px-4 py-2 rounded-sm text-[10px] font-bold uppercase tracking-widest transition border cursor-pointer ${
              tournamentSubMode === 'campaign'
                ? 'bg-white text-black border-white shadow-[0_0_15px_rgba(255,255,255,0.1)]'
                : 'bg-white/5 border-white/5 text-white/60 hover:text-white hover:bg-white/10'
            }`}
          >
            🏆 Full Campaign
          </button>
          <button
            onClick={() => {
              soundEngine.playSelect();
              setTournamentSubMode('friendly');
            }}
            onMouseEnter={() => soundEngine.playHover()}
            className={`px-4 py-2 rounded-sm text-[10px] font-bold uppercase tracking-widest transition border cursor-pointer ${
              tournamentSubMode === 'friendly'
                ? 'bg-white text-black border-white shadow-[0_0_15px_rgba(255,255,255,0.1)]'
                : 'bg-white/5 border-white/5 text-white/60 hover:text-white hover:bg-white/10'
            }`}
          >
            ⚡ Quick Match Mode
          </button>
        </div>

        {tournamentSubMode === 'friendly' ? (
          <div className="bg-black/60 border border-white/5 p-6 rounded-sm mb-6 text-center">
            <span className="text-[9px] font-bold text-yellow-500 uppercase tracking-[0.3em] block mb-1">Friendly Setup</span>
            <h3 className="text-xl font-bold tracking-widest text-white uppercase mb-5">Quick Friendly Match</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl mx-auto mb-6 text-left">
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
                        setFriendlyTargetScore(pts);
                      }}
                      onMouseEnter={() => soundEngine.playHover()}
                      className={`px-3 py-1.5 rounded-sm border text-[10px] font-mono font-bold transition cursor-pointer ${
                        friendlyTargetScore === pts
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
                        setFriendlyTotalRounds(rounds);
                      }}
                      onMouseEnter={() => soundEngine.playHover()}
                      className={`px-3 py-1.5 rounded-sm border text-[10px] font-mono font-bold transition cursor-pointer ${
                        friendlyTotalRounds === rounds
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
                  Represent Your Country
                </label>
                <select
                  value={friendlyUser}
                  onChange={e => {
                    soundEngine.playSelect();
                    setFriendlyUser(e.target.value);
                  }}
                  className="w-full bg-[#111113] border border-white/10 hover:border-white/20 text-white/80 rounded-sm p-2.5 text-xs font-bold tracking-wider outline-none cursor-pointer focus:border-white/40 transition"
                >
                  {FRIENDLY_COUNTRIES.map(code => (
                    <option key={code} value={code}>
                      {getTeamFlag(code)} {code}
                    </option>
                  ))}
                </select>
              </div>

              {/* Opponent Team Selector */}
              <div>
                <label className="text-[9px] font-bold text-white/40 uppercase tracking-[0.2em] block mb-2">
                  Select Opponent Country
                </label>
                <select
                  value={friendlyOpponent}
                  onChange={e => {
                    soundEngine.playSelect();
                    setFriendlyOpponent(e.target.value);
                  }}
                  className="w-full bg-[#111113] border border-white/10 hover:border-white/20 text-white/80 rounded-sm p-2.5 text-xs font-bold tracking-wider outline-none cursor-pointer focus:border-white/40 transition"
                >
                  {FRIENDLY_COUNTRIES.filter(code => code !== friendlyUser).map(code => (
                    <option key={code} value={code}>
                      {getTeamFlag(code)} {code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              onClick={() => onPlayFriendly && onPlayFriendly(friendlyUser, friendlyOpponent, friendlyTargetScore, friendlyTotalRounds)}
              className="px-10 py-3.5 bg-yellow-500 hover:bg-yellow-400 text-black font-extrabold uppercase tracking-[0.2em] text-[11px] rounded-sm transition duration-150 shadow-[0_0_20px_rgba(234,179,8,0.2)] cursor-pointer"
            >
              Kickoff Quick Match Friendly
            </button>
          </div>
        ) : (
          <>
            <p className="text-[10px] text-white/40 tracking-wider text-center uppercase max-w-xl mx-auto mb-6">
              Select one of the 48 qualified countries below to represent them in the official fixture tournament. Win matches to earn points, coins and diamonds!
            </p>

            {/* Group Selector Tab Buttons */}
            <div className="flex flex-wrap gap-1.5 justify-center mb-6 max-h-[85px] overflow-y-auto p-1 border border-white/5 bg-black/40 rounded-sm">
              {CUP_GROUPS.map((g, idx) => (
                <button
                  key={g.name}
                  onClick={() => setSelectedGroupIndex(idx)}
                  className={`px-3 py-1.5 rounded-sm text-[9px] font-bold uppercase tracking-wider transition border cursor-pointer ${
                    selectedGroupIndex === idx
                      ? 'bg-white text-black border-white'
                      : 'bg-white/5 border-white/5 text-white/60 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {g.name}
                </button>
              ))}
            </div>

            {/* Selected Group Squads Grid */}
            <div className="bg-black/60 border border-white/5 p-6 rounded-sm mb-6 text-center">
              <span className="text-[9px] font-bold text-amber-500 uppercase tracking-[0.3em] block mb-1">Active Bracket Group</span>
              <h3 className="text-xl font-bold tracking-widest text-white uppercase mb-5">{activeGroup.name}</h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                {activeGroup.teams.map((team, tIdx) => (
                  <button
                    key={team}
                    onClick={() => handleSelectTeam(team, activeGroup.name, activeGroup.teams)}
                    className="p-5 bg-[#18181b]/60 border border-white/5 hover:border-white/30 rounded-sm transition flex flex-col items-center justify-center text-center group cursor-pointer"
                  >
                    <span className="text-3xl mb-3 filter drop-shadow-md group-hover:scale-110 transition duration-200">
                      {activeGroup.flags[tIdx]}
                    </span>
                    <span className="text-xs font-bold uppercase tracking-widest text-white mt-1">{team}</span>
                    <span className="text-[9px] text-white/30 uppercase tracking-widest mt-2 bg-white/5 px-2.5 py-0.5 rounded-sm group-hover:bg-white/10 group-hover:text-white transition">
                      Select Team
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Cup 26 Info Footer Banner */}
        <div className="flex items-center gap-4 p-4 bg-[#1e1b4b]/20 border border-indigo-500/10 rounded-sm text-left">
          <div className="p-3 bg-indigo-500/10 text-indigo-400 rounded-sm shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white">Championship Trophy Rewards</h4>
            <p className="text-[9px] text-white/40 leading-normal mt-1">
              Advance through the Group stages into the Round of 32. Winning the Finals crowns you the World Champion, earning a grand bonus of <span className="text-yellow-500 font-bold">500 Coins</span> and <span className="text-cyan-400 font-semibold">+30 Diamonds</span>!
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Active Tournament Dashboard Screen!
  const userTeamFlag = getTeamFlag(tournament.selectedTeam);
  const activeMatch = tournament.matches.find(m => !m.played);
  const playedMatches = tournament.matches.filter(m => m.played);

  return (
    <div className="max-w-4xl w-full mx-auto p-4 md:p-6 bg-[#111113]/90 border border-white/5 rounded-sm shadow-2xl backdrop-blur-md select-none font-display tracking-wide text-white">
      
      {/* Immersive Game Confirmation Modal for RESTART */}
      {confirmRestart && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="max-w-md w-full bg-[#111113] border-2 border-blue-500/40 p-6 rounded-sm shadow-[0_0_50px_rgba(59,130,246,0.15)] text-center font-display"
          >
            <div className="w-16 h-16 bg-blue-500/10 border border-blue-500/30 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
              <RefreshCw className="w-8 h-8 text-blue-400" />
            </div>
            <h3 className="text-lg font-black tracking-widest text-white uppercase mb-2">
              RESTART CAMPAIGN?
            </h3>
            <p className="text-xs text-white/60 uppercase tracking-wider mb-6 leading-relaxed">
              ARE YOU SURE YOU WANT TO RESET ALL MATCHES AND STANDINGS FOR <span className="text-blue-400 font-black">{tournament.selectedTeam}</span>? CURRENT PROGRESS WILL BE LOST.
            </p>
            <div className="flex gap-3 justify-center">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSwipe();
                  handleRestartTournament();
                }}
                onMouseEnter={() => soundEngine.playHover()}
                className="px-6 py-2.5 bg-blue-500 hover:bg-blue-400 text-black font-extrabold uppercase tracking-widest text-[10px] rounded-sm transition cursor-pointer"
              >
                YES, RESTART
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSelect();
                  setConfirmRestart(false);
                }}
                onMouseEnter={() => soundEngine.playHover()}
                className="px-6 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 font-extrabold uppercase tracking-widest text-[10px] rounded-sm transition cursor-pointer"
              >
                CANCEL
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Immersive Game Confirmation Modal for ABANDON */}
      {confirmAbandon && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="max-w-md w-full bg-[#111113] border-2 border-red-500/40 p-6 rounded-sm shadow-[0_0_50px_rgba(239,68,68,0.15)] text-center font-display"
          >
            <div className="w-16 h-16 bg-red-500/10 border border-red-500/30 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
              <Trophy className="w-8 h-8 text-red-400" />
            </div>
            <h3 className="text-lg font-black tracking-widest text-white uppercase mb-2">
              ABANDON & RESELECT NATION?
            </h3>
            <p className="text-xs text-white/60 uppercase tracking-wider mb-6 leading-relaxed">
              ARE YOU SURE YOU WANT TO RETIRE FROM THIS WORLD CUP EDITION? THIS WILL RESET YOUR CURRENT PROGRESS AND RETURN YOU TO THE TEAM SELECTOR TO CHOOSE A NEW NATION.
            </p>
            <div className="flex gap-3 justify-center">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSwipe();
                  handleQuitTournament();
                }}
                onMouseEnter={() => soundEngine.playHover()}
                className="px-6 py-2.5 bg-red-500 hover:bg-red-400 text-white font-extrabold uppercase tracking-widest text-[10px] rounded-sm transition cursor-pointer"
              >
                YES, RESELECT TEAM
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSelect();
                  setConfirmAbandon(false);
                }}
                onMouseEnter={() => soundEngine.playHover()}
                className="px-6 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 font-extrabold uppercase tracking-widest text-[10px] rounded-sm transition cursor-pointer"
              >
                CANCEL
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Active Tournament Title bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between border-b border-white/5 pb-5 mb-6 gap-4">
        <div className="flex items-center gap-3.5">
          <span className="text-4xl filter drop-shadow-md">{userTeamFlag}</span>
          <div className="text-left">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold tracking-widest text-white uppercase">{tournament.selectedTeam}</h2>
              <span className="text-[9px] bg-white/15 text-white/70 px-2 py-0.5 rounded-sm border border-white/5 uppercase tracking-widest font-bold">
                {tournament.currentStage === 'group' ? 'Group Stage' : tournament.currentStage.toUpperCase()}
              </span>
            </div>
            <p className="text-[9px] text-white/40 uppercase tracking-widest mt-1">
              Cup 26 Tournament Campaign
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Show wallet quickly in tourney */}
          <div className="flex items-center gap-3 bg-black/40 border border-white/5 px-3 py-1.5 rounded-sm text-xs">
            <span className="flex items-center gap-1 font-mono text-yellow-500 font-bold">
              <Coins className="w-3.5 h-3.5" /> {userProfile.coins}
            </span>
            <span className="flex items-center gap-1 font-mono text-cyan-400 font-bold">
              <Sparkles className="w-3.5 h-3.5" /> {userProfile.diamonds}
            </span>
          </div>

          <button
            onClick={() => {
              soundEngine.playSwipe();
              onBackToMenu();
            }}
            onMouseEnter={() => soundEngine.playHover()}
            className="px-3.5 py-1.5 bg-white/5 hover:bg-white/10 border border-white/5 text-white/80 font-bold text-[9px] uppercase tracking-widest rounded-sm transition cursor-pointer flex items-center gap-1"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Return to Menu
          </button>

          <button
            onClick={() => {
              soundEngine.playSelect();
              setConfirmRestart(true);
            }}
            onMouseEnter={() => soundEngine.playHover()}
            className="px-3.5 py-1.5 bg-blue-950/30 hover:bg-blue-950/70 border border-blue-500/20 text-blue-400 hover:text-blue-300 font-extrabold text-[9px] uppercase tracking-widest rounded-sm transition cursor-pointer flex items-center gap-1"
          >
            <RefreshCw className="w-3 h-3" /> Restart Campaign
          </button>

          <button
            onClick={() => {
              soundEngine.playSelect();
              setConfirmAbandon(true);
            }}
            onMouseEnter={() => soundEngine.playHover()}
            className="px-3.5 py-1.5 bg-red-950/40 hover:bg-red-950/80 border border-red-500/10 text-red-400 hover:text-red-300 font-extrabold text-[9px] uppercase tracking-widest rounded-sm transition cursor-pointer"
          >
            Abandon & Reselect
          </button>
        </div>
      </div>

      {/* Error Displays */}
      {shopError && (
        <div className="bg-red-500/15 border border-red-500/25 p-3 rounded-sm text-[10px] text-red-300 uppercase tracking-wider mb-5 text-center">
          {shopError}
        </div>
      )}

      {/* ELIMINATED / FINISHED STATE OVERLAYS */}
      {tournament.currentStage === 'eliminated' && (
        <div className="p-8 border border-red-500/15 bg-red-950/5 text-center rounded-sm mb-6 relative overflow-hidden">
          <div className="inline-flex p-3 bg-red-500/10 text-red-500 rounded-sm mb-4 border border-red-500/20">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h3 className="text-xl font-bold tracking-[0.2em] text-white uppercase mb-2">Eliminated From World Cup</h3>
          <p className="text-[10px] tracking-wider text-white/40 max-w-sm mx-auto mb-6 leading-relaxed uppercase">
            Your country failed to qualify for the next bracket. But wait! You can buy a wildcard bribe pass or replay ticket to reverse the committee's decision!
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-md mx-auto">
            <button
              onClick={handleBuyReplay}
              className="flex-1 py-3 bg-white text-black font-extrabold uppercase tracking-[0.15em] text-[10px] rounded-sm transition cursor-pointer"
            >
              Buy Replay Ticket • 150 Coins / 4 Diamonds
            </button>
            <button
              onClick={handlePayWildcard}
              className="flex-1 py-3 bg-transparent border border-white/20 text-white font-bold uppercase tracking-[0.15em] text-[10px] rounded-sm transition hover:bg-white/5 cursor-pointer"
            >
              Wildcard Entry • 300 Coins
            </button>
          </div>
        </div>
      )}

      {tournament.currentStage === 'champion' && (
        <div className="p-8 border border-yellow-500/20 bg-yellow-950/5 text-center rounded-sm mb-6 relative overflow-hidden">
          <div className="inline-flex p-4 bg-yellow-500/10 text-yellow-500 rounded-sm mb-4 border border-yellow-500/20 animate-bounce">
            <Trophy className="w-8 h-8" />
          </div>
          <h3 className="text-2xl font-bold tracking-[0.25em] text-yellow-500 uppercase mb-2">🏆 WORLD CHAMPIONS 🏆</h3>
          <p className="text-[11px] tracking-wider text-white/60 max-w-sm mx-auto mb-6 leading-relaxed uppercase">
            Congratulations! You guided {tournament.selectedTeam} to ultimate victory in Cup 26! You are the absolute king of Pong!
          </p>

          <div className="bg-black/60 p-4 border border-white/5 rounded-sm max-w-xs mx-auto mb-6">
            <span className="text-[9px] text-white/40 uppercase tracking-widest block mb-2">Grand Rewards Disbursed</span>
            <div className="flex justify-center gap-4 font-mono text-sm font-bold">
              <span className="text-yellow-500 flex items-center gap-1">
                <Coins className="w-4 h-4" /> +500 Coins
              </span>
              <span className="text-cyan-400 flex items-center gap-1">
                <Sparkles className="w-4 h-4" /> +30 Diamonds
              </span>
            </div>
          </div>

          <button
            onClick={() => onUpdateTournament(null)}
            className="px-8 py-3 bg-white text-black font-bold uppercase tracking-[0.2em] text-[10px] rounded-sm transition hover:bg-white/90 cursor-pointer"
          >
            Play Another Tournament
          </button>
        </div>
      )}

      {/* ACTIVE PLAYABLE STATE */}
      {tournament.currentStage !== 'eliminated' && tournament.currentStage !== 'champion' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 mb-6">
          
          {/* COLUMN A: STANDINGS & MATCH HISTORY (7/12) */}
          <div className="md:col-span-7 space-y-6">
            
            {/* 1. Standings Table for Group */}
            {tournament.currentStage === 'group' ? (
              <div className="bg-black/40 border border-white/5 p-4 rounded-sm text-left">
                <h4 className="text-[10px] font-bold text-white/50 uppercase tracking-[0.2em] mb-3.5 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-white/40" /> Standings: {tournament.groupName}
                </h4>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px] font-medium tracking-wider">
                    <thead>
                      <tr className="border-b border-white/10 text-white/30 uppercase text-[9px] font-bold tracking-[0.2em]">
                        <th className="pb-2">Nation</th>
                        <th className="pb-2 text-center">PLD</th>
                        <th className="pb-2 text-center">W</th>
                        <th className="pb-2 text-center">L</th>
                        <th className="pb-2 text-right">PTS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {tournament.groupStandings
                        .sort((a, b) => b.points - a.points || b.won - a.won)
                        .map((stand, idx) => {
                          const isUser = stand.team === tournament.selectedTeam;
                          return (
                            <tr key={stand.team} className={isUser ? 'text-white font-bold bg-white/5' : 'text-white/60'}>
                              <td className="py-2.5 flex items-center gap-2">
                                <span className="text-white/30 text-[9px] w-4 font-mono">{idx + 1}</span>
                                <span>{getTeamFlag(stand.team)}</span>
                                <span className="uppercase">{stand.team}</span>
                              </td>
                              <td className="py-2.5 text-center font-mono">{stand.played}</td>
                              <td className="py-2.5 text-center font-mono text-emerald-400">{stand.won}</td>
                              <td className="py-2.5 text-center font-mono text-red-400">{stand.lost}</td>
                              <td className="py-2.5 text-right font-mono font-bold text-white">{stand.points}</td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="bg-black/40 border border-white/5 p-5 rounded-sm text-center">
                <div className="inline-flex p-3 bg-white/5 text-white rounded-sm mb-3 border border-white/5">
                  <Trophy className="w-5 h-5 text-yellow-500" />
                </div>
                <h4 className="text-xs font-bold text-white uppercase tracking-[0.2em] mb-1">Knockout Stage Qualified</h4>
                <p className="text-[10px] text-white/40 tracking-wider uppercase leading-normal">
                  Congratulations on getting through the Group stages. You are in the direct knockouts where any defeat leads to instant elimination!
                </p>

                {/* Bracket Tree Roadmap */}
                <div className="grid grid-cols-5 gap-1.5 mt-5 text-[9px] font-bold uppercase tracking-wider">
                  <div className={`p-2 border rounded-sm ${tournament.currentStage === 'r32' ? 'border-white text-white bg-white/5' : 'border-white/5 text-white/30'}`}>R32</div>
                  <div className={`p-2 border rounded-sm ${tournament.currentStage === 'r16' ? 'border-white text-white bg-white/5' : 'border-white/5 text-white/30'}`}>R16</div>
                  <div className={`p-2 border rounded-sm ${tournament.currentStage === 'qf' ? 'border-white text-white bg-white/5' : 'border-white/5 text-white/30'}`}>QF</div>
                  <div className={`p-2 border rounded-sm ${tournament.currentStage === 'sf' ? 'border-white text-white bg-white/5' : 'border-white/5 text-white/30'}`}>SF</div>
                  <div className={`p-2 border rounded-sm ${tournament.currentStage === 'final' ? 'border-white text-white bg-white/5' : 'border-white/5 text-white/30'}`}>Final</div>
                </div>
              </div>
            )}

            {/* 2. Match History */}
            {playedMatches.length > 0 && (
              <div className="bg-black/40 border border-white/5 p-4 rounded-sm text-left">
                <h4 className="text-[10px] font-bold text-white/50 uppercase tracking-[0.2em] mb-3">Match Results History</h4>
                <div className="space-y-2 text-[11px] tracking-wider font-semibold uppercase">
                  {playedMatches.map((m, idx) => {
                    const isUserWin = m.winner === 'user';
                    return (
                      <div key={idx} className="flex items-center justify-between p-2.5 bg-white/5 border border-white/5 rounded-sm">
                        <div className="flex items-center gap-2">
                          <span className="text-[9px] text-white/30">{m.round.replace('group', 'Group Match ')}</span>
                          <span>vs {getTeamFlag(m.opponent)} {m.opponent}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-bold">
                            {m.userScore} - {m.opponentScore}
                          </span>
                          <span className={`text-[8px] font-extrabold uppercase px-1.5 py-0.5 rounded-sm ${
                            isUserWin ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
                          }`}>
                            {isUserWin ? 'WIN' : 'LOSS'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* COLUMN B: NEXT MATCH CONTROLLER (5/12) */}
          <div className="md:col-span-5 space-y-6">
            
            {/* Active/Next match card */}
            {activeMatch ? (
              <div className="bg-gradient-to-b from-[#18181b]/90 to-[#111113]/90 border border-white/10 p-5 rounded-sm text-center shadow-lg relative overflow-hidden">
                <div className="absolute -top-12 -left-12 w-24 h-24 bg-white/5 rounded-full blur-2xl pointer-events-none" />

                <span className="text-[9px] font-bold text-amber-500 uppercase tracking-[0.25em] bg-amber-500/5 px-2.5 py-1 rounded-sm border border-amber-500/10 inline-block mb-4">
                  UPCOMING FIXTURE
                </span>

                <div className="flex items-center justify-around my-5">
                  <div className="flex flex-col items-center">
                    <span className="text-4xl mb-2">{userTeamFlag}</span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-white max-w-[80px] truncate">{tournament.selectedTeam}</span>
                  </div>

                  <span className="text-white/20 font-light text-xs uppercase tracking-[0.2em]">VS</span>

                  <div className="flex flex-col items-center">
                    <span className="text-4xl mb-2">{getTeamFlag(activeMatch.opponent)}</span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-white max-w-[80px] truncate">{activeMatch.opponent}</span>
                  </div>
                </div>

                <div className="border-t border-white/5 pt-4 mb-5 text-[11px] leading-relaxed text-white/40 font-medium uppercase tracking-wider">
                  <div>ROUND: {activeMatch.round.startsWith('group') ? 'GROUP STAGE MATCH' : activeMatch.round.toUpperCase()}</div>
                  <div className="mt-1 text-[9px] text-white/20">VENUE: LOS ANGELES STADIUM</div>
                </div>

                <button
                  onClick={() => onPlayMatch(activeMatch.opponent, activeMatch.id)}
                  className="w-full py-3.5 bg-white hover:bg-white/95 text-black font-extrabold uppercase tracking-[0.2em] text-[10px] rounded-sm transition cursor-pointer flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(255,255,255,0.05)]"
                >
                  <Play className="w-3.5 h-3.5 fill-black" /> Kickoff Match
                </button>
              </div>
            ) : (
              <div className="bg-black/40 border border-white/5 p-6 rounded-sm text-center">
                <span className="text-3xl mb-3 block">⚽</span>
                <h4 className="text-xs font-bold text-white uppercase tracking-[0.2em] mb-1">Group Stage Complete</h4>
                <p className="text-[10px] text-white/40 tracking-wider uppercase leading-normal">
                  All 3 matches completed. Calculating group table results...
                </p>
              </div>
            )}

            {/* Help / Rules card */}
            <div className="p-4 bg-white/5 border border-white/5 rounded-sm text-left text-[11px] leading-relaxed tracking-wider text-white/40 font-medium uppercase">
              <h5 className="text-[9px] font-bold text-white/60 uppercase tracking-[0.2em] mb-2">Tournament Rules</h5>
              <ul className="space-y-1.5 list-disc pl-3">
                <li>Matches are played to 7 scoring points</li>
                <li>Group stage wins award 3 standings points</li>
                <li>Top 2 teams advance to the Round of 32</li>
                <li>Knockout is instant death: buy Replay Tickets if you lose</li>
              </ul>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
