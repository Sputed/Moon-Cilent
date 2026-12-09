import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import {
  Users,
  UserPlus,
  Search,
  RefreshCw,
  Loader2,
  BadgeCheck,
  Gamepad2,
  ExternalLink,
  Trash2,
  UserCheck,
  Radio,
  Wrench,
  Clock,
  Check,
  Play,
  X,
  Info,
} from 'lucide-react';
import { RobloxAccount, RobloxFriend, RobloxUserSearchResult } from '../types/launcher';
import { searchRobloxUsers } from '../utils/robloxApi';

interface FriendsViewProps {
  currentAccount: RobloxAccount;
  friends: RobloxFriend[];
  syncedFriendIds?: string[];
  totalFriendsCount?: number;
  friendsSource?: 'roblox-friends-api' | 'auth-required' | 'unavailable';
  friendsNotice?: string | null;
  profileFriendsUrl?: string;
  isLoadingFriends: boolean;
  onRefreshFriends: () => void;
  onAddFriend: (user: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string;
    hasVerifiedBadge?: boolean;
  }) => void;
  onRemoveFriend: (friendId: string) => void;
  onInspectProfile: (friend: RobloxFriend) => void;
  onJoinFriendGame: (placeId: string) => void;
}

type FriendFilter = 'all' | 'active' | 'studio' | 'offline';

interface SearchedUserItem extends RobloxUserSearchResult {
  presence?: 'Online' | 'Offline' | 'In Game' | 'In Studio';
  placeId?: string | null;
}

