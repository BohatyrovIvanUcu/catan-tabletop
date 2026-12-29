import React from 'react';
import { Maximize2 } from 'lucide-react';
import { translate } from '../i18n/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import { ArtisanPanel, GoldDivider } from './ArtisanPrimitives.tsx';
import { isFullscreenSupported } from './fullscreen.ts';
import { useViewportProfile } from './useMobileLandscape.ts';

interface OrientationGuardProps {
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

export function OrientationGuard({
  isFullscreen = false,
  onToggleFullscreen,
}: OrientationGuardProps): React.JSX.Element | null {
  const { isPhonePortrait } = useViewportProfile();
  const locale = useGameStore((s) => s.locale);

  if (!isPhonePortrait) return null;

  const canEnterFullscreen = Boolean(onToggleFullscreen && isFullscreenSupported() && !isFullscreen);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={translate(locale, 'orientation.rotateTitle')}
      className="bg-forest-tapestry fixed inset-0 z-50 flex items-center justify-center"
      style={{
        paddingTop: 'max(1.25rem, var(--safe-top))',
        paddingRight: 'max(1.25rem, var(--safe-right))',
        paddingBottom: 'max(1.25rem, var(--safe-bottom))',
        paddingLeft: 'max(1.25rem, var(--safe-left))',
      }}
    >
      <ArtisanPanel
        outerClassName="w-full max-w-[20rem]"
        innerClassName="flex flex-col items-center px-6 py-6 text-center"
      >
        <div
          aria-hidden="true"
          className="mb-3 flex h-16 w-16 items-center justify-center rounded-md border-2 border-gold bg-forest text-gold-bright shadow-md"
        >
          <svg
            viewBox="0 0 64 64"
            className="h-10 w-10 motion-safe:animate-pulse"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="20" y="10" width="24" height="44" rx="4" />
            <circle cx="32" cy="47" r="1.5" fill="currentColor" stroke="none" />
            <path d="M50 24c4 4 4 12 0 16" strokeWidth="2.5" />
            <path d="M50 40h6v-6" strokeWidth="2.5" />
          </svg>
        </div>

        <h2 className="font-headline text-headline-lg font-bold leading-tight text-ink">
          {translate(locale, 'orientation.rotateTitle')}
        </h2>
        <GoldDivider className="my-3 w-full" />
        <p className="font-body text-body-md leading-relaxed text-ink-soft">
          {translate(locale, 'orientation.rotateHint')}
        </p>

        {canEnterFullscreen && (
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="artisan-btn-crimson mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm px-4 py-3 font-headline text-title-md font-bold"
          >
            <Maximize2 className="h-5 w-5 shrink-0" />
            <span>{translate(locale, 'controls.fullscreenMobileEnter')}</span>
          </button>
        )}
      </ArtisanPanel>
    </div>
  );
}
