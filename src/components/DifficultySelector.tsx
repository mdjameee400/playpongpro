import { AIDifficulty } from '../types';
import { Shield, ShieldAlert, ShieldCheck } from 'lucide-react';
import { soundEngine } from '../utils/soundEngine';

interface DifficultySelectorProps {
  selectedDifficulty: AIDifficulty;
  onSelectDifficulty: (difficulty: AIDifficulty) => void;
}

export default function DifficultySelector({ selectedDifficulty, onSelectDifficulty }: DifficultySelectorProps) {
  const options: { id: AIDifficulty; label: string; desc: string; icon: any; color: string }[] = [
    {
      id: 'easy',
      label: 'Casual Team',
      desc: 'AI reactions are slow. Relaxed pacing.',
      icon: Shield,
      color: 'bg-white/5 text-white/60 border-white/10 hover:border-white/20'
    },
    {
      id: 'medium',
      label: 'Pro League',
      desc: 'Human-like response speeds and timing.',
      icon: ShieldCheck,
      color: 'bg-white/5 text-white/60 border-white/10 hover:border-white/20'
    },
    {
      id: 'hard',
      label: 'World Champion',
      desc: 'Instant prediction and lightning reaction speed.',
      icon: ShieldAlert,
      color: 'bg-white/5 text-white/60 border-white/10 hover:border-white/20'
    }
  ];

  return (
    <div className="w-full">
      <h3 className="text-[10px] font-bold text-white/40 uppercase tracking-[0.2em] mb-3">AI Difficulty</h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {options.map((opt) => {
          const Icon = opt.icon;
          const isSelected = selectedDifficulty === opt.id;
          return (
            <button
              key={opt.id}
              onClick={() => {
                soundEngine.playSelect();
                onSelectDifficulty(opt.id);
              }}
              onMouseEnter={() => soundEngine.playHover()}
              className={`flex items-start gap-3 text-left p-3.5 rounded-sm border transition-all duration-200 cursor-pointer ${
                isSelected
                  ? 'bg-white border-white text-black shadow-[0_0_20px_rgba(255,255,255,0.15)] scale-[1.02]'
                  : `${opt.color}`
              }`}
            >
              <div className={`p-1.5 rounded-sm border shrink-0 ${isSelected ? 'bg-black/5 border-black/10 text-black' : 'bg-white/5 border-white/10 text-white/60'}`}>
                <Icon className="w-4 h-4" />
              </div>
              <div>
                <div className={`font-bold text-xs uppercase tracking-wider mb-1 ${isSelected ? 'text-black' : 'text-white'}`}>{opt.label}</div>
                <p className={`text-[10px] leading-normal ${isSelected ? 'text-black/70' : 'text-white/40'}`}>{opt.desc}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
