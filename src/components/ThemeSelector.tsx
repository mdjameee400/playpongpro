import { GameTheme } from '../types';
import { Sparkles, Activity, Eye } from 'lucide-react';
import { soundEngine } from '../utils/soundEngine';

interface ThemeSelectorProps {
  selectedTheme: GameTheme;
  onSelectTheme: (theme: GameTheme) => void;
}

export default function ThemeSelector({ selectedTheme, onSelectTheme }: ThemeSelectorProps) {
  const themes: { id: GameTheme; name: string; desc: string; icon: any; color: string; bg: string; borderColor: string }[] = [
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
      color: 'text-white/60',
      bg: 'bg-white/5 hover:bg-white/10',
      borderColor: 'border-white/10'
    }
  ];

  return (
    <div className="w-full">
      <h3 className="text-[10px] font-bold text-white/40 uppercase tracking-[0.2em] mb-3">Select Game Skin</h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {themes.map((theme) => {
          const Icon = theme.icon;
          const isSelected = selectedTheme === theme.id;
          return (
            <button
              key={theme.id}
              onClick={() => {
                soundEngine.playSelect();
                onSelectTheme(theme.id);
              }}
              onMouseEnter={() => soundEngine.playHover()}
              className={`flex flex-col text-left p-4 rounded-sm border transition-all duration-200 cursor-pointer ${
                isSelected
                  ? 'bg-white border-white text-black shadow-[0_0_20px_rgba(255,255,255,0.15)] scale-[1.02]'
                  : `${theme.bg} ${theme.borderColor} text-white/70 hover:text-white`
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                <Icon className={`w-4 h-4 ${isSelected ? 'text-black' : theme.color}`} />
                <span className={`font-bold text-xs uppercase tracking-wider ${isSelected ? 'text-black' : 'text-white'}`}>{theme.name}</span>
              </div>
              <p className={`text-[10px] leading-relaxed ${isSelected ? 'text-black/70' : 'text-white/40'}`}>{theme.desc}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
