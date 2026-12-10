export type FpsCapOption = number;
export type GraphicsApiOption = 'Auto' | 'D3D11' | 'Vulkan' | 'Metal' | 'OpenGL';
export type LightingTechOption = 'Default' | 'Voxel' | 'ShadowMap' | 'Future';
export type TextureQualityOption = 'High' | 'Balanced' | 'Performance';

export interface MaterialYouPreset {
  id: string;
  name: string;
  hex: string;
  description: string;
}

export interface ClientTweaksSettings {
  fpsCap: number;
  disableVsync: boolean;
  graphicsBypass: boolean;
  graphicsQualityLevel: number; // 1..21
  graphicsApi: GraphicsApiOption;
  lightingTech: LightingTechOption;
  textureQuality: TextureQualityOption;
  disablePostFx: boolean;
  disableShadows: boolean;
  lowLatencyInput: boolean;
  materialAccentHex: string;
  materialAccentName: string;
  customMaterialPresets: MaterialYouPreset[];
  enableAjarIntegration: boolean;
}

export interface MaterialYouDerivedPalette {
  accent: string;
  hover: string;
  light: string;
  tint: string;
  soft: string;
  surface: string;
}

export interface AjarRepoInfo {
  name: string;
  repoUrl: string;
  releasesUrl: string;
  version: string;
  zipUrl: string;
  stars: number;
  description: string;
  updatedAt: string;
}

export interface BrowserAjarReadiness {
  isChromium: boolean;
  hasWebGPU: boolean;
  webGpuAdapterName: string | null;
  hasWasm: boolean;
  hardwareThreads: number;
}

export interface ClientTweaksBackup {
  format: 'moon-client-tweaks';
  version: 1;
  exportedAt: string;
  profileName: string;
  tweaks: ClientTweaksSettings;
}

export interface ParsedTweaksImport {
  sourceType: 'moon-backup' | 'moon-share-code' | 'fastflags';
  sourceLabel: string;
  summary: string;
  hasFpsAndGraphics: boolean;
  hasTheme: boolean;
  customPresetCount: number;
  patchAll: Partial<ClientTweaksSettings>;
  patchFpsOnly: Partial<ClientTweaksSettings>;
  patchThemeOnly: Partial<ClientTweaksSettings>;
}

export const DEFAULT_CLIENT_TWEAKS: ClientTweaksSettings = {
  fpsCap: 144,
  disableVsync: true,
  graphicsBypass: false,
  graphicsQualityLevel: 10,
  graphicsApi: 'Auto',
  lightingTech: 'Default',
  textureQuality: 'High',
  disablePostFx: false,
  disableShadows: false,
  lowLatencyInput: true,
  materialAccentHex: '#1a73e8',
  materialAccentName: 'Pixel Blue',
  customMaterialPresets: [],
  enableAjarIntegration: true,
};

export const MATERIAL_YOU_PRESETS: MaterialYouPreset[] = [
  { id: 'pixel-blue', name: 'Pixel Blue', hex: '#1a73e8', description: 'Crisp Cobalt Monet default' },
  { id: 'emerald-mint', name: 'Emerald Mint', hex: '#10b981', description: 'Botanical teal-green tone' },
  { id: 'royal-amethyst', name: 'Royal Amethyst', hex: '#7c3aed', description: 'Rich violet Material tint' },
  { id: 'sunset-tangerine', name: 'Sunset Tangerine', hex: '#ea580c', description: 'Warm coral orange accent' },
  { id: 'crimson-rose', name: 'Crimson Rose', hex: '#e11d48', description: 'Vibrant ruby contrast' },
  { id: 'golden-amber', name: 'Golden Amber', hex: '#d97706', description: 'Warm sunlit ochre accent' },
];

