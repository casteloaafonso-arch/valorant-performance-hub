import React from 'react';
import {
  Home,
  Crosshair,
  Swords,
  TrendingUp,
  Settings,
  Flame,
  Volume2,
  VolumeX,
  Menu,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { NavPage, PlayerProfile } from '@/types';
import { Button } from '@/components/ui/button';

export const NAV_ITEMS: {
  id: NavPage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Início', icon: Home },
  { id: 'train', label: 'Treinar', icon: Crosshair },
  { id: 'compete', label: 'Competitivo', icon: Swords },
  { id: 'progress', label: 'Evolução', icon: TrendingUp },
  { id: 'settings', label: 'Definições', icon: Settings },
];

export function BrandLogo() {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FF4655] shadow-[0_0_20px_rgba(255,70,85,0.35)]">
        <svg viewBox="0 0 32 32" className="h-4.5 w-4.5" fill="none">
          <path d="M5 7L15 26H10L5 16.5V7Z" fill="white" />
          <path d="M27 7V17L20 26H15L27 7Z" fill="#08090C" />
        </svg>
      </div>
      <div className="leading-none">
        <div className="font-display text-lg font-extrabold tracking-wider text-white">
          VAL<span className="text-[#FF4655]">HUB</span>
        </div>
        <div className="text-[9px] font-semibold uppercase tracking-[0.2em] text-zinc-500">
          Krypto Gaming
        </div>
      </div>
    </div>
  );
}

interface SidebarProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  profile: PlayerProfile;
  streak: number;
  supabaseActive: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed, onToggleCollapse,
  activePage,
  onNavigate,
  profile,
  streak,
  supabaseActive,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const rankPct = Math.min(100, Math.round((profile.currentRr / Math.max(1, profile.targetRr)) * 100));

  const content = (
    <div className="flex h-full flex-col bg-[#0B0D12] border-r border-white/7">
      <div className="flex h-16 items-center justify-between px-5">
        <BrandLogo />
        <button
          onClick={onCloseMobile}
          className="lg:hidden rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
          aria-label="Fechar menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              title={item.label}
              onClick={() => {
                onNavigate(item.id);
                onCloseMobile();
              }}
              className={cn(
                'group relative flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all cursor-pointer',
                active
                  ? 'bg-[#FF4655]/14 text-white'
                  : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100'
              )}
            >
              {active && (
                <span className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-[#FF4655]" />
              )}
              <Icon
                className={cn(
                  'h-4 w-4 shrink-0 transition-colors',
                  active ? 'text-[#FF4655]' : 'text-zinc-500 group-hover:text-zinc-200'
                )}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Minimal footer: Rank progress + player identity */}
      <div className="p-4 space-y-3 border-t border-white/6">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-zinc-300">{profile.currentRank}</span>
            <span className="font-mono text-zinc-500 tabular-nums">{profile.currentRr} / {profile.targetRr} RR</span>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-zinc-800/90">
            <div
              className="h-full rounded-full bg-[#FF4655] transition-all duration-500"
              style={{ width: `${rankPct}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/6 border border-white/10 font-display text-xs font-bold text-white">
              {profile.displayName.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-white">{profile.displayName}</div>
              <div className="truncate text-[10px] font-mono text-zinc-500">
                {supabaseActive ? 'Cloud' : 'Local'} · {profile.region}
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-md bg-white/[0.04] px-2 py-1 text-[11px] font-mono text-amber-300 shrink-0">
            <Flame className="h-3 w-3" /> {streak}d
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className={`hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block ${collapsed ? "lg:w-20 sidebar-collapsed" : "lg:w-56"}`}>
        <button aria-label="Recolher ou expandir navegação" className="absolute bottom-1 left-4 text-xs text-zinc-400 underline z-40" onClick={onToggleCollapse}>{collapsed ? "Expandir" : "Recolher"}</button>{content}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onCloseMobile} />
          <aside className="relative h-full w-64 max-w-[80vw]">{content}</aside>
        </div>
      )}
    </>
  );
}

interface HeaderProps {
  activePage: NavPage;
  profile: PlayerProfile;
  onToggleSound: () => void;
  onOpenMobile: () => void;
  onOpenTimer: () => void;
  activeTimerBadge?: string | null;
}

const PAGE_TITLES: Record<NavPage, { title: string; subtitle: string }> = {
  home: { title: 'Início', subtitle: 'Foco do dia, rank atual e próxima atividade' },
  train: { title: 'Treinar', subtitle: 'Warmups, 102 playlists dos pros e histórico de treino' },
  compete: { title: 'Competitivo', subtitle: 'Ranked, praccs, calendário e Krypto Gaming' },
  progress: { title: 'Evolução', subtitle: 'Gráficos, benchmarks, VOD reviews e diário' },
  settings: { title: 'Definições', subtitle: 'Perfil, mira, dados reais, Supabase e backups' },
};

export function Header({
  activePage,
  profile,
  onToggleSound,
  onOpenMobile,
  onOpenTimer,
  activeTimerBadge,
}: HeaderProps) {
  const meta = PAGE_TITLES[activePage];
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-white/6 bg-[#08090C]/85 px-4 sm:px-8 backdrop-blur-xl">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobile}
          className="lg:hidden rounded-lg p-2 text-zinc-300 hover:bg-white/10 cursor-pointer"
          aria-label="Abrir menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-baseline gap-3 min-w-0">
          <h1 className="font-display text-2xl font-bold uppercase tracking-wide text-white leading-none">
            {meta.title}
          </h1>
          <p className="hidden md:block truncate text-xs text-zinc-500">{meta.subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {activeTimerBadge && (
          <button
            onClick={onOpenTimer}
            className="inline-flex items-center gap-2 rounded-lg border border-[#FF4655]/45 bg-[#FF4655]/15 px-3 py-1.5 font-mono text-xs font-bold text-[#FF8A93] cursor-pointer"
          >
            <span className="h-2 w-2 rounded-full bg-[#FF4655] animate-pulse" />
            {activeTimerBadge}
          </button>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleSound}
          title={profile.soundEnabled ? 'Avisos sonoros ativos' : 'Som silenciado'}
          className={cn(
            'h-9 w-9 border border-white/7 bg-white/[0.03]',
            profile.soundEnabled ? 'text-emerald-400' : 'text-zinc-500'
          )}
        >
          {profile.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </Button>
      </div>
    </header>
  );
}

export function MobileBottomNav({
  activePage,
  onNavigate,
}: {
  activePage: NavPage;
  onNavigate: (p: NavPage) => void;
}) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 flex lg:hidden items-center justify-around border-t border-white/8 bg-[#0B0D12]/95 px-2 py-1.5 backdrop-blur-xl">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activePage === item.id;
        return (
          <button
            key={item.id}
            onClick={() => onNavigate(item.id)}
            className={cn(
              'flex flex-1 flex-col items-center gap-1 rounded-lg py-1.5 text-[10px] font-medium transition-colors cursor-pointer',
              active ? 'text-[#FF4655]' : 'text-zinc-500 hover:text-zinc-200'
            )}
          >
            <Icon className="h-4.5 w-4.5" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
