import React, { useState } from 'react';
import { motion } from 'motion/react';
import { User, Coins, Award, Sparkles, Check, Lock, ChevronLeft, CreditCard, ChevronRight } from 'lucide-react';
import { UserProfile, DashboardColor } from '../types';
import { soundEngine } from '../utils/soundEngine';

export const DASHBOARD_COLORS: DashboardColor[] = [
  {
    id: 'default',
    name: 'Classic Obsidian',
    desc: 'The original premium carbon fiber slate styling.',
    bgGradient: 'from-[#0A0A0B] to-[#121214]',
    accentColor: '#FFFFFF',
    glowColor: 'rgba(255,255,255,0.05)',
    priceCoins: 0,
    priceDiamonds: 0,
    isPremium: false
  },
  {
    id: 'amber',
    name: 'Royal Amber',
    desc: 'Warm desert sand glow with high contrast visuals.',
    bgGradient: 'from-[#110D03] to-[#1F1807]',
    accentColor: '#F59E0B',
    glowColor: 'rgba(245,158,11,0.05)',
    priceCoins: 0,
    priceDiamonds: 0,
    isPremium: false
  },
  {
    id: 'crimson',
    name: 'Crimson Velvet',
    desc: 'Intense deep velvet maroon for aggressive, high-stakes strikers.',
    bgGradient: 'from-[#19050A] to-[#2B0E14]',
    accentColor: '#EF4444',
    glowColor: 'rgba(239,68,68,0.06)',
    priceCoins: 250,
    priceDiamonds: 0,
    isPremium: false
  },
  {
    id: 'emerald',
    name: 'Emerald Pitch',
    desc: 'Lush green grass stadium theme inspired by World Cup stadiums.',
    bgGradient: 'from-[#04120B] to-[#0A2619]',
    accentColor: '#10B981',
    glowColor: 'rgba(16,185,129,0.06)',
    priceCoins: 500,
    priceDiamonds: 0,
    isPremium: false
  },
  {
    id: 'cosmic',
    name: 'Cosmic Nebula',
    desc: 'Mysterious starlit deep space purple gradient.',
    bgGradient: 'from-[#0C061A] to-[#1B0E2D]',
    accentColor: '#8B5CF6',
    glowColor: 'rgba(139,92,246,0.06)',
    priceCoins: 0,
    priceDiamonds: 10,
    isPremium: false
  },
  {
    id: 'gold',
    name: 'Cup 26 Gold Champion',
    desc: 'Luminous gold trophy theme celebrating the tournament spirit.',
    bgGradient: 'from-[#1A1403] to-[#2E2407]',
    accentColor: '#FBBF24',
    glowColor: 'rgba(251,191,36,0.08)',
    priceCoins: 1000,
    priceDiamonds: 25,
    isPremium: false
  },
  {
    id: 'sapphire',
    name: 'Elite Sapphire Club',
    desc: 'The ultimate professional blue deck. Reserved for Elite Members.',
    bgGradient: 'from-[#030B1A] to-[#081830]',
    accentColor: '#3B82F6',
    glowColor: 'rgba(59,130,246,0.07)',
    priceCoins: 0,
    priceDiamonds: 0,
    isPremium: true
  }
];

interface ShopPanelProps {
  userProfile: UserProfile;
  onUpdateProfile: (updated: Partial<UserProfile>) => void;
  onBack: () => void;
}