export const MATERIAL_YOU_QUICK_SWATCHES: { name: string; hex: string }[] = [
  { name: 'Pixel Blue', hex: '#1a73e8' },
  { name: 'Sky Cyan', hex: '#0ea5e9' },
  { name: 'Teal Lagoon', hex: '#14b8a6' },
  { name: 'Emerald Mint', hex: '#10b981' },
  { name: 'Botanical Sage', hex: '#65a30d' },
  { name: 'Golden Amber', hex: '#d97706' },
  { name: 'Sunset Tangerine', hex: '#ea580c' },
  { name: 'Coral Terracotta', hex: '#dc2626' },
  { name: 'Crimson Rose', hex: '#e11d48' },
  { name: 'Sakura Pink', hex: '#db2777' },
  { name: 'Royal Amethyst', hex: '#7c3aed' },
  { name: 'Midnight Indigo', hex: '#4f46e5' },
];

const STORAGE_KEY = 'moon_client_tweaks_v1';

const VALID_GRAPHICS_APIS: GraphicsApiOption[] = ['Auto', 'D3D11', 'Vulkan', 'Metal', 'OpenGL'];
const VALID_LIGHTING_TECHS: LightingTechOption[] = ['Default', 'Voxel', 'ShadowMap', 'Future'];
const VALID_TEXTURE_QUALITIES: TextureQualityOption[] = ['High', 'Balanced', 'Performance'];

export function isValidHexColor(hex: string): boolean {
  return /^#?[0-9a-fA-F]{6}$/.test(hex.trim());
}

export function normalizeHex(hex: string): string {
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `#${clean.toLowerCase()}`;
  }
  return '#1a73e8';
}

function clampFpsCap(raw: unknown, fallback: number = 144): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  if (num >= 999) return 999;
  return Math.max(24, Math.min(999, Math.round(num)));
}

function sanitizeCustomPresets(raw: unknown): MaterialYouPreset[] {
  if (!Array.isArray(raw)) return [];
  const seenHex = new Set<string>(MATERIAL_YOU_PRESETS.map((p) => p.hex.toLowerCase()));
  const out: MaterialYouPreset[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawHex = typeof obj.hex === 'string' ? obj.hex : '';
    if (!isValidHexColor(rawHex)) continue;
    const hex = normalizeHex(rawHex);
    if (seenHex.has(hex)) continue;
    seenHex.add(hex);
    const name =
      typeof obj.name === 'string' && obj.name.trim()
        ? obj.name.trim().slice(0, 32)
        : `Custom ${hex.toUpperCase()}`;
    const description =
      typeof obj.description === 'string' && obj.description.trim()
        ? obj.description.trim().slice(0, 64)
        : 'Custom Material You preset';
    out.push({
      id:
        typeof obj.id === 'string' && obj.id.trim()
          ? obj.id.trim().slice(0, 48)
          : `custom-${hex.slice(1)}`,
      name,
      hex,
      description,
    });
  }
  return out.slice(0, 24);
}

export function mergeCustomPresets(
  existing: MaterialYouPreset[],
  incoming: MaterialYouPreset[]
): MaterialYouPreset[] {
  return sanitizeCustomPresets([...existing, ...incoming]);
}

export function loadClientTweaks(): ClientTweaksSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CLIENT_TWEAKS;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return DEFAULT_CLIENT_TWEAKS;
    return {
      ...DEFAULT_CLIENT_TWEAKS,
      ...parsed,
      fpsCap: clampFpsCap(parsed.fpsCap, DEFAULT_CLIENT_TWEAKS.fpsCap),
      graphicsQualityLevel: Math.max(1, Math.min(21, Number(parsed.graphicsQualityLevel) || 10)),
      graphicsApi: VALID_GRAPHICS_APIS.includes(parsed.graphicsApi)
        ? parsed.graphicsApi
        : DEFAULT_CLIENT_TWEAKS.graphicsApi,
      lightingTech: VALID_LIGHTING_TECHS.includes(parsed.lightingTech)
        ? parsed.lightingTech
        : DEFAULT_CLIENT_TWEAKS.lightingTech,
      textureQuality: VALID_TEXTURE_QUALITIES.includes(parsed.textureQuality)
        ? parsed.textureQuality
        : DEFAULT_CLIENT_TWEAKS.textureQuality,
      materialAccentHex: isValidHexColor(String(parsed.materialAccentHex || ''))
        ? normalizeHex(String(parsed.materialAccentHex))
        : DEFAULT_CLIENT_TWEAKS.materialAccentHex,
      customMaterialPresets: sanitizeCustomPresets(parsed.customMaterialPresets),
    };
  } catch {
    return DEFAULT_CLIENT_TWEAKS;
  }
}

