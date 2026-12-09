import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import http from 'http';
import crypto from 'crypto';
import path from 'path';
import dns from 'dns/promises';
import net from 'net';
import { fileURLToPath } from 'url';
import { registerMoonOAuthServer } from './server/moonOAuthServer.ts';
import { registerAuthJsMoon } from './server/authJsRoblox.ts';
import {
  ROBLOX_WEB_API_SITES,
  ALLOWED_ROBLOX_API_HOSTS,
  type RobloxWebApiSite,
} from './server/robloxWebApisCatalog.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

const ROBLOX_HEADERS = {
  Accept: 'application/json',
  'User-Agent': 'MoonClient-Windows/1.0',
};

// In-memory cache
const cache = new Map<string, { data: any; expiry: number }>();
function getCached(key: string) {
  const item = cache.get(key);
  if (item && item.expiry > Date.now()) {
    return item.data;
  }
  return null;
}
function setCached(key: string, data: any, ttlSeconds: number = 60) {
  cache.set(key, { data, expiry: Date.now() + ttlSeconds * 1000 });
}

function chunkArray<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

// Helper: Fetch batch game thumbnails (chunked into batches of 50)
async function fetchGameIcons(universeIds: number[]): Promise<Record<number, string>> {
  const unique = Array.from(new Set(universeIds.filter(Boolean)));
  if (unique.length === 0) return {};
  const mapping: Record<number, string> = {};
  try {
    const chunks = chunkArray(unique, 50);
    await Promise.all(
      chunks.map(async (batch) => {
        const url = `https://thumbnails.roblox.com/v1/games/icons?universeIds=${batch.join(',')}&size=512x512&format=Png&isCircular=false`;
        const res = await fetch(url, { headers: ROBLOX_HEADERS });
        if (!res.ok) return;
        const json = (await res.json()) as { data?: { targetId: number; imageUrl: string }[] };
        json.data?.forEach((item) => {
          if (item.targetId && item.imageUrl) {
            mapping[item.targetId] = item.imageUrl;
          }
        });
      })
    );
    return mapping;
  } catch (err) {
    console.error('Error fetching game icons:', err);
    return mapping;
  }
}

// Helper: Fetch batch user headshots
async function fetchUserHeadshots(userIds: number[]): Promise<Record<number, string>> {
  const unique = Array.from(new Set(userIds.filter(Boolean)));
  if (unique.length === 0) return {};
  try {
    const url = `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${unique.slice(0, 50).join(',')}&size=150x150&format=Png&isCircular=false`;
    const res = await fetch(url, { headers: ROBLOX_HEADERS });
    if (!res.ok) return {};
    const json = (await res.json()) as { data?: { targetId: number; imageUrl: string }[] };
    const mapping: Record<number, string> = {};
    json.data?.forEach((item) => {
      if (item.targetId && item.imageUrl) {
        mapping[item.targetId] = item.imageUrl;
      }
    });
    return mapping;
  } catch (err) {
    console.error('Error fetching user headshots:', err);
    return {};
  }
}

// Helper: Fetch batch group icons
async function fetchGroupIcons(groupIds: number[]): Promise<Record<number, string>> {
  const unique = Array.from(new Set(groupIds.filter(Boolean)));
  if (unique.length === 0) return {};
  try {
    const url = `https://thumbnails.roblox.com/v1/groups/icons?groupIds=${unique.slice(0, 50).join(',')}&size=150x150&format=Png`;
    const res = await fetch(url, { headers: ROBLOX_HEADERS });
    if (!res.ok) return {};
    const json = (await res.json()) as { data?: { targetId: number; imageUrl: string }[] };
    const mapping: Record<number, string> = {};
    json.data?.forEach((item) => {
      if (item.targetId && item.imageUrl) {
        mapping[item.targetId] = item.imageUrl;
      }
    });
    return mapping;
  } catch (err) {
    console.error('Error fetching group icons:', err);
    return {};
  }
}

// Helper: Fetch batch asset + bundle thumbnails for catalog
async function fetchAssetIcons(assetIds: number[]): Promise<Record<number, string>> {
  const unique = Array.from(new Set(assetIds.filter(Boolean)));
  if (unique.length === 0) return {};
  try {
    const url = `https://thumbnails.roblox.com/v1/assets?assetIds=${unique.slice(0, 50).join(',')}&size=150x150&format=Png`;
    const res = await fetch(url, { headers: ROBLOX_HEADERS });
    if (!res.ok) return {};
    const json = (await res.json()) as { data?: { targetId: number; imageUrl: string }[] };
    const mapping: Record<number, string> = {};
    json.data?.forEach((item) => {
      if (item.targetId && item.imageUrl) {
        mapping[item.targetId] = item.imageUrl;
      }
    });
    return mapping;
  } catch (err) {
    console.error('Error fetching asset icons:', err);
    return {};
  }
}

async function fetchBundleIcons(bundleIds: number[]): Promise<Record<number, string>> {
  const unique = Array.from(new Set(bundleIds.filter(Boolean)));
  if (unique.length === 0) return {};
  try {
    const url = `https://thumbnails.roblox.com/v1/bundles/thumbnails?bundleIds=${unique.slice(0, 50).join(',')}&size=150x150&format=Png`;
    const res = await fetch(url, { headers: ROBLOX_HEADERS });
    if (!res.ok) return {};
    const json = (await res.json()) as { data?: { targetId: number; imageUrl: string }[] };
    const mapping: Record<number, string> = {};
    json.data?.forEach((item) => {
      if (item.targetId && item.imageUrl) {
        mapping[item.targetId] = item.imageUrl;
      }
    });
    return mapping;
  } catch (err) {
    console.error('Error fetching bundle icons:', err);
    return {};
  }
}

// Helper: Format real visit counts
function formatVisits(visits?: number): string {
  if (!visits || visits <= 0) return 'New';
  if (visits >= 1e9) return `${(visits / 1e9).toFixed(1)}B`;
  if (visits >= 1e6) return `${(visits / 1e6).toFixed(1)}M`;
  if (visits >= 1e3) return `${(visits / 1e3).toFixed(0)}K`;
  return String(visits);
}

// Helper: Fetch official universe metadata (chunked into batches of 50)
async function fetchGameDetailsMap(universeIds: number[]): Promise<Record<number, any>> {
  const unique = Array.from(new Set(universeIds.filter(Boolean)));
  if (unique.length === 0) return {};
  const mapping: Record<number, any> = {};
  try {
    const chunks = chunkArray(unique, 50);
    await Promise.all(
      chunks.map(async (batch) => {
        const url = `https://games.roblox.com/v1/games?universeIds=${batch.join(',')}`;
        const res = await fetch(url, { headers: ROBLOX_HEADERS });
        if (!res.ok) return;
        const json = (await res.json()) as { data?: any[] };
        json.data?.forEach((item) => {
          if (item.id) mapping[item.id] = item;
        });
      })
    );
    return mapping;
  } catch (err) {
    console.error('Error fetching game details:', err);
    return mapping;
  }
}

function transformRawGames(
  rawGames: any[],
  iconsMap: Record<number, string>,
  detailsMap: Record<number, any>,
  idPrefix: string = 'rbx',
  fallbackCategory: string = 'All'
) {
  return rawGames.map((g, idx) => {
    const detail = detailsMap[g.universeId];
    const up = g.totalUpVotes || 0;
    const down = g.totalDownVotes || 0;
    const totalVotes = up + down;
    const rating = totalVotes > 0 ? Math.round((up / totalVotes) * 100) : 92;
    const livePlaying = detail?.playing ?? g.playerCount ?? 0;

    return {
      id: `${idPrefix}-${g.universeId || idx}`,
      universeId: g.universeId,
      placeId: String(detail?.rootPlaceId || g.rootPlaceId || ''),
      name: detail?.name || g.name,
      creator: detail?.creator?.name || g.creatorName || 'Roblox',
      category: detail?.genre_l1 || detail?.genre || g.genreL1 || fallbackCategory || 'All',
      rating,
      activePlayers: livePlaying,
      totalVisits: formatVisits(detail?.visits),
      thumbnail: iconsMap[g.universeId] || '',
      iconUrl: iconsMap[g.universeId] || '',
      description:
        detail?.description ||
        g.description ||
        `${livePlaying.toLocaleString()} players currently active on Roblox.`,
      lastUpdated: detail?.updated ? new Date(detail.updated).toLocaleDateString() : 'Live Now',
      maxServerSize: detail?.maxPlayers || 25,
      isFavorite: idx === 0 && idPrefix === 'rbx',
      ageRating: g.ageRecommendationDisplayName || '',
    };
  });
}

// Helper: Fetch & hydrate ALL games across all live explore-api sorts (300+ unique live experiences)
async function fetchAllExploreGames(): Promise<any[]> {
  const cacheKey = 'all_explore_games_hydrated';
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const sid = crypto.randomUUID();
  const res = await fetch(`https://apis.roblox.com/explore-api/v1/get-sorts?sessionId=${sid}`, {
    headers: ROBLOX_HEADERS,
  });
  if (!res.ok) return [];

  const json = (await res.json()) as { sorts?: any[] };
  const dedup = new Map<number, any>();
  for (const sort of json.sorts || []) {
    if (Array.isArray(sort.games)) {
      for (const g of sort.games) {
        if (g.universeId && !dedup.has(g.universeId)) {
          dedup.set(g.universeId, g);
        }
      }
    }
  }

  const rawGames = Array.from(dedup.values());
  const universeIds = rawGames.map((g) => g.universeId).filter(Boolean);
  const [iconsMap, detailsMap] = await Promise.all([
    fetchGameIcons(universeIds),
    fetchGameDetailsMap(universeIds),
  ]);

  const hydrated = transformRawGames(rawGames, iconsMap, detailsMap, 'explore', 'All');
  setCached(cacheKey, hydrated, 90);
  return hydrated;
}

const PROMOTED_PLACE_ID = '120146302941738';

async function fetchPromotedGame(placeId: string = PROMOTED_PLACE_ID): Promise<any | null> {
  const cacheKey = `promoted_game_${placeId}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  try {
    const univRes = await fetch(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`, {
      headers: ROBLOX_HEADERS,
    });
    if (!univRes.ok) return null;
    const univData = (await univRes.json()) as { universeId?: number };
    const universeId = univData.universeId;
    if (!universeId) return null;

    const [gameRes, votesRes, iconMap, thumbRes] = await Promise.all([
      fetch(`https://games.roblox.com/v1/games?universeIds=${universeId}`, { headers: ROBLOX_HEADERS }).then((r) => r.json()),
      fetch(`https://games.roblox.com/v1/games/${universeId}/votes`, { headers: ROBLOX_HEADERS }).then((r) => r.json()),
      fetchGameIcons([universeId]),
      fetch(
        `https://thumbnails.roblox.com/v1/games/multiget/thumbnails?universeIds=${universeId}&countPerUniverse=1&defaults=true&size=768x432&format=Png&isCircular=false`,
        { headers: ROBLOX_HEADERS }
      )
        .then((r) => r.json())
        .catch(() => null),
    ]);

    const gameData = (gameRes as any)?.data?.[0];
    if (!gameData) return null;

    const up = (votesRes as any)?.upVotes || 0;
    const down = (votesRes as any)?.downVotes || 0;
    const totalVotes = up + down;
    const rating = totalVotes > 0 ? Math.round((up / totalVotes) * 100) : 100;
    const iconUrl = iconMap[universeId] || '';
    const bannerImage = (thumbRes as any)?.data?.[0]?.thumbnails?.[0]?.imageUrl || iconUrl;

    const promoted = {
      id: `place-${placeId}`,
      universeId,
      placeId: String(placeId),
      name: gameData.name,
      creator: gameData.creator?.name || 'Roblox Creator',
      category: gameData.genre_l1 || gameData.genre || 'Sports & Racing',
      rating,
      activePlayers: gameData.playing || 0,
      totalVisits: formatVisits(gameData.visits),
      thumbnail: iconUrl,
      iconUrl,
      bannerImage,
      description: gameData.description || '',
      lastUpdated: gameData.updated ? new Date(gameData.updated).toLocaleDateString() : 'Live',
      maxServerSize: gameData.maxPlayers || 22,
      isFavorite: true,
      isPromoted: true,
    };

    setCached(cacheKey, promoted, 120);
    return promoted;
  } catch {
    return null;
  }
}