export default function ShopPanel({ userProfile, onUpdateProfile, onBack }: ShopPanelProps) {
  const [tempName, setTempName] = useState(userProfile.name);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);
  const [membershipStatus, setMembershipStatus] = useState<'free' | 'premium'>(
    userProfile.unlockedColors.includes('sapphire') ? 'premium' : 'free'
  );

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempName.trim()) return;
    onUpdateProfile({ name: tempName.trim() });
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2000);
  };

  const handlePurchaseColor = (color: DashboardColor) => {
    setPurchaseError(null);

    // If already unlocked, select it
    if (userProfile.unlockedColors.includes(color.id)) {
      soundEngine.playSelect();
      onUpdateProfile({ selectedColor: color.id });
      return;
    }

    // Check Premium Membership constraints
    if (color.isPremium) {
      if (membershipStatus !== 'premium') {
        soundEngine.playError();
        setPurchaseError('This elite color deck is locked. Purchase the Pro Membership below to unlock it!');
        return;
      }
      // If premium membership active, unlock for free
      soundEngine.playSuccess();
      const nextUnlocked = [...userProfile.unlockedColors, color.id];
      onUpdateProfile({ unlockedColors: nextUnlocked, selectedColor: color.id });
      return;
    }

    // Cost calculations
    if (color.priceCoins > 0 && userProfile.coins < color.priceCoins) {
      soundEngine.playError();
      setPurchaseError(`Insufficient coins! You need ${color.priceCoins - userProfile.coins} more coins.`);
      return;
    }

    if (color.priceDiamonds > 0 && userProfile.diamonds < color.priceDiamonds) {
      soundEngine.playError();
      setPurchaseError(`Insufficient diamonds! You need ${color.priceDiamonds - userProfile.diamonds} more diamonds.`);
      return;
    }

    // Process payment
    soundEngine.playSuccess();
    const nextCoins = userProfile.coins - color.priceCoins;
    const nextDiamonds = userProfile.diamonds - color.priceDiamonds;
    const nextUnlocked = [...userProfile.unlockedColors, color.id];

    onUpdateProfile({
      coins: nextCoins,
      diamonds: nextDiamonds,
      unlockedColors: nextUnlocked,
      selectedColor: color.id
    });
  };

  const handleBuyPremium = () => {
    // Buy premium membership: costs 500 coins and gives sapphire color + 20 free diamonds!
    if (userProfile.coins < 300) {
      soundEngine.playError();
      setPurchaseError('Pro Membership upgrade requires 300 Coins.');
      return;
    }

    soundEngine.playSuccess();
    setMembershipStatus('premium');
    const nextUnlocked = [...userProfile.unlockedColors, 'sapphire'];
    onUpdateProfile({
      coins: userProfile.coins - 300,
      diamonds: userProfile.diamonds + 15,
      unlockedColors: nextUnlocked,
      selectedColor: 'sapphire'
    });
  };

  const handleBuyCoins = () => {
    // Exchange 5 diamonds for 200 coins
    if (userProfile.diamonds < 5) {
      soundEngine.playError();
      setPurchaseError('Need at least 5 Diamonds to exchange for Coins.');
      return;
    }

    soundEngine.playSuccess();
    onUpdateProfile({
      diamonds: userProfile.diamonds - 5,
      coins: userProfile.coins + 200
    });
  };

  const handleExchangePointsForCoins = (pts: number) => {
    if (userProfile.points < pts) {
      soundEngine.playError();
      setPurchaseError(`Insufficient Points! You need at least ${pts} Points to exchange.`);
      return;
    }

    soundEngine.playSuccess();
    onUpdateProfile({
      points: userProfile.points - pts,
      coins: userProfile.coins + Math.floor(pts * 2.5)
    });
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2000);
  };

  return (
    <div className="max-w-2xl w-full mx-auto p-4 md:p-6 bg-[#111113]/90 border border-white/5 rounded-sm shadow-2xl backdrop-blur-md select-none">
      {/* Shop Header */}
      <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-6">
        <button
          onClick={() => {
            soundEngine.playSwipe();
            onBack();
          }}
          onMouseEnter={() => soundEngine.playHover()}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/5 rounded-sm text-xs font-bold uppercase tracking-wider text-white/70 transition cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" /> Menu
        </button>
        <span className="text-[10px] font-bold tracking-[0.25em] text-white/40 uppercase">Arcade Store & Customization</span>
        <div className="w-16" /> {/* Spacer */}
      </div>

      {/* Wallet Summary */}
      <div className="grid grid-cols-3 gap-2.5 mb-6">
        <div className="p-3 bg-white/5 border border-white/5 rounded-sm flex items-center gap-3">
          <div className="p-2 bg-yellow-500/10 text-yellow-500 rounded-full">
            <Coins className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[9px] text-white/30 font-bold uppercase tracking-wider">Coins</div>
            <div className="text-sm font-semibold text-white tracking-tight">{userProfile.coins}</div>
          </div>
        </div>

        <div className="p-3 bg-white/5 border border-white/5 rounded-sm flex items-center gap-3">
          <div className="p-2 bg-cyan-500/10 text-cyan-500 rounded-full">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[9px] text-white/30 font-bold uppercase tracking-wider">Diamonds</div>
            <div className="text-sm font-semibold text-white tracking-tight">{userProfile.diamonds}</div>
          </div>
        </div>

        <div className="p-3 bg-white/5 border border-white/5 rounded-sm flex items-center gap-3">
          <div className="p-2 bg-emerald-500/10 text-emerald-500 rounded-full">
            <Award className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[9px] text-white/30 font-bold uppercase tracking-wider">Points</div>
            <div className="text-sm font-semibold text-white tracking-tight">{userProfile.points}</div>
          </div>
        </div>
      </div>

      {/* Error/Feedback Toast */}
      {purchaseError && (
        <div className="bg-red-500/15 border border-red-500/25 p-3 rounded-sm text-[10px] text-red-300 uppercase tracking-wider mb-5 text-center animate-shake">
          {purchaseError}
        </div>
      )}

      {/* Name Customizer Form */}
      <div className="bg-[#18181b]/55 border border-white/5 p-4 rounded-sm mb-6">
        <h3 className="text-[10px] font-bold text-white/50 uppercase tracking-[0.2em] mb-3 flex items-center gap-1.5">
          <User className="w-3.5 h-3.5 text-white/40" /> Set Player Nickname
        </h3>
        <form onSubmit={handleSaveName} className="flex gap-2">
          <input
            type="text"
            value={tempName}
            maxLength={14}
            onChange={(e) => setTempName(e.target.value)}
            placeholder="Enter player name..."
            className="flex-grow px-3 py-2 bg-black/60 border border-white/10 rounded-sm text-xs font-bold text-white focus:outline-none focus:border-white/30 placeholder-white/20 tracking-widest uppercase"
          />
          <button
            type="submit"
            onClick={() => soundEngine.playSelect()}
            onMouseEnter={() => soundEngine.playHover()}
            className="px-5 py-2 bg-white text-black font-bold uppercase tracking-[0.2em] text-[10px] rounded-sm transition hover:bg-white/90 cursor-pointer"
          >
            {saveSuccess ? 'Saved' : 'Save'}
          </button>
        </form>
      </div>

      {/* Player Care Cabinet & Testing */}
      <div className="bg-[#1c1c24]/40 border border-white/5 p-4 rounded-sm mb-6 text-left">
        <h3 className="text-[10px] font-bold text-yellow-500 uppercase tracking-[0.2em] mb-3 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-yellow-500 animate-pulse" /> Player Care Cabinet & Testing
        </h3>
        <p className="text-[9px] text-white/40 uppercase tracking-widest mb-3 leading-normal">
          Need coins to unlock premium content or want to perform a quick diagnostics reset? Try these instant commands:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playSuccess();
              onUpdateProfile({
                coins: userProfile.coins + 1000,
                diamonds: userProfile.diamonds + 10
              });
              setSaveSuccess(true);
              setTimeout(() => setSaveSuccess(false), 2000);
            }}
            onMouseEnter={() => soundEngine.playHover()}
            className="py-2.5 px-3 bg-yellow-500/10 hover:bg-yellow-500/20 border border-yellow-500/20 hover:border-yellow-500/40 text-yellow-400 font-extrabold uppercase tracking-widest text-[9px] rounded-sm transition cursor-pointer flex items-center justify-center gap-1.5"
          >
            <span>💰 Claim +1000 Coins & +10 Diamonds</span>
          </button>
          
          <button
            type="button"
            onClick={() => {
              if (confirm("Reset coins, diamonds, points, colors and stats back to original default settings?")) {
                onUpdateProfile({
                  name: 'Striker',
                  coins: 100,
                  diamonds: 5,
                  points: 0,
                  unlockedColors: ['default', 'amber'],
                  selectedColor: 'default',
                  winCount: 0,
                  lossCount: 0
                });
              }
            }}
            className="py-2.5 px-3 bg-red-950/40 hover:bg-red-950/80 border border-red-500/20 hover:border-red-500/40 text-red-400 font-extrabold uppercase tracking-widest text-[9px] rounded-sm transition cursor-pointer flex items-center justify-center gap-1.5"
          >
            <span>⚠️ Reset Wallet & Stats</span>
          </button>
        </div>
      </div>

      {/* Main Colors Section */}
      <div className="mb-6">
        <h3 className="text-[10px] font-bold text-white/50 uppercase tracking-[0.2em] mb-4">Choose Dashboard Color</h3>
        <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
          {DASHBOARD_COLORS.map((col) => {
            const isUnlocked = userProfile.unlockedColors.includes(col.id);
            const isSelected = userProfile.selectedColor === col.id;

            return (
              <div
                key={col.id}
                onClick={() => handlePurchaseColor(col)}
                className={`p-3.5 rounded-sm border transition duration-150 cursor-pointer flex items-center justify-between bg-black/40 ${
                  isSelected
                    ? 'border-white'
                    : isUnlocked
                    ? 'border-white/15 hover:border-white/35'
                    : 'border-white/5 hover:border-white/15 opacity-80 hover:opacity-100'
                }`}
              >
                <div className="flex items-center gap-3">
                  {/* Small preview block */}
                  <div className={`w-8 h-8 rounded-sm bg-gradient-to-br ${col.bgGradient} border border-white/10 relative flex items-center justify-center`}>
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: col.accentColor }} />
                  </div>
                  <div className="text-left">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-widest text-white">{col.name}</span>
                      {isSelected && (
                        <span className="text-[8px] bg-white text-black font-extrabold uppercase px-1.5 py-0.5 rounded-sm">Active</span>
                      )}
                    </div>
                    <span className="text-[9px] text-white/40 block mt-0.5 leading-normal max-w-sm">{col.desc}</span>
                  </div>
                </div>

                {/* Price tags / Unlock status */}
                <div>
                  {isSelected ? (
                    <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white">
                      <Check className="w-3.5 h-3.5" />
                    </div>
                  ) : isUnlocked ? (
                    <span className="text-[9px] font-bold uppercase tracking-widest text-white/40 group-hover:text-white">Select</span>
                  ) : col.isPremium ? (
                    <div className="flex items-center gap-1.5 text-blue-400 font-bold text-[9px] uppercase tracking-wider bg-blue-500/5 border border-blue-500/15 px-2 py-1 rounded-sm">
                      <Lock className="w-3 h-3" /> Pro Member
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      {col.priceCoins > 0 && (
                        <div className="flex items-center gap-1 font-mono text-xs font-semibold text-yellow-500 bg-yellow-500/5 px-2 py-1 rounded border border-yellow-500/10">
                          <Coins className="w-3.5 h-3.5" /> {col.priceCoins}
                        </div>
                      )}
                      {col.priceDiamonds > 0 && (
                        <div className="flex items-center gap-1 font-mono text-xs font-semibold text-cyan-400 bg-cyan-400/5 px-2 py-1 rounded border border-cyan-400/10">
                          <Sparkles className="w-3.5 h-3.5" /> {col.priceDiamonds}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Business Section / Monetization Upgrades */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 border-t border-white/5 pt-5">
        {/* Pro Membership Box */}
        <div className="p-4 bg-gradient-to-b from-blue-900/10 to-blue-900/0 border border-blue-500/15 rounded-sm text-left flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <CreditCard className="w-4 h-4 text-blue-400" />
              <h4 className="text-[10px] font-bold text-blue-400 uppercase tracking-widest">Upgrade to Pro</h4>
            </div>
            <p className="text-[9px] text-white/40 leading-normal mb-3.5">
              Unlock the <span className="text-white font-bold">Sapphire Club theme</span> and receive <span className="text-cyan-400 font-bold">+15 Diamonds</span> immediately.
            </p>
          </div>
          <button
            onClick={handleBuyPremium}
            disabled={membershipStatus === 'premium'}
            className="w-full py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-500/10 disabled:text-white/20 disabled:border-transparent text-white font-bold text-[9px] uppercase tracking-widest rounded-sm transition cursor-pointer flex items-center justify-center gap-1.5 border border-blue-500/20"
          >
            {membershipStatus === 'premium' ? 'Active' : 'Upgrade • 300 Coins'}
          </button>
        </div>

        {/* Currency Exchange Box */}
        <div className="p-4 bg-gradient-to-b from-yellow-900/10 to-yellow-900/0 border border-yellow-500/15 rounded-sm text-left flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Coins className="w-4 h-4 text-yellow-500" />
              <h4 className="text-[10px] font-bold text-yellow-500 uppercase tracking-widest">Swap Diamonds</h4>
            </div>
            <p className="text-[9px] text-white/40 leading-normal mb-3.5">
              Swap your tournament diamonds for coins in the treasury exchange index. Let's trade for theme unlocks!
            </p>
          </div>
          <button
            onClick={handleBuyCoins}
            className="w-full py-2 bg-yellow-500 hover:bg-yellow-400 text-black font-bold text-[9px] uppercase tracking-widest rounded-sm transition cursor-pointer flex items-center justify-center gap-1.5"
          >
            5 Diamonds ➜ 200 Coins <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Point to Coin Exchange Box */}
        <div className="p-4 bg-gradient-to-b from-emerald-900/10 to-emerald-900/0 border border-emerald-500/15 rounded-sm text-left flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Award className="w-4 h-4 text-emerald-400" />
              <h4 className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">Swap Points</h4>
            </div>
            <p className="text-[9px] text-white/40 leading-normal mb-3.5">
              Earned match points? Trade them directly for coins here! (Rate: 1 Point = 2.5 Gold Coins).
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <button
              onClick={() => handleExchangePointsForCoins(20)}
              className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[9px] uppercase tracking-widest rounded-sm transition cursor-pointer flex items-center justify-center gap-1"
            >
              20 Pts ➜ 50 Coins <ChevronRight className="w-3 h-3" />
            </button>
            <button
              onClick={() => handleExchangePointsForCoins(100)}
              className="w-full py-2 bg-emerald-700/60 hover:bg-emerald-700 hover:text-white text-white/80 font-bold text-[9px] uppercase tracking-widest rounded-sm transition cursor-pointer flex items-center justify-center gap-1 border border-emerald-500/20"
            >
              100 Pts ➜ 250 Coins <ChevronRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