export const FriendsView: React.FC<FriendsViewProps> = ({
  currentAccount,
  friends,
  syncedFriendIds = [],
  totalFriendsCount = 0,
  friendsSource = 'auth-required',
  friendsNotice = null,
  profileFriendsUrl,
  isLoadingFriends,
  onRefreshFriends,
  onAddFriend,
  onRemoveFriend,
  onInspectProfile,
  onJoinFriendGame,
}) => {
  const [filter, setFilter] = useState<FriendFilter>('all');
  const [localFilterQuery, setLocalFilterQuery] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchResults, setSearchResults] = useState<SearchedUserItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});
  const addInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (!trimmed) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const users = await searchRobloxUsers(trimmed);
        if (!cancelled) setSearchResults(users);
      } catch {
        if (!cancelled) setSearchResults([]);
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchInput]);

  const activeCount = friends.filter(
    (f) => f.presence === 'Online' || f.presence === 'In Game' || f.presence === 'In Studio'
  ).length;
  const inGameCount = friends.filter((f) => f.presence === 'In Game').length;
  const inStudioCount = friends.filter((f) => f.presence === 'In Studio').length;
  const offlineCount = friends.filter((f) => f.presence === 'Offline').length;

  const filteredFriends = friends.filter((f) => {
    if (filter === 'active' && f.presence === 'Offline') return false;
    if (filter === 'studio' && f.presence !== 'In Studio') return false;
    if (filter === 'offline' && f.presence !== 'Offline') return false;
    if (localFilterQuery.trim()) {
      const q = localFilterQuery.toLowerCase();
      return (
        f.displayName.toLowerCase().includes(q) ||
        f.username.toLowerCase().includes(q) ||
        (f.lastLocation || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const existingIds = new Set(friends.map((f) => f.id));
  const syncedSet = new Set(syncedFriendIds);
  const officialFriendsUrl =
    profileFriendsUrl || `https://www.roblox.com/users/${encodeURIComponent(currentAccount.id)}/friends`;

  const renderPresenceMeta = (presence: RobloxFriend['presence'], lastLocation?: string) => {
    if (presence === 'In Game') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
          <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{lastLocation ? `Playing ${lastLocation}` : 'In Game'}</span>
        </span>
      );
    }
    if (presence === 'In Studio') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
          <Wrench className="w-3.5 h-3.5 shrink-0" />
          <span>In Roblox Studio</span>
        </span>
      );
    }
    if (presence === 'Online') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400">
          <Radio className="w-3.5 h-3.5 shrink-0" />
          <span>Online on Roblox</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>Offline</span>
      </span>
    );
  };

  return (
    <div className="space-y-6 max-w-5xl pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center gap-3 min-w-0">
          {currentAccount.avatarUrl && !failedAvatars[`acc-${currentAccount.id}`] ? (
            <img
              src={currentAccount.avatarUrl}
              alt={currentAccount.displayName}
              referrerPolicy="no-referrer"
              onError={() =>
                setFailedAvatars((prev) => ({ ...prev, [`acc-${currentAccount.id}`]: true }))
              }
              className="w-11 h-11 rounded-2xl object-cover shrink-0 border border-neutral-200 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800"
            />
          ) : (
            <div className="w-11 h-11 rounded-2xl bg-[var(--moon-accent-tint)] dark:bg-[var(--moon-accent-soft)] text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)] flex items-center justify-center text-sm font-bold shrink-0">
              {currentAccount.displayName.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2 truncate">
              <span className="truncate">@{currentAccount.username}&apos;s Friends List</span>
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              <span className="font-mono tabular-nums">{totalFriendsCount} on Roblox</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{friends.length} displayed</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-medium">
                {activeCount} active
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{inGameCount} in game</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <a
            href={officialFriendsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 bg-white dark:bg-[#282a2d] hover:bg-neutral-100 dark:hover:bg-[#303134] rounded-xl border border-neutral-200 dark:border-neutral-800 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Roblox.com Friends</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <button
            type="button"
            onClick={onRefreshFriends}
            disabled={isLoadingFriends}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 bg-white dark:bg-[#282a2d] hover:bg-neutral-100 dark:hover:bg-[#303134] rounded-xl border border-neutral-200 dark:border-neutral-800 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingFriends ? 'animate-spin' : ''}`} />
            <span>Sync Roblox Friends</span>
          </button>
        </div>
      </div>

      {/* Account Sync Status Banner */}
      {friendsSource !== 'roblox-friends-api' && (
        <div className="p-4 bg-white dark:bg-[#282a2d] rounded-2xl border border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Info className="w-4 h-4 text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)] shrink-0 mt-0.5" />
            <div className="text-xs text-neutral-600 dark:text-neutral-300 space-y-0.5">
              <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                @{currentAccount.username} has{' '}
                <span className="font-mono tabular-nums">{totalFriendsCount.toLocaleString()}</span>{' '}
                friends on Roblox
              </div>
              <p className="text-neutral-500 dark:text-neutral-400">
                {friendsNotice ||
                  'Roblox requires an authenticated ROBLOX_COOKIE session on the server to pull this account’s full friends list automatically.'}{' '}
                You can view them directly on Roblox.com or pin specific friends below for @{currentAccount.username}.
              </p>
            </div>
          </div>

          <a
            href={officialFriendsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[var(--moon-accent)] hover:bg-[var(--moon-accent-hover)] text-white rounded-xl transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <span>Open Friends on Roblox.com</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {/* Add Real Roblox Friend Panel */}
      <div className="p-4 sm:p-5 bg-white dark:bg-[#282a2d] rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]" />
              <span>Find &amp; Add Friends from Roblox</span>
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Search any real Roblox username, display name, or User ID to track their live avatar and presence.
            </p>
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={addInputRef}
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search username, display name, or User ID (e.g. builderman, Shedletsky, 156)..."
            className="w-full h-10 pl-10 pr-10 text-xs bg-neutral-100 dark:bg-[#303134] rounded-xl border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-[var(--moon-accent)] transition-colors"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setSearchResults([]);
              }}
              aria-label="Clear user search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 rounded-md"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {isSearching && (
          <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 py-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--moon-accent)]" />
            <span>Searching live Roblox accounts...</span>
          </div>
        )}

        {!isSearching && searchInput.trim() && searchResults.length === 0 && (
          <div className="text-xs text-neutral-500 dark:text-neutral-400 py-2">
            No Roblox accounts matched &quot;{searchInput.trim()}&quot;.
          </div>
        )}

        {searchResults.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
            {searchResults.map((user) => {
              const alreadyAdded = existingIds.has(user.id);
              const imgFailed = !!failedAvatars[`search-${user.id}`];
              return (
                <div
                  key={user.id}
                  className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-neutral-50 dark:bg-[#303134] border border-neutral-200/80 dark:border-neutral-700/80"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {user.avatarUrl && !imgFailed ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.displayName}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedAvatars((prev) => ({ ...prev, [`search-${user.id}`]: true }))
                        }
                        className="w-9 h-9 rounded-full object-cover shrink-0 bg-neutral-200 dark:bg-neutral-700"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-[var(--moon-accent-tint)] dark:bg-[var(--moon-accent-soft)] text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)] flex items-center justify-center text-xs font-bold shrink-0">
                        {user.displayName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 text-xs font-bold text-neutral-900 dark:text-neutral-100 truncate">
                        <span className="truncate">{user.displayName}</span>
                        {user.hasVerifiedBadge && (
                          <BadgeCheck className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                        )}
                      </div>
                      <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                        @{user.username} · #{user.id}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={alreadyAdded}
                    onClick={() => onAddFriend(user)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors flex items-center gap-1 ${
                      alreadyAdded
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 cursor-default'
                        : 'bg-[var(--moon-accent)] hover:bg-[var(--moon-accent-hover)] text-white'
                    }`}
                  >
                    {alreadyAdded ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>Added</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3 h-3" />
                        <span>Add</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Filter Tabs + Roster Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-neutral-100 dark:bg-[#282a2d] rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-x-auto">
          {[
            { id: 'all' as FriendFilter, label: 'All', count: friends.length },
            { id: 'active' as FriendFilter, label: 'Online & In Game', count: activeCount },
            { id: 'studio' as FriendFilter, label: 'In Studio', count: inStudioCount },
            { id: 'offline' as FriendFilter, label: 'Offline', count: offlineCount },
          ].map((tab) => {
            const isActive = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-white dark:bg-[#3c4043] text-neutral-900 dark:text-white shadow-xs font-semibold'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono tabular-nums text-[11px] opacity-75">{tab.count}</span>
              </button>
            );
          })}
        </div>

        <div className="relative sm:w-64">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={localFilterQuery}
            onChange={(e) => setLocalFilterQuery(e.target.value)}
            placeholder="Filter your friends..."
            className="w-full h-9 pl-8 pr-3 text-xs bg-white dark:bg-[#282a2d] rounded-xl border border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-[var(--moon-accent)]"
          />
        </div>
      </div>

      {/* Friends Grid */}
      {isLoadingFriends && friends.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-44 rounded-2xl bg-white dark:bg-[#282a2d] border border-neutral-200 dark:border-neutral-800 animate-pulse p-4"
            />
          ))}
        </div>
      ) : filteredFriends.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredFriends.map((friend, idx) => {
            const imgFailed = !!failedAvatars[friend.id];
            return (
              <motion.div
                key={`${filter}-${friend.id}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.25,
                  delay: Math.min(idx, 11) * 0.03,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="group flex flex-col justify-between p-4 bg-white dark:bg-[#282a2d] hover:bg-neutral-50/90 dark:hover:bg-[#303134] rounded-2xl border border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 transform-gpu transition-[transform,box-shadow,border-color,background-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-2xl overflow-hidden bg-neutral-100 dark:bg-neutral-800 shrink-0 border border-neutral-200 dark:border-neutral-700">
                      {friend.avatarUrl && !imgFailed ? (
                        <img
                          src={friend.avatarUrl}
                          alt={friend.displayName}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedAvatars((prev) => ({ ...prev, [friend.id]: true }))
                          }
                          className="w-full h-full object-cover transform-gpu transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110"
                        />
                      ) : (
                        <div className="w-full h-full bg-[var(--moon-accent-tint)] dark:bg-[var(--moon-accent-soft)] text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)] flex items-center justify-center text-sm font-bold">
                          {friend.displayName.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 truncate">
                          {friend.displayName}
                        </h3>
                        {friend.isVerified && (
                          <BadgeCheck className="w-4 h-4 text-sky-500 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                        @{friend.username} · #{friend.id}
                      </p>
                    </div>
                  </div>

                  {!syncedSet.has(friend.id) && (
                    <button
                      type="button"
                      onClick={() => onRemoveFriend(friend.id)}
                      title={`Remove ${friend.displayName} from pinned friends`}
                      aria-label={`Remove ${friend.displayName}`}
                      className="p-1.5 text-neutral-400 hover:text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="mb-3 min-h-[20px]">
                  {renderPresenceMeta(friend.presence, friend.lastLocation)}
                </div>

                <div className="flex items-center gap-2 pt-2.5 border-t border-neutral-100 dark:border-neutral-800">
                  {friend.placeId ? (
                    <button
                      type="button"
                      onClick={() => onJoinFriendGame(friend.placeId!)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl transition-colors whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Open Game</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onInspectProfile(friend)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-neutral-100 dark:bg-[#303134] hover:bg-neutral-200 dark:hover:bg-[#3c4043] text-neutral-800 dark:text-neutral-100 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>View Profile</span>
                    </button>
                  )}

                  {friend.placeId && (
                    <button
                      type="button"
                      onClick={() => onInspectProfile(friend)}
                      title="Inspect Roblox Profile"
                      className="p-2 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white bg-neutral-100 dark:bg-[#303134] hover:bg-neutral-200 dark:hover:bg-[#3c4043] rounded-xl transition-colors shrink-0"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <a
                    href={`https://www.roblox.com/users/${encodeURIComponent(friend.id)}/profile`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open profile on Roblox.com"
                    className="p-2 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white bg-neutral-100 dark:bg-[#303134] hover:bg-neutral-200 dark:hover:bg-[#3c4043] rounded-xl transition-colors shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center p-12 text-center bg-white dark:bg-[#282a2d] rounded-2xl border border-neutral-200 dark:border-neutral-800">
          <Users className="w-8 h-8 text-neutral-400 mb-2" />
          <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-200 mb-1">
            {friends.length === 0 ? 'Your Friends List is empty' : 'No matching friends in this filter'}
          </h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-sm mb-4">
            {friends.length === 0
              ? 'Search any Roblox username or User ID above to track avatars and live game activity.'
              : 'Switch back to All Friends or clear your filter to see everyone in your roster.'}
          </p>
          {friends.length === 0 ? (
            <button
              type="button"
              onClick={() => addInputRef.current?.focus()}
              className="px-4 py-2 text-xs font-semibold bg-[var(--moon-accent)] text-white rounded-xl hover:bg-[var(--moon-accent-hover)] transition-colors"
            >
              Find Roblox Friends
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setLocalFilterQuery('');
              }}
              className="px-4 py-2 text-xs font-semibold bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 rounded-xl"
            >
              Show All Friends
            </button>
          )}
        </div>
      )}
    </div>
  );
};
