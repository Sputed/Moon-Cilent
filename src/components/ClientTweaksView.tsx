import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FileCode2,
  FileUp,
  Gauge,
  Globe,
  Layers,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  Share2,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import {
  AjarRepoInfo,
  BrowserAjarReadiness,
  ClientTweaksSettings,
  DEFAULT_CLIENT_TWEAKS,
  GraphicsApiOption,
  LightingTechOption,
  MATERIAL_YOU_PRESETS,
  MATERIAL_YOU_QUICK_SWATCHES,
  MaterialYouPreset,
  ParsedTweaksImport,
  TextureQualityOption,
  buildTweaksBackup,
  deriveMaterialYouPalette,
  detectBrowserAjarReadiness,
  encodeTweaksShareCode,
  generateFastFlagsObject,
  isValidHexColor,
  mergeCustomPresets,
  normalizeHex,
  parseTweaksImport,
} from '../utils/clientTweaks';
import { fetchAjarRepoInfo } from '../utils/robloxApi';
import { RobloxGame } from '../types/launcher';

interface ClientTweaksViewProps {
  tweaks: ClientTweaksSettings;
  onUpdateTweaks: (next: ClientTweaksSettings) => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  games: RobloxGame[];
  onNotify?: (message: string) => void;
}

const FPS_OPTIONS: { value: number; label: string; hint: string }[] = [
  { value: 60, label: '60 FPS', hint: 'Standard' },
  { value: 120, label: '120 FPS', hint: 'Smooth' },
  { value: 144, label: '144 FPS', hint: 'High Refresh' },
  { value: 240, label: '240 FPS', hint: 'Esports' },
  { value: 360, label: '360 FPS', hint: 'Ultra' },
  { value: 999, label: 'Unlocked', hint: 'No Cap' },
];