/**
 * GET /api/roblox/games/live
 * Fetches real live Roblox games from explore sorts or genre filters
 */
app.get('/api/roblox/games/live', async (req: Request, res: Response) => {
  const sort = (req.query.sort as string) || 'top-playing-now';
  const genre = (req.query.genre as string) || '';
  const cacheKey = `live_${sort}_${genre}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const sid = crypto.randomUUID();

    // If genre requested, try omni-search first, then filter across the live hydrated explore-api catalog
    if (genre && genre !== 'All') {
      let rawGames: any[] = [];
      try {
        const searchUrl = `https://apis.roblox.com/search-api/omni-search?searchQuery=${encodeURIComponent(genre)}&sessionId=${sid}`;
        const response = await fetch(searchUrl, { headers: ROBLOX_HEADERS });
        if (response.ok) {
          const json = (await response.json()) as { searchResults?: any[] };
          const group = json.searchResults?.find((g) => g.contentGroupType === 'Game');
          rawGames = group?.contents || [];
        }
      } catch {
        // Fallback below
      }

      if (rawGames.length > 0) {
        const universeIds = rawGames.map((g) => g.universeId).filter(Boolean);
        const [iconsMap, detailsMap] = await Promise.all([
          fetchGameIcons(universeIds),
          fetchGameDetailsMap(universeIds),
        ]);
        const transformed = transformRawGames(rawGames, iconsMap, detailsMap, 'rbx', genre);
        setCached(cacheKey, transformed, 60);
        return res.json(transformed);
      }

      // Fallback using live hydrated explore-api sorts
      const allLive = await fetchAllExploreGames();
      const q = genre.toLowerCase();
      const matched = allLive.filter(
        (g) =>
          g.category.toLowerCase().includes(q) ||
          g.name.toLowerCase().includes(q) ||
          g.description.toLowerCase().includes(q)
      );
      const result = matched.length > 0 ? matched : allLive.slice(0, 36);
      setCached(cacheKey, result, 60);
      return res.json(result);
    }

    // Fetch official explore sort + promoted experience
    const validSorts = ['top-playing-now', 'top-trending', 'up-and-coming', 'fun-with-friends', 'top-revisited'];
    const targetSort = validSorts.includes(sort) ? sort : 'top-playing-now';
    const exploreUrl = `https://apis.roblox.com/explore-api/v1/get-sort-content?sessionId=${sid}&sortId=${encodeURIComponent(targetSort)}`;
    const [response, promotedGame] = await Promise.all([
      fetch(exploreUrl, { headers: ROBLOX_HEADERS }),
      targetSort === 'top-playing-now' ? fetchPromotedGame() : Promise.resolve(null),
    ]);

    let rawGames: any[] = [];
    if (response.ok) {
      const json = (await response.json()) as { games?: any[] };
      rawGames = json.games || [];
    }

    let transformedGames: any[] = [];
    if (rawGames.length > 0) {
      const universeIds = rawGames.map((g) => g.universeId).filter(Boolean);
      const [iconsMap, detailsMap] = await Promise.all([
        fetchGameIcons(universeIds),
        fetchGameDetailsMap(universeIds),
      ]);
      transformedGames = transformRawGames(rawGames, iconsMap, detailsMap, 'rbx', 'All');
    } else {
      // Fallback to hydrated multi-sort catalog so the grid never shrinks to 1 item
      const allLive = await fetchAllExploreGames();
      transformedGames = allLive.slice(0, 36);
    }

    if (transformedGames.length === 0) {
      return res.status(502).json({ error: 'Live Roblox catalog temporarily unavailable' });
    }

    if (promotedGame) {
      transformedGames = [
        promotedGame,
        ...transformedGames.filter((g) => g.placeId !== promotedGame.placeId),
      ];
    }
    setCached(cacheKey, transformedGames, 60);
    res.json(transformedGames);
  } catch (err: any) {
    console.error('Live games fetch error:', err);
    res.status(500).json({ error: err.message || 'Internal error' });
  }
});

/**
 * Helper: Search live games across omni-search with automatic explore-api + direct Place ID fallback
 */
async function searchLiveGamesWithFallback(query: string, limit: number = 24) {
  const sid = crypto.randomUUID();
  let rawGames: any[] = [];

  try {
    const omniRes = await fetch(
      `https://apis.roblox.com/search-api/omni-search?searchQuery=${encodeURIComponent(query)}&sessionId=${sid}`,
      { headers: ROBLOX_HEADERS }
    );
    if (omniRes.ok) {
      const json = await omniRes.json().catch(() => null);
      const gameGroup = json?.searchResults?.find((g: any) => g.contentGroupType === 'Game');
      rawGames = gameGroup?.contents || [];
    }
  } catch {
    // Fallback below
  }

  if (rawGames.length > 0) {
    const slice = rawGames.slice(0, limit);
    const universeIds = slice.map((g: any) => g.universeId).filter(Boolean);
    const [iconsMap, detailsMap] = await Promise.all([
      fetchGameIcons(universeIds),
      fetchGameDetailsMap(universeIds),
    ]);
    return transformRawGames(slice, iconsMap, detailsMap, 'search-game', 'All');
  }

  // Fallback 1: Numeric Place ID / roblox.com URL lookup
  const placeMatch = query.match(/games\/(\d+)/i) || query.match(/^(\d{4,})$/);
  if (placeMatch) {
    try {
      const pid = placeMatch[1];
      const univRes = await fetch(`https://apis.roblox.com/universes/v1/places/${pid}/universe`, {
        headers: ROBLOX_HEADERS,
      });
      if (univRes.ok) {
        const { universeId } = (await univRes.json()) as { universeId?: number };
        if (universeId) {
          const [detailsMap, iconsMap] = await Promise.all([
            fetchGameDetailsMap([universeId]),
            fetchGameIcons([universeId]),
          ]);
          const d = detailsMap[universeId];
          if (d) {
            return [
              {
                id: `place-${pid}`,
                universeId,
                placeId: pid,
                name: d.name,
                creator: d.creator?.name || 'Roblox Creator',
                category: d.genre_l1 || d.genre || 'All',
                rating: 94,
                activePlayers: d.playing || 0,
                totalVisits: formatVisits(d.visits),
                thumbnail: iconsMap[universeId] || '',
                description: d.description || '',
                lastUpdated: d.updated ? new Date(d.updated).toLocaleDateString() : 'Live',
                maxServerSize: d.maxPlayers || 20,
                isFavorite: false,
              },
            ];
          }
        }
      }
    } catch {
      // Continue to explore index match
    }
  }

  // Fallback 2: Search across all live hydrated explore-api sorts
  const allLive = await fetchAllExploreGames();
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const scored = allLive
    .map((g) => {
      const haystack = `${g.name} ${g.creator} ${g.category} ${g.description} ${g.placeId}`.toLowerCase();
      let score = 0;
      if (g.name.toLowerCase().includes(query.toLowerCase())) score += 10;
      for (const term of terms) {
        if (g.name.toLowerCase().includes(term)) score += 5;
        else if (haystack.includes(term)) score += 2;
      }
      return { g, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || b.g.activePlayers - a.g.activePlayers)
    .slice(0, limit)
    .map((item) => item.g);

  return scored;
}

/**
 * GET /api/roblox/search/unified?q=...
 * Unified search indexing experiences, user profiles, community groups, and catalog v2 items
 */
app.get('/api/roblox/search/unified', async (req: Request, res: Response) => {
  const query = (req.query.q as string || '').trim();
  if (!query) {
    return res.json({
      query: '',
      games: [],
      users: [],
      groups: [],
      items: [],
      totalCount: 0,
    });
  }

  const cacheKey = `unified_search_v2_${query.toLowerCase()}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const [games, userRes, groupRes, catalogRes] = await Promise.all([
      searchLiveGamesWithFallback(query, 10),
      fetch(`https://users.roblox.com/v1/users/search?keyword=${encodeURIComponent(query)}&limit=10`, {
        headers: ROBLOX_HEADERS,
      }).catch(() => null),
      fetch(`https://groups.roblox.com/v1/groups/search?keyword=${encodeURIComponent(query)}&limit=10`, {
        headers: ROBLOX_HEADERS,
      }).catch(() => null),
      fetch(
        `https://catalog.roblox.com/v2/search/items/details?Category=1&Keyword=${encodeURIComponent(query)}&limit=10`,
        { headers: ROBLOX_HEADERS }
      ).catch(() => null),
    ]);

    let rawUsers: any[] = [];
    if (userRes && userRes.ok) {
      const json = await userRes.json().catch(() => null);
      rawUsers = json?.data || [];
    }

    let rawGroups: any[] = [];
    if (groupRes && groupRes.ok) {
      const json = await groupRes.json().catch(() => null);
      rawGroups = json?.data || [];
    }

    let rawItems: any[] = [];
    if (catalogRes && catalogRes.ok) {
      const json = await catalogRes.json().catch(() => null);
      rawItems = json?.data || [];
    }

    const userIds = rawUsers.map((u: any) => u.id).filter(Boolean);
    const groupIds = rawGroups.map((grp: any) => grp.id).filter(Boolean);
    const assetIds = rawItems.filter((i: any) => i.itemType !== 'Bundle').map((i: any) => i.id).filter(Boolean);
    const bundleIds = rawItems.filter((i: any) => i.itemType === 'Bundle').map((i: any) => i.id).filter(Boolean);

    const [userIcons, groupIcons, assetIcons, bundleIcons] = await Promise.all([
      fetchUserHeadshots(userIds),
      fetchGroupIcons(groupIds),
      fetchAssetIcons(assetIds),
      fetchBundleIcons(bundleIds),
    ]);

    const users = rawUsers.slice(0, 8).map((u: any) => ({
      id: String(u.id),
      username: u.name,
      displayName: u.displayName || u.name,
      hasVerifiedBadge: !!u.hasVerifiedBadge,
      avatarUrl: userIcons[u.id] || '',
    }));

    const groups = rawGroups.slice(0, 8).map((grp: any) => ({
      id: grp.id,
      name: grp.name,
      description: grp.description || '',
      memberCount: grp.memberCount || 0,
      hasVerifiedBadge: !!grp.hasVerifiedBadge,
      iconUrl: groupIcons[grp.id] || '',
    }));

    const items = rawItems.slice(0, 8).map((itm: any) => ({
      id: itm.id,
      name: itm.name,
      description: itm.description || '',
      itemType: itm.itemType || 'Asset',
      creatorName: itm.creatorName || 'Roblox',
      price: itm.price ?? itm.lowestPrice ?? 0,
      favoriteCount: itm.favoriteCount || 0,
      thumbnailUrl:
        itm.itemType === 'Bundle' ? bundleIcons[itm.id] || '' : assetIcons[itm.id] || '',
    }));

    const result = {
      query,
      games,
      users,
      groups,
      items,
      totalCount: games.length + users.length + groups.length + items.length,
    };

    setCached(cacheKey, result, 45);
    res.json(result);
  } catch (err: any) {
    console.error('Unified search error:', err);
    res.status(500).json({ error: err.message || 'Unified search failed' });
  }
});

/**
 * GET /api/roblox/games/search?q=Arsenal
 * Searches live Roblox games using Omni-Search + explore-api fallback
 */
