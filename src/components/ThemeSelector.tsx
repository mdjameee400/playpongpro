import { GameTheme, UserProfile } from '../types';
import { Sparkles, Activity, Eye, Zap, Lock } from 'lucide-react';
import { soundEngine } from '../utils/soundEngine';

interface ThemeSelectorProps {
  selectedTheme: GameTheme;
  onSelectTheme: (theme: GameTheme) => void;
  userProfile: UserProfile;
  onUpdateProfile: (updated: Partial<UserProfile>) => void;
}

export default function ThemeSelector({ selectedTheme, onSelectTheme, userProfile, onUpdateProfile }: ThemeSelectorProps) {
  const themes: { id: GameTheme; name: string; desc: string; icon: any; color: string; bg: string; borderColor: string; priceCoins?: number; sticker?: string }[] = [
    {
      id: 'soccer',
      name: 'Retro Soccer',
      desc: 'Grass green field, soft chalk markings, slate paddles & organic soccer physics.',
      icon: Sparkles,
      color: 'text-white/60',
      bg: 'bg-white/5 hover:bg-white/10',
      borderColor: 'border-white/10'
    },
    {
      id: 'neon',
      name: 'Classic Arcade',
      desc: 'Deep coal backdrop, thin high-contrast white bounds & glowing collision trails.',
      icon: Activity,
      color: 'text-white/60',
      bg: 'bg-white/5 hover:bg-white/10',
      borderColor: 'border-white/10'
    },
    {
      id: 'cyberpunk',
      name: 'Cyberpunk Grid',
      desc: 'Monochrome coordinates grid, glowing horizon lines & sharp collision crosshairs.',
      icon: Eye,
      color: 'text-fuchsia-400/60',
      bg: 'bg-fuchsia-500/5 hover:bg-fuchsia-500/10',
      borderColor: 'border-fuchsia-500/20',
      priceCoins: 100,
      sticker: '🔥 HOT'
    },
    {
      id: 'pro',
      name: 'Pro Field',
      desc: 'The ultimate professional arena. High-speed, high-stakes.',
      icon: Zap,
      color: 'text-yellow-500/60',
      bg: 'bg-yellow-500/5 hover:bg-yellow-500/10',
      borderColor: 'border-yellow-500/20',
      priceCoins: 2000,
      sticker: '✨ PREMIUM'
    }
  ];

  return (
    <div className="w-full">
      <h3 className="text-[10px] font-bold text-white/40 uppercase tracking-[0.2em] mb-3">Select Game Skin</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {themes.map((theme) => {
          const Icon = theme.icon;
          const isSelected = selectedTheme === theme.id;
          const isUnlocked = userProfile.unlockedThemes.includes(theme.id);
          
          return (
            <button
              key={theme.id}
              onClick={() => {
                if (!isUnlocked && theme.priceCoins) {
                    if (userProfile.coins < theme.priceCoins) {
                        soundEngine.playError();
                        return;
                    }
                    soundEngine.playSuccess();
                    onUpdateProfile({ 
                        coins: userProfile.coins - theme.priceCoins,
                        unlockedThemes: [...userProfile.unlockedThemes, theme.id]
                    });
                    onSelectTheme(theme.id);
                    return;
                }
                
                soundEngine.playSelect();
                onSelectTheme(theme.id);
              }}
              onMouseEnter={() => soundEngine.playHover()}
              className={`flex flex-col text-left p-4 rounded-sm border transition-all duration-200 cursor-pointer ${
                isSelected
                  ? 'bg-white border-white text-black shadow-[0_0_20px_rgba(255,255,255,0.15)] scale-[1.02]'
                  : `${theme.bg} ${theme.borderColor} ${isUnlocked ? 'text-white/70 hover:text-white' : 'opacity-60'}`
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                <Icon className={`w-4 h-4 ${isSelected ? 'text-black' : theme.color}`} />
                <span className={`font-bold text-xs uppercase tracking-wider ${isSelected ? 'text-black' : 'text-white'}`}>{theme.name}</span>
                {theme.sticker && (
                  <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-sm ml-1 animate-pulse ${
                    isSelected ? 'bg-black text-white' : 'bg-white/10 text-white/90'
                  }`}>
                    {theme.sticker}
                  </span>
                )}
                {!isUnlocked && <Lock className="w-3 h-3 ml-auto text-white/40" />}
              </div>
              <p className={`text-[10px] leading-relaxed ${isSelected ? 'text-black/70' : 'text-white/40'}`}>
                  {isUnlocked ? theme.desc : `Unlock for ${theme.priceCoins} Coins`}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