export const ClientTweaksView: React.FC<ClientTweaksViewProps> = ({
  tweaks,
  onUpdateTweaks,
  isDarkMode,
  onToggleDarkMode,
  games,
  onNotify,
}) => {
  const [ajarInfo, setAjarInfo] = useState<AjarRepoInfo | null>(null);
  const [browserReady, setBrowserReady] = useState<BrowserAjarReadiness | null>(null);
  const [copiedFlags, setCopiedFlags] = useState(false);
  const [copiedScope, setCopiedScope] = useState<'all' | 'fps' | 'theme' | null>(null);
  const [copiedUrlKey, setCopiedUrlKey] = useState<string | null>(null);
  const [customHexInput, setCustomHexInput] = useState(tweaks.materialAccentHex);
  const [customFpsInput, setCustomFpsInput] = useState(
    tweaks.fpsCap >= 999 ? '' : String(tweaks.fpsCap)
  );
  const [newPresetName, setNewPresetName] = useState('');
  const [ajarPlaceInput, setAjarPlaceInput] = useState(games[0]?.placeId || '120146302941738');

  // Import modal state
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setCustomHexInput(tweaks.materialAccentHex);
  }, [tweaks.materialAccentHex]);

  useEffect(() => {
    setCustomFpsInput(tweaks.fpsCap >= 999 ? '' : String(tweaks.fpsCap));
  }, [tweaks.fpsCap]);

  useEffect(() => {
    fetchAjarRepoInfo().then((info) => {
      if (info) setAjarInfo(info);
    });
    detectBrowserAjarReadiness().then((ready) => {
      setBrowserReady(ready);
    });
  }, []);

  const fastFlagsJson = useMemo(() => {
    return JSON.stringify(generateFastFlagsObject(tweaks), null, 2);
  }, [tweaks]);

  const activePalette = useMemo(
    () => deriveMaterialYouPalette(tweaks.materialAccentHex),
    [tweaks.materialAccentHex]
  );

  const customPresets = tweaks.customMaterialPresets || [];
  const allPresets = useMemo(
    () => [...MATERIAL_YOU_PRESETS, ...customPresets],
    [customPresets]
  );

  const parsedImportPreview: ParsedTweaksImport | null = useMemo(() => {
    if (!importText.trim()) return null;
    try {
      return parseTweaksImport(importText, tweaks);
    } catch {
      return null;
    }
  }, [importText, tweaks]);

  useEffect(() => {
    if (!importText.trim()) {
      setImportError(null);
      return;
    }
    try {
      parseTweaksImport(importText, tweaks);
      setImportError(null);
    } catch (err: any) {
      setImportError(err.message || 'Could not parse imported content.');
    }
  }, [importText, tweaks]);

  const patch = (partial: Partial<ClientTweaksSettings>) => {
    onUpdateTweaks({ ...tweaks, ...partial });
  };

  const handleApplyCustomFps = (raw: string) => {
    setCustomFpsInput(raw);
    const num = Number(raw.trim());
    if (Number.isFinite(num) && num >= 24 && num <= 998) {
      patch({ fpsCap: Math.round(num) });
    }
  };

  const handleSaveCustomPreset = () => {
    if (!isValidHexColor(tweaks.materialAccentHex)) return;
    const hex = normalizeHex(tweaks.materialAccentHex);
    const duplicate = allPresets.some((p) => p.hex.toLowerCase() === hex);
    if (duplicate) {
      onNotify?.('This seed color is already saved in your Material You presets.');
      return;
    }
    const cleanName = newPresetName.trim() || `Custom ${hex.toUpperCase()}`;
    const nextPreset: MaterialYouPreset = {
      id: `custom-${Date.now()}`,
      name: cleanName.slice(0, 32),
      hex,
      description: 'Saved Material You preset',
    };
    const merged = mergeCustomPresets(customPresets, [nextPreset]);
    patch({
      customMaterialPresets: merged,
      materialAccentName: nextPreset.name,
    });
    setNewPresetName('');
    onNotify?.(`Saved Material You preset "${nextPreset.name}".`);
  };

  const handleRemoveCustomPreset = (id: string) => {
    const next = customPresets.filter((p) => p.id !== id);
    patch({ customMaterialPresets: next });
    onNotify?.('Removed custom Material You preset.');
  };

  const handleCopyFastFlags = async () => {
    try {
      await navigator.clipboard.writeText(fastFlagsJson);
      setCopiedFlags(true);
      onNotify?.('Copied ClientAppSettings.json FastFlags to clipboard.');
      setTimeout(() => setCopiedFlags(false), 2000);
    } catch {
      onNotify?.('Clipboard access blocked.');
    }
  };

  const handleDownloadFastFlags = () => {
    const blob = new Blob([fastFlagsJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ClientAppSettings.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify?.('Downloaded ClientAppSettings.json for Roblox ClientSettings folder.');
  };

  const handleDownloadBackupJson = () => {
    const backup = buildTweaksBackup(tweaks, `Moon Client (${tweaks.materialAccentName})`);
    const json = JSON.stringify(backup, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.download = `moon-client-tweaks-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify?.('Exported full Client Tweaks & Material You backup (.json).');
  };

  const handleCopyShareCode = async (scope: 'all' | 'fps' | 'theme') => {
    const code = encodeTweaksShareCode(tweaks, scope);
    try {
      await navigator.clipboard.writeText(code);
      setCopiedScope(scope);
      const label =
        scope === 'fps'
          ? 'FPS & Graphics share code'
          : scope === 'theme'
            ? 'Material You preset share code'
            : 'full Client Tweaks share code';
      onNotify?.(`Copied ${label} (MOON1) to clipboard!`);
      setTimeout(() => setCopiedScope(null), 2000);
    } catch {
      onNotify?.('Clipboard access blocked. Export a .json backup instead.');
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setImportText(text);
      setIsImportModalOpen(true);
    } catch {
      setImportError('Could not read selected file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleApplyImport = (mode: 'all' | 'fps' | 'theme') => {
    try {
      const parsed = parseTweaksImport(importText, tweaks);
      const chosenPatch =
        mode === 'fps'
          ? parsed.patchFpsOnly
          : mode === 'theme'
            ? parsed.patchThemeOnly
            : parsed.patchAll;

      onUpdateTweaks({ ...tweaks, ...chosenPatch });
      setIsImportModalOpen(false);
      setImportText('');
      setImportError(null);

      const modeLabel =
        mode === 'fps'
          ? 'FPS unlocker & graphics tweaks'
          : mode === 'theme'
            ? 'Material You presets'
            : 'Client Tweaks profile';
      onNotify?.(`Imported ${modeLabel} from ${parsed.sourceLabel}!`);
    } catch (err: any) {
      setImportError(err.message || 'Failed to apply imported settings.');
    }
  };

  const handleCopyBrowserUrl = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedUrlKey(key);
      onNotify?.(`Copied ${value} — paste into your Chromium address bar.`);
      setTimeout(() => setCopiedUrlKey(null), 2000);
    } catch {
      onNotify?.(`Copy ${value} manually into your browser address bar.`);
    }
  };

  const handleResetDefaults = () => {
    onUpdateTweaks(DEFAULT_CLIENT_TWEAKS);
    onNotify?.('Restored default Client Tweaks and Material You theme.');
  };

  const sanitizedAjarPlaceId = /^\d+$/.test(ajarPlaceInput.trim())
    ? ajarPlaceInput.trim()
    : '120146302941738';

  return (
    <div className="space-y-6">
      {/* Hidden file input for .json imports */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleUploadFile}
        className="hidden"
      />

      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5 bg-white dark:bg-[#282a2d] rounded-3xl border border-neutral-200 dark:border-neutral-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]" />
            <h1 className="text-xl font-extrabold text-neutral-900 dark:text-neutral-100 tracking-tight">
              Client Tweaks &amp; Performance
            </h1>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Configure FPS unlocking, 21-level graphics bypass, Material You presets, backups, and Ajar browser play.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={handleDownloadFastFlags}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-[var(--moon-accent)] hover:bg-[var(--moon-accent-hover)] rounded-xl transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export FastFlags</span>
          </button>

          <button
            onClick={handleDownloadBackupJson}
            className="px-3.5 py-2 text-xs font-semibold text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)] bg-[var(--moon-accent-tint)] dark:bg-[var(--moon-accent-soft)] hover:opacity-90 rounded-xl transition-all flex items-center gap-1.5 whitespace-nowrap"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Backup Profile</span>
          </button>

          <button
            onClick={() => setIsImportModalOpen(true)}
            className="px-3.5 py-2 text-xs font-semibold text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-[#303134] hover:bg-neutral-200 dark:hover:bg-[#3c4043] rounded-xl transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import</span>
          </button>

          <button
            onClick={handleResetDefaults}
            className="px-3 py-2 text-xs font-medium text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-[#303134] hover:bg-neutral-200 dark:hover:bg-[#3c4043] rounded-xl transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Primary Grid: FPS Unlocker + Graphics Bypass */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. FPS Unlocker & Frame Pacing */}
        <section className="p-6 bg-white dark:bg-[#282a2d] rounded-3xl border border-neutral-200 dark:border-neutral-800 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Gauge className="w-4 h-4 text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]" />
                <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                  FPS Unlocker &amp; Frame Pacing
                </h2>
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Writes <code className="font-mono">DFIntTaskSchedulerTargetFps</code> into FastFlags for unlocked Roblox frame rates.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => handleCopyShareCode('fps')}
                title="Copy shareable FPS & Performance preset code"
                className="px-2.5 py-1.5 rounded-xl bg-neutral-100 dark:bg-[#303134] hover:bg-neutral-200 dark:hover:bg-[#3c4043] text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 flex items-center gap-1 transition-colors whitespace-nowrap"
              >
                {copiedScope === 'fps' ? (
                  <Check className="w-3 h-3 text-emerald-500" />
                ) : (
                  <Share2 className="w-3 h-3" />
                )}
                <span>{copiedScope === 'fps' ? 'Copied' : 'Share FPS'}</span>
              </button>

              <div className="text-right">
                <div className="text-lg font-extrabold font-mono tabular-nums text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]">
                  {tweaks.fpsCap >= 999 ? '∞' : tweaks.fpsCap}
                </div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Target FPS
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {FPS_OPTIONS.map((opt) => {
              const active = tweaks.fpsCap === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => patch({ fpsCap: opt.value })}
                  className={`py-2.5 px-2 rounded-xl border text-center transition-all ${
                    active
                      ? 'bg-[var(--moon-accent)] text-white border-transparent shadow-xs'
                      : 'bg-neutral-50 dark:bg-[#202124] text-neutral-700 dark:text-neutral-200 border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-[#303134]'
                  }`}
                >
                  <div className="text-xs font-bold font-mono tabular-nums whitespace-nowrap">
                    {opt.label}
                  </div>
                  <div className={`text-[10px] mt-0.5 ${active ? 'text-white/85' : 'text-neutral-400'}`}>
                    {opt.hint}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Custom FPS Input */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-neutral-50 dark:bg-[#202124] border border-neutral-200/80 dark:border-neutral-800">
            <div>
              <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                Custom FPS Unlocker Target
              </div>
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Match exact display refresh rates like 165, 180, 280, or 480 FPS.
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="number"
                min={24}
                max={998}
                placeholder="e.g. 165"
                value={customFpsInput}
                onChange={(e) => handleApplyCustomFps(e.target.value)}
                aria-label="Custom FPS cap"
                className="w-24 h-8 px-2.5 text-xs font-mono bg-white dark:bg-[#282a2d] border border-neutral-200 dark:border-neutral-700 rounded-xl text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-[var(--moon-accent)]"
              />
              <span className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">FPS</span>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-neutral-100 dark:border-neutral-800">
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                  Unlock 240+ FPS Scheduler Ceiling
                </div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Disables the engine 240 FPS scheduler throttle flag cleanly.
                </div>
              </div>
              <input
                type="checkbox"
                checked={tweaks.disableVsync}
                onChange={(e) => patch({ disableVsync: e.target.checked })}
                className="w-4 h-4 accent-[var(--moon-accent)] rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                  Low-Latency Telemetry Strip
                </div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Suppresses non-essential background analytics counters to reduce frame hitching.
                </div>
              </div>
              <input
                type="checkbox"
                checked={tweaks.lowLatencyInput}
                onChange={(e) => patch({ lowLatencyInput: e.target.checked })}
                className="w-4 h-4 accent-[var(--moon-accent)] rounded cursor-pointer"
              />
            </label>
          </div>
        </section>

        {/* 2. Graphics Bypass & Render Pipeline */}
        <section className="p-6 bg-white dark:bg-[#282a2d] rounded-3xl border border-neutral-200 dark:border-neutral-800 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]" />
                <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                  Graphics Quality Bypass &amp; Pipeline
                </h2>
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Unlocks granular 21-step FRM scaling, lighting engine overrides, and shader flags.
              </p>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-neutral-800 dark:text-neutral-200 cursor-pointer shrink-0">
              <span>Bypass Active</span>
              <input
                type="checkbox"
                checked={tweaks.graphicsBypass}
                onChange={(e) => patch({ graphicsBypass: e.target.checked })}
                className="w-4 h-4 accent-[var(--moon-accent)] rounded cursor-pointer"
              />
            </label>
          </div>

          {/* 21-Level Quality Slider */}
          <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-[#202124] border border-neutral-200/80 dark:border-neutral-800 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                FRM Quality Override Level
              </span>
              <span className="font-mono tabular-nums font-bold text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]">
                Level {tweaks.graphicsQualityLevel} / {tweaks.graphicsBypass ? '21' : '10'}
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={tweaks.graphicsBypass ? 21 : 10}
              value={Math.min(tweaks.graphicsQualityLevel, tweaks.graphicsBypass ? 21 : 10)}
              onChange={(e) => patch({ graphicsQualityLevel: Number(e.target.value) })}
              className="w-full accent-[var(--moon-accent)] cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono text-neutral-400">
              <span>Min (Max FPS)</span>
              <span>Balanced (10)</span>
              <span>{tweaks.graphicsBypass ? 'Bypassed (21)' : 'Standard Cap (10)'}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 mb-1.5">
                Graphics API
              </label>
              <select
                value={tweaks.graphicsApi}
                onChange={(e) => patch({ graphicsApi: e.target.value as GraphicsApiOption })}
                className="w-full h-9 px-2.5 text-xs font-semibold bg-neutral-50 dark:bg-[#202124] border border-neutral-200 dark:border-neutral-700 rounded-xl text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-[var(--moon-accent)]"
              >
                <option value="Auto">Auto Detect</option>
                <option value="D3D11">Direct3D 11</option>
                <option value="Vulkan">Vulkan</option>
                <option value="Metal">Metal (macOS)</option>
                <option value="OpenGL">OpenGL</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 mb-1.5">
                Lighting Engine
              </label>
              <select
                value={tweaks.lightingTech}
                onChange={(e) => patch({ lightingTech: e.target.value as LightingTechOption })}
                className="w-full h-9 px-2.5 text-xs font-semibold bg-neutral-50 dark:bg-[#202124] border border-neutral-200 dark:border-neutral-700 rounded-xl text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-[var(--moon-accent)]"
              >
                <option value="Default">Experience Default</option>
                <option value="Voxel">Voxel (Fastest)</option>
                <option value="ShadowMap">ShadowMap</option>
                <option value="Future">Future Is Bright 3</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 mb-1.5">
                Texture Detail
              </label>
              <select
                value={tweaks.textureQuality}
                onChange={(e) => patch({ textureQuality: e.target.value as TextureQualityOption })}
                className="w-full h-9 px-2.5 text-xs font-semibold bg-neutral-50 dark:bg-[#202124] border border-neutral-200 dark:border-neutral-700 rounded-xl text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-[var(--moon-accent)]"
              >
                <option value="Performance">Performance (Low VRAM)</option>
                <option value="Balanced">Balanced</option>
                <option value="High">High Detail</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-neutral-100 dark:border-neutral-800">
            <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-neutral-50 dark:bg-[#202124] border border-neutral-200/70 dark:border-neutral-800 cursor-pointer">
              <span className="text-xs font-medium text-neutral-800 dark:text-neutral-200">
                Disable Post-FX Blur/Bloom
              </span>
              <input
                type="checkbox"
                checked={tweaks.disablePostFx}
                onChange={(e) => patch({ disablePostFx: e.target.checked })}
                className="w-4 h-4 accent-[var(--moon-accent)] rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-neutral-50 dark:bg-[#202124] border border-neutral-200/70 dark:border-neutral-800 cursor-pointer">
              <span className="text-xs font-medium text-neutral-800 dark:text-neutral-200">
                Disable Dynamic Shadows
              </span>
              <input
                type="checkbox"
                checked={tweaks.disableShadows}
                onChange={(e) => patch({ disableShadows: e.target.checked })}
                className="w-4 h-4 accent-[var(--moon-accent)] rounded cursor-pointer"
              />
            </label>
          </div>
        </section>
      </div>

      {/* Material You Dynamic Color Accents + FastFlags Export */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Material You Theme Engine */}
        <section className="lg:col-span-7 p-6 bg-white dark:bg-[#282a2d] rounded-3xl border border-neutral-200 dark:border-neutral-800 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]" />
                <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                  Material You Dynamic Color Accents
                </h2>
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Save custom Monet seed presets, generate tonal swatches across the launcher, and share themes.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopyShareCode('theme')}
                title="Copy shareable Material You preset code"
                className="px-2.5 py-1.5 rounded-xl bg-neutral-100 dark:bg-[#303134] hover:bg-neutral-200 dark:hover:bg-[#3c4043] text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 flex items-center gap-1 transition-colors whitespace-nowrap"
              >
                {copiedScope === 'theme' ? (
                  <Check className="w-3 h-3 text-emerald-500" />
                ) : (
                  <Share2 className="w-3 h-3" />
                )}
                <span>{copiedScope === 'theme' ? 'Copied' : 'Share Theme'}</span>
              </button>

              <button
                onClick={onToggleDarkMode}
                className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#202124] hover:bg-neutral-100 dark:hover:bg-[#303134] text-xs font-semibold text-neutral-700 dark:text-neutral-200 flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                {isDarkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{isDarkMode ? 'Light Surface' : 'Dark Surface'}</span>
              </button>
            </div>
          </div>

          {/* Instant Preset Color Swatches Strip */}
          <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#202124] border border-neutral-200/80 dark:border-neutral-800 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                Instant Color Swatches
              </span>
              <span className="font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
                {tweaks.materialAccentName} · {tweaks.materialAccentHex.toUpperCase()}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {[
                ...MATERIAL_YOU_QUICK_SWATCHES,
                ...customPresets.map((cp) => ({ name: cp.name, hex: cp.hex })),
              ].map((swatch) => {
                const isSelected =
                  tweaks.materialAccentHex.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={`${swatch.name}-${swatch.hex}`}
                    type="button"
                    onClick={() => {
                      patch({
                        materialAccentHex: swatch.hex,
                        materialAccentName: swatch.name,
                      });
                      onNotify?.(`Applied "${swatch.name}" Material You accent.`);
                    }}
                    title={`${swatch.name} (${swatch.hex.toUpperCase()})`}
                    aria-label={`Apply ${swatch.name} color swatch`}
                    aria-pressed={isSelected}
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-white transition-transform hover:scale-110 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--moon-accent)] ${
                      isSelected
                        ? 'ring-2 ring-offset-2 ring-neutral-900 dark:ring-white ring-offset-neutral-50 dark:ring-offset-[#202124] scale-105'
                        : 'border border-black/15 dark:border-white/20'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  >
                    {isSelected && <Check className="w-4 h-4 drop-shadow-xs" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {allPresets.map((preset) => {
              const isSelected = tweaks.materialAccentHex.toLowerCase() === preset.hex.toLowerCase();
              const isCustom = customPresets.some((cp) => cp.id === preset.id);
              return (
                <div
                  key={preset.id}
                  onClick={() =>
                    patch({ materialAccentHex: preset.hex, materialAccentName: preset.name })
                  }
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      patch({ materialAccentHex: preset.hex, materialAccentName: preset.name });
                    }
                  }}
                  className={`group relative p-3 rounded-2xl border text-left transition-all flex items-center gap-3 cursor-pointer ${
                    isSelected
                      ? 'border-[var(--moon-accent)] bg-[var(--moon-accent-tint)] dark:bg-[var(--moon-accent-soft)]'
                      : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#202124] hover:bg-neutral-100 dark:hover:bg-[#303134]'
                  }`}
                >
                  <span
                    className="w-7 h-7 rounded-full shrink-0 border border-white/30 shadow-xs flex items-center justify-center text-white"
                    style={{ backgroundColor: preset.hex }}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-neutral-900 dark:text-neutral-100 truncate">
                      {preset.name}
                    </div>
                    <div className="text-[10px] font-mono text-neutral-500 dark:text-neutral-400">
                      {preset.hex.toUpperCase()}
                    </div>
                  </div>
                  {isCustom && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveCustomPreset(preset.id);
                      }}
                      title="Remove custom preset"
                      aria-label={`Remove ${preset.name}`}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-neutral-400 hover:text-red-500 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 transition-all"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Custom Seed Color Input + Save Custom Preset + Live Tonal Swatch Strip */}
          <div className="space-y-3 pt-3 border-t border-neutral-100 dark:border-neutral-800">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Custom Seed
                </label>
                <input
                  type="color"
                  value={tweaks.materialAccentHex}
                  onChange={(e) =>
                    patch({ materialAccentHex: e.target.value, materialAccentName: 'Custom Monet' })
                  }
                  aria-label="Choose custom Material You accent color"
                  className="w-9 h-9 rounded-xl border border-neutral-300 dark:border-neutral-700 cursor-pointer bg-transparent p-0.5"
                />
                <input
                  type="text"
                  value={customHexInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomHexInput(val);
                    if (/^#[0-9a-fA-F]{6}$/.test(val.trim())) {
                      patch({ materialAccentHex: val.trim().toLowerCase(), materialAccentName: 'Custom Monet' });
                    }
                  }}
                  maxLength={7}
                  className="w-24 h-9 px-2.5 text-xs font-mono bg-neutral-50 dark:bg-[#202124] border border-neutral-200 dark:border-neutral-700 rounded-xl text-neutral-900 dark:text-neutral-100"
                />
              </div>

              {/* Save as Custom Material You Preset */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  placeholder="Preset name..."
                  maxLength={32}
                  className="w-32 sm:w-36 h-9 px-2.5 text-xs bg-neutral-50 dark:bg-[#202124] border border-neutral-200 dark:border-neutral-700 rounded-xl text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-[var(--moon-accent)]"
                />
                <button
                  type="button"
                  onClick={handleSaveCustomPreset}
                  className="h-9 px-3 rounded-xl bg-[var(--moon-accent)] hover:bg-[var(--moon-accent-hover)] text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save Preset</span>
                </button>
              </div>
            </div>

            {/* Derived Material You Tonal Swatches */}
            <div className="flex items-center gap-2 text-[10px] font-mono text-neutral-500 dark:text-neutral-400">
              <span>Generated Tones:</span>
              <span
                title={`Primary ${activePalette.accent}`}
                className="w-5 h-5 rounded-full border border-white/20"
                style={{ backgroundColor: activePalette.accent }}
              />
              <span
                title={`Hover ${activePalette.hover}`}
                className="w-5 h-5 rounded-full border border-white/20"
                style={{ backgroundColor: activePalette.hover }}
              />
              <span
                title={`Dark Contrast ${activePalette.light}`}
                className="w-5 h-5 rounded-full border border-white/20"
                style={{ backgroundColor: activePalette.light }}
              />
              <span
                title={`Light Tonal Container ${activePalette.tint}`}
                className="w-5 h-5 rounded-full border border-neutral-300 dark:border-neutral-700"
                style={{ backgroundColor: activePalette.tint }}
              />
            </div>
          </div>
        </section>

        {/* Generated ClientAppSettings.json Inspector */}
        <section className="lg:col-span-5 p-6 bg-white dark:bg-[#282a2d] rounded-3xl border border-neutral-200 dark:border-neutral-800 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileCode2 className="w-4 h-4 text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]" />
                <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                  ClientAppSettings.json
                </h2>
              </div>

              <button
                onClick={handleCopyFastFlags}
                className="px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-[#303134] hover:bg-neutral-200 dark:hover:bg-[#3c4043] text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 flex items-center gap-1 transition-colors"
              >
                {copiedFlags ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                <span>{copiedFlags ? 'Copied' : 'Copy JSON'}</span>
              </button>
            </div>

            <pre className="p-3.5 rounded-2xl bg-neutral-950 text-emerald-300 font-mono text-[11px] leading-relaxed overflow-x-auto max-h-48 border border-neutral-800">
              {fastFlagsJson}
            </pre>
          </div>

          <div className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
            Place into your Roblox version folder under{' '}
            <code className="font-mono text-neutral-700 dark:text-neutral-200">
              ClientSettings/ClientAppSettings.json
            </code>{' '}
            to apply these FastFlags natively on desktop.
          </div>
        </section>
      </div>

      {/* Backup, Share & Import Hub */}
      <section className="p-6 bg-white dark:bg-[#282a2d] rounded-3xl border border-neutral-200 dark:border-neutral-800 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Share2 className="w-4 h-4 text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]" />
              <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                Backup &amp; Share Custom Profiles
              </h2>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Export your complete setup as a <code className="font-mono">.json</code> backup or <code className="font-mono">MOON1:</code> share code, or import backups and <code className="font-mono">ClientAppSettings.json</code> files.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadBackupJson}
              className="px-3.5 py-2 rounded-xl bg-[var(--moon-accent)] hover:bg-[var(--moon-accent-hover)] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Backup (.json)</span>
            </button>

            <button
              type="button"
              onClick={() => handleCopyShareCode('all')}
              className="px-3.5 py-2 rounded-xl bg-[var(--moon-accent-tint)] dark:bg-[var(--moon-accent-soft)] text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)] text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 transition-all whitespace-nowrap"
            >
              {copiedScope === 'all' ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedScope === 'all' ? 'Share Code Copied' : 'Copy Share Code'}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-[#303134] hover:bg-neutral-200 dark:hover:bg-[#3c4043] text-neutral-800 dark:text-neutral-200 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>Upload .json File</span>
            </button>

            <button
              type="button"
              onClick={() => setIsImportModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-[#303134] hover:bg-neutral-200 dark:hover:bg-[#3c4043] text-neutral-800 dark:text-neutral-200 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Paste Code / JSON</span>
            </button>
          </div>
        </div>
      </section>

      {/* Dedicated Ajar Browser Play Integration (https://github.com/bzzimmy/ajar) */}
      <section className="p-6 bg-white dark:bg-[#282a2d] rounded-3xl border border-neutral-200 dark:border-neutral-800 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-neutral-500 dark:text-neutral-400">
              <Globe className="w-4 h-4 text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]" />
              <span className="text-base font-extrabold text-neutral-900 dark:text-neutral-100">
                Ajar Browser Play
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{ajarInfo?.name || 'bzzimmy/ajar'}</span>
              {ajarInfo?.version && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400">
                    {ajarInfo.version}
                  </span>
                </>
              )}
              {ajarInfo && ajarInfo.stars > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{ajarInfo.stars.toLocaleString()} stars</span>
                </>
              )}
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-300 max-w-2xl">
              {ajarInfo?.description ||
                'Play public Roblox experiences directly in Chromium browsers via Roblox WebAssembly / WebGPU Web Play without installing the standalone desktop client.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={ajarInfo?.zipUrl || 'https://github.com/bzzimmy/ajar/releases/latest'}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-[var(--moon-accent)] hover:bg-[var(--moon-accent-hover)] text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Ajar Extension</span>
              <ExternalLink className="w-3 h-3 opacity-85" />
            </a>

            <a
              href="https://github.com/bzzimmy/ajar"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-[#303134] hover:bg-neutral-200 dark:hover:bg-[#3c4043] text-neutral-800 dark:text-neutral-200 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span>GitHub Repo</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        {/* Live Hardware & Browser Readiness Checks + Direct Game Integration Toggle */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#202124] border border-neutral-200/80 dark:border-neutral-800">
            <div className="text-[11px] text-neutral-500 dark:text-neutral-400">Browser Engine</div>
            <div className="text-xs font-bold text-neutral-900 dark:text-neutral-100 mt-1 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]" />
              <span>{browserReady ? (browserReady.isChromium ? 'Chromium Compatible' : 'Use Chrome / Edge') : 'Checking...'}</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#202124] border border-neutral-200/80 dark:border-neutral-800">
            <div className="text-[11px] text-neutral-500 dark:text-neutral-400">WebGPU Hardware</div>
            <div className="text-xs font-bold text-neutral-900 dark:text-neutral-100 mt-1 truncate flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className="truncate">
                {browserReady ? (browserReady.hasWebGPU ? browserReady.webGpuAdapterName || 'WebGPU Active' : 'Enable chrome://gpu') : 'Checking...'}
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#202124] border border-neutral-200/80 dark:border-neutral-800">
            <div className="text-[11px] text-neutral-500 dark:text-neutral-400">WebAssembly Runtime</div>
            <div className="text-xs font-bold text-neutral-900 dark:text-neutral-100 mt-1 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span>
                {browserReady ? (browserReady.hasWasm ? `Ready (${browserReady.hardwareThreads} threads)` : 'Unavailable') : 'Checking...'}
              </span>
            </div>
          </div>

          <label className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#202124] border border-neutral-200/80 dark:border-neutral-800 flex items-center justify-between gap-2 cursor-pointer">
            <div>
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">Game Page Hook</div>
              <div className="text-xs font-bold text-neutral-900 dark:text-neutral-100 mt-0.5">
                Show Ajar Launch
              </div>
            </div>
            <input
              type="checkbox"
              checked={tweaks.enableAjarIntegration}
              onChange={(e) => patch({ enableAjarIntegration: e.target.checked })}
              className="w-4 h-4 accent-[var(--moon-accent)] rounded cursor-pointer shrink-0"
            />
          </label>
        </div>

        {/* Unpacked Setup Steps & Direct Ajar Roblox.com Launcher */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-neutral-100 dark:border-neutral-800">
          <div className="lg:col-span-7 space-y-2.5">
            <div className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
              Chromium Unpacked Setup &amp; Quick Links
            </div>
            <ol className="text-xs text-neutral-600 dark:text-neutral-300 space-y-1.5 list-decimal list-inside">
              <li>Download and extract the Ajar release archive from GitHub.</li>
              <li>Open Chromium extensions, enable Developer Mode, and click Load Unpacked.</li>
              <li>Verify hardware acceleration is active if Web Play renders slowly.</li>
              <li>Open any Roblox game page below and click the Ajar globe icon to play in-browser.</li>
            </ol>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                onClick={() => handleCopyBrowserUrl('ext', 'chrome://extensions')}
                className="px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-[#303134] hover:bg-neutral-200 dark:hover:bg-[#3c4043] text-xs font-mono text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5 transition-colors"
              >
                {copiedUrlKey === 'ext' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                <span>chrome://extensions</span>
              </button>

              <button
                onClick={() => handleCopyBrowserUrl('gpu', 'chrome://gpu')}
                className="px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-[#303134] hover:bg-neutral-200 dark:hover:bg-[#3c4043] text-xs font-mono text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5 transition-colors"
              >
                {copiedUrlKey === 'gpu' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                <span>chrome://gpu</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 p-4 rounded-2xl bg-neutral-50 dark:bg-[#202124] border border-neutral-200/80 dark:border-neutral-800 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-900 dark:text-neutral-100">
              <Sparkles className="w-3.5 h-3.5 text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]" />
              <span>Open Experience for Ajar Browser Play</span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={ajarPlaceInput}
                onChange={(e) => setAjarPlaceInput(e.target.value)}
                placeholder="Roblox Place ID"
                className="flex-1 h-9 px-3 text-xs font-mono bg-white dark:bg-[#282a2d] border border-neutral-200 dark:border-neutral-700 rounded-xl text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-[var(--moon-accent)]"
              />
              <a
                href={`https://www.roblox.com/games/${encodeURIComponent(sanitizedAjarPlaceId)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3.5 rounded-xl bg-[var(--moon-accent)] hover:bg-[var(--moon-accent-hover)] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <span>Open for Ajar</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {games.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {games.slice(0, 3).map((g) => (
                  <button
                    key={g.placeId}
                    type="button"
                    onClick={() => setAjarPlaceInput(g.placeId)}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#282a2d] hover:bg-neutral-100 dark:hover:bg-[#303134] border border-neutral-200 dark:border-neutral-700 text-[11px] font-medium text-neutral-700 dark:text-neutral-200 truncate max-w-[140px]"
                  >
                    {g.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Import Backup / FastFlags / Share Code Modal */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="relative w-full max-w-lg bg-white dark:bg-[#282a2d] rounded-3xl border border-neutral-200 dark:border-neutral-700 shadow-2xl p-6 space-y-4">
            <button
              type="button"
              onClick={() => setIsImportModalOpen(false)}
              aria-label="Close import modal"
              className="absolute top-4 right-4 p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 rounded-full hover:bg-neutral-100 dark:hover:bg-[#303134]"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1 pr-8">
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]" />
                <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                  Import Client Tweaks or Presets
                </h3>
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Upload a <code className="font-mono">.json</code> backup, paste a <code className="font-mono">MOON1:</code> share code, or paste a <code className="font-mono">ClientAppSettings.json</code> FastFlags file.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-[#303134] hover:bg-neutral-200 dark:hover:bg-[#3c4043] text-xs font-semibold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5 transition-colors"
              >
                <FileUp className="w-3.5 h-3.5" />
                <span>Choose .json File</span>
              </button>

              {importText.trim() && (
                <button
                  type="button"
                  onClick={() => setImportText('')}
                  className="px-3 py-2 rounded-xl text-xs font-medium text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                >
                  Clear
                </button>
              )}
            </div>

            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder='Paste MOON1:... share code or {"format":"moon-client-tweaks", ...} or ClientAppSettings.json here'
              rows={6}
              className="w-full p-3 text-xs font-mono bg-neutral-50 dark:bg-[#202124] border border-neutral-200 dark:border-neutral-700 rounded-2xl text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-[var(--moon-accent)] resize-y"
            />

            {importError && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-600 dark:text-red-400">
                {importError}
              </div>
            )}

            {parsedImportPreview && !importError && (
              <div className="p-3.5 rounded-2xl bg-[var(--moon-accent-tint)] dark:bg-[var(--moon-accent-soft)] border border-[var(--moon-accent)]/30 space-y-1">
                <div className="text-[11px] font-bold text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]">
                  Detected: {parsedImportPreview.sourceLabel}
                </div>
                <div className="text-xs text-neutral-800 dark:text-neutral-200">
                  {parsedImportPreview.summary}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              {parsedImportPreview?.hasFpsAndGraphics && parsedImportPreview?.hasTheme && (
                <>
                  <button
                    type="button"
                    onClick={() => handleApplyImport('fps')}
                    className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-[#303134] hover:bg-neutral-200 dark:hover:bg-[#3c4043] text-xs font-semibold text-neutral-800 dark:text-neutral-200 transition-colors"
                  >
                    FPS &amp; Graphics Only
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyImport('theme')}
                    className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-[#303134] hover:bg-neutral-200 dark:hover:bg-[#3c4043] text-xs font-semibold text-neutral-800 dark:text-neutral-200 transition-colors"
                  >
                    Material You Only
                  </button>
                </>
              )}

              <button
                type="button"
                disabled={!parsedImportPreview || Boolean(importError)}
                onClick={() => handleApplyImport('all')}
                className="px-4 py-2 rounded-xl bg-[var(--moon-accent)] hover:bg-[var(--moon-accent-hover)] disabled:bg-neutral-400 text-white text-xs font-bold transition-colors"
              >
                {parsedImportPreview?.hasFpsAndGraphics && parsedImportPreview?.hasTheme
                  ? 'Apply All'
                  : 'Apply Import'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