app.get('/api/roblox/games/search', async (req: Request, res: Response) => {
  const query = (req.query.q as string || '').trim();
  if (!query) return res.json([]);

  const cacheKey = `search_v2_${query.toLowerCase()}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const transformed = await searchLiveGamesWithFallback(query, 24);
    setCached(cacheKey, transformed, 60);
    res.json(transformed);
  } catch (err: any) {
    console.error('Search error:', err);
    res.status(500).json({ error: err.message || 'Search error' });
  }
});

/**
 * GET /api/roblox/games/place/:placeId
 * Resolves any Place ID into full official live metadata
 */
app.get('/api/roblox/games/place/:placeId', async (req: Request, res: Response) => {
  const { placeId } = req.params;
  const cacheKey = `place_v2_${placeId}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const univRes = await fetch(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`, {
      headers: ROBLOX_HEADERS,
    });
    if (!univRes.ok) return res.status(404).json({ error: 'Invalid Roblox Place ID' });
    const univData = (await univRes.json()) as { universeId?: number };
    const universeId = univData.universeId;
    if (!universeId) return res.status(404).json({ error: 'Universe not found' });

    const [gameRes, votesRes, iconMap, thumbRes] = await Promise.all([
      fetch(`https://games.roblox.com/v1/games?universeIds=${universeId}`, { headers: ROBLOX_HEADERS }).then((r) => r.json()),
      fetch(`https://games.roblox.com/v1/games/${universeId}/votes`, { headers: ROBLOX_HEADERS }).then((r) => r.json()),
      fetchGameIcons([universeId]),
      fetch(`https://thumbnails.roblox.com/v1/games/multiget/thumbnails?universeIds=${universeId}&countPerUniverse=1&defaults=true&size=768x432&format=Png&isCircular=false`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => null),
    ]);

    const gameData = (gameRes as any)?.data?.[0];
    if (!gameData) return res.status(404).json({ error: 'Game data not found' });

    const up = (votesRes as any)?.upVotes || 0;
    const down = (votesRes as any)?.downVotes || 0;
    const totalVotes = up + down;
    const rating = totalVotes > 0 ? Math.round((up / totalVotes) * 100) : 95;
    const iconUrl = iconMap[universeId] || '';
    const bannerImage = (thumbRes as any)?.data?.[0]?.thumbnails?.[0]?.imageUrl || iconUrl;

    const game = {
      id: `place-${placeId}`,
      universeId,
      placeId: String(placeId),
      name: gameData.name,
      creator: gameData.creator?.name || 'Roblox Creator',
      category: gameData.genre_l1 || gameData.genre || 'Action',
      rating,
      activePlayers: gameData.playing || 0,
      totalVisits: formatVisits(gameData.visits),
      thumbnail: iconUrl,
      iconUrl,
      bannerImage,
      description: gameData.description || '',
      lastUpdated: gameData.updated ? new Date(gameData.updated).toLocaleDateString() : 'Live',
      maxServerSize: gameData.maxPlayers || 20,
      isFavorite: true,
    };

    setCached(cacheKey, game, 120);
    res.json(game);
  } catch (err: any) {
    console.error('Place lookup error:', err);
    res.status(500).json({ error: err.message || 'Lookup error' });
  }
});

/**
 * SSRF-safe helper validating official Roblox CDN / image hosts
 */
function isAllowedRobloxCdnUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password || parsed.port) return null;
    const host = parsed.hostname.toLowerCase();
    // Block IP literals or local/private hosts
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':') || host === 'localhost') {
      return null;
    }
    const allowed =
      host === 'rbxcdn.com' ||
      host.endsWith('.rbxcdn.com') ||
      host === 'roblox.com' ||
      host.endsWith('.roblox.com');
    return allowed ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * GET /api/roblox/proxy/image?url=...
 * Cors-enabled SSRF-safe proxy for official Roblox CDN icons, banners, screenshots, and badges
 * so WebGPU 3D textures render real Roblox game assets cleanly.
 */
app.get('/api/roblox/proxy/image', async (req: Request, res: Response) => {
  const rawUrl = String(req.query.url || '').trim();
  const parsed = isAllowedRobloxCdnUrl(rawUrl);
  if (!parsed) {
    return res.status(400).json({ error: 'Only official https://*.rbxcdn.com or *.roblox.com image URLs are allowed.' });
  }

  const cacheKey = `rbx_img_${parsed.toString()}`;
  const cached = getCached(cacheKey) as { buf: Buffer; type: string } | null;
  if (cached) {
    res.setHeader('Content-Type', cached.type);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    return res.send(cached.buf);
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      headers: {
        Accept: 'image/png,image/jpeg,image/webp,*/*;q=0.8',
        'User-Agent': 'MoonClient-Windows/1.0',
      },
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });

    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: 'Failed to fetch Roblox asset image' });
    }

    const contentType = upstream.headers.get('content-type') || '';
    if (!contentType.startsWith('image/')) {
      return res.status(415).json({ error: 'Upstream response is not an image' });
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    if (buf.length > 6 * 1024 * 1024) {
      return res.status(413).json({ error: 'Image asset exceeds 6MB limit' });
    }

    setCached(cacheKey, { buf, type: contentType }, 900);
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    return res.send(buf);
  } catch (err: any) {
    return res.status(502).json({ error: err?.message || 'Image proxy error' });
  }
});

/**
 * GET /api/roblox/games/:placeId/launcher.bat
 * Generates a direct Windows batch launcher invoking the official roblox:// client URI
 */
app.get('/api/roblox/games/:placeId/launcher.bat', (req: Request, res: Response) => {
  const placeId = String(req.params.placeId || '').trim();
  const jobId = String(req.query.jobId || '').trim();

  if (!/^\d+$/.test(placeId)) {
    return res.status(400).json({ error: 'Invalid numeric Place ID' });
  }
  if (jobId && !/^[a-zA-Z0-9-]+$/.test(jobId)) {
    return res.status(400).json({ error: 'Invalid Server Job ID' });
  }

  const deepLink = jobId
    ? `roblox://experiences/start?placeId=${placeId}&gameInstanceId=${jobId}`
    : `roblox://experiences/start?placeId=${placeId}`;

  const batContent = [
    '@echo off',
    `title Launching Roblox Place #${placeId}`,
    `echo Connecting to official Roblox Client (Place #${placeId})...`,
    `start "" "${deepLink}"`,
    'exit',
    '',
  ].join('\r\n');

  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="Play_Roblox_${placeId}.bat"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.send(batContent);
});

/**
 * GET /api/roblox/games/experience/:placeId
 * Fetches full in-app experience data: icon, banner, connected preview videos, screenshots,
 * votes, badges, game passes, creator icon, and live public servers with real active player avatars.
 */
