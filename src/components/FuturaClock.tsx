import React, { useState, useEffect } from 'react';
import { Clock } from 'lucide-react';

interface FuturaClockProps {
  variant?: 'compact' | 'hero';
  onOpenBrowser?: () => void;
}

const CLOCK_FORMAT_KEY = 'moon_futura_clock_24h';
const CLOCK_SECONDS_KEY = 'moon_futura_clock_seconds';

export const FuturaClock: React.FC<FuturaClockProps> = ({
  variant = 'compact',
  onOpenBrowser,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [is24Hour, setIs24Hour] = useState<boolean>(() => {
    try {
      return localStorage.getItem(CLOCK_FORMAT_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [showSeconds, setShowSeconds] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(CLOCK_SECONDS_KEY);
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(new Date());
    }, 1000);

    const handleSync = () => {
      try {
        setIs24Hour(localStorage.getItem(CLOCK_FORMAT_KEY) === '1');
        const sec = localStorage.getItem(CLOCK_SECONDS_KEY);
        setShowSeconds(sec === null ? true : sec === '1');
      } catch {
        // Ignore storage errors
      }
    };

    window.addEventListener('moon-clock-sync', handleSync);
    return () => {
      clearInterval(interval);
      window.removeEventListener('moon-clock-sync', handleSync);
    };
  }, []);

  const toggle24Hour = () => {
    const next = !is24Hour;
    setIs24Hour(next);
    try {
      localStorage.setItem(CLOCK_FORMAT_KEY, next ? '1' : '0');
      window.dispatchEvent(new Event('moon-clock-sync'));
    } catch {
      // Ignore storage errors
    }
  };

  const toggleSeconds = () => {
    const next = !showSeconds;
    setShowSeconds(next);
    try {
      localStorage.setItem(CLOCK_SECONDS_KEY, next ? '1' : '0');
      window.dispatchEvent(new Event('moon-clock-sync'));
    } catch {
      // Ignore storage errors
    }
  };

  const hoursRaw = now.getHours();
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  const ampm = hoursRaw >= 12 ? 'PM' : 'AM';
  const displayHour = is24Hour
    ? String(hoursRaw).padStart(2, '0')
    : String(hoursRaw % 12 || 12).padStart(2, '0');

  const dateLine = now.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
  const shortDate = now.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const tzName =
    Intl.DateTimeFormat(undefined, { timeZoneName: 'short' })
      .formatToParts(now)
      .find((p) => p.type === 'timeZoneName')?.value || 'Local';

  if (variant === 'compact') {
    return (
      <button
        type="button"
        onClick={toggle24Hour}
        title={`${dateLine} (${tzName}) — Click to switch between 12-hour and 24-hour Futura clock`}
        className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-neutral-200 dark:border-neutral-700/80 bg-white dark:bg-[#282a2d] hover:bg-neutral-100 dark:hover:bg-[#303134] text-neutral-900 dark:text-neutral-100 transition-colors whitespace-nowrap shrink-0"
      >
        <Clock className="w-3.5 h-3.5 text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)] shrink-0" />
        <span className="font-futura tabular-nums text-xs font-semibold tracking-wide">
          {displayHour}:{minutes}
          {showSeconds ? `:${seconds}` : ''}
          {!is24Hour ? ` ${ampm}` : ''}
        </span>
        <span className="hidden 2xl:inline font-futura text-[11px] text-neutral-500 dark:text-neutral-400">
          · {shortDate}
        </span>
      </button>
    );
  }

  return (
    <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#282a2d] p-6 sm:p-8 flex flex-col items-center text-center space-y-4">
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 font-futura tracking-wide">
        <span>{dateLine}</span>
        <span aria-hidden="true">·</span>
        <span>{tzName}</span>
        <span aria-hidden="true">·</span>
        <span>Futura Geometric Clock</span>
      </div>

      <div className="flex items-baseline justify-center gap-2 font-futura tabular-nums select-none">
        <span className="text-5xl sm:text-6xl md:text-7xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100 leading-none">
          {displayHour}:{minutes}
        </span>
        {showSeconds && (
          <span className="text-2xl sm:text-3xl font-medium text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)] leading-none">
            :{seconds}
          </span>
        )}
        {!is24Hour && (
          <span className="text-lg sm:text-xl font-medium text-neutral-500 dark:text-neutral-400 ml-1">
            {ampm}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
        <div className="inline-flex items-center p-1 rounded-xl bg-neutral-100 dark:bg-[#303134] border border-neutral-200/80 dark:border-neutral-700/80">
          <button
            type="button"
            onClick={() => {
              if (is24Hour) toggle24Hour();
            }}
            className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              !is24Hour
                ? 'bg-white dark:bg-[#202124] text-neutral-900 dark:text-neutral-100 shadow-2xs font-semibold'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
            }`}
          >
            12-Hour
          </button>
          <button
            type="button"
            onClick={() => {
              if (!is24Hour) toggle24Hour();
            }}
            className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              is24Hour
                ? 'bg-white dark:bg-[#202124] text-neutral-900 dark:text-neutral-100 shadow-2xs font-semibold'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
            }`}
          >
            24-Hour
          </button>
        </div>

        <button
          type="button"
          onClick={toggleSeconds}
          className={`px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap ${
            showSeconds
              ? 'bg-[var(--moon-accent-tint)] dark:bg-[var(--moon-accent-soft)] text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)] border-[var(--moon-accent)]/30'
              : 'bg-neutral-50 dark:bg-[#303134] text-neutral-600 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700'
          }`}
        >
          {showSeconds ? 'Hide Seconds' : 'Show Seconds'}
        </button>

        {onOpenBrowser && (
          <button
            type="button"
            onClick={onOpenBrowser}
            className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-[var(--moon-accent)] hover:bg-[var(--moon-accent-hover)] text-white transition-colors whitespace-nowrap"
          >
            Open Browser
          </button>
        )}
      </div>
    </div>
  );
};
