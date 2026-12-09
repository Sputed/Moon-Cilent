import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  Play,
  Flame,
  Search,
  Plus,
  Radio,
  Loader2,
  Bookmark,
  Globe2,
  ExternalLink,
  ThumbsUp,
  Users,
  BadgeCheck,
  RefreshCw,
  UserPlus,
  Gamepad2,
  Wrench,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { RobloxAccount, RobloxFriend, RobloxGame } from '../types/launcher';
import { GameCard } from './GameCard';
import { searchRobloxGames, lookupPlaceId } from '../utils/robloxApi';
import heroShowcaseFallback from '../assets/images/roblox_hero_showcase_1793251365201.jpg';

interface DiscoverViewProps {
  games: RobloxGame[];
  promotedGame?: RobloxGame | null;
  enableAjarIntegration?: boolean;
  bookmarkedPlaceIds?: string[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenInApp?: (game: RobloxGame) => void;
  onLaunchGame: (game: RobloxGame) => void;
  onToggleFavorite: (gameId: string) => void;
  onToggleBookmark?: (game: RobloxGame) => void;
  onInspectServers: (game: RobloxGame) => void;
  onQuickAddCustomGame: (game: RobloxGame) => void;
  onSelectGenreOrSort: (genreOrSort: string) => void;
  isLiveLoading: boolean;
  activeFilter: string;
  onOpenConnectionModal?: () => void;
  currentAccount?: RobloxAccount | null;
  friends?: RobloxFriend[];
  totalFriendsCount?: number;
  friendsSource?: 'roblox-friends-api' | 'auth-required' | 'unavailable';
  profileFriendsUrl?: string;
  isLoadingFriends?: boolean;
  onRefreshFriends?: () => void;
  onOpenFriendsTab?: () => void;
  onInspectFriend?: (friend: RobloxFriend) => void;
  onJoinFriendGame?: (placeId: string) => void;
}

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  games,
  promotedGame,
  enableAjarIntegration = true,
  bookmarkedPlaceIds = [],
  searchQuery,
  onSearchChange,
  onOpenInApp,
  onLaunchGame,
  onToggleFavorite,
  onToggleBookmark,
  onInspectServers,
  onQuickAddCustomGame,
  onSelectGenreOrSort,
  isLiveLoading,
  activeFilter,
  onOpenConnectionModal,
  currentAccount,
  friends = [],
  totalFriendsCount = 0,
  friendsSource = 'auth-required',
  profileFriendsUrl,
  isLoadingFriends = false,
  onRefreshFriends,
  onOpenFriendsTab,
  onInspectFriend,
  onJoinFriendGame,
}) => {
  const [placeIdOrUrl, setPlaceIdOrUrl] = useState('');
  const [isResolvingPlace, setIsResolvingPlace] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [isAddingCustom, setIsAddingCustom] = useState(false);
  const [failedFriendAvatars, setFailedFriendAvatars] = useState<Record<string, boolean>>({});

  // Search results from live Roblox Omni-Search API
  const [liveSearchResults, setLiveSearchResults] = useState<RobloxGame[]>([]);
  const [isSearchingLive, setIsSearchingLive] = useState(false);

  const filters = [
    { id: 'top-playing-now', label: 'Top Playing Now' },
    { id: 'top-trending', label: 'Trending' },
    { id: 'up-and-coming', label: 'Up & Coming' },
    { id: 'fun-with-friends', label: 'With Friends' },
    { id: 'Anime', label: 'Anime' },
    { id: 'Horror', label: 'Horror' },
    { id: 'Tycoon', label: 'Tycoon' },
    { id: 'Simulator', label: 'Simulator' },
    { id: 'PvP', label: 'PvP Combat' },
    { id: 'Roleplay', label: 'Roleplay' },
    { id: 'Survival', label: 'Survival' },
    { id: 'Obby', label: 'Obby' },
  ];

  // Handle live search when searchQuery is typed
  useEffect(() => {
    if (!searchQuery.trim()) {
      setLiveSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingLive(true);
      try {
        const results = await searchRobloxGames(searchQuery.trim());
        setLiveSearchResults(results);
      } catch (err) {
        console.error('Search error', err);
      } finally {
        setIsSearchingLive(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Extract place ID from either raw digits or full roblox.com URL
  const extractPlaceId = (input: string): string => {
    const trimmed = input.trim();
    const match = trimmed.match(/games\/(\d+)/i) || trimmed.match(/placeId=(\d+)/i) || trimmed.match(/^(\d+)$/);
    return match ? match[1] : trimmed;
  };

  const handleResolveAndAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedId = extractPlaceId(placeIdOrUrl);
    if (!parsedId || !/^\d+$/.test(parsedId)) {
      setResolveError('Please enter a valid numeric Place ID or Roblox game URL.');
      return;
    }

    setIsResolvingPlace(true);
    setResolveError(null);
    try {
      const realGame = await lookupPlaceId(parsedId);
      onQuickAddCustomGame(realGame);
      setPlaceIdOrUrl('');
      setIsAddingCustom(false);
    } catch (err: any) {
      setResolveError(err.message || 'Could not fetch Roblox experience details.');
    } finally {
      setIsResolvingPlace(false);
    }
  };

  // Active game display list (keep bookmark state synced on live search results too)
  const bookmarkedSet = new Set([
    ...bookmarkedPlaceIds,
    ...games.filter((g) => g.isBookmarked).map((g) => g.placeId),
  ]);
  const rawDisplayGames = searchQuery.trim()
    ? liveSearchResults.length > 0
      ? liveSearchResults
      : games.filter((g) => g.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : games;
  const displayGames = rawDisplayGames.map((g) => ({
    ...g,
    isBookmarked: bookmarkedSet.has(g.placeId),
  }));

  const featuredGame = promotedGame
    ? {
        ...promotedGame,
        isPromoted: true,
        isBookmarked: bookmarkedSet.has(promotedGame.placeId),
      }
    : displayGames[0] || null;

  return (
    <div className="space-y-6">
      {/* Live Roblox Network Connection Status Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-white dark:bg-[#282a2d] rounded-2xl border border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center gap-2.5">
          <div className="relative flex items-center justify-center">
            <Radio className="w-4 h-4 text-emerald-500 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-neutral-900 dark:text-neutral-100">
              <span>Connected to Every Game on Roblox</span>
              <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full">
                Omni-Search & Explore APIs Active
              </span>
            </div>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Live streaming 50,000,000+ experiences directly from official Roblox servers.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {onOpenConnectionModal && (
            <button
              onClick={onOpenConnectionModal}
              className="px-2.5 py-1 text-[11px] font-semibold text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)] bg-[var(--moon-accent-tint)] dark:bg-[var(--moon-accent-soft)] hover:opacity-90 rounded-lg transition-all whitespace-nowrap"
            >
              Inspect API & Endpoints
            </button>
          )}

          {isLiveLoading && (
            <div className="flex items-center gap-1.5 text-xs text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)] font-medium">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Loading Roblox experiences...</span>
            </div>
          )}
        </div>
      </div>

      {/* Promoted Hero Showcase */}
      {!searchQuery && featuredGame && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="group relative rounded-3xl overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-neutral-900 shadow-sm hover:shadow-xl transition-shadow duration-300"
        >
          <div className="absolute inset-0 overflow-hidden">
            <img
              src={featuredGame.bannerImage || featuredGame.thumbnail || heroShowcaseFallback}
              alt={featuredGame.name}
              referrerPolicy="no-referrer"
              onError={(e) => {
                if (e.currentTarget.src !== heroShowcaseFallback) {
                  e.currentTarget.src = heroShowcaseFallback;
                }
              }}
              className="w-full h-full object-cover object-center opacity-50 scale-105 transform-gpu transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/65 to-black/20" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/65 to-transparent" />
          </div>

          <div className="relative z-10 p-6 md:p-8 max-w-3xl flex flex-col justify-end min-h-[290px]">
            <div className="flex items-start gap-4 mb-4">
              {(featuredGame.iconUrl || featuredGame.thumbnail) && (
                <img
                  src={featuredGame.iconUrl || featuredGame.thumbnail}
                  alt={`${featuredGame.name} Icon`}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="w-16 h-16 md:w-20 md:h-20 rounded-2xl object-cover shrink-0 border-2 border-white/25 shadow-xl bg-neutral-800"
                />
              )}

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1.5 text-xs font-semibold text-neutral-300">
                  <span className="flex items-center gap-1 text-amber-400">
                    <Flame className="w-4 h-4 fill-current" />
                    Promoted Experience
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>By {featuredGame.creator}</span>
                  <span aria-hidden="true">·</span>
                  <span>{featuredGame.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-400 font-mono tabular-nums flex items-center gap-1">
                    <ThumbsUp className="w-3 h-3" />
                    {featuredGame.rating}%
                  </span>
                  {featuredGame.activePlayers > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-300 font-mono tabular-nums">
                        {featuredGame.activePlayers.toLocaleString()} Playing
                      </span>
                    </>
                  )}
                </div>

                <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight leading-tight">
                  {featuredGame.name}
                </h1>
              </div>
            </div>

            <p className="text-xs md:text-sm text-neutral-300 line-clamp-2 mb-5 leading-relaxed">
              {featuredGame.description}
            </p>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => (onOpenInApp ? onOpenInApp(featuredGame) : onLaunchGame(featuredGame))}
                className="flex items-center gap-2 px-5 py-2.5 bg-[var(--moon-accent)] hover:bg-[var(--moon-accent-hover)] text-white text-xs font-semibold rounded-full transition-all shadow-md active:scale-95 whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play Game (Place #{featuredGame.placeId})</span>
              </button>

              {enableAjarIntegration && (
                <a
                  href={`https://www.roblox.com/games/${encodeURIComponent(featuredGame.placeId)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-4 py-2.5 bg-white/15 hover:bg-white/25 backdrop-blur-md text-white text-xs font-semibold rounded-full transition-all border border-white/25 whitespace-nowrap"
                >
                  <Globe2 className="w-3.5 h-3.5" />
                  <span>Play via Ajar</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}

              <button
                onClick={() => onInspectServers(featuredGame)}
                className="flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 backdrop-blur-md text-white text-xs font-medium rounded-full transition-all border border-white/20 whitespace-nowrap"
              >
                <span>Live Servers</span>
              </button>

              {onToggleBookmark && (
                <button
                  onClick={() => onToggleBookmark(featuredGame)}
                  className={`flex items-center gap-1.5 px-4 py-2.5 backdrop-blur-md text-xs font-semibold rounded-full transition-all border whitespace-nowrap ${
                    featuredGame.isBookmarked
                      ? 'bg-amber-500/25 border-amber-400/50 text-amber-200'
                      : 'bg-white/10 hover:bg-white/20 border-white/20 text-white'
                  }`}
                >
                  <Bookmark className={`w-3.5 h-3.5 ${featuredGame.isBookmarked ? 'fill-current' : ''}`} />
                  <span>{featuredGame.isBookmarked ? 'Pinned' : 'Bookmark'}</span>
                </button>
              )}
            </div>
          </div>
        </motion.div>
      )}

      {/* Live Friends List Strip for Active Account */}
      {!searchQuery && (
        <div className="p-4 bg-white dark:bg-[#282a2d] rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Users className="w-4 h-4 text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)] shrink-0" />
              <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100 truncate">
                {currentAccount ? `@${currentAccount.username}'s Friends` : 'Friends List'}
              </span>
              <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-600">·</span>
              <span className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                {totalFriendsCount.toLocaleString()} on Roblox
              </span>
              {friends.length > 0 && (
                <>
                  <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-600">·</span>
                  <span className="text-xs font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-medium">
                    {friends.filter((f) => f.presence !== 'Offline').length} active
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {onRefreshFriends && (
                <button
                  type="button"
                  onClick={onRefreshFriends}
                  disabled={isLoadingFriends}
                  title="Sync friends from Roblox"
                  className="p-1.5 text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#303134] rounded-lg transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingFriends ? 'animate-spin' : ''}`} />
                </button>
              )}

              {onOpenFriendsTab && (
                <button
                  type="button"
                  onClick={onOpenFriendsTab}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)] bg-[var(--moon-accent-tint)] dark:bg-[var(--moon-accent-soft)] hover:opacity-90 rounded-xl transition-all whitespace-nowrap"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Manage Friends</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {friends.length > 0 ? (
            <div className="flex items-stretch gap-3 overflow-x-auto pb-1">
              {friends.map((friend, idx) => {
                const avatarFailed = !!failedFriendAvatars[friend.id];
                return (
                  <motion.button
                    key={friend.id}
                    type="button"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.24,
                      delay: Math.min(idx, 8) * 0.03,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    onClick={() => {
                      if (friend.placeId && onJoinFriendGame) {
                        onJoinFriendGame(friend.placeId);
                      } else if (onInspectFriend) {
                        onInspectFriend(friend);
                      } else {
                        onOpenFriendsTab?.();
                      }
                    }}
                    className="group flex items-center gap-3 p-2.5 pr-3.5 min-w-[205px] max-w-[240px] shrink-0 text-left rounded-xl bg-neutral-50 dark:bg-[#303134] hover:bg-neutral-100 dark:hover:bg-[#3c4043] border border-neutral-200/80 dark:border-neutral-700/80 transform-gpu transition-[transform,background-color,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:shadow-sm"
                  >
                    <div className="w-10 h-10 rounded-full overflow-hidden bg-neutral-200 dark:bg-neutral-700 shrink-0 border border-neutral-200 dark:border-neutral-600">
                      {friend.avatarUrl && !avatarFailed ? (
                        <img
                          src={friend.avatarUrl}
                          alt={friend.displayName}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedFriendAvatars((prev) => ({ ...prev, [friend.id]: true }))
                          }
                          className="w-full h-full object-cover transform-gpu transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs font-bold bg-[var(--moon-accent-tint)] dark:bg-[var(--moon-accent-soft)] text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]">
                          {friend.displayName.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 text-xs font-bold text-neutral-900 dark:text-neutral-100 truncate">
                        <span className="truncate">{friend.displayName}</span>
                        {friend.isVerified && (
                          <BadgeCheck className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                        )}
                      </div>
                      <div className="text-[11px] truncate mt-0.5">
                        {friend.presence === 'In Game' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                            <Gamepad2 className="w-3 h-3 shrink-0" />
                            <span className="truncate">{friend.lastLocation || 'In Game'}</span>
                          </span>
                        ) : friend.presence === 'In Studio' ? (
                          <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                            <Wrench className="w-3 h-3 shrink-0" />
                            <span>In Studio</span>
                          </span>
                        ) : friend.presence === 'Online' ? (
                          <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 font-semibold">
                            <Radio className="w-3 h-3 shrink-0" />
                            <span>Online</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-neutral-500 dark:text-neutral-400">
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>Offline</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1 text-xs text-neutral-500 dark:text-neutral-400">
              <span>
                {friendsSource === 'auth-required'
                  ? `@${currentAccount?.username || 'This account'} has ${totalFriendsCount.toLocaleString()} friends on Roblox. Roblox requires an authenticated ROBLOX_COOKIE session to list friends automatically.`
                  : `@${currentAccount?.username || 'This account'} has ${totalFriendsCount.toLocaleString()} friends on Roblox.`}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                {profileFriendsUrl && (
                  <a
                    href={profileFriendsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-neutral-100 dark:bg-[#303134] hover:bg-neutral-200 dark:hover:bg-[#3c4043] text-neutral-800 dark:text-neutral-100 rounded-xl whitespace-nowrap"
                  >
                    <span>Roblox.com Friends</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {onOpenFriendsTab && (
                  <button
                    type="button"
                    onClick={onOpenFriendsTab}
                    className="px-3 py-1.5 text-xs font-semibold bg-[var(--moon-accent)] text-white rounded-xl whitespace-nowrap"
                  >
                    Pin Friends
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Universal Place ID & URL Connector */}
      <div className="p-4 bg-white dark:bg-[#282a2d] rounded-2xl border border-neutral-200 dark:border-neutral-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
              <Plus className="w-4 h-4 text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]" />
              Connect Any Place ID or Game URL from Roblox
            </div>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Enter ANY experience Place ID (e.g. <code className="font-mono">189707</code> or <code className="font-mono">roblox.com/games/2753915549</code>) to load its real-time data and launch.
            </p>
          </div>

          {isAddingCustom ? (
            <form onSubmit={handleResolveAndAdd} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="Place ID or roblox.com/games/... link"
                value={placeIdOrUrl}
                onChange={(e) => setPlaceIdOrUrl(e.target.value)}
                className="h-8 px-3 text-xs bg-neutral-100 dark:bg-[#303134] rounded-xl border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-[var(--moon-accent)] w-64"
                autoFocus
                disabled={isResolvingPlace}
              />
              <button
                type="submit"
                disabled={isResolvingPlace || !placeIdOrUrl.trim()}
                className="h-8 px-3.5 text-xs font-semibold bg-[var(--moon-accent)] disabled:bg-neutral-400 text-white rounded-xl hover:bg-[var(--moon-accent-hover)] transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                {isResolvingPlace ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Resolving...</span>
                  </>
                ) : (
                  <span>Fetch & Add</span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsAddingCustom(false);
                  setResolveError(null);
                }}
                className="h-8 px-2.5 text-xs text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300"
              >
                Cancel
              </button>
            </form>
          ) : (
            <button
              onClick={() => setIsAddingCustom(true)}
              className="h-8 px-3.5 text-xs font-medium text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)] bg-[var(--moon-accent-tint)] dark:bg-[var(--moon-accent-soft)] hover:opacity-90 rounded-xl transition-all whitespace-nowrap self-start md:self-auto"
            >
              + Enter Place ID / URL
            </button>
          )}
        </div>

        {resolveError && (
          <div className="mt-2.5 p-2 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 text-xs rounded-lg border border-red-200 dark:border-red-900">
            {resolveError}
          </div>
        )}
      </div>

      {/* Category / Genre Filter Chips (Interactive Segmented Buttons) */}
      {!searchQuery && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {filters.map((f) => {
            const isActive = activeFilter === f.id;
            return (
              <button
                key={f.id}
                onClick={() => onSelectGenreOrSort(f.id)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 shadow-xs font-semibold'
                    : 'bg-neutral-100 dark:bg-[#303134] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-[#3c4043]'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Game Catalog Grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
              {searchQuery ? `Searching Every Game on Roblox for "${searchQuery}"` : `Roblox Experiences (${filters.find(f => f.id === activeFilter)?.label || 'Live'})`}
            </span>
            <span className="text-xs font-mono text-neutral-400 dark:text-neutral-500 tabular-nums">
              ({displayGames.length} games)
            </span>
            {isSearchingLive && <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--moon-accent)]" />}
          </div>
        </div>

        {displayGames.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
            {displayGames.map((game, idx) => (
              <GameCard
                key={`${activeFilter}-${searchQuery ? 'search' : 'browse'}-${game.id}`}
                game={game}
                index={idx}
                onOpenInApp={onOpenInApp}
                onLaunch={onLaunchGame}
                onToggleFavorite={onToggleFavorite}
                onToggleBookmark={onToggleBookmark}
                onInspectServers={onInspectServers}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center p-12 text-center bg-white dark:bg-[#282a2d] rounded-2xl border border-neutral-200 dark:border-neutral-800">
            <Search className="w-8 h-8 text-neutral-400 mb-2" />
            <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-200 mb-1">
              No matching games found
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-sm mb-4">
              Try searching with another game title (e.g. "Blox Fruits", "Arsenal", "Dress to Impress", "Blade Ball") or enter a Place ID.
            </p>
            <button
              onClick={() => setIsAddingCustom(true)}
              className="px-4 py-2 text-xs font-semibold bg-[var(--moon-accent)] text-white rounded-xl hover:bg-[var(--moon-accent-hover)] transition-colors"
            >
              Enter Place ID Directly
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
