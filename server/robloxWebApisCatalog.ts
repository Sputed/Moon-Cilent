export type RobloxApiCategory =
  | 'Core & Identity'
  | 'Games & Discovery'
  | 'Social & Communities'
  | 'Avatar, Catalog & Economy'
  | 'Creator & Localization'
  | 'Client, Setup & Telemetry'
  | 'Moderation & Security';

export interface RobloxWebApiSite {
  host: string;
  category: RobloxApiCategory;
  description: string;
  docsUrl: string;
  samplePath?: string;
}

export const ROBLOX_WEB_API_SITES: RobloxWebApiSite[] = [
  // Core & Identity
  {
    host: 'users.roblox.com',
    category: 'Core & Identity',
    description: 'APIs for direct Roblox user information, usernames, and display names.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/users',
    samplePath: '/v1/users/1',
  },
  {
    host: 'accountinformation.roblox.com',
    category: 'Core & Identity',
    description: 'All endpoints for accessing and modifying account information.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/accountinformation',
    samplePath: '/v1/users/1/roblox-badges',
  },
  {
    host: 'accountsettings.roblox.com',
    category: 'Core & Identity',
    description: 'All endpoints for account and user privacy/security settings.',
    docsUrl: '',
  },
  {
    host: 'auth.roblox.com',
    category: 'Core & Identity',
    description: 'All endpoints that manage authentication sessions and metadata.',
    docsUrl: '',
  },
  {
    host: 'premiumfeatures.roblox.com',
    category: 'Core & Identity',
    description: 'APIs for Roblox Premium membership features and account add-ons.',
    docsUrl: '',
  },
  {
    host: 'twostepverification.roblox.com',
    category: 'Core & Identity',
    description: 'Platform interface for the two-step verification system.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/twostepverification',
  },
  {
    host: 'arkoselabs.roblox.com',
    category: 'Core & Identity',
    description: 'Arkose Labs (FunCaptcha) captcha challenge integration endpoints.',
    docsUrl: 'https://arkoselabs.roblox.com/v2/docs/index.html',
  },

  // Games & Discovery
  {
    host: 'apis.roblox.com',
    category: 'Games & Discovery',
    description: 'Open Cloud v2 (cloud/v2), Explore, Omni-Search, Game Passes, and Profile Platform APIs.',
    docsUrl: 'https://create.roblox.com/docs/cloud',
    samplePath: '/game-passes/v1/game-passes/9209231/product-info',
  },
  {
    host: 'games.roblox.com',
    category: 'Games & Discovery',
    description: 'All endpoints for game discovery, server lists, votes, and universe details.',
    docsUrl: '',
    samplePath: '/v1/games/189707/servers/Public?limit=10',
  },
  {
    host: 'gamejoin.roblox.com',
    category: 'Games & Discovery',
    description: 'All endpoints around joining and launching a Roblox game server.',
    docsUrl: '',
  },
  {
    host: 'gamepersistence.roblox.com',
    category: 'Games & Discovery',
    description: 'Endpoints for the in-game DataStore persistence system.',
    docsUrl: '',
  },
  {
    host: 'badges.roblox.com',
    category: 'Games & Discovery',
    description: 'Endpoints for badges, award rates, and badge management.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/badges',
    samplePath: '/v1/users/1/badges?limit=10',
  },
  {
    host: 'www.roblox.com',
    category: 'Games & Discovery',
    description: 'Official Roblox web portal and legacy JSON/profile endpoints (item/avatar thumbnails, playergames-json).',
    docsUrl: 'https://www.roblox.com/',
    samplePath: '/users/profile/playergames-json?userId=261',
  },

  // Social & Communities
  {
    host: 'friends.roblox.com',
    category: 'Social & Communities',
    description: 'Friends, followers, followings, and friend request management.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/friends',
    samplePath: '/v1/users/1/friends/count',
  },
  {
    host: 'followings.roblox.com',
    category: 'Social & Communities',
    description: 'Establishes follow relationships between subscribers and games, groups, or assets.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/followings',
  },
  {
    host: 'groups.roblox.com',
    category: 'Social & Communities',
    description: 'Groups management, roles, members, and group wall endpoints.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/groups',
    samplePath: '/v1/groups/9',
  },
  {
    host: 'presence.roblox.com',
    category: 'Social & Communities',
    description: 'All endpoints for querying and managing user online/in-game presence.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/presence',
  },
  {
    host: 'chat.roblox.com',
    category: 'Social & Communities',
    description: 'All web chat and party conversation endpoints.',
    docsUrl: '',
  },
  {
    host: 'contacts.roblox.com',
    category: 'Social & Communities',
    description: 'Contacts and userTag management endpoints.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/contacts',
  },
  {
    host: 'notifications.roblox.com',
    category: 'Social & Communities',
    description: 'All real-time notification stream endpoints.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/notifications',
  },
  {
    host: 'privatemessages.roblox.com',
    category: 'Social & Communities',
    description: 'All private inbox and sent messages page endpoints.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/privatemessages',
  },
  {
    host: 'share.roblox.com',
    category: 'Social & Communities',
    description: 'Content and deep-link sharing service endpoints.',
    docsUrl: '',
  },
  {
    host: 'voice.roblox.com',
    category: 'Social & Communities',
    description: 'APIs for spatial voice chat and voice call sessions.',
    docsUrl: '',
  },

  // Avatar, Catalog & Economy
  {
    host: 'avatar.roblox.com',
    category: 'Avatar, Catalog & Economy',
    description: 'Endpoints relating to the customization of player avatars and outfits.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/avatar',
    samplePath: '/v1/avatar-rules',
  },
  {
    host: 'catalog.roblox.com',
    category: 'Avatar, Catalog & Economy',
    description: 'Catalog items browsing, searching, and item recommendations.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/catalog',
    samplePath: '/v2/search/items/details?Category=1&Keyword=Roblox&limit=10',
  },
  {
    host: 'inventory.roblox.com',
    category: 'Avatar, Catalog & Economy',
    description: 'All endpoints for viewing ownership of items and collectibles.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/inventory',
    samplePath: '/v1/users/156/assets/collectibles?limit=10',
  },
  {
    host: 'itemconfiguration.roblox.com',
    category: 'Avatar, Catalog & Economy',
    description: 'Configure items, bundles, and UGC avatar assets.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/itemconfiguration',
  },
  {
    host: 'economy.roblox.com',
    category: 'Avatar, Catalog & Economy',
    description: 'Endpoints related to transactions, asset details, and Robux currency.',
    docsUrl: '',
    samplePath: '/v2/assets/1028606/details',
  },
  {
    host: 'economycreatorstats.roblox.com',
    category: 'Avatar, Catalog & Economy',
    description: 'Creator revenue and economy analytics statistics endpoints.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/economycreatorstats',
  },
  {
    host: 'engagementpayouts.roblox.com',
    category: 'Avatar, Catalog & Economy',
    description: 'Premium engagement-based payout information endpoints.',
    docsUrl: '',
  },
  {
    host: 'billing.roblox.com',
    category: 'Avatar, Catalog & Economy',
    description: 'Real money transactions and purchase interaction endpoints.',
    docsUrl: '',
  },
  {
    host: 'trades.roblox.com',
    category: 'Avatar, Catalog & Economy',
    description: 'Endpoints for trading limited collectible items.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/trades',
  },
  {
    host: 'thumbnails.roblox.com',
    category: 'Avatar, Catalog & Economy',
    description: 'Endpoints for requesting game icons, avatars, badges, and asset thumbnails.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/thumbnails',
    samplePath: '/v1/games/icons?universeIds=994732206&size=150x150&format=Png',
  },
  {
    host: 'thumbnailsresizer.roblox.com',
    category: 'Avatar, Catalog & Economy',
    description: 'Validate and resize thumbnails to requested dimensions.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/thumbnailsresizer',
  },
  {
    host: 'search.roblox.com',
    category: 'Avatar, Catalog & Economy',
    description: 'Legacy item and catalog search endpoints.',
    docsUrl: '',
  },

  // Creator & Localization
  {
    host: 'develop.roblox.com',
    category: 'Creator & Localization',
    description: 'Game development, universes, plugins, and place configuration endpoints.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/develop',
  },
  {
    host: 'assetdelivery.roblox.com',
    category: 'Creator & Localization',
    description: 'Serves raw Roblox asset content by asset ID or version.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/assetdelivery',
  },
  {
    host: 'publish.roblox.com',
    category: 'Creator & Localization',
    description: 'All endpoints handling file, audio, and asset uploads.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/publish',
  },
  {
    host: 'contentstore.roblox.com',
    category: 'Creator & Localization',
    description: 'ApiSite fronting the TemporaryStore for files before S3 upload.',
    docsUrl: '',
  },
  {
    host: 'adconfiguration.roblox.com',
    category: 'Creator & Localization',
    description: 'Roblox Ad Configuration related endpoints.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/adconfiguration',
  },
  {
    host: 'ads.roblox.com',
    category: 'Creator & Localization',
    description: 'Legacy Roblox Ads configuration and campaign endpoints.',
    docsUrl: '',
  },
  {
    host: 'gameinternationalization.roblox.com',
    category: 'Creator & Localization',
    description: 'Manages internationalization of games such as translating in-game content.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/gameinternationalization',
  },
  {
    host: 'locale.roblox.com',
    category: 'Creator & Localization',
    description: 'User and supported platform locale management.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/locale',
    samplePath: '/v1/locales',
  },
  {
    host: 'localizationtables.roblox.com',
    category: 'Creator & Localization',
    description: 'Handles managing of game localization tables.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/localizationtables',
  },
  {
    host: 'translationroles.roblox.com',
    category: 'Creator & Localization',
    description: 'Manages translator roles for game localization.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/translationroles',
  },
  {
    host: 'translations.roblox.com',
    category: 'Creator & Localization',
    description: 'Endpoints for requesting localized platform translations.',
    docsUrl: '',
  },

  // Client, Setup & Telemetry
  {
    host: 'clientsettings.roblox.com',
    category: 'Client, Setup & Telemetry',
    description: 'Used by Roblox clients to retrieve FFlags and client version info.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/clientsettings',
    samplePath: '/v2/client-version/WindowsPlayer',
  },
  {
    host: 'clientsettingscdn.roblox.com',
    category: 'Client, Setup & Telemetry',
    description: 'CDN-backed fast client configuration and Studio version endpoints.',
    docsUrl: 'https://create.roblox.com/docs/cloud/reference/domains/clientsettings',
    samplePath: '/v2/client-version/WindowsStudio64',
  },
  {
    host: 'setup.rbxcdn.com',
    category: 'Client, Setup & Telemetry',
    description: 'Official Roblox setup & deployment CDN (Roblox.exe, version, DeployHistory.txt, API-Dump.json).',
    docsUrl: 'https://setup.rbxcdn.com/DeployHistory.txt',
    samplePath: '/version',
  },
  {
    host: 'client-telemetry.roblox.com',
    category: 'Client, Setup & Telemetry',
    description: 'Handles Roblox client crash and performance telemetry.',
    docsUrl: '',
  },
  {
    host: 'ephemeralcounters.api.roblox.com',
    category: 'Client, Setup & Telemetry',
    description: 'Handles ephemeral client and service counters.',
    docsUrl: '',
  },
  {
    host: 'lms.roblox.com',
    category: 'Client, Setup & Telemetry',
    description: 'Status and measurement endpoints of the Latency Measurement Service.',
    docsUrl: '',
  },
  {
    host: 'metrics.roblox.com',
    category: 'Client, Setup & Telemetry',
    description: 'Records operational metrics across Roblox services.',
    docsUrl: '',
  },
  {
    host: 'realtime.roblox.com',
    category: 'Client, Setup & Telemetry',
    description: 'SignalR real-time notification and presence push service.',
    docsUrl: '',
  },

  // Moderation & Security
  {
    host: 'textfilter.roblox.com',
    category: 'Moderation & Security',
    description: 'High-volume chat and UGC text filtering service.',
    docsUrl: '',
  },
  {
    host: 'groupsmoderation.roblox.com',
    category: 'Moderation & Security',
    description: 'Group moderation audit and enforcement endpoints.',
    docsUrl: '',
  },
  {
    host: 'usermoderation.roblox.com',
    category: 'Moderation & Security',
    description: 'Endpoints for performing actions related to user moderation.',
    docsUrl: '',
  },
];

export const ALLOWED_ROBLOX_API_HOSTS = new Set<string>(
  ROBLOX_WEB_API_SITES.map((s) => s.host.toLowerCase())
);
