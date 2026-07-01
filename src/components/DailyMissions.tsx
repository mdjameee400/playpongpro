import React from 'react';
import { motion } from 'motion/react';
import { Coins, Sparkles, Check, Target, Trophy } from 'lucide-react';
import { DailyMission } from '../types';
import { soundEngine } from '../utils/soundEngine';

interface DailyMissionsProps {
  missions: DailyMission[];
  onClaimReward: (missionId: string) => void;
}

export const DailyMissions: React.FC<DailyMissionsProps> = ({ missions, onClaimReward }) => {
  return (
    <div id="daily-missions-container" className="bg-[#18181b]/55 border border-white/5 rounded-sm p-4 text-left select-none">
      <div className="flex items-center justify-between mb-4 border-b border-white/5 pb-2.5">
        <h3 className="text-[10px] font-black text-yellow-500 uppercase tracking-[0.2em] flex items-center gap-1.5">
          <Target className="w-4 h-4 text-yellow-500 animate-pulse" /> Daily Missions
        </h3>
        <span className="text-[8px] font-mono text-white/40 uppercase tracking-widest bg-white/5 px-2 py-0.5 rounded-sm">
          Resets daily
        </span>
      </div>

      <div className="space-y-3">
        {missions.map((mission) => {
          const percent = Math.min(100, Math.floor((mission.currentValue / mission.targetValue) * 100));
          const canClaim = mission.completed && !mission.claimed;

          return (
            <div
              key={mission.id}
              id={`mission-card-${mission.id}`}
              className={`p-3 rounded-sm border transition duration-150 bg-black/30 ${
                mission.claimed
                  ? 'border-white/5 opacity-50'
                  : canClaim
                  ? 'border-emerald-500/30 bg-emerald-500/5 shadow-[0_0_15px_rgba(16,185,129,0.03)]'
                  : 'border-white/5 hover:border-white/10'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex-grow space-y-1">
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-bold uppercase tracking-widest ${canClaim ? 'text-emerald-400' : 'text-white'}`}>
                      {mission.title}
                    </span>
                    {mission.claimed && (
                      <span className="text-[7px] bg-white/10 text-white/55 font-extrabold uppercase px-1 py-0.5 rounded-sm flex items-center gap-0.5">
                        <Check className="w-2 h-2 text-emerald-400" /> Claimed
                      </span>
                    )}
                  </div>
                  <p className="text-[9px] text-white/50 leading-relaxed uppercase tracking-wider">
                    {mission.description}
                  </p>
                </div>

                {/* Claim / Reward Button Area */}
                <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                  {/* Rewards List */}
                  {!mission.claimed && (
                    <div className="flex items-center gap-1.5">
                      {mission.rewardCoins > 0 && (
                        <div className="flex items-center gap-0.5 font-mono text-[9px] font-black text-yellow-500 bg-yellow-500/5 px-1.5 py-0.5 rounded border border-yellow-500/10">
                          <Coins className="w-3 h-3" /> {mission.rewardCoins}
                        </div>
                      )}
                      {mission.rewardDiamonds > 0 && (
                        <div className="flex items-center gap-0.5 font-mono text-[9px] font-black text-cyan-400 bg-cyan-400/5 px-1.5 py-0.5 rounded border border-cyan-400/10">
                          <Sparkles className="w-3 h-3" /> {mission.rewardDiamonds}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Action Button */}
                  {mission.claimed ? (
                    <div className="px-3 py-1 bg-white/5 border border-white/5 rounded-sm text-[8px] font-extrabold tracking-widest text-white/30 uppercase">
                      Claimed
                    </div>
                  ) : canClaim ? (
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        soundEngine.playSuccess();
                        onClaimReward(mission.id);
                      }}
                      className="px-3 py-1 bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold tracking-widest text-[8px] uppercase rounded-sm transition cursor-pointer shadow-[0_0_10px_rgba(16,185,129,0.3)] animate-pulse"
                    >
                      🎁 Claim Reward
                    </motion.button>
                  ) : (
                    <div className="px-2 py-0.5 bg-white/5 border border-white/5 text-white/40 font-mono text-[8px] font-bold rounded-sm uppercase tracking-wider">
                      {mission.currentValue} / {mission.targetValue}
                    </div>
                  )}
                </div>
              </div>

              {/* Progress Bar (Only show if not claimed) */}
              {!mission.claimed && (
                <div className="mt-2.5">
                  <div className="w-full bg-white/5 h-1.5 rounded-full overflow-hidden flex">
                    <div
                      className={`h-full transition-all duration-300 ${
                        percent === 100 ? 'bg-emerald-500' : 'bg-yellow-500'
                      }`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <div className="flex justify-between items-center mt-1">
                    <span className="text-[7px] font-mono text-white/30 tracking-wider">PROGRESS</span>
                    <span className="text-[7px] font-mono text-white/40 tracking-wider">{percent}%</span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default DailyMissions;