export function saveClientTweaks(settings: ClientTweaksSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota issues
  }
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = normalizeHex(hex).slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}

function mixRgb(
  a: { r: number; g: number; b: number },
  b: { r: number; g: number; b: number },
  t: number
): string {
  return rgbToHex(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t);
}

/**
 * Generates Material You tonal variants from a single seed hex color.
 */
export function deriveMaterialYouPalette(seedHex: string): MaterialYouDerivedPalette {
  const accent = normalizeHex(seedHex);
  const rgb = hexToRgb(accent);
  const white = { r: 255, g: 255, b: 255 };
  const black = { r: 10, g: 14, b: 24 };

  return {
    accent,
    hover: mixRgb(rgb, black, 0.22),
    light: mixRgb(rgb, white, 0.56), // High contrast on #202124 dark surface
    tint: mixRgb(rgb, white, 0.88), // Soft Material You light container
    soft: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.18)`,
    surface: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.08)`,
  };
}

export function applyMaterialYouTheme(seedHex: string): MaterialYouDerivedPalette {
  const palette = deriveMaterialYouPalette(seedHex);
  if (typeof document !== 'undefined') {
    const root = document.documentElement.style;
    root.setProperty('--moon-accent', palette.accent);
    root.setProperty('--moon-accent-hover', palette.hover);
    root.setProperty('--moon-accent-light', palette.light);
    root.setProperty('--moon-accent-tint', palette.tint);
    root.setProperty('--moon-accent-soft', palette.soft);
    root.setProperty('--moon-accent-surface', palette.surface);
  }
  return palette;
}

/**
 * Builds valid Roblox FastFlags JSON (ClientAppSettings.json) matching the active tweaks.
 */
export function generateFastFlagsObject(
  tweaks: ClientTweaksSettings
): Record<string, string | number | boolean> {
  const flags: Record<string, string | number | boolean> = {
    DFIntTaskSchedulerTargetFps: tweaks.fpsCap >= 999 ? 9999 : tweaks.fpsCap,
  };

  if (tweaks.disableVsync) {
    flags.FFlagTaskSchedulerLimitTargetFpsTo2402 = false;
  }

  if (tweaks.graphicsBypass) {
    flags.FFlagFixGraphicsQuality = true;
    flags.DFIntDebugFRMQualityLevelOverride = tweaks.graphicsQualityLevel;
    flags.FFlagDebugGraphicsDisableTelemetry = true;
  }

  if (tweaks.graphicsApi === 'D3D11') {
    flags.FFlagDebugGraphicsPreferD3D11 = true;
  } else if (tweaks.graphicsApi === 'Vulkan') {
    flags.FFlagDebugGraphicsPreferVulkan = true;
  } else if (tweaks.graphicsApi === 'Metal') {
    flags.FFlagDebugGraphicsPreferMetal = true;
  } else if (tweaks.graphicsApi === 'OpenGL') {
    flags.FFlagDebugGraphicsPreferOpenGL = true;
  }

  if (tweaks.lightingTech === 'Future') {
    flags.FFlagDebugForceFutureIsBrightPhase3 = true;
  } else if (tweaks.lightingTech === 'ShadowMap') {
    flags.FFlagDebugForceFutureIsBrightPhase2 = true;
  } else if (tweaks.lightingTech === 'Voxel') {
    flags.FFlagDebugForceFutureIsBrightPhase3 = false;
    flags.FFlagDebugForceFutureIsBrightPhase2 = false;
  }

  if (tweaks.textureQuality === 'Performance') {
    flags.DFIntTextureQualityOverride = 1;
    flags.DFFlagTextureQualityOverrideEnabled = true;
  } else if (tweaks.textureQuality === 'Balanced') {
    flags.DFIntTextureQualityOverride = 2;
    flags.DFFlagTextureQualityOverrideEnabled = true;
  } else {
    flags.DFIntTextureQualityOverride = 3;
    flags.DFFlagTextureQualityOverrideEnabled = true;
  }

  if (tweaks.disablePostFx) {
    flags.FFlagDisablePostFx = true;
  }

  if (tweaks.disableShadows) {
    flags.FIntRenderShadowIntensity = 0;
  }

  if (tweaks.lowLatencyInput) {
    flags.FFlagDebugDisableTelemetryV2Counter = true;
    flags.FFlagDebugDisableTelemetryV2Event = true;
    flags.FFlagDebugDisableTelemetryV2Stat = true;
  }

  return flags;
}