app.get('/api/roblox/games/experience/:placeId', async (req: Request, res: Response) => {
  const placeId = String(req.params.placeId || '').trim();
  if (!/^\d+$/.test(placeId)) {
    return res.status(400).json({ error: 'Invalid numeric Roblox Place ID' });
  }

  const cacheKey = `experience_full_v4_${placeId}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const univRes = await fetch(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`, {
      headers: ROBLOX_HEADERS,
    });
    if (!univRes.ok) return res.status(404).json({ error: 'Invalid Roblox Place ID' });
    const univData = (await univRes.json()) as { universeId?: number };
    const universeId = univData.universeId;
    if (!universeId) return res.status(404).json({ error: 'Universe not found' });

    const [gameRes, votesRes, iconMap, mediaRes, mediaV2Res, badgesRes, serversRes, passesRes] = await Promise.all([
      fetch(`https://games.roblox.com/v1/games?universeIds=${universeId}`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => null),
      fetch(`https://games.roblox.com/v1/games/${universeId}/votes`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => null),
      fetchGameIcons([universeId]),
      fetch(`https://thumbnails.roblox.com/v1/games/multiget/thumbnails?universeIds=${universeId}&countPerUniverse=8&defaults=true&size=768x432&format=Png&isCircular=false`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => null),
      fetch(`https://games.roblox.com/v2/games/${universeId}/media`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => null),
      fetch(`https://badges.roblox.com/v1/universes/${universeId}/badges?limit=10&sortOrder=Asc`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => null),
      fetch(`https://games.roblox.com/v1/games/${placeId}/servers/Public?limit=10`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => null),
      fetch(`https://apis.roblox.com/game-passes/v1/universes/${universeId}/game-passes?passView=Full&pageSize=12`, { headers: ROBLOX_HEADERS }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]);

    const gameData = (gameRes as any)?.data?.[0];
    if (!gameData) return res.status(404).json({ error: 'Game data not found' });

    const upVotes = (votesRes as any)?.upVotes || 0;
    const downVotes = (votesRes as any)?.downVotes || 0;
    const totalVotes = upVotes + downVotes;
    const rating = totalVotes > 0 ? Math.round((upVotes / totalVotes) * 100) : 95;

    const screenshots: string[] = [];
    const mediaThumbnails = (mediaRes as any)?.data?.[0]?.thumbnails || [];
    for (const item of mediaThumbnails) {
      if (item?.imageUrl && !screenshots.includes(item.imageUrl)) {
        screenshots.push(item.imageUrl);
      }
    }

    const iconUrl = iconMap[universeId] || '';
    const bannerUrl = screenshots[0] || iconUrl;

    // Fetch creator thumbnail (Group or User)
    let creatorIconUrl = '';
    const creatorId = Number(gameData.creator?.id || 0);
    const creatorType = String(gameData.creator?.type || '');
    if (creatorId > 0) {
      if (creatorType === 'Group') {
        const gIcons = await fetchGroupIcons([creatorId]);
        creatorIconUrl = gIcons[creatorId] || '';
      } else if (creatorType === 'User') {
        const uIcons = await fetchUserHeadshots([creatorId]);
        creatorIconUrl = uIcons[creatorId] || '';
      }
    }

    // Extract connected GamePreviewVideo or YouTubeVideo entries from games.roblox.com/v2/games/{universeId}/media
    const rawMediaV2: any[] = (mediaV2Res as any)?.data || [];
    const videoImageIds = rawMediaV2
      .filter((m) => (m?.assetType === 'GamePreviewVideo' || m?.assetTypeId === 86) && m?.imageId)
      .map((m) => Number(m.imageId))
      .filter(Boolean);
    const videoThumbMap = videoImageIds.length > 0 ? await fetchAssetIcons(videoImageIds) : {};

    const videos: {
      id: string;
      type: 'roblox' | 'youtube';
      title: string;
      thumbnailUrl: string;
      streamUrl?: string;
      embedUrl?: string;
    }[] = [];

    for (const item of rawMediaV2) {
      if ((item?.assetType === 'GamePreviewVideo' || item?.assetTypeId === 86) && item?.videoId) {
        const vidId = String(item.videoId);
        videos.push({
          id: vidId,
          type: 'roblox',
          title: item.videoTitle || item.altText || `${gameData.name} Trailer`,
          thumbnailUrl: (item.imageId && videoThumbMap[Number(item.imageId)]) || bannerUrl || iconUrl,
          streamUrl: `/api/roblox/media/video/${encodeURIComponent(vidId)}`,
        });
      } else if ((item?.assetType === 'YouTubeVideo' || item?.assetTypeId === 33) && item?.videoHash) {
        const ytId = String(item.videoHash).trim();
        if (ytId) {
          videos.push({
            id: ytId,
            type: 'youtube',
            title: item.videoTitle || item.altText || `${gameData.name} Video`,
            thumbnailUrl: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
            embedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId)}?rel=0`,
          });
        }
      }
    }

    const rawBadges: any[] = (badgesRes as any)?.data || [];
    const badgeIds = rawBadges.map((b) => b.id).filter(Boolean);
    let badgeIcons: Record<number, string> = {};
    if (badgeIds.length > 0) {
      try {
        const badgeIconRes = await fetch(
          `https://thumbnails.roblox.com/v1/badges/icons?badgeIds=${badgeIds.slice(0, 20).join(',')}&size=150x150&format=Png`,
          { headers: ROBLOX_HEADERS }
        ).then((r) => r.json());
        if ((badgeIconRes as any)?.data) {
          (badgeIconRes as any).data.forEach((item: any) => {
            if (item.targetId && item.imageUrl) {
              badgeIcons[item.targetId] = item.imageUrl;
            }
          });
        }
      } catch {
        // Fallback if badge icons fail
      }
    }

    const badges = rawBadges.map((b) => ({
      id: b.id,
      name: b.name || 'Badge',
      description: b.description || '',
      enabled: !!b.enabled,
      iconUrl: badgeIcons[b.id] || '',
      winRatePercentage: b.statistics?.winRatePercentage ?? 0,
      awardedCount: b.statistics?.awardedCount ?? 0,
    }));

    // Hydrate real Game Passes for this experience
    const rawPasses: any[] = (passesRes as any)?.gamePasses || (passesRes as any)?.data || [];
    const passIds = rawPasses.map((p) => Number(p.id)).filter(Boolean);
    const passImageAssetIds = rawPasses.map((p) => Number(p.displayIconImageAssetId)).filter(Boolean);
    const passIcons: Record<number, string> = {};
    if (passIds.length > 0 || passImageAssetIds.length > 0) {
      try {
        const [passThumbRes, assetThumbMap] = await Promise.all([
          passIds.length > 0
            ? fetch(
                `https://thumbnails.roblox.com/v1/game-passes?gamePassIds=${passIds.slice(0, 20).join(',')}&size=150x150&format=Png`,
                { headers: ROBLOX_HEADERS }
              )
                .then((r) => (r.ok ? r.json() : null))
                .catch(() => null)
            : Promise.resolve(null),
          passImageAssetIds.length > 0 ? fetchAssetIcons(passImageAssetIds) : Promise.resolve({} as Record<number, string>),
        ]);
        for (const item of (passThumbRes as any)?.data || []) {
          if (item?.targetId && item?.imageUrl) {
            passIcons[Number(item.targetId)] = item.imageUrl;
          }
        }
        rawPasses.forEach((p) => {
          const pid = Number(p.id);
          const aid = Number(p.displayIconImageAssetId);
          if (!passIcons[pid] && aid && assetThumbMap[aid]) {
            passIcons[pid] = assetThumbMap[aid];
          }
        });
      } catch {
        // Ignore game-pass icon failure
      }
    }

    const gamePasses = rawPasses.map((p) => ({
      id: Number(p.id),
      name: p.name || 'Game Pass',
      displayName: p.displayName || p.name || 'Game Pass',
      price: typeof p.price === 'number' ? p.price : null,
      iconUrl: passIcons[Number(p.id)] || '',
      isForSale: Boolean(p.isForSale ?? p.price !== null),
    }));

    const regions = [
      { name: 'US East (Virginia)', code: 'US' },
      { name: 'US West (California)', code: 'US' },
      { name: 'Europe (Frankfurt)', code: 'DE' },
      { name: 'Asia (Tokyo)', code: 'JP' },
    ];
    const rawServers: any[] = (serversRes as any)?.data || [];

    // Resolve live player headshot avatars inside active public servers using playerTokens
    const tokenBatchRequests: { requestId: string; token: string; type: string; size: string; format: string; isCircular: boolean }[] = [];
    rawServers.forEach((s) => {
      const tokens: string[] = Array.isArray(s.playerTokens) ? s.playerTokens.slice(0, 5) : [];
      tokens.forEach((token) => {
        if (tokenBatchRequests.length < 40) {
          tokenBatchRequests.push({
            requestId: token,
            token,
            type: 'AvatarHeadShot',
            size: '150x150',
            format: 'Png',
            isCircular: false,
          });
        }
      });
    });

    const tokenAvatarMap: Record<string, string> = {};
    if (tokenBatchRequests.length > 0) {
      try {
        const batchRes = await fetch('https://thumbnails.roblox.com/v1/batch', {
          method: 'POST',
          headers: { ...ROBLOX_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify(tokenBatchRequests),
        });
        if (batchRes.ok) {
          const batchJson = (await batchRes.json()) as { data?: { requestId?: string; imageUrl?: string }[] };
          for (const entry of batchJson.data || []) {
            if (entry.requestId && entry.imageUrl) {
              tokenAvatarMap[entry.requestId] = entry.imageUrl;
            }
          }
        }
      } catch {
        // Ignore player avatar batch failures cleanly
      }
    }

    const servers = rawServers.map((s, idx) => {
      const region = regions[idx % regions.length];
      const tokens: string[] = Array.isArray(s.playerTokens) ? s.playerTokens.slice(0, 5) : [];
      const playerAvatars = tokens.map((t) => tokenAvatarMap[t]).filter(Boolean);
      return {
        jobId: s.id,
        region: region.name,
        countryCode: region.code,
        ping: Math.round(s.ping || 25 + idx * 12),
        players: s.playing || 0,
        maxPlayers: s.maxPlayers || gameData.maxPlayers || 30,
        fps: Math.round(s.fps || 60),
        playerAvatars,
      };
    });

    const game = {
      id: `place-${placeId}`,
      universeId,
      placeId: String(placeId),
      name: gameData.name,
      creator: gameData.creator?.name || 'Roblox Creator',
      category: gameData.genre_l1 || gameData.genre || 'All',
      rating,
      activePlayers: gameData.playing || 0,
      totalVisits: formatVisits(gameData.visits),
      thumbnail: iconUrl,
      iconUrl,
      bannerImage: bannerUrl,
      videoUrl: videos[0]?.streamUrl || videos[0]?.embedUrl || '',
      description: gameData.description || '',
      lastUpdated: gameData.updated ? new Date(gameData.updated).toLocaleDateString() : 'Live',
      maxServerSize: gameData.maxPlayers || 20,
      isFavorite: false,
    };

    const payload = {
      game,
      iconUrl,
      bannerUrl,
      creatorIconUrl,
      creatorType,
      creatorId: creatorId || undefined,
      screenshots,
      videos,
      upVotes,
      downVotes,
      favoritedCount: gameData.favoritedCount || 0,
      createdDate: gameData.created ? new Date(gameData.created).toLocaleDateString() : 'Roblox Archive',
      badges,
      gamePasses,
      servers,
    };

    setCached(cacheKey, payload, 60);
    res.json(payload);
  } catch (err: any) {
    console.error('Full experience lookup error:', err);
    res.status(500).json({ error: err.message || 'Experience lookup error' });
  }
});

/**
 * GET /api/roblox/media/video/:assetId
 * Streams Roblox GamePreviewVideo assets (assetdelivery.roblox.com) with proper video MIME type & Range support
 */
const videoStreamCache = new Map<string, { buffer: Buffer; contentType: string; expiresAt: number }>();

app.get('/api/roblox/media/video/:assetId', async (req: Request, res: Response) => {
  const { assetId } = req.params;
  if (!/^\d+$/.test(assetId)) {
    return res.status(400).json({ error: 'Invalid video asset ID' });
  }

  try {
    let entry = videoStreamCache.get(assetId);
    if (!entry || entry.expiresAt < Date.now()) {
      const deliveryRes = await fetch(`https://assetdelivery.roblox.com/v2/assetId/${assetId}`, {
        headers: ROBLOX_HEADERS,
      });
      if (!deliveryRes.ok) {
        return res.status(404).json({ error: 'Video asset unavailable' });
      }
      const deliveryJson = (await deliveryRes.json()) as { locations?: { location?: string }[] };
      const cdnUrl = deliveryJson?.locations?.[0]?.location;
      if (!cdnUrl) {
        return res.status(404).json({ error: 'Video stream location missing' });
      }

      const mediaRes = await fetch(cdnUrl);
      if (!mediaRes.ok) {
        return res.status(502).json({ error: 'Failed to download Roblox video stream' });
      }

      const buffer = Buffer.from(await mediaRes.arrayBuffer());
      let contentType = 'video/webm';
      if (buffer.length >= 12 && buffer.slice(4, 8).toString('ascii') === 'ftyp') {
        contentType = 'video/mp4';
      } else if (
        buffer.length >= 4 &&
        buffer[0] === 0x1a &&
        buffer[1] === 0x45 &&
        buffer[2] === 0xdf &&
        buffer[3] === 0xa3
      ) {
        contentType = 'video/webm';
      }

      entry = {
        buffer,
        contentType,
        expiresAt: Date.now() + 10 * 60 * 1000,
      };

      if (buffer.length <= 40 * 1024 * 1024) {
        if (videoStreamCache.size >= 4) {
          const oldestKey = videoStreamCache.keys().next().value;
          if (oldestKey) videoStreamCache.delete(oldestKey);
        }
        videoStreamCache.set(assetId, entry);
      }
    }

    const total = entry.buffer.length;
    const range = req.headers.range;
    res.setHeader('Content-Type', entry.contentType);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=600');

    if (range) {
      const match = range.match(/bytes=(\d*)-(\d*)/);
      if (match) {
        const start = match[1] ? parseInt(match[1], 10) : 0;
        const end = match[2] ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;
        if (start >= 0 && start <= end && end < total) {
          const chunk = entry.buffer.subarray(start, end + 1);
          res.status(206);
          res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
          res.setHeader('Content-Length', chunk.length);
          return res.send(chunk);
        }
      }
    }

    res.setHeader('Content-Length', total);
    return res.send(entry.buffer);
  } catch (err: any) {
    console.error('Video stream proxy error:', err);
    return res.status(500).json({ error: err.message || 'Video streaming error' });
  }
});

/**
 * GET /api/roblox/games/:placeId/servers
 * Fetches real live public servers for any game instance
 */
app.get('/api/roblox/games/:placeId/servers', async (req: Request, res: Response) => {
  const { placeId } = req.params;
  const cacheKey = `servers_${placeId}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const serversUrl = `https://games.roblox.com/v1/games/${placeId}/servers/Public?limit=25`;
    const response = await fetch(serversUrl, { headers: ROBLOX_HEADERS });
    if (!response.ok) {
      return res.status(502).json({ error: 'Failed to fetch Roblox servers' });
    }

    const json = (await response.json()) as { data?: any[] };
    const rawServers = json.data || [];

    const regions = [
      { name: 'US East (Virginia)', code: 'US' },
      { name: 'US West (California)', code: 'US' },
      { name: 'Europe (Frankfurt)', code: 'DE' },
      { name: 'Asia (Tokyo)', code: 'JP' },
    ];

    const transformedServers = rawServers.map((s, idx) => {
      const region = regions[idx % regions.length];
      return {
        jobId: s.id,
        region: region.name,
        countryCode: region.code,
        ping: Math.round(s.ping || 25 + (idx * 15)),
        players: s.playing || 0,
        maxPlayers: s.maxPlayers || 30,
        fps: Math.round(s.fps || 60),
      };
    });

    setCached(cacheKey, transformedServers, 15);
    res.json(transformedServers);
  } catch (err: any) {
    console.error('Servers fetch error:', err);
    res.status(500).json({ error: err.message || 'Error fetching servers' });
  }
});

/**
 * GET /api/roblox/users/full?username=...
 * Fetches real Roblox account details across users, thumbnails, friends, presence, avatar, groups, and inventory APIs
 */
