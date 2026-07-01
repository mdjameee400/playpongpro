import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Keyboard, ShieldAlert, Swords, Trophy, Activity, Zap, Cpu, Users } from 'lucide-react';
import { UserProfile } from '../types';
import { soundEngine } from '../utils/soundEngine';

interface HeaderModalsProps {
  activeModal: 'arena' | 'controls' | null;
  onClose: () => void;
  userProfile: UserProfile;
}

export default function HeaderModals({ activeModal, onClose, userProfile }: HeaderModalsProps) {
  // Calculate Rank title based on points
  const getRank = (points: number) => {
    if (points >= 1500) return { title: 'GRANDMASTER CHAMPION', color: 'text-amber-400 border-amber-500/20 bg-amber-500/5' };
    if (points >= 800) return { title: 'DIAMOND ELITE', color: 'text-cyan-400 border-cyan-500/20 bg-cyan-500/5' };
    if (points >= 400) return { title: 'PLATINUM LEAGUE', color: 'text-emerald-400 border-emerald-500/20 bg-emerald-500/5' };
    if (points >= 150) return { title: 'GOLD CONTENDER', color: 'text-yellow-500 border-yellow-500/10 bg-yellow-500/5' };
    return { title: 'ROOKIE CHIP', color: 'text-white/50 border-white/10 bg-white/5' };
  };

  const rank = getRank(userProfile.points);

  const handleClose = () => {
    soundEngine.playSwipe();
    onClose();
  };

  return (
    <AnimatePresence>
      {activeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-md"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            className="w-full max-w-lg bg-[#111113]/95 border border-white/10 rounded-sm shadow-2xl p-6 md:p-8 relative z-10 overflow-hidden"
          >
            {/* Corner close */}
            <button
              onClick={handleClose}
              onMouseEnter={() => soundEngine.playHover()}
              className="absolute top-4 right-4 p-2 text-white/40 hover:text-white transition rounded-sm bg-white/5 border border-white/5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* ARENA MODAL */}
            {activeModal === 'arena' && (
              <div>
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-2.5 bg-white/5 border border-white/10 rounded-sm text-white">
                    <Trophy className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-[0.25em] text-white">Arcade Arena Intel</h3>
                    <p className="text-[9px] text-white/40 uppercase tracking-[0.2em] mt-1">Global stats and system standings</p>
                  </div>
                </div>

                {/* Rank Badge */}
                <div className={`border p-4 rounded-sm text-center mb-6 ${rank.color}`}>
                  <span className="text-[9px] font-bold tracking-[0.3em] uppercase opacity-60 block mb-1">Your Division Tier</span>
                  <span className="text-sm md:text-base font-bold tracking-[0.2em] uppercase">{rank.title}</span>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="p-4 bg-white/5 border border-white/5 rounded-sm">
                    <span className="text-[9px] font-bold tracking-[0.2em] text-white/40 uppercase block mb-1">Total Score Points</span>
                    <span className="text-xl font-light tracking-tight text-white">{userProfile.points} <span className="text-[10px] text-white/30 font-medium">PTS</span></span>
                  </div>
                  <div className="p-4 bg-white/5 border border-white/5 rounded-sm">
                    <span className="text-[9px] font-bold tracking-[0.2em] text-white/40 uppercase block mb-1">Win / Loss Record</span>
                    <span className="text-xl font-light tracking-tight text-white">
                      {userProfile.winCount}W <span className="text-white/30 font-normal">/</span> {userProfile.lossCount}L
                    </span>
                  </div>
                </div>

                <div className="space-y-3.5 text-[11px] leading-relaxed tracking-wide text-white/60">
                  <div className="flex items-center justify-between border-b border-white/5 pb-2">
                    <span className="flex items-center gap-1.5"><Activity className="w-3.5 h-3.5 text-emerald-400" /> Active Server Tick-Rate</span>
                    <span className="font-mono text-white">128 Hz</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-white/5 pb-2">
                    <span className="flex items-center gap-1.5"><Zap className="w-3.5 h-3.5 text-amber-400" /> Frame Optimization</span>
                    <span className="font-mono text-white">120 FPS Cap</span>
                  </div>
                  <div className="flex items-center justify-between pb-1">
                    <span className="flex items-center gap-1.5"><Swords className="w-3.5 h-3.5 text-white/50" /> Battle Modes Live</span>
                    <span className="font-mono text-white">AI, Local, Online Match, Cup 26</span>
                  </div>
                </div>

                <button
                  onClick={handleClose}
                  onMouseEnter={() => soundEngine.playHover()}
                  className="w-full mt-6 py-3 bg-white hover:bg-white/90 text-black font-bold uppercase tracking-[0.2em] text-[10px] rounded-sm transition cursor-pointer"
                >
                  Confirm & Dismiss
                </button>
              </div>
            )}

            {/* CONTROLS MODAL */}
            {activeModal === 'controls' && (
              <div>
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-2.5 bg-white/5 border border-white/10 rounded-sm text-white">
                    <Keyboard className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-[0.25em] text-white">Input Control System</h3>
                    <p className="text-[9px] text-white/40 uppercase tracking-[0.2em] mt-1">Optimal configurations for battle</p>
                  </div>
                </div>

                <div className="space-y-5 mb-6">
                  {/* P1 Keyboard */}
                  <div className="flex items-start gap-4 p-3.5 bg-white/5 border border-white/5 rounded-sm">
                    <div className="flex flex-col gap-1 shrink-0 font-mono text-[11px] font-bold text-center">
                      <span className="w-8 py-1.5 bg-white/10 border border-white/20 rounded text-white">W</span>
                      <span className="w-8 py-1.5 bg-white/10 border border-white/20 rounded text-white">S</span>
                    </div>
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-white">Left Side Paddle Control</h4>
                      <p className="text-[10px] text-white/40 mt-1 leading-normal">
                        Press <span className="text-white font-bold">W</span> to raise the paddle, or <span className="text-white font-bold">S</span> to lower it. Standard for keyboard Player 1.
                      </p>
                    </div>
                  </div>

                  {/* P2 Keyboard */}
                  <div className="flex items-start gap-4 p-3.5 bg-white/5 border border-white/5 rounded-sm">
                    <div className="flex flex-col gap-1 shrink-0 font-mono text-[11px] font-bold text-center">
                      <span className="w-8 py-1.5 bg-white/10 border border-white/20 rounded text-white">↑</span>
                      <span className="w-8 py-1.5 bg-white/10 border border-white/20 rounded text-white">↓</span>
                    </div>
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-white">Right Side Paddle Control</h4>
                      <p className="text-[10px] text-white/40 mt-1 leading-normal">
                        Press <span className="text-white font-bold">Up Arrow</span> to raise, or <span className="text-white font-bold">Down Arrow</span> to lower. Reserved for Player 2 in co-op.
                      </p>
                    </div>
                  </div>

                  {/* Mobile Screen Control */}
                  <div className="p-3.5 bg-white/5 border border-white/5 rounded-sm">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-white/60" /> Touch Screen Slide (Mobile)
                    </h4>
                    <p className="text-[10px] text-white/40 mt-1 leading-normal">
                      Touch anywhere on the left half of your mobile screen to directly position the left paddle. For co-op, touch the right half to control the right paddle. Gestures are optimized with <span className="text-white font-bold">touch-action filters</span> for absolute precision.
                    </p>
                  </div>

                  {/* Pro Tip */}
                  <div className="p-3 bg-white/5 border border-white/5 border-l-2 border-l-white/60 rounded-sm">
                    <h5 className="text-[10px] font-bold uppercase tracking-wider text-white">Pro Physics Vector Tip</h5>
                    <p className="text-[10px] text-white/40 mt-0.5 leading-normal">
                      Strike the ball while your paddle is moving! The momentum will add spin deflection, changing the ball's angle to confuse the opponent.
                    </p>
                  </div>
                </div>

                <button
                  onClick={handleClose}
                  onMouseEnter={() => soundEngine.playHover()}
                  className="w-full py-3 bg-white hover:bg-white/90 text-black font-bold uppercase tracking-[0.2em] text-[10px] rounded-sm transition cursor-pointer"
                >
                  Dismiss Controls
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