/**
 * Builds a complete backup payload for JSON file export.
 */
export function buildTweaksBackup(
  tweaks: ClientTweaksSettings,
  profileName: string = 'Moon Client Profile'
): ClientTweaksBackup {
  return {
    format: 'moon-client-tweaks',
    version: 1,
    exportedAt: new Date().toISOString(),
    profileName,
    tweaks: {
      ...tweaks,
      customMaterialPresets: sanitizeCustomPresets(tweaks.customMaterialPresets),
    },
  };
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Generates a single-line shareable code for full tweaks, FPS-only, or Material You theme presets.
 */
export function encodeTweaksShareCode(
  tweaks: ClientTweaksSettings,
  scope: 'all' | 'fps' | 'theme' = 'all'
): string {
  let payload: Record<string, unknown>;
  if (scope === 'fps') {
    payload = {
      scope: 'fps',
      fpsCap: tweaks.fpsCap,
      disableVsync: tweaks.disableVsync,
      lowLatencyInput: tweaks.lowLatencyInput,
      graphicsBypass: tweaks.graphicsBypass,
      graphicsQualityLevel: tweaks.graphicsQualityLevel,
      graphicsApi: tweaks.graphicsApi,
      lightingTech: tweaks.lightingTech,
      textureQuality: tweaks.textureQuality,
      disablePostFx: tweaks.disablePostFx,
      disableShadows: tweaks.disableShadows,
    };
  } else if (scope === 'theme') {
    payload = {
      scope: 'theme',
      materialAccentHex: tweaks.materialAccentHex,
      materialAccentName: tweaks.materialAccentName,
      customMaterialPresets: sanitizeCustomPresets(tweaks.customMaterialPresets),
    };
  } else {
    payload = {
      scope: 'all',
      tweaks,
    };
  }
  return `MOON1:${toBase64Url(JSON.stringify(payload))}`;
}

function buildImportFromPartialObject(
  rawObj: Record<string, unknown>,
  sourceType: ParsedTweaksImport['sourceType'],
  sourceLabel: string,
  currentTweaks: ClientTweaksSettings
): ParsedTweaksImport {
  const patchFpsOnly: Partial<ClientTweaksSettings> = {};
  const patchThemeOnly: Partial<ClientTweaksSettings> = {};
  let hasFpsAndGraphics = false;
  let hasTheme = false;

  if (rawObj.fpsCap !== undefined) {
    patchFpsOnly.fpsCap = clampFpsCap(rawObj.fpsCap, currentTweaks.fpsCap);
    hasFpsAndGraphics = true;
  }
  if (typeof rawObj.disableVsync === 'boolean') {
    patchFpsOnly.disableVsync = rawObj.disableVsync;
    hasFpsAndGraphics = true;
  }
  if (typeof rawObj.lowLatencyInput === 'boolean') {
    patchFpsOnly.lowLatencyInput = rawObj.lowLatencyInput;
    hasFpsAndGraphics = true;
  }
  if (typeof rawObj.graphicsBypass === 'boolean') {
    patchFpsOnly.graphicsBypass = rawObj.graphicsBypass;
    hasFpsAndGraphics = true;
  }
  if (rawObj.graphicsQualityLevel !== undefined) {
    const lvl = Number(rawObj.graphicsQualityLevel);
    if (Number.isFinite(lvl)) {
      patchFpsOnly.graphicsQualityLevel = Math.max(1, Math.min(21, Math.round(lvl)));
      hasFpsAndGraphics = true;
    }
  }
  if (VALID_GRAPHICS_APIS.includes(rawObj.graphicsApi as GraphicsApiOption)) {
    patchFpsOnly.graphicsApi = rawObj.graphicsApi as GraphicsApiOption;
    hasFpsAndGraphics = true;
  }
  if (VALID_LIGHTING_TECHS.includes(rawObj.lightingTech as LightingTechOption)) {
    patchFpsOnly.lightingTech = rawObj.lightingTech as LightingTechOption;
    hasFpsAndGraphics = true;
  }
  if (VALID_TEXTURE_QUALITIES.includes(rawObj.textureQuality as TextureQualityOption)) {
    patchFpsOnly.textureQuality = rawObj.textureQuality as TextureQualityOption;
    hasFpsAndGraphics = true;
  }
  if (typeof rawObj.disablePostFx === 'boolean') {
    patchFpsOnly.disablePostFx = rawObj.disablePostFx;
    hasFpsAndGraphics = true;
  }
  if (typeof rawObj.disableShadows === 'boolean') {
    patchFpsOnly.disableShadows = rawObj.disableShadows;
    hasFpsAndGraphics = true;
  }

  if (typeof rawObj.materialAccentHex === 'string' && isValidHexColor(rawObj.materialAccentHex)) {
    patchThemeOnly.materialAccentHex = normalizeHex(rawObj.materialAccentHex);
    patchThemeOnly.materialAccentName =
      typeof rawObj.materialAccentName === 'string' && rawObj.materialAccentName.trim()
        ? rawObj.materialAccentName.trim().slice(0, 32)
        : 'Imported Monet';
    hasTheme = true;
  }

  const importedCustomPresets = sanitizeCustomPresets(rawObj.customMaterialPresets);
  if (importedCustomPresets.length > 0) {
    patchThemeOnly.customMaterialPresets = mergeCustomPresets(
      currentTweaks.customMaterialPresets || [],
      importedCustomPresets
    );
    hasTheme = true;
  }

  const extraPatch: Partial<ClientTweaksSettings> = {};
  if (typeof rawObj.enableAjarIntegration === 'boolean') {
    extraPatch.enableAjarIntegration = rawObj.enableAjarIntegration;
  }

  const patchAll: Partial<ClientTweaksSettings> = {
    ...patchFpsOnly,
    ...patchThemeOnly,
    ...extraPatch,
  };

  if (!hasFpsAndGraphics && !hasTheme && Object.keys(extraPatch).length === 0) {
    throw new Error('No recognized FPS unlocker, graphics, or Material You settings were found.');
  }

  const parts: string[] = [];
  if (patchFpsOnly.fpsCap !== undefined) {
    parts.push(patchFpsOnly.fpsCap >= 999 ? 'FPS: Unlocked' : `FPS: ${patchFpsOnly.fpsCap}`);
  }
  if (patchFpsOnly.graphicsQualityLevel !== undefined) {
    parts.push(`Graphics Lvl ${patchFpsOnly.graphicsQualityLevel}`);
  }
  if (patchThemeOnly.materialAccentHex) {
    parts.push(
      `Material You: ${patchThemeOnly.materialAccentName} (${patchThemeOnly.materialAccentHex.toUpperCase()})`
    );
  }
  if (importedCustomPresets.length > 0) {
    parts.push(`+${importedCustomPresets.length} custom preset${importedCustomPresets.length > 1 ? 's' : ''}`);
  }

  return {
    sourceType,
    sourceLabel,
    summary: parts.length > 0 ? parts.join(' · ') : 'Valid Client Tweaks profile',
    hasFpsAndGraphics,
    hasTheme,
    customPresetCount: importedCustomPresets.length,
    patchAll,
    patchFpsOnly,
    patchThemeOnly,
  };
}

/**
 * Parses a Moon Tweaks JSON backup, a MOON1: share code, or a raw ClientAppSettings.json FastFlags file.
 */
export function parseTweaksImport(
  rawInput: string,
  currentTweaks: ClientTweaksSettings
): ParsedTweaksImport {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Paste a backup JSON, FastFlags JSON, or MOON1: share code.');
  }

  // 1. MOON1: Share Code
  if (trimmed.startsWith('MOON1:')) {
    const encoded = trimmed.slice('MOON1:'.length).trim();
    let decoded: unknown;
    try {
      decoded = JSON.parse(fromBase64Url(encoded));
    } catch {
      throw new Error('Invalid or corrupted MOON1 share code.');
    }
    if (!decoded || typeof decoded !== 'object') {
      throw new Error('Share code payload is empty.');
    }
    const obj = decoded as Record<string, unknown>;
    const inner =
      obj.tweaks && typeof obj.tweaks === 'object'
        ? (obj.tweaks as Record<string, unknown>)
        : obj;
    return buildImportFromPartialObject(inner, 'moon-share-code', 'Moon Share Code', currentTweaks);
  }

  // 2. JSON (either Moon Tweaks Backup OR ClientAppSettings.json FastFlags)
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error('Invalid JSON syntax or unsupported share code format.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Imported content must be a JSON object or MOON1 share code.');
  }

  const obj = parsed as Record<string, unknown>;

  // 2a. Full Moon Client Tweaks backup wrapper
  if (obj.format === 'moon-client-tweaks' && obj.tweaks && typeof obj.tweaks === 'object') {
    return buildImportFromPartialObject(
      obj.tweaks as Record<string, unknown>,
      'moon-backup',
      'Moon Tweaks Backup (.json)',
      currentTweaks
    );
  }

  // 2b. Direct ClientTweaksSettings-style JSON
  if (
    'fpsCap' in obj ||
    'materialAccentHex' in obj ||
    'customMaterialPresets' in obj ||
    'graphicsQualityLevel' in obj
  ) {
    return buildImportFromPartialObject(
      obj,
      'moon-backup',
      'Client Tweaks JSON',
      currentTweaks
    );
  }

  // 2c. Roblox FastFlags (ClientAppSettings.json)
  const fastFlagPatch: Record<string, unknown> = {};
  let recognizedFlags = 0;

  if (obj.DFIntTaskSchedulerTargetFps !== undefined) {
    const fps = Number(obj.DFIntTaskSchedulerTargetFps);
    if (Number.isFinite(fps) && fps > 0) {
      fastFlagPatch.fpsCap = fps >= 999 ? 999 : clampFpsCap(fps, currentTweaks.fpsCap);
      recognizedFlags++;
    }
  }
  if (obj.FFlagTaskSchedulerLimitTargetFpsTo2402 !== undefined) {
    fastFlagPatch.disableVsync = obj.FFlagTaskSchedulerLimitTargetFpsTo2402 === false;
    recognizedFlags++;
  }
  if (obj.DFIntDebugFRMQualityLevelOverride !== undefined) {
    const lvl = Number(obj.DFIntDebugFRMQualityLevelOverride);
    if (Number.isFinite(lvl)) {
      fastFlagPatch.graphicsBypass = true;
      fastFlagPatch.graphicsQualityLevel = Math.max(1, Math.min(21, Math.round(lvl)));
      recognizedFlags++;
    }
  } else if (obj.FFlagFixGraphicsQuality === true) {
    fastFlagPatch.graphicsBypass = true;
    recognizedFlags++;
  }

  if (obj.FFlagDebugGraphicsPreferVulkan === true) {
    fastFlagPatch.graphicsApi = 'Vulkan';
    recognizedFlags++;
  } else if (obj.FFlagDebugGraphicsPreferD3D11 === true) {
    fastFlagPatch.graphicsApi = 'D3D11';
    recognizedFlags++;
  } else if (obj.FFlagDebugGraphicsPreferMetal === true) {
    fastFlagPatch.graphicsApi = 'Metal';
    recognizedFlags++;
  } else if (obj.FFlagDebugGraphicsPreferOpenGL === true) {
    fastFlagPatch.graphicsApi = 'OpenGL';
    recognizedFlags++;
  }

  if (obj.FFlagDebugForceFutureIsBrightPhase3 === true) {
    fastFlagPatch.lightingTech = 'Future';
    recognizedFlags++;
  } else if (obj.FFlagDebugForceFutureIsBrightPhase2 === true) {
    fastFlagPatch.lightingTech = 'ShadowMap';
    recognizedFlags++;
  } else if (
    obj.FFlagDebugForceFutureIsBrightPhase3 === false &&
    obj.FFlagDebugForceFutureIsBrightPhase2 === false
  ) {
    fastFlagPatch.lightingTech = 'Voxel';
    recognizedFlags++;
  }

  if (obj.DFIntTextureQualityOverride !== undefined) {
    const tq = Number(obj.DFIntTextureQualityOverride);
    if (tq <= 1) fastFlagPatch.textureQuality = 'Performance';
    else if (tq === 2) fastFlagPatch.textureQuality = 'Balanced';
    else fastFlagPatch.textureQuality = 'High';
    recognizedFlags++;
  }

  if (typeof obj.FFlagDisablePostFx === 'boolean') {
    fastFlagPatch.disablePostFx = obj.FFlagDisablePostFx;
    recognizedFlags++;
  }
  if (obj.FIntRenderShadowIntensity !== undefined) {
    fastFlagPatch.disableShadows = Number(obj.FIntRenderShadowIntensity) === 0;
    recognizedFlags++;
  }
  if (typeof obj.FFlagDebugDisableTelemetryV2Counter === 'boolean') {
    fastFlagPatch.lowLatencyInput = obj.FFlagDebugDisableTelemetryV2Counter;
    recognizedFlags++;
  }

  if (recognizedFlags === 0) {
    throw new Error(
      'Unrecognized JSON format. Expected a Moon Tweaks backup, MOON1 share code, or ClientAppSettings.json FastFlags.'
    );
  }

  return buildImportFromPartialObject(
    fastFlagPatch,
    'fastflags',
    'Roblox FastFlags (ClientAppSettings.json)',
    currentTweaks
  );
}

export async function detectBrowserAjarReadiness(): Promise<BrowserAjarReadiness> {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isChromium = /Chrome|Chromium|Edg|Brave|OPR/i.test(ua) && !/Firefox/i.test(ua);
  const hasWasm = typeof WebAssembly === 'object';
  const hardwareThreads = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;

  let hasWebGPU = false;
  let webGpuAdapterName: string | null = null;
  const navGpu =
    typeof navigator !== 'undefined'
      ? (
          navigator as unknown as {
            gpu?: {
              requestAdapter?: () => Promise<{
                info?: { architecture?: string; description?: string; vendor?: string };
              } | null>;
            };
          }
        ).gpu
      : undefined;

  if (navGpu?.requestAdapter) {
    try {
      const adapter = await navGpu.requestAdapter();
      if (adapter) {
        hasWebGPU = true;
        const info = adapter.info;
        webGpuAdapterName =
          info?.description ||
          [info?.vendor, info?.architecture].filter(Boolean).join(' ') ||
          'Hardware WebGPU Adapter Ready';
      }
    } catch {
      hasWebGPU = false;
    }
  }

  return {
    isChromium,
    hasWebGPU,
    webGpuAdapterName,
    hasWasm,
    hardwareThreads,
  };
}