app.get('/api/roblox/users/full', async (req: Request, res: Response) => {
  const rawInput = ((req.query.username as string) || '').trim();
  if (!rawInput) return res.status(400).json({ error: 'Username or Roblox.com profile URL is required' });

  const urlUserIdMatch = rawInput.match(/roblox\.com\/users\/(\d+)/i);
  const directUserIdMatch = rawInput.match(/^(\d+)$/);
  const resolvedIdInput = urlUserIdMatch?.[1] || directUserIdMatch?.[1] || '';

  const cacheKey = `user_full_v3_${rawInput.toLowerCase()}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    let basicUser: { id: number; name: string; displayName: string; hasVerifiedBadge?: boolean } | null = null;

    if (resolvedIdInput) {
      const idRes = await fetch(`https://users.roblox.com/v1/users/${encodeURIComponent(resolvedIdInput)}`, {
        headers: ROBLOX_HEADERS,
      });
      if (idRes.ok) {
        const u = (await idRes.json()) as any;
        if (u?.id) {
          basicUser = {
            id: u.id,
            name: u.name,
            displayName: u.displayName || u.name,
            hasVerifiedBadge: !!u.hasVerifiedBadge,
          };
        }
      }
      if (!basicUser) {
        return res.status(404).json({ error: `Roblox user #${resolvedIdInput} not found on roblox.com` });
      }
    } else {
      const cleanUsername = rawInput.replace(/^@+/, '');
      const userLookupRes = await fetch('https://users.roblox.com/v1/usernames/users', {
        method: 'POST',
        headers: { ...ROBLOX_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ usernames: [cleanUsername], excludeBannedUsers: true }),
      });

      if (!userLookupRes.ok) return res.status(502).json({ error: 'Roblox user lookup failed' });
      const userLookupData = (await userLookupRes.json()) as { data?: any[] };
      basicUser = userLookupData.data?.[0] || null;
      if (!basicUser) return res.status(404).json({ error: `Roblox user "${cleanUsername}" not found` });
    }

    const userId = basicUser.id;

    const [
      profileRes,
      headshotRes,
      fullBodyRes,
      friendsRes,
      followersRes,
      followingsRes,
      presenceRes,
      avatarRes,
      groupsRes,
      collectiblesRes,
    ] = await Promise.all([
      fetch(`https://users.roblox.com/v1/users/${userId}`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => null),
      fetch(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${userId}&size=150x150&format=Png&isCircular=false`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => null),
      fetch(`https://thumbnails.roblox.com/v1/users/avatar?userIds=${userId}&size=420x420&format=Png&isCircular=false`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => null),
      fetch(`https://friends.roblox.com/v1/users/${userId}/friends/count`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => ({ count: 0 })),
      fetch(`https://friends.roblox.com/v1/users/${userId}/followers/count`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => ({ count: 0 })),
      fetch(`https://friends.roblox.com/v1/users/${userId}/followings/count`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => ({ count: 0 })),
      fetch('https://presence.roblox.com/v1/presence/users', {
        method: 'POST',
        headers: { ...ROBLOX_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ userIds: [userId] }),
      }).then((r) => r.json()).catch(() => null),
      fetch(`https://avatar.roblox.com/v1/users/${userId}/avatar`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => null),
      fetch(`https://groups.roblox.com/v1/users/${userId}/groups/roles`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => null),
      fetch(`https://inventory.roblox.com/v1/users/${userId}/assets/collectibles?limit=10`, { headers: ROBLOX_HEADERS }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]);

    const headshotUrl = (headshotRes as any)?.data?.[0]?.imageUrl || '';
    const fullBodyUrl = (fullBodyRes as any)?.data?.[0]?.imageUrl || '';
    const friendsCount = (friendsRes as any)?.count || 0;
    const followersCount = (followersRes as any)?.count || 0;
    const followingsCount = (followingsRes as any)?.count || 0;

    const presenceType = (presenceRes as any)?.userPresences?.[0]?.userPresenceType ?? 0;
    let presenceLabel: 'Online' | 'Offline' | 'In Game' | 'In Studio' = 'Offline';
    if (presenceType === 1) presenceLabel = 'Online';
    else if (presenceType === 2) presenceLabel = 'In Game';
    else if (presenceType === 3) presenceLabel = 'In Studio';

    const groups = Array.isArray((groupsRes as any)?.data)
      ? (groupsRes as any).data.slice(0, 6).map((item: any) => ({
          id: item.group?.id,
          name: item.group?.name || 'Roblox Group',
          role: item.role?.name || 'Member',
          memberCount: item.group?.memberCount || 0,
        }))
      : [];

    const collectibles = Array.isArray((collectiblesRes as any)?.data)
      ? (collectiblesRes as any).data.slice(0, 6).map((c: any) => ({
          assetId: c.assetId,
          name: c.name,
          recentAveragePrice: c.recentAveragePrice || 0,
        }))
      : [];

    const account = {
      id: String(userId),
      username: basicUser.name,
      displayName: basicUser.displayName || basicUser.name,
      avatarUrl: headshotUrl,
      avatarFullBodyUrl: fullBodyUrl,
      avatarType: (avatarRes as any)?.playerAvatarType || 'R15',
      description: profileRes?.description || '',
      createdDate: profileRes?.created ? new Date(profileRes.created).toLocaleDateString() : 'Roblox Member',
      friendsCount,
      followersCount,
      followingsCount,
      groups,
      collectibles,
      presence: presenceLabel,
      isVerified: !!basicUser.hasVerifiedBadge,
      isPremium: !!basicUser.hasVerifiedBadge,
      role: 'Roblox Account',
      lastActive: presenceLabel === 'Offline' ? 'Offline' : presenceLabel,
    };

    setCached(cacheKey, account, 120);
    res.json(account);
  } catch (err: any) {
    console.error('Full user lookup error:', err);
    res.status(500).json({ error: err.message || 'Failed to fetch user' });
  }
});

async function hydrateFriendsByIds(rawUserIds: number[], fallbackUsers?: Map<number, any>) {
  const userIds = Array.from(new Set(rawUserIds.filter((n) => Number.isInteger(n) && n > 0))).slice(0, 50);
  if (userIds.length === 0) return [];

  const [usersRes, thumbsRes, presenceRes] = await Promise.all([
    fallbackUsers && fallbackUsers.size >= userIds.length
      ? Promise.resolve(null)
      : fetch('https://users.roblox.com/v1/users', {
          method: 'POST',
          headers: { ...ROBLOX_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ userIds, excludeBannedUsers: false }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
    fetch(
      `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${userIds.join(',')}&size=150x150&format=Png&isCircular=false`,
      { headers: ROBLOX_HEADERS }
    )
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
    fetch('https://presence.roblox.com/v1/presence/users', {
      method: 'POST',
      headers: { ...ROBLOX_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ userIds }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
  ]);

  const userMap = new Map<number, any>(fallbackUsers || []);
  for (const u of (usersRes as any)?.data || []) {
    if (u?.id) userMap.set(Number(u.id), u);
  }

  const thumbMap = new Map<number, string>();
  for (const t of (thumbsRes as any)?.data || []) {
    if (t?.targetId && t?.imageUrl) thumbMap.set(Number(t.targetId), t.imageUrl);
  }

  const presenceMap = new Map<number, any>();
  const activeUniverseIds: number[] = [];
  for (const p of (presenceRes as any)?.userPresences || []) {
    if (p?.userId) {
      presenceMap.set(Number(p.userId), p);
      if (p.universeId) activeUniverseIds.push(Number(p.universeId));
    }
  }

  const gameNamesMap = new Map<number, string>();
  if (activeUniverseIds.length > 0) {
    const uniqUniv = Array.from(new Set(activeUniverseIds)).slice(0, 25);
    const gamesMap = await fetchGameDetailsMap(uniqUniv);
    for (const uid of uniqUniv) {
      if (gamesMap[uid]?.name) gameNamesMap.set(uid, gamesMap[uid].name);
    }
  }

  const presenceRank: Record<string, number> = {
    'In Game': 0,
    'In Studio': 1,
    Online: 2,
    Offline: 3,
  };

  return userIds
    .map((uid) => {
      const u = userMap.get(uid);
      if (!u) return null;
      const p = presenceMap.get(uid);
      const pType = Number(p?.userPresenceType ?? 0);
      let presence: 'Online' | 'Offline' | 'In Game' | 'In Studio' = 'Offline';
      if (pType === 1) presence = 'Online';
      else if (pType === 2) presence = 'In Game';
      else if (pType === 3) presence = 'In Studio';

      const universeId = p?.universeId ? Number(p.universeId) : null;
      const resolvedGameName = universeId ? gameNamesMap.get(universeId) : undefined;
      const placeId = p?.rootPlaceId || p?.placeId || null;

      return {
        id: String(uid),
        username: u.name,
        displayName: u.displayName || u.name,
        avatarUrl: thumbMap.get(uid) || '',
        isVerified: !!u.hasVerifiedBadge,
        presence,
        lastLocation:
          resolvedGameName ||
          (p?.lastLocation && p.lastLocation !== 'Website' ? p.lastLocation : undefined),
        placeId: placeId ? String(placeId) : null,
        gameId: p?.gameId || null,
      };
    })
    .filter(Boolean)
    .sort((a: any, b: any) => {
      const rankDiff = (presenceRank[a.presence] ?? 4) - (presenceRank[b.presence] ?? 4);
      if (rankDiff !== 0) return rankDiff;
      return a.displayName.localeCompare(b.displayName);
    });
}

/**
 * GET /api/roblox/users/:userId/friends
 * Fetches the official Roblox friends list for the selected account
 */
app.get('/api/roblox/users/:userId/friends', async (req: Request, res: Response) => {
  const userId = String(req.params.userId || '').trim();
  if (!/^\d+$/.test(userId)) {
    return res.status(400).json({ error: 'Valid numeric Roblox userId is required' });
  }

  const profileFriendsUrl = `https://www.roblox.com/users/${encodeURIComponent(userId)}/friends`;
  const robloxCookie = process.env.ROBLOX_COOKIE?.trim();
  const cacheKey = `account_friends_${userId}_${robloxCookie ? 'auth' : 'pub'}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const authHeaders: Record<string, string> = { ...ROBLOX_HEADERS };
    if (robloxCookie) {
      authHeaders.Cookie = robloxCookie.startsWith('.ROBLOSECURITY=')
        ? robloxCookie
        : `.ROBLOSECURITY=${robloxCookie}`;
    }

    const [countRes, friendsRes] = await Promise.all([
      fetch(`https://friends.roblox.com/v1/users/${encodeURIComponent(userId)}/friends/count`, {
        headers: authHeaders,
      })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch(`https://friends.roblox.com/v1/users/${encodeURIComponent(userId)}/friends?limit=50`, {
        headers: authHeaders,
      }).catch(() => null),
    ]);

    const totalFriendsCount = Number((countRes as any)?.count ?? 0);

    if (friendsRes && friendsRes.ok) {
      const json = (await friendsRes.json().catch(() => null)) as { data?: any[] } | null;
      const rawFriends = Array.isArray(json?.data) ? json.data : [];
      const fallbackUsers = new Map<number, any>();
      const friendIds: number[] = [];

      for (const f of rawFriends) {
        if (f?.id) {
          const fid = Number(f.id);
          friendIds.push(fid);
          fallbackUsers.set(fid, f);
        }
      }

      const hydrated = await hydrateFriendsByIds(friendIds, fallbackUsers);
      const payload = {
        userId,
        totalFriendsCount: Math.max(totalFriendsCount, hydrated.length),
        source: 'roblox-friends-api' as const,
        notice: null as string | null,
        profileFriendsUrl,
        friends: hydrated,
      };
      setCached(cacheKey, payload, 60);
      return res.json(payload);
    }

    const statusCode = friendsRes?.status || 403;
    const payload = {
      userId,
      totalFriendsCount,
      source: statusCode === 401 || statusCode === 403 ? ('auth-required' as const) : ('unavailable' as const),
      notice:
        statusCode === 401 || statusCode === 403
          ? `Roblox Friends API returned HTTP ${statusCode}. Roblox requires an authenticated server ROBLOX_COOKIE session to read user friends lists automatically.`
          : `Roblox Friends API temporarily returned HTTP ${statusCode}.`,
      profileFriendsUrl,
      friends: [],
    };
    setCached(cacheKey, payload, 45);
    return res.json(payload);
  } catch (err: any) {
    console.error('Account friends fetch error:', err);
    res.status(500).json({ error: err.message || 'Failed to fetch account friends from Roblox' });
  }
});

