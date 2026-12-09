import React, { useState, useEffect } from 'react';
import {
  Moon,
  Sun,
  ChevronDown,
  Download,
  PlusCircle,
  Radio,
  Monitor,
  ExternalLink,
  Globe,
  Sliders,
  Menu,
} from 'lucide-react';
import { RobloxAccount, RobloxGame, RobloxUserSearchResult } from '../types/launcher';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { UnifiedSearchBar } from './UnifiedSearchBar';
import { MoonLogo } from './MoonLogo';
import { FuturaClock } from './FuturaClock';

interface HeaderProps {
  currentAccount: RobloxAccount;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onLaunchGame: (game: RobloxGame) => void;
  onInspectServers?: (game: RobloxGame) => void;
  onSelectUser?: (user: RobloxUserSearchResult) => void;
  onOpenAccountModal: () => void;
  onQuickLaunchPlaceId: (placeId?: string) => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  apiStatus?: import('../types/launcher').RobloxApiStatus | null;
  onOpenConnectionModal?: () => void;
  onOpenInstallModal?: () => void;
  onOpenTweaks?: () => void;
  tweaksActive?: boolean;
  onToggleMobileMenu?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentAccount,
  searchQuery,
  onSearchChange,
  onLaunchGame,
  onInspectServers,
  onSelectUser,
  onOpenAccountModal,
  onQuickLaunchPlaceId,
  isDarkMode,
  onToggleDarkMode,
  apiStatus,
  onOpenConnectionModal,
  onOpenInstallModal,
  onOpenTweaks,
  tweaksActive = false,
  onToggleMobileMenu,
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [currentAccount.avatarUrl]);

  const handleInstallClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) return;
    }
    onOpenInstallModal?.();
  };

  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-[#202124]/95 backdrop-blur-md transition-colors">
      <div className="flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 py-2.5 sm:py-3">
        {/* Left: Mobile Drawer Toggle + Brand Zone */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {onToggleMobileMenu && (
            <button
              type="button"
              onClick={onToggleMobileMenu}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-1 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#303134] rounded-xl transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          <MoonLogo withTile className="w-8 h-8 sm:w-9 sm:h-9 shrink-0" />

          <div className="flex flex-col leading-tight">
            <div className="flex items-center gap-1">
              <span className="text-sm sm:text-base font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
                Moon
              </span>
              <span className="text-sm sm:text-base font-bold tracking-tight text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]">
                Client
              </span>
            </div>
            <span className="text-[10px] font-medium text-neutral-500 dark:text-neutral-400 tracking-wide">
              for Roblox
            </span>
          </div>
        </div>

        {/* Desktop & Tablet Unified Search Bar */}
        <div className="hidden md:block flex-1 max-w-2xl min-w-0 mx-2">
          <UnifiedSearchBar
            searchQuery={searchQuery}
            onSearchChange={onSearchChange}
            onLaunchGame={onLaunchGame}
            onInspectServers={onInspectServers}
            onSelectUser={onSelectUser}
            onQuickLaunchPlaceId={(id) => onQuickLaunchPlaceId(id)}
          />
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Live Futura Clock */}
          <FuturaClock variant="compact" />

          {/* Roblox API & Network Connection Status Indicator */}
          <button
            onClick={onOpenConnectionModal}
            title="Roblox Network & API Status. Click to inspect live endpoint latency and test client handshake."
            className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-semibold rounded-full border transition-all text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#303134] border-neutral-200 dark:border-neutral-700/80"
          >
            <div className="relative flex items-center justify-center">
              <Radio className={`w-3.5 h-3.5 ${apiStatus?.connected ? 'text-emerald-500' : 'text-amber-500'}`} />
            </div>
            <span className="hidden xl:inline">
              {apiStatus?.connected ? 'Roblox Connected' : 'Roblox Network'}
            </span>
            <span className="text-[10px] font-mono text-neutral-400">
              {apiStatus?.averageLatencyMs ? `${apiStatus.averageLatencyMs}ms` : 'Live'}
            </span>
          </button>

          {/* Direct Place Launch Button */}
          <button
            onClick={() => onQuickLaunchPlaceId()}
            className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)] hover:bg-[var(--moon-accent-tint)] dark:hover:bg-[var(--moon-accent-soft)] rounded-lg transition-colors whitespace-nowrap"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Direct Place ID
          </button>

          {/* Install Official App CTA */}
          {!isInstalled && onOpenInstallModal && (
            <button
              onClick={handleInstallClick}
              title="Install Moon Client App"
              className="hidden 2xl:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-[#303134] hover:bg-neutral-200 dark:hover:bg-[#3c4043] rounded-full transition-colors whitespace-nowrap"
            >
              <Monitor className="w-3.5 h-3.5 text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]" />
              <span>Install App</span>
            </button>
          )}

          {/* Official Roblox.com Website Link */}
          <a
            href="https://www.roblox.com/home"
            target="_blank"
            rel="noopener noreferrer"
            title="Open Official Roblox.com Website"
            className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-[#303134] hover:bg-neutral-200 dark:hover:bg-[#3c4043] rounded-full transition-colors whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5 text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]" />
            <span>Roblox.com</span>
            <ExternalLink className="w-3 h-3 opacity-70" />
          </a>

          {/* Official Roblox Download CTA */}
          <a
            href="https://www.roblox.com/download"
            target="_blank"
            rel="noopener noreferrer"
            title="Download Official Roblox Client"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[var(--moon-accent)] hover:bg-[var(--moon-accent-hover)] rounded-full transition-colors whitespace-nowrap shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Download Roblox</span>
            <span className="xl:hidden">Download</span>
          </a>

          {/* Client Tweaks & Ajar Shortcut */}
          {onOpenTweaks && (
            <button
              onClick={onOpenTweaks}
              title="Client Tweaks, FPS Unlocker, Material You & Ajar Browser Play"
              className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap ${
                tweaksActive
                  ? 'bg-[var(--moon-accent-tint)] dark:bg-[var(--moon-accent-soft)] text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]'
                  : 'text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-[#303134] hover:bg-neutral-200 dark:hover:bg-[#3c4043]'
              }`}
            >
              <Sliders className="w-3.5 h-3.5 text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]" />
              <span>Tweaks &amp; Ajar</span>
            </button>
          )}

          {/* Dark/Light mode toggle */}
          <button
            onClick={onToggleDarkMode}
            title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-2 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#303134] rounded-full transition-colors"
          >
            {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Real Roblox Account Profile Chip */}
          <button
            onClick={onOpenAccountModal}
            className="flex items-center gap-1.5 sm:gap-2 pl-1 sm:pl-1.5 pr-2 sm:pr-2.5 py-1 rounded-full border border-neutral-200 dark:border-neutral-700/80 hover:bg-neutral-100 dark:hover:bg-[#303134] transition-colors"
          >
            {currentAccount.avatarUrl && !avatarError ? (
              <img
                src={currentAccount.avatarUrl}
                alt={currentAccount.displayName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="w-7 h-7 rounded-full object-cover bg-neutral-200 dark:bg-neutral-700"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-[var(--moon-accent)] to-[#34a853] flex items-center justify-center text-white text-xs font-bold">
                {currentAccount.username.charAt(0).toUpperCase()}
              </div>
            )}

            <div className="hidden sm:flex items-center gap-1.5 text-left">
              <span className="text-xs font-medium text-neutral-900 dark:text-neutral-100 max-w-[90px] truncate">
                {currentAccount.displayName}
              </span>
              {currentAccount.isVerified && (
                <span className="text-[10px] text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)] font-bold">✓</span>
              )}
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
          </button>
        </div>
      </div>

      {/* Mobile Full-Width Search Strip */}
      <div className="md:hidden px-3 pb-2.5">
        <UnifiedSearchBar
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          onLaunchGame={onLaunchGame}
          onInspectServers={onInspectServers}
          onSelectUser={onSelectUser}
          onQuickLaunchPlaceId={(id) => onQuickLaunchPlaceId(id)}
        />
      </div>
    </header>
  );
};