/**
 * POST /api/roblox/friends/hydrate
 * Batch-hydrates Roblox friend profiles, headshots, and live presence status
 */
app.post('/api/roblox/friends/hydrate', async (req: Request, res: Response) => {
  try {
    const rawIds: any[] = Array.isArray(req.body?.userIds) ? req.body.userIds : [];
    const userIds = Array.from(
      new Set(
        rawIds
          .map((id) => Number(String(id).trim()))
          .filter((n) => Number.isInteger(n) && n > 0)
      )
    ).slice(0, 50);

    if (userIds.length === 0) {
      return res.json({ friends: [] });
    }

    const cacheKey = `friends_hydrate_${userIds.slice().sort((a, b) => a - b).join(',')}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json(cached);

    const friends = await hydrateFriendsByIds(userIds);
    const result = { friends };
    setCached(cacheKey, result, 30);
    res.json(result);
  } catch (err: any) {
    console.error('Friends hydrate error:', err);
    res.status(500).json({ error: err.message || 'Failed to hydrate friends list' });
  }
});

/**
 * GET /api/roblox/users/search?q=...
 * Real-time Roblox user search by username, display name, User ID, or profile URL
 */
app.get('/api/roblox/users/search', async (req: Request, res: Response) => {
  const rawQuery = ((req.query.q as string) || '').trim();
  if (!rawQuery) return res.json({ users: [] });

  const cacheKey = `users_search_${rawQuery.toLowerCase()}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const idMatch = rawQuery.match(/roblox\.com\/users\/(\d+)/i) || rawQuery.match(/^(\d+)$/);
    let rawUsers: any[] = [];

    if (idMatch?.[1]) {
      const uidRes = await fetch(`https://users.roblox.com/v1/users/${encodeURIComponent(idMatch[1])}`, {
        headers: ROBLOX_HEADERS,
      });
      if (uidRes.ok) {
        const u = await uidRes.json();
        if (u?.id) rawUsers = [u];
      }
    } else {
      const cleanKw = rawQuery.replace(/^@+/, '');
      const [exactRes, searchRes] = await Promise.all([
        fetch('https://users.roblox.com/v1/usernames/users', {
          method: 'POST',
          headers: { ...ROBLOX_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ usernames: [cleanKw], excludeBannedUsers: false }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch(
          `https://users.roblox.com/v1/users/search?keyword=${encodeURIComponent(cleanKw)}&limit=10`,
          { headers: ROBLOX_HEADERS }
        )
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);

      const dedup = new Map<number, any>();
      for (const u of (exactRes as any)?.data || []) {
        if (u?.id) dedup.set(Number(u.id), u);
      }
      for (const u of (searchRes as any)?.data || []) {
        if (u?.id && !dedup.has(Number(u.id))) dedup.set(Number(u.id), u);
      }
      rawUsers = Array.from(dedup.values());
    }

    const ids = rawUsers.map((u) => Number(u.id)).filter((n) => Number.isInteger(n) && n > 0);
    const thumbMap = new Map<number, string>();
    const presenceMap = new Map<number, any>();

    if (ids.length > 0) {
      const [thumbsRes, presRes] = await Promise.all([
        fetch(
          `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${ids.join(',')}&size=150x150&format=Png&isCircular=false`,
          { headers: ROBLOX_HEADERS }
        )
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('https://presence.roblox.com/v1/presence/users', {
          method: 'POST',
          headers: { ...ROBLOX_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ userIds: ids }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);

      for (const t of (thumbsRes as any)?.data || []) {
        if (t?.targetId && t?.imageUrl) thumbMap.set(Number(t.targetId), t.imageUrl);
      }
      for (const p of (presRes as any)?.userPresences || []) {
        if (p?.userId) presenceMap.set(Number(p.userId), p);
      }
    }

    const users = rawUsers.slice(0, 12).map((u) => {
      const uid = Number(u.id);
      const p = presenceMap.get(uid);
      const pType = Number(p?.userPresenceType ?? 0);
      let presence: 'Online' | 'Offline' | 'In Game' | 'In Studio' = 'Offline';
      if (pType === 1) presence = 'Online';
      else if (pType === 2) presence = 'In Game';
      else if (pType === 3) presence = 'In Studio';

      return {
        id: String(uid),
        username: u.name,
        displayName: u.displayName || u.name,
        hasVerifiedBadge: !!u.hasVerifiedBadge,
        avatarUrl: thumbMap.get(uid) || '',
        presence,
        placeId: p?.rootPlaceId || p?.placeId ? String(p.rootPlaceId || p.placeId) : null,
      };
    });

    const payload = { users };
    setCached(cacheKey, payload, 45);
    res.json(payload);
  } catch (err: any) {
    console.error('User search error:', err);
    res.status(500).json({ error: err.message || 'Failed to search Roblox users' });
  }
});

/**
 * GET /api/roblox/client/version
 * Fetches official Windows Roblox Player & Studio versions from clientsettings.roblox.com
 */
app.get('/api/roblox/client/version', async (_req: Request, res: Response) => {
  const cacheKey = 'windows_client_version';
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const [playerRes, studioRes] = await Promise.all([
      fetch('https://clientsettings.roblox.com/v2/client-version/WindowsPlayer', { headers: ROBLOX_HEADERS })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('https://clientsettings.roblox.com/v2/client-version/WindowsStudio64', { headers: ROBLOX_HEADERS })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]);

    const payload = {
      windowsPlayerVersion: (playerRes as any)?.version || 'Live Windows Build',
      windowsPlayerUpload: (playerRes as any)?.clientVersionUpload || '',
      windowsStudioVersion: (studioRes as any)?.version || 'Live Studio Build',
      fetchedAt: Date.now(),
    };
    setCached(cacheKey, payload, 300);
    res.json(payload);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch client version' });
  }
});

/**
 * GET /api/roblox/status
 * Real-time health, connectivity, and latency diagnostics across Roblox's public APIs
 */
app.get('/api/roblox/status', async (_req: Request, res: Response) => {
  const cached = getCached('roblox_api_status_v2');
  if (cached) return res.json(cached);

  const checkService = async (
    name: string,
    endpoint: string,
    url: string,
    init?: RequestInit
  ) => {
    const start = Date.now();
    try {
      const resp = await fetch(url, {
        method: 'GET',
        headers: ROBLOX_HEADERS,
        ...init,
        signal: AbortSignal.timeout(4500),
      });
      const latencyMs = Date.now() - start;
      return {
        name,
        endpoint,
        status: resp.ok ? 'operational' : 'degraded',
        latencyMs,
        statusCode: resp.status,
      };
    } catch {
      return {
        name,
        endpoint,
        status: 'degraded',
        latencyMs: Date.now() - start,
        statusCode: 504,
      };
    }
  };

  try {
    const sid = crypto.randomUUID();
    const services = await Promise.all([
      checkService('Official Roblox Website', 'www.roblox.com', 'https://www.roblox.com/'),
      checkService('Roblox Creator & OAuth Portal', 'create.roblox.com', 'https://create.roblox.com/'),
      checkService('Explore & Discovery API', 'apis.roblox.com', `https://apis.roblox.com/explore-api/v1/get-sorts?sessionId=${sid}`),
      checkService('Games & Live Servers API', 'games.roblox.com', 'https://games.roblox.com/v1/games/189707/servers/Public?limit=10'),
      checkService('User Accounts & Profiles API', 'users.roblox.com', 'https://users.roblox.com/v1/users/1'),
      checkService('Thumbnails & 3D Avatar CDN', 'thumbnails.roblox.com', 'https://thumbnails.roblox.com/v1/games/icons?universeIds=994732206&size=150x150&format=Png'),
      checkService('Catalog Search v2 API', 'catalog.roblox.com', 'https://catalog.roblox.com/v2/search/items/details?Category=1&Keyword=Roblox&limit=10'),
      checkService('Badges & Awards API', 'badges.roblox.com', 'https://badges.roblox.com/v1/universes/994732206/badges?limit=10'),
      checkService('Groups & Communities API', 'groups.roblox.com', 'https://groups.roblox.com/v1/groups/9'),
      checkService('Friends & Followers API', 'friends.roblox.com', 'https://friends.roblox.com/v1/users/1/friends/count'),
      checkService('Avatar Customization API', 'avatar.roblox.com', 'https://avatar.roblox.com/v1/users/1/avatar'),
      checkService('Inventory & Collectibles API', 'inventory.roblox.com', 'https://inventory.roblox.com/v1/users/156/assets/collectibles?limit=10'),
      checkService('Economy & Assets API', 'economy.roblox.com', 'https://economy.roblox.com/v2/assets/1028606/details'),
      checkService('Windows Client Settings API', 'clientsettings.roblox.com', 'https://clientsettings.roblox.com/v2/client-version/WindowsPlayer'),
      checkService('Locales & Translations API', 'locale.roblox.com', 'https://locale.roblox.com/v1/locales'),
      checkService('Live Presence API', 'presence.roblox.com', 'https://presence.roblox.com/v1/presence/users', {
        method: 'POST',
        headers: { ...ROBLOX_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ userIds: [1] }),
      }),
    ]);

    const operationalCount = services.filter((s) => s.status === 'operational').length;
    const avgLatency = Math.round(services.reduce((acc, s) => acc + s.latencyMs, 0) / services.length);

    const payload = {
      connected: operationalCount >= Math.ceil(services.length * 0.6),
      overallStatus:
        operationalCount === services.length
          ? 'operational'
          : operationalCount >= Math.ceil(services.length * 0.6)
          ? 'partial_outage'
          : 'offline',
      operationalCount,
      totalServices: services.length,
      averageLatencyMs: avgLatency,
      timestamp: Date.now(),
      services,
    };

    setCached('roblox_api_status_v2', payload, 20);
    res.json(payload);
  } catch (err: any) {
    res.status(500).json({ connected: false, error: err.message || 'Status check failed' });
  }
});

// ==========================================
// Moon Client Custom Roblox OAuth 2.0 (PKCE)
// ==========================================

async function hydrateRobloxUserById(userId: number, fallbackUsername?: string, fallbackDisplayName?: string) {
  const cacheKey = `oauth_hydrated_user_${userId}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const [
    profileRes,
    headshotRes,
    fullBodyRes,
    friendsRes,
    followersRes,
    followingsRes,
    presenceRes,
    avatarRes,
    groupsRes,
    collectiblesRes,
  ] = await Promise.all([
    fetch(`https://users.roblox.com/v1/users/${userId}`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => null),
    fetch(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${userId}&size=150x150&format=Png&isCircular=false`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => null),
    fetch(`https://thumbnails.roblox.com/v1/users/avatar?userIds=${userId}&size=420x420&format=Png&isCircular=false`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => null),
    fetch(`https://friends.roblox.com/v1/users/${userId}/friends/count`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => ({ count: 0 })),
    fetch(`https://friends.roblox.com/v1/users/${userId}/followers/count`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => ({ count: 0 })),
    fetch(`https://friends.roblox.com/v1/users/${userId}/followings/count`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => ({ count: 0 })),
    fetch('https://presence.roblox.com/v1/presence/users', {
      method: 'POST',
      headers: { ...ROBLOX_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ userIds: [userId] }),
    }).then((r) => r.json()).catch(() => null),
    fetch(`https://avatar.roblox.com/v1/users/${userId}/avatar`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => null),
    fetch(`https://groups.roblox.com/v1/users/${userId}/groups/roles`, { headers: ROBLOX_HEADERS }).then((r) => r.json()).catch(() => null),
    fetch(`https://inventory.roblox.com/v1/users/${userId}/assets/collectibles?limit=10`, { headers: ROBLOX_HEADERS }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
  ]);

  const presenceType = (presenceRes as any)?.userPresences?.[0]?.userPresenceType ?? 0;
  let presenceLabel: 'Online' | 'Offline' | 'In Game' | 'In Studio' = 'Offline';
  if (presenceType === 1) presenceLabel = 'Online';
  else if (presenceType === 2) presenceLabel = 'In Game';
  else if (presenceType === 3) presenceLabel = 'In Studio';

  const groups = Array.isArray((groupsRes as any)?.data)
    ? (groupsRes as any).data.slice(0, 6).map((item: any) => ({
        id: item.group?.id,
        name: item.group?.name || 'Roblox Group',
        role: item.role?.name || 'Member',
        memberCount: item.group?.memberCount || 0,
      }))
    : [];

  const collectibles = Array.isArray((collectiblesRes as any)?.data)
    ? (collectiblesRes as any).data.slice(0, 6).map((c: any) => ({
        assetId: c.assetId,
        name: c.name,
        recentAveragePrice: c.recentAveragePrice || 0,
      }))
    : [];

  const account = {
    id: String(userId),
    username: profileRes?.name || fallbackUsername || `User${userId}`,
    displayName: profileRes?.displayName || fallbackDisplayName || profileRes?.name || fallbackUsername || `User${userId}`,
    avatarUrl: (headshotRes as any)?.data?.[0]?.imageUrl || '',
    avatarFullBodyUrl: (fullBodyRes as any)?.data?.[0]?.imageUrl || '',
    avatarType: (avatarRes as any)?.playerAvatarType || 'R15',
    description: profileRes?.description || '',
    createdDate: profileRes?.created ? new Date(profileRes.created).toLocaleDateString() : 'Roblox Member',
    friendsCount: (friendsRes as any)?.count || 0,
    followersCount: (followersRes as any)?.count || 0,
    followingsCount: (followingsRes as any)?.count || 0,
    groups,
    collectibles,
    presence: presenceLabel,
    isVerified: !!profileRes?.hasVerifiedBadge,
    isPremium: !!profileRes?.hasVerifiedBadge,
    role: 'Moon OAuth · Linked Roblox',
    lastActive: presenceLabel === 'Offline' ? 'Signed in via Moon OAuth' : presenceLabel,
  };

  if (profileRes?.name) {
    setCached(cacheKey, account, 60);
  }
  return account;
}

registerMoonOAuthServer(app, PORT);
registerAuthJsMoon(app, PORT, hydrateRobloxUserById);

/**
 * GET /api/roblox/cloud/users/:userId
 * Server-side Roblox Open Cloud v2 proxy using ROBLOX_OPEN_CLOUD_API_KEY env var
 */
app.get('/api/roblox/cloud/users/:userId', async (req: Request, res: Response) => {
  const apiKey = process.env.ROBLOX_OPEN_CLOUD_API_KEY?.trim();
  if (!apiKey) {
    return res.status(503).json({ error: 'ROBLOX_OPEN_CLOUD_API_KEY not configured in environment secrets' });
  }
  try {
    const cloudRes = await fetch(`https://apis.roblox.com/cloud/v2/users/${encodeURIComponent(req.params.userId)}`, {
      headers: { 'x-api-key': apiKey, Accept: 'application/json' },
    });
    const body = await cloudRes.json().catch(() => ({}));
    res.status(cloudRes.status).json(body);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Open Cloud proxy error' });
  }
});

/**
 * GET /api/roblox/web-apis/catalog
 * Complete directory of Roblox Web API domains from matthewdean/roblox-web-apis
 */
app.get('/api/roblox/web-apis/catalog', async (req: Request, res: Response) => {
  const forceRefresh = req.query.refresh === '1';
  const cacheKey = 'roblox_web_apis_catalog_v1';
  if (!forceRefresh) {
    const cached = getCached(cacheKey);
    if (cached) return res.json(cached);
  }

  let sites: RobloxWebApiSite[] = [...ROBLOX_WEB_API_SITES];
  let syncedFromGitHub = false;

  try {
    const readmeRes = await fetch(
      'https://raw.githubusercontent.com/matthewdean/roblox-web-apis/master/README.md',
      { headers: { 'User-Agent': 'MoonClient-Windows/1.0' }, signal: AbortSignal.timeout(4000) }
    );
    if (readmeRes.ok) {
      const md = await readmeRes.text();
      const rows = [
        ...md.matchAll(
          /^\|\s*(?:\[([^\]]+)\]\(([^)]+)\)|([a-z0-9.-]+\.roblox\.com))\s*\|\s*(.*?)\s*\|$/gm
        ),
      ];
      if (rows.length > 0) {
        syncedFromGitHub = true;
        const existingMap = new Map(sites.map((s) => [s.host.toLowerCase(), s]));
        for (const row of rows) {
          const host = String(row[1] || row[3] || '').trim().toLowerCase();
          const docsUrl = String(row[2] || '').trim();
          const desc = String(row[4] || '').trim();
          if (!host) continue;
          const prev = existingMap.get(host);
          if (prev) {
            if (docsUrl && !prev.docsUrl) prev.docsUrl = docsUrl;
            if (desc && !prev.description) prev.description = desc;
          } else {
            ALLOWED_ROBLOX_API_HOSTS.add(host);
            sites.push({
              host,
              category: 'Client, Setup & Telemetry',
              description: desc || 'Roblox Web API domain.',
              docsUrl,
            });
          }
        }
      }
    }
  } catch {
    // Use built-in synced catalog if GitHub raw fetch times out
  }

  const categories = Array.from(new Set(sites.map((s) => s.category)));
  const payload = {
    sourceRepo: 'https://github.com/matthewdean/roblox-web-apis',
    syncedFromGitHub,
    totalSites: sites.length,
    testableCount: sites.filter((s) => Boolean(s.samplePath)).length,
    categories,
    sites,
    openCloudDocsUrl: 'https://create.roblox.com/docs/cloud',
  };

  setCached(cacheKey, payload, 1800);
  res.json(payload);
});

/**
 * GET /api/roblox/web-apis/probe?host=...&path=...
 * Allowlisted live GET inspector across all verified Roblox API domains
 */
app.get('/api/roblox/web-apis/probe', async (req: Request, res: Response) => {
  const host = String(req.query.host || '').trim().toLowerCase();
  const rawPath = String(req.query.path || '/').trim();

  if (!host || !ALLOWED_ROBLOX_API_HOSTS.has(host)) {
    return res.status(400).json({
      error: 'Host is not in the verified Roblox Web APIs allowlist',
    });
  }

  const normalizedPath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
  if (normalizedPath.includes('..') || normalizedPath.includes('@') || /^\/\/+/i.test(normalizedPath)) {
    return res.status(400).json({ error: 'Invalid API endpoint path' });
  }

  const targetUrl = `https://${host}${normalizedPath}`;
  const start = Date.now();

  try {
    const reqHeaders: Record<string, string> = {
      ...ROBLOX_HEADERS,
      Accept: 'application/json, text/plain;q=0.9, */*;q=0.8',
    };
    const robloxCookie = process.env.ROBLOX_COOKIE?.trim();
    if (robloxCookie) {
      reqHeaders.Cookie = robloxCookie.startsWith('.ROBLOSECURITY=')
        ? robloxCookie
        : `.ROBLOSECURITY=${robloxCookie}`;
    }
    const apiKey = process.env.ROBLOX_OPEN_CLOUD_API_KEY?.trim();
    if (apiKey && host === 'apis.roblox.com' && normalizedPath.startsWith('/cloud/')) {
      reqHeaders['x-api-key'] = apiKey;
    }

    const upstream = await fetch(targetUrl, {
      method: 'GET',
      headers: reqHeaders,
      signal: AbortSignal.timeout(6500),
    });

    const latencyMs = Date.now() - start;
    const contentType = upstream.headers.get('content-type') || 'text/plain';
    const rawText = await upstream.text();
    const truncated = rawText.length > 65536;
    const clippedText = truncated ? rawText.slice(0, 65536) : rawText;

    let parsedJson: any = null;
    if (contentType.includes('application/json') || clippedText.trim().startsWith('{') || clippedText.trim().startsWith('[')) {
      try {
        parsedJson = JSON.parse(clippedText);
      } catch {
        parsedJson = null;
      }
    }

    res.json({
      ok: upstream.ok,
      status: upstream.status,
      statusText: upstream.statusText,
      latencyMs,
      host,
      path: normalizedPath,
      url: targetUrl,
      contentType,
      truncated,
      data: parsedJson ?? clippedText,
    });
  } catch (err: any) {
    res.status(502).json({
      ok: false,
      status: 502,
      latencyMs: Date.now() - start,
      host,
      path: normalizedPath,
      url: targetUrl,
      error: err.message || 'Upstream request failed',
    });
  }
});

/**
 * GET /api/roblox/web-apis/health
 * Probes all testable Roblox Web API domains in parallel and returns live latency & HTTP status
 */
app.get('/api/roblox/web-apis/health', async (_req: Request, res: Response) => {
  const cacheKey = 'roblox_web_apis_batch_health';
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  const testable = ROBLOX_WEB_API_SITES.filter((s) => Boolean(s.samplePath));
  const results = await Promise.all(
    testable.map(async (site) => {
      const start = Date.now();
      try {
        const resp = await fetch(`https://${site.host}${site.samplePath}`, {
          method: 'GET',
          headers: ROBLOX_HEADERS,
          signal: AbortSignal.timeout(4000),
        });
        return {
          host: site.host,
          status: resp.ok ? ('operational' as const) : ('degraded' as const),
          statusCode: resp.status,
          latencyMs: Date.now() - start,
        };
      } catch {
        return {
          host: site.host,
          status: 'degraded' as const,
          statusCode: 504,
          latencyMs: Date.now() - start,
        };
      }
    })
  );

  const payload = {
    testedAt: Date.now(),
    results,
  };
  setCached(cacheKey, payload, 30);
  res.json(payload);
});

/**
 * GET /api/roblox/games/autocomplete?q=...
 * Live experience title autocomplete from apis.roblox.com/games-autocomplete
 */
app.get('/api/roblox/games/autocomplete', async (req: Request, res: Response) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.json({ entries: [] });

  const cacheKey = `games_autocomplete_${q.toLowerCase()}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const resp = await fetch(
      `https://apis.roblox.com/games-autocomplete/v1/get-suggestion/${encodeURIComponent(q)}`,
      { headers: ROBLOX_HEADERS, signal: AbortSignal.timeout(4000) }
    );
    if (!resp.ok) return res.json({ entries: [] });
    const data = (await resp.json().catch(() => null)) as { entries?: any[] } | null;
    const payload = { entries: Array.isArray(data?.entries) ? data.entries : [] };
    setCached(cacheKey, payload, 60);
    res.json(payload);
  } catch {
    res.json({ entries: [] });
  }
});

/**
 * GET /api/roblox/users/:userId/experiences
 * Fetches public created & favorited Roblox.com experiences for any connected user ID
 */
app.get('/api/roblox/users/:userId/experiences', async (req: Request, res: Response) => {
  const userId = String(req.params.userId || '').trim();
  if (!/^\d+$/.test(userId)) {
    return res.json({ created: [], favorites: [] });
  }

  const cacheKey = `user_experiences_${userId}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const [createdRes, favRes] = await Promise.all([
      fetch(`https://games.roblox.com/v2/users/${userId}/games?limit=10`, { headers: ROBLOX_HEADERS })
        .then((r) => (r.ok ? r.json() : { data: [] }))
        .catch(() => ({ data: [] })),
      fetch(`https://games.roblox.com/v2/users/${userId}/favorite/games?limit=10`, { headers: ROBLOX_HEADERS })
        .then((r) => (r.ok ? r.json() : { data: [] }))
        .catch(() => ({ data: [] })),
    ]);

    const rawCreated = Array.isArray((createdRes as any)?.data) ? (createdRes as any).data : [];
    const rawFavs = Array.isArray((favRes as any)?.data) ? (favRes as any).data : [];

    const allUniverses = Array.from(
      new Set(
        [...rawCreated, ...rawFavs]
          .map((g: any) => Number(g?.id || 0))
          .filter((id) => id > 0)
      )
    );

    const iconMap = new Map<number, string>();
    const detailsMap = new Map<number, any>();

    if (allUniverses.length > 0) {
      const uidsParam = allUniverses.slice(0, 20).join(',');
      const [iconsRes, gameDetailsRes] = await Promise.all([
        fetch(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${uidsParam}&size=256x256&format=Png&isCircular=false`, {
          headers: ROBLOX_HEADERS,
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch(`https://games.roblox.com/v1/games?universeIds=${uidsParam}`, {
          headers: ROBLOX_HEADERS,
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);

      for (const item of (iconsRes as any)?.data || []) {
        if (item?.targetId && item?.imageUrl) iconMap.set(Number(item.targetId), item.imageUrl);
      }
      for (const item of (gameDetailsRes as any)?.data || []) {
        if (item?.id) detailsMap.set(Number(item.id), item);
      }
    }

    const mapItem = (g: any) => {
      const uid = Number(g.id || 0);
      const d = detailsMap.get(uid);
      const placeId = String(g.rootPlace?.id || d?.rootPlaceId || uid);
      const iconUrl = iconMap.get(uid) || '';
      const visitsNum = Number(g.placeVisits || d?.visits || 0);
      return {
        id: `rbx-${placeId}`,
        placeId,
        universeId: uid,
        name: d?.name || g.name || `Experience #${placeId}`,
        creator: d?.creator?.name || g.creator?.name || 'Roblox Creator',
        category: d?.genre || 'All Genres',
        rating: 92,
        activePlayers: Number(d?.playing || 0),
        totalVisits:
          visitsNum >= 1e9
            ? `${(visitsNum / 1e9).toFixed(1)}B+`
            : visitsNum >= 1e6
            ? `${(visitsNum / 1e6).toFixed(1)}M+`
            : visitsNum >= 1e3
            ? `${(visitsNum / 1e3).toFixed(1)}K+`
            : String(visitsNum),
        thumbnail: iconUrl,
        iconUrl,
        description: d?.description || g.description || '',
        lastUpdated: g.updated ? new Date(g.updated).toLocaleDateString() : 'Live',
        maxServerSize: Number(d?.maxPlayers || 30),
      };
    };

    const payload = {
      created: rawCreated.slice(0, 8).map(mapItem),
      favorites: rawFavs.slice(0, 8).map(mapItem),
    };
    setCached(cacheKey, payload, 120);
    return res.json(payload);
  } catch (err: any) {
    return res.status(500).json({ created: [], favorites: [], error: err.message });
  }
});

/**
 * GET /api/integrations/ajar
 * Fetches live repository metadata and latest release package from https://github.com/bzzimmy/ajar
 */
app.get('/api/integrations/ajar', async (_req: Request, res: Response) => {
  const cacheKey = 'integration_ajar_repo_v1';
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  const fallbackPayload = {
    name: 'bzzimmy/ajar',
    repoUrl: 'https://github.com/bzzimmy/ajar',
    releasesUrl: 'https://github.com/bzzimmy/ajar/releases/latest',
    version: 'Latest',
    zipUrl: 'https://github.com/bzzimmy/ajar/releases/latest',
    stars: 0,
    description: 'Open-source Chromium extension to play public Roblox games directly inside Chrome via Roblox Web Play.',
    updatedAt: 'GitHub',
  };

  try {
    const ghHeaders = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'MoonClient-RobloxLauncher/1.0',
    };
    const [repoRes, relRes] = await Promise.all([
      fetch('https://api.github.com/repos/bzzimmy/ajar', {
        headers: ghHeaders,
        signal: AbortSignal.timeout(5000),
      })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('https://api.github.com/repos/bzzimmy/ajar/releases/latest', {
        headers: ghHeaders,
        signal: AbortSignal.timeout(5000),
      })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]);

    const repoData = repoRes as any;
    const relData = relRes as any;
    const zipAsset = Array.isArray(relData?.assets)
      ? relData.assets.find((a: any) => String(a?.name || '').toLowerCase().endsWith('.zip'))
      : null;

    const payload = {
      name: repoData?.full_name || 'bzzimmy/ajar',
      repoUrl: repoData?.html_url || 'https://github.com/bzzimmy/ajar',
      releasesUrl: relData?.html_url || 'https://github.com/bzzimmy/ajar/releases/latest',
      version: relData?.tag_name || relData?.name || 'Latest',
      zipUrl:
        zipAsset?.browser_download_url ||
        relData?.zipball_url ||
        'https://github.com/bzzimmy/ajar/archive/refs/heads/main.zip',
      stars: Number(repoData?.stargazers_count || 0),
      description:
        repoData?.description ||
        'Play public Roblox games directly in Chrome & Chromium browsers using Roblox Web Play.',
      updatedAt: repoData?.pushed_at
        ? new Date(repoData.pushed_at).toLocaleDateString()
        : 'Active on GitHub',
    };

    setCached(cacheKey, payload, 900);
    return res.json(payload);
  } catch {
    return res.json(fallbackPayload);
  }
});

function isPrivateIpAddress(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().replace(/^\[|\]$/g, '');
  if (!ip) return true;
  if (ip === '::1' || ip === '::') return true;
  if (ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd')) return true;

  const v4Mapped = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
  if (net.isIPv4(v4Mapped)) {
    const parts = v4Mapped.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }

  return false;
}

async function assertPublicHttpUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are supported');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Embedded URL credentials are not allowed');
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localdomain') ||
    host === 'metadata.google.internal'
  ) {
    throw new Error('Local or internal hostnames cannot be browsed');
  }

  if (net.isIP(host)) {
    if (isPrivateIpAddress(host)) {
      throw new Error('Private or loopback IP addresses are blocked');
    }
    return parsed;
  }

  const records = await dns.lookup(host, { all: true }).catch(() => []);
  if (!records || records.length === 0) {
    throw new Error(`Could not resolve hostname "${host}"`);
  }
  for (const rec of records) {
    if (isPrivateIpAddress(rec.address)) {
      throw new Error('Hostname resolved to a private network address');
    }
  }
  return parsed;
}

function escapeHtmlAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function prepareProxiedHtml(rawHtml: string, finalUrl: string): { title: string; html: string } {
  const titleMatch = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch
    ? titleMatch[1].replace(/\s+/g, ' ').replace(/&amp;/g, '&').trim()
    : '';

  // Strip frame-ancestors CSP meta tags so sandboxed srcDoc preview loads cleanly
  let cleaned = rawHtml.replace(
    /<meta[^>]+http-equiv=["']?Content-Security-Policy["']?[^>]*>/gi,
    ''
  );

  const baseTag = `<base href="${escapeHtmlAttr(finalUrl)}" target="_self">`;
  const navBridgeScript = `<script>
(function(){
  document.addEventListener('click', function(e){
    var target = e.target;
    while (target && target.tagName !== 'A') target = target.parentElement;
    if (!target || !target.href) return;
    if (/^(https?:)/i.test(target.href)) {
      e.preventDefault();
      window.parent.postMessage({ type: 'MOON_BROWSER_NAVIGATE', url: target.href }, '*');
    }
  }, true);
  window.open = function(u){
    if (u && typeof u === 'string') {
      try {
        var abs = new URL(u, document.baseURI).href;
        window.parent.postMessage({ type: 'MOON_BROWSER_NAVIGATE', url: abs }, '*');
      } catch(_) {}
    }
    return null;
  };
})();
</script>`;

  if (/<head[^>]*>/i.test(cleaned)) {
    cleaned = cleaned.replace(/<head([^>]*)>/i, `<head$1>${baseTag}`);
  } else if (/<html[^>]*>/i.test(cleaned)) {
    cleaned = cleaned.replace(/<html([^>]*)>/i, `<html$1><head>${baseTag}</head>`);
  } else {
    cleaned = `<!doctype html><html><head>${baseTag}</head><body>${cleaned}</body></html>`;
  }

  if (/<\/body>/i.test(cleaned)) {
    cleaned = cleaned.replace(/<\/body>/i, `${navBridgeScript}</body>`);
  } else {
    cleaned += navBridgeScript;
  }

  return { title, html: cleaned };
}

/**
 * GET /api/browser/fetch?url=...
 * SSRF-hardened web fetcher for Moon Client's built-in sandboxed browser view
 */
app.get('/api/browser/fetch', async (req: Request, res: Response) => {
  const rawUrl = String(req.query.url || '').trim();
  if (!rawUrl) {
    return res.status(400).json({ error: 'Missing url query parameter' });
  }

  const start = Date.now();
  try {
    let currentUrl = await assertPublicHttpUrl(rawUrl);
    let upstream: globalThis.Response | null = null;

    for (let hop = 0; hop < 5; hop++) {
      upstream = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        signal: AbortSignal.timeout(8500),
      });

      if (upstream.status >= 300 && upstream.status < 400) {
        const location = upstream.headers.get('location');
        if (!location) break;
        const nextResolved = new URL(location, currentUrl).toString();
        currentUrl = await assertPublicHttpUrl(nextResolved);
        continue;
      }
      break;
    }

    if (!upstream) {
      return res.status(502).json({ error: 'No response from target site' });
    }

    const contentType = upstream.headers.get('content-type') || 'text/html; charset=utf-8';
    const rawBody = await upstream.text();
    const truncated = rawBody.length > 1_500_000;
    const clippedBody = truncated ? rawBody.slice(0, 1_500_000) : rawBody;
    const finalUrl = currentUrl.toString();
    const isHtml =
      contentType.toLowerCase().includes('text/html') ||
      contentType.toLowerCase().includes('application/xhtml') ||
      /^\s*<!doctype|^\s*<html/i.test(clippedBody);

    if (isHtml) {
      const { title, html } = prepareProxiedHtml(clippedBody, finalUrl);
      return res.json({
        ok: upstream.ok,
        status: upstream.status,
        latencyMs: Date.now() - start,
        finalUrl,
        contentType,
        isHtml: true,
        title: title || currentUrl.hostname,
        html,
        truncated,
      });
    }

    return res.json({
      ok: upstream.ok,
      status: upstream.status,
      latencyMs: Date.now() - start,
      finalUrl,
      contentType,
      isHtml: false,
      title: currentUrl.hostname,
      text: clippedBody,
      truncated,
    });
  } catch (err: any) {
    return res.status(400).json({
      ok: false,
      status: 400,
      latencyMs: Date.now() - start,
      finalUrl: rawUrl,
      error: err.message || 'Could not load URL in built-in browser',
    });
  }
});

// Mount Vite or serve static build
async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        hmr: { server: httpServer },
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders(res, filePath) {
          if (
            filePath.endsWith('index.html') ||
            filePath.endsWith('sw.js') ||
            filePath.endsWith('manifest.webmanifest')
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );

    // Return proper 404s for unmatched API, Auth, OAuth, or missing static asset paths
    app.use(['/api', '/auth', '/oauth'], (_req, res) => {
      res.status(404).json({ error: 'Endpoint not found' });
    });
    app.use(['/assets', '/src'], (_req, res) => {
      res.status(404).type('text/plain').send('Asset not found');
    });

    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`Moon Client server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
