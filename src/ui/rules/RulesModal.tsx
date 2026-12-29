import React, { useEffect, useId, useRef, useState } from 'react';
// Visual rule: all SVG card/diagram artwork surfaced in RulesModal
// (`ResourceCardFace`, `DevCardFace`, `WonderCardFace`, `AwardCardArt`,
// `TerrainHexSvgGroup`) must follow the Cozy Artisan layered vector style:
// multi-stop jewel-toned gradients, radial spotlight glow + dark edge vignette,
// layered silhouettes with sunlit/shaded facets and sparkles, and double ornate
// gilded inner borders with corner pearl rivets and diamond pips — never flat
// shapes on plain fills.
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import {
  BUILDING_COSTS,
  PIECE_LIMITS,
  RESOURCE_TYPES,
  type DevCardType,
  type ResourceBundle,
  type SeafarersScenarioId,
  type TerrainType,
} from '../../engine/types.ts';
import { translate } from '../../i18n/index.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { ArtisanPanel, BrassSegmentedControl, GoldDivider, PairedMarkerBadge } from '../ArtisanPrimitives.tsx';
import {
  DevCardFace,
  DevCardStackFace,
  ResourceCardFace,
  WonderCardFace,
} from '../ResourceCardArt.tsx';
import {
  AwardCardArt,
  DiceProbabilityWidget,
  HarborRateCalculator,
  LongestRoadComparisonDiagram,
  PlacementRulesDiagram,
  SeafarersScenarioMapSvg,
  SetupInteractiveDiagram,
  TerrainHexBadge,
  TurnAndRobberSimulator,
} from './RulesDiagrams.tsx';
import {
  RulesBuildingsShowcase,
  RulesModelViewer,
} from './RulesModelViewer.tsx';
import {
  RULES_CHAPTER_IDS,
  RULES_CONTENT,
  type RulesBuildEntry,
  type RulesChapterId,
} from './rulesContent.ts';
import { useViewportProfile } from '../useMobileLandscape.ts';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
  initialChapter?: RulesChapterId;
}

function CostEquationCards({
  bundle,
  compact = false,
}: {
  bundle: ResourceBundle;
  compact?: boolean;
}): React.JSX.Element {
  const expanded: (typeof RESOURCE_TYPES)[number][] = [];
  for (const res of RESOURCE_TYPES) {
    for (let i = 0; i < bundle[res]; i++) {
      expanded.push(res);
    }
  }
  return (
    <div className={`flex flex-wrap items-center ${compact ? 'gap-1' : 'gap-1.5'}`}>
      {expanded.map((res, idx) => (
        <React.Fragment key={`${res}-${idx}`}>
          {idx > 0 && (
            <span
              aria-hidden="true"
              className={`font-headline font-bold text-ink-soft ${compact ? 'text-[0.72rem]' : 'text-title-md'}`}
            >
              +
            </span>
          )}
          <div
            className={`shrink-0 overflow-hidden rounded-[4px] border border-ink/55 shadow-xs ${
              compact ? 'h-9 w-7' : 'h-12 w-9.5'
            }`}
          >
            <ResourceCardFace resource={res} className="h-full w-full" />
          </div>
        </React.Fragment>
      ))}
    </div>
  );
}

function BuildRecipeCard({
  item,
  stockLabel,
  rightSlot,
}: {
  item: RulesBuildEntry;
  stockLabel: string;
  rightSlot?: React.ReactNode;
}): React.JSX.Element {
  const body = (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gold/35 pb-2">
        <div className="flex items-center gap-2">
          <h4 className="font-headline text-headline-md font-bold text-crimson">
            {item.title}
          </h4>
          <span className="rounded-sm border border-gold bg-forest px-1.5 py-0.5 font-mono text-[0.583rem] font-bold text-gold-bright">
            {item.vpLabel}
          </span>
        </div>
        {item.stockCount !== null && (
          <span className="font-mono text-[0.611rem] font-bold text-ink-soft tabular-nums">
            {stockLabel}: {item.stockCount}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        <span className="font-headline text-headline-md font-bold text-ink-soft">
          =
        </span>
        <CostEquationCards bundle={item.cost} />
      </div>

      <p className="font-body text-body-md text-ink">{item.summary}</p>
      <ul className="list-disc space-y-1 pl-4 font-body text-label-sm text-ink-soft">
        {item.rules.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    </div>
  );

  if (rightSlot) {
    return (
      <div className="grid gap-3 rounded-sm border border-gold/65 bg-vellum p-3.5 shadow-xs sm:grid-cols-[minmax(0,1fr)_11.5rem] sm:items-stretch">
        {body}
        <div className="flex flex-col">{rightSlot}</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5 rounded-sm border border-gold/65 bg-vellum p-3.5 shadow-xs">
      {body}
    </div>
  );
}

function CalloutNote({
  label,
  blockLabel = false,
  children,
}: {
  label: string;
  blockLabel?: boolean;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <div className="rules-callout rounded-r-sm px-3.5 py-2.5 font-body text-body-md text-ink">
      <strong
        className={
          blockLabel
            ? 'mb-1 block font-headline text-[1.14rem] font-bold leading-snug text-crimson'
            : 'mr-1.5 font-headline text-[0.95rem] font-bold text-crimson'
        }
      >
        {label}
      </strong>
      {children}
    </div>
  );
}

export function RulesModal({
  open,
  onClose,
  initialChapter = 'overview',
}: RulesModalProps): React.JSX.Element {
  const locale = useGameStore((s) => s.locale);
  const content = RULES_CONTENT[locale];
  const titleId = useId();

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const scrollPaneRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [chapter, setChapter] = useState<RulesChapterId>(initialChapter);
  const [seafarersSub, setSeafarersSub] = useState<'overview' | SeafarersScenarioId>('overview');
  const [seafarersMapPlayers, setSeafarersMapPlayers] = useState<3 | 4 | 6>(4);
  const [selectedTerrain, setSelectedTerrain] = useState<TerrainType>('lumber');
  const [selectedDevCard, setSelectedDevCard] = useState<DevCardType>('knight');
  const { isPhoneLandscape } = useViewportProfile();

  useEffect(() => {
    if (open) {
      setChapter(initialChapter);
      setSeafarersSub('overview');
    }
  }, [open, initialChapter]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      onClose();
    };
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e) && dialog.open) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const selectChapter = (next: RulesChapterId, focusTab = false) => {
    setChapter(next);
    if (next === 'seafarers') {
      setSeafarersSub('overview');
    }
    if (scrollPaneRef.current) {
      scrollPaneRef.current.scrollTop = 0;
    }
    const btn = tabRefs.current[next];
    if (btn) {
      btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (focusTab) btn.focus();
    }
  };

  const selectSeafarersSub = (next: 'overview' | SeafarersScenarioId) => {
    setChapter('seafarers');
    setSeafarersSub(next);
    if (scrollPaneRef.current) {
      scrollPaneRef.current.scrollTop = 0;
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = RULES_CHAPTER_IDS.indexOf(chapter);
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (idx + 1) % RULES_CHAPTER_IDS.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = (idx - 1 + RULES_CHAPTER_IDS.length) % RULES_CHAPTER_IDS.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = RULES_CHAPTER_IDS.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      selectChapter(RULES_CHAPTER_IDS[nextIdx], true);
    }
  };

  const chapterIdx = RULES_CHAPTER_IDS.indexOf(chapter);
  const activeChapterMeta = content.chapters[chapterIdx];
  const seafarersScenarios = content.seafarers.scenarios;
  const seafarersSubOrder: ReadonlyArray<'overview' | SeafarersScenarioId> = [
    'overview',
    ...seafarersScenarios.map((s) => s.id),
  ];
  const seafarersSubIdx = seafarersSubOrder.indexOf(seafarersSub);
  const activeScenarioEntry =
    chapter === 'seafarers' && seafarersSub !== 'overview'
      ? seafarersScenarios.find((s) => s.id === seafarersSub) ?? null
      : null;

  const canGoPrev =
    chapter === 'seafarers' ? true : chapterIdx > 0;
  const canGoNext =
    chapter === 'seafarers'
      ? seafarersSubIdx < seafarersSubOrder.length - 1
      : chapterIdx < RULES_CHAPTER_IDS.length - 1;

  const handlePrev = () => {
    if (chapter === 'seafarers') {
      if (seafarersSubIdx > 0) {
        selectSeafarersSub(seafarersSubOrder[seafarersSubIdx - 1]);
      } else {
        selectChapter(RULES_CHAPTER_IDS[chapterIdx - 1]);
      }
      return;
    }
    if (chapterIdx > 0) selectChapter(RULES_CHAPTER_IDS[chapterIdx - 1]);
  };

  const handleNext = () => {
    if (chapter === 'seafarers') {
      if (seafarersSubIdx < seafarersSubOrder.length - 1) {
        selectSeafarersSub(seafarersSubOrder[seafarersSubIdx + 1]);
      }
      return;
    }
    if (chapterIdx < RULES_CHAPTER_IDS.length - 1) selectChapter(RULES_CHAPTER_IDS[chapterIdx + 1]);
  };
  const activeTerrain =
    content.resources.terrains.find((t) => t.terrain === selectedTerrain) ??
    content.resources.terrains[0];
  const activeDevCard =
    content.devCards.cards.find((c) => c.type === selectedDevCard) ??
    content.devCards.cards[0];

  const closeLabel = translate(locale, 'action.close');

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="artisan-rules-dialog"
      style={
        isPhoneLandscape
          ? {
              paddingTop: 'max(0.25rem, var(--safe-top))',
              paddingRight: 'max(0.25rem, var(--safe-right))',
              paddingBottom: 'max(0.25rem, var(--safe-bottom))',
              paddingLeft: 'max(0.25rem, var(--safe-left))',
            }
          : undefined
      }
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <ArtisanPanel
        outerClassName="animate-soft-in w-[min(96vw,72rem)] max-h-[92vh] flex flex-col"
        innerClassName="flex max-h-[calc(92vh-0.75rem)] flex-col overflow-hidden"
      >
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* Slim Left Navigation Rail */}
          <nav
            aria-label={content.title}
            className="bg-forest-tapestry shrink-0 border-b border-gold/60 md:w-[12.25rem] md:border-b-0 md:border-r-2 md:border-gold md:flex md:flex-col"
          >
            <div className="flex items-center gap-2 border-b border-gold/45 px-3 py-2.5 pr-12 text-vellum md:px-3 md:py-3 md:pr-3">
              <span className="flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-sm border border-gold bg-crimson text-vellum shadow-xs">
                <BookOpen className="h-3.5 w-3.5" />
              </span>
              <h1
                id={titleId}
                className="font-headline text-[1.05rem] font-bold leading-tight text-gold-bright"
              >
                {content.title}
              </h1>
            </div>

            <div
              role="tablist"
              aria-orientation="horizontal"
              onKeyDown={handleTabKeyDown}
              className="artisan-scroll flex flex-row overflow-x-auto md:flex-col md:overflow-x-visible md:overflow-y-auto"
            >
              {content.chapters.map((ch, idx) => {
                const selected = ch.id === chapter;
                return (
                  <React.Fragment key={ch.id}>
                    <button
                      ref={(el) => {
                        tabRefs.current[ch.id] = el;
                      }}
                      type="button"
                      role="tab"
                      id={`rules-tab-${ch.id}`}
                      aria-selected={selected}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => selectChapter(ch.id)}
                      className={`rules-tab flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap px-2.5 py-2 text-left transition-colors md:whitespace-normal md:px-3 md:py-2.5 ${
                        selected
                          ? 'bg-gold/22 text-gold-bright'
                          : 'text-vellum-deep/85 hover:bg-vellum/8 hover:text-vellum'
                      }`}
                    >
                      <span
                        className={`flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-sm border font-mono text-[0.611rem] font-bold tabular-nums ${
                          selected
                            ? 'border-gold-bright bg-gold text-gold-ink'
                            : 'border-gold/45 bg-forest text-vellum-deep'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="font-headline text-[0.82rem] font-bold leading-tight">
                        {ch.shortTitle}
                      </span>
                    </button>

                    {ch.id === 'seafarers' && selected && (
                      <div className="hidden border-l border-gold/40 ml-5 my-1 pl-2 md:flex md:flex-col md:gap-0.5">
                        <button
                          type="button"
                          onClick={() => selectSeafarersSub('overview')}
                          className={`cursor-pointer rounded-sm px-2 py-1 text-left font-body text-[0.667rem] font-bold leading-snug transition-colors ${
                            seafarersSub === 'overview'
                              ? 'bg-gold/25 text-gold-bright'
                              : 'text-vellum-deep/80 hover:bg-vellum/10 hover:text-vellum'
                          }`}
                        >
                          {content.seafarers.overviewSubLabel}
                        </button>
                        {seafarersScenarios.map((sc) => (
                          <button
                            key={sc.id}
                            type="button"
                            onClick={() => selectSeafarersSub(sc.id)}
                            className={`cursor-pointer rounded-sm px-2 py-1 text-left font-body text-[0.64rem] font-bold leading-snug transition-colors ${
                              seafarersSub === sc.id
                                ? 'bg-gold/25 text-gold-bright'
                                : 'text-vellum-deep/80 hover:bg-vellum/10 hover:text-vellum'
                            }`}
                          >
                            {sc.shortName}
                          </button>
                        ))}
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            {/* Mobile horizontal sub-navigation strip for Seafarers scenarios */}
            {chapter === 'seafarers' && (
              <div className="artisan-scroll flex gap-1 overflow-x-auto border-t border-gold/40 px-2 py-1.5 md:hidden">
                <button
                  type="button"
                  onClick={() => selectSeafarersSub('overview')}
                  className={`shrink-0 cursor-pointer rounded-sm border px-2 py-1 font-body text-[0.611rem] font-bold ${
                    seafarersSub === 'overview'
                      ? 'border-gold-bright bg-gold text-gold-ink'
                      : 'border-gold/40 bg-forest text-vellum-deep'
                  }`}
                >
                  {content.seafarers.overviewSubLabel}
                </button>
                {seafarersScenarios.map((sc) => (
                  <button
                    key={`mob-${sc.id}`}
                    type="button"
                    onClick={() => selectSeafarersSub(sc.id)}
                    className={`shrink-0 cursor-pointer rounded-sm border px-2 py-1 font-body text-[0.611rem] font-bold ${
                      seafarersSub === sc.id
                        ? 'border-gold-bright bg-gold text-gold-ink'
                        : 'border-gold/40 bg-forest text-vellum-deep'
                    }`}
                  >
                    {sc.shortName}
                  </button>
                ))}
              </div>
            )}
          </nav>

          {/* Right Parchment Container with Floating Close & Pagination */}
          <div className="relative flex min-h-0 flex-1 flex-col">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label={closeLabel}
              className="artisan-btn-vellum absolute right-3 top-3 z-20 flex h-8.5 w-8.5 cursor-pointer items-center justify-center rounded-sm text-ink shadow-md"
            >
              <X className="h-4 w-4" />
            </button>

            <div
              ref={scrollPaneRef}
              className="artisan-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-16 pt-4 sm:px-6 sm:pt-4.5"
            >
              <div
                role="tabpanel"
                aria-labelledby={`rules-tab-${chapter}`}
                tabIndex={0}
                className="space-y-4 outline-none"
              >
                <div className="pr-12">
                  <h2 className="font-headline text-[1.45rem] font-bold leading-tight text-crimson">
                    {activeChapterMeta.title}
                  </h2>
                  <p className="mt-0.5 font-body text-body-md text-ink-soft">
                    {activeChapterMeta.subtitle}
                  </p>
                  <GoldDivider className="mt-2.5" />
                </div>

                {/* Chapter 1: Overview & Setup */}
                {chapter === 'overview' && open && (
                  <div className="animate-soft-in space-y-4">
                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="rounded-sm border border-gold/60 bg-vellum px-4 py-3 shadow-xs">
                        <h3 className="font-headline text-headline-md font-bold text-ink">
                          {content.overview.welcomeTitle}
                        </h3>
                        <p className="mt-1.5 font-body text-body-md text-ink-soft">
                          {content.overview.welcomeBody}
                        </p>
                      </div>
                      <div className="rules-phase-box rounded-sm px-4 py-3 shadow-xs">
                        <h3 className="flex items-center gap-2 font-headline text-headline-md font-bold text-forest">
                          <Trophy className="h-4.5 w-4.5 text-gold" />
                          {content.overview.goalTitle}
                        </h3>
                        <p className="mt-1.5 font-body text-body-md text-ink">
                          {content.overview.goalBody}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                      {content.overview.stats.map((st) => (
                        <div
                          key={st.label}
                          className="rounded-sm border border-gold/60 bg-forest px-3 py-2.5 text-center text-vellum shadow-xs"
                        >
                          <div className="font-mono text-[1.15rem] font-bold text-gold-bright tabular-nums">
                            {st.value}
                          </div>
                          <div className="mt-0.5 font-body text-[0.611rem] text-vellum-deep/85">
                            {st.label}
                          </div>
                        </div>
                      ))}
                    </div>

                    <SetupInteractiveDiagram content={content.overview} locale={locale} />

                    <div>
                      <h3 className="mb-2 font-headline text-headline-md font-bold text-ink">
                        {content.overview.mapsTitle}
                      </h3>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-sm border border-gold/55 bg-vellum px-3.5 py-3">
                          <div className="font-headline text-title-md font-bold text-crimson">
                            {content.overview.classicTitle}
                          </div>
                          <p className="mt-1 font-body text-body-md text-ink-soft">
                            {content.overview.classicBody}
                          </p>
                        </div>
                        <div className="rounded-sm border border-gold/55 bg-vellum px-3.5 py-3">
                          <div className="font-headline text-title-md font-bold text-forest">
                            {content.overview.randomTitle}
                          </div>
                          <p className="mt-1 font-body text-body-md text-ink-soft">
                            {content.overview.randomBody}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Chapter 2: Resources, Terrain & Dice Odds */}
                {chapter === 'resources' && open && (
                  <div className="animate-soft-in space-y-4">
                    <p className="font-body text-body-md text-ink">{content.resources.intro}</p>

                    <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1fr)_16.5rem]">
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                        {content.resources.terrains.map((item) => {
                          const active = item.terrain === selectedTerrain;
                          return (
                            <button
                              key={item.terrain}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setSelectedTerrain(item.terrain)}
                              className={`flex cursor-pointer flex-col overflow-hidden rounded-sm border-2 text-left transition-all ${
                                active
                                  ? 'bevel-vellum border-crimson bg-vellum ring-2 ring-gold/60'
                                  : 'border-gold/55 bg-vellum-deep/65 hover:border-gold hover:bg-vellum'
                              }`}
                            >
                              <div className="flex h-28 w-full items-center justify-center border-b border-gold/45 bg-gradient-to-b from-[#F5E9CE] to-[#E5D2AE] px-2">
                                {item.terrain !== 'desert' &&
                                item.terrain !== 'gold' &&
                                item.terrain !== 'sea' &&
                                item.terrain !== 'fog' ? (
                                  <div className="flex items-center justify-center">
                                    <TerrainHexBadge
                                      terrain={item.terrain}
                                      className="h-22 w-22 shrink-0 drop-shadow-sm"
                                    />
                                    <div className="-ml-3.5 h-[4.65rem] w-[3.65rem] shrink-0 overflow-hidden rounded-[5px] border-2 border-vellum shadow-md ring-1 ring-ink/30">
                                      <ResourceCardFace resource={item.terrain} className="h-full w-full" />
                                    </div>
                                  </div>
                                ) : (
                                  <TerrainHexBadge
                                    terrain="desert"
                                    className="h-22 w-22 drop-shadow-sm"
                                  />
                                )}
                              </div>
                              <div className="flex flex-1 flex-col p-2">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-headline text-title-md font-bold text-ink">
                                    {item.name}
                                  </span>
                                  <span className="rounded-sm border border-gold/50 bg-forest px-1.5 py-0.5 font-mono text-[0.556rem] font-bold text-gold-bright tabular-nums">
                                    ×{item.tileCount}
                                  </span>
                                </div>
                                <div className="font-body text-[0.611rem] font-bold text-crimson">
                                  → {item.resourceName ?? content.resources.noResourceBadge}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-col gap-2 rounded-sm border border-gold/65 bg-vellum p-3 shadow-xs">
                        <RulesModelViewer
                          modelId={activeTerrain.modelId}
                          className={`w-full ${isPhoneLandscape ? 'h-32' : 'h-48'}`}
                          label={activeTerrain.name}
                        />
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-headline text-headline-md font-bold text-ink">
                            {activeTerrain.name}
                          </h3>
                          {activeTerrain.resourceName && (
                            <span className="rounded-sm border border-gold/60 bg-gold/20 px-2 py-0.5 font-body text-[0.611rem] font-bold text-ink">
                              {activeTerrain.resourceName}
                            </span>
                          )}
                        </div>
                        <p className="font-body text-label-sm text-ink-soft">
                          {activeTerrain.description}
                        </p>
                        <div className="mt-auto flex flex-wrap gap-1.5 border-t border-gold/35 pt-2 font-mono text-[0.583rem] font-bold tabular-nums">
                          <span className="rounded-sm border border-gold/45 bg-vellum-deep px-2 py-0.5 text-ink">
                            {content.resources.tileLabel}: {activeTerrain.tileCount}
                          </span>
                          <span className="rounded-sm border border-gold/45 bg-vellum-deep px-2 py-0.5 text-ink">
                            {content.resources.bankLabel}: {activeTerrain.bankCount}
                          </span>
                        </div>
                      </div>
                    </div>

                    <DiceProbabilityWidget content={content.resources} />
                  </div>
                )}

                {/* Chapter 3: Turn Flow & Robber */}
                {chapter === 'turn' && open && (
                  <div className="animate-soft-in space-y-4">
                    <p className="font-body text-body-md text-ink">{content.turn.intro}</p>

                    <div className="rules-phase-box rounded-sm p-4 shadow-xs">
                      <h3 className="font-headline text-headline-md font-bold text-forest">
                        {content.turn.overviewTitle}
                      </h3>
                      <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                        <div className="rounded-sm border border-res-sheep/45 bg-vellum/80 p-3">
                          <div className="font-headline text-title-md font-bold text-forest">
                            {content.turn.phase1Title}
                          </div>
                          <p className="mt-1 font-body text-body-md text-ink-soft">
                            {content.turn.phase1Body}
                          </p>
                        </div>
                        <div className="rounded-sm border border-res-sheep/45 bg-vellum/80 p-3">
                          <div className="font-headline text-title-md font-bold text-forest">
                            {content.turn.phase2Title}
                          </div>
                          <p className="mt-1 font-body text-body-md text-ink-soft">
                            {content.turn.phase2Body}
                          </p>
                        </div>
                      </div>
                    </div>

                    <CalloutNote label={content.noteLabel}>
                      {content.turn.knightNote}
                    </CalloutNote>

                    <TurnAndRobberSimulator content={content.turn} locale={locale} />

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-sm border border-gold/60 bg-vellum p-3.5">
                        <h3 className="font-headline text-title-md font-bold text-crimson">
                          {content.turn.robberTitle}
                        </h3>
                        <ul className="mt-2 list-disc space-y-1.5 pl-4 font-body text-body-md text-ink-soft">
                          {content.turn.robberPoints.map((pt) => (
                            <li key={pt}>{pt}</li>
                          ))}
                        </ul>
                      </div>
                      <CalloutNote label={content.turn.shortageTitle} blockLabel>
                        <span className="text-ink-soft">
                          {content.turn.shortageBody}
                        </span>
                      </CalloutNote>
                    </div>
                  </div>
                )}

                {/* Chapter 4: Trade & Harbors */}
                {chapter === 'trade' && open && (
                  <div className="animate-soft-in space-y-4">
                    <p className="font-body text-body-md text-ink">{content.trade.intro}</p>

                    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_15rem]">
                      <div className="space-y-3">
                        <div className="rounded-sm border border-gold/60 bg-vellum p-3.5">
                          <h3 className="font-headline text-title-md font-bold text-crimson">
                            {content.trade.domesticTitle}
                          </h3>
                          <p className="mt-1 font-body text-body-md text-ink-soft">
                            {content.trade.domesticBody}
                          </p>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="rounded-sm border border-gold/60 bg-vellum p-3.5">
                            <div className="flex flex-nowrap items-center justify-between gap-1.5">
                              <h3 className="min-w-0 font-headline text-title-md font-bold leading-tight text-ink">
                                {content.trade.bankTitle}
                              </h3>
                              <span className="shrink-0 whitespace-nowrap rounded-sm border border-gold bg-forest px-1.5 py-0.5 font-mono text-[0.611rem] font-bold text-gold-bright tabular-nums">
                                {content.trade.bankRatio}
                              </span>
                            </div>
                            <p className="mt-1.5 font-body text-body-md text-ink-soft">
                              {content.trade.bankBody}
                            </p>
                          </div>
                          <div className="rounded-sm border border-gold/60 bg-vellum p-3.5">
                            <div className="flex flex-nowrap items-center justify-between gap-1.5">
                              <h3 className="min-w-0 font-headline text-title-md font-bold leading-tight text-ink">
                                {content.trade.harborTitle}
                              </h3>
                              <span className="shrink-0 whitespace-nowrap rounded-sm border border-gold bg-forest px-1.5 py-0.5 font-mono text-[0.611rem] font-bold text-gold-bright tabular-nums">
                                {content.trade.harborRatios}
                              </span>
                            </div>
                            <p className="mt-1.5 font-body text-body-md text-ink-soft">
                              {content.trade.harborBody}
                            </p>
                          </div>
                        </div>
                      </div>

                      <RulesModelViewer
                        modelId="harbor_pier"
                        className="h-full min-h-[14rem] w-full"
                        label={content.trade.harborTitle}
                      />
                    </div>

                    <HarborRateCalculator content={content.trade} locale={locale} />

                    <CalloutNote label={content.noteLabel}>
                      {content.trade.harborNote}
                    </CalloutNote>
                  </div>
                )}

                {/* Chapter 5: Building (Static 3-model showcase + static distance diagram) */}
                {chapter === 'building' && open && (
                  <div className="animate-soft-in space-y-4">
                    <p className="font-body text-body-md text-ink">{content.building.intro}</p>

                    <RulesBuildingsShowcase
                      labels={[
                        `${translate(locale, 'piece.road')} · ${PIECE_LIMITS.road} ${content.building.stockUnit}`,
                        `${translate(locale, 'piece.settlement')} · ${PIECE_LIMITS.settlement} ${content.building.stockUnit}`,
                        `${translate(locale, 'piece.city')} · ${PIECE_LIMITS.city} ${content.building.stockUnit}`,
                      ]}
                    />

                    <h3 className="font-headline text-headline-md font-bold text-ink">
                      {content.building.costsTitle}
                    </h3>
                    <div className="grid gap-3 md:grid-cols-2">
                      {content.building.items.map((item) => (
                        <BuildRecipeCard
                          key={item.id}
                          item={item}
                          stockLabel={content.building.stockLabel}
                        />
                      ))}
                    </div>

                    <PlacementRulesDiagram content={content.building} />

                    <CalloutNote label={content.noteLabel}>
                      {content.building.roadConnectNote}
                    </CalloutNote>
                  </div>
                )}

                {/* Chapter 6: Development Cards (real in-game DevCardFace art!) */}
                {chapter === 'devCards' && open && (
                  <div className="animate-soft-in space-y-4">
                    <div className="grid gap-4 rounded-sm border border-gold/65 bg-vellum px-4 py-3.5 shadow-xs md:grid-cols-2 md:items-center">
                      <p className="font-body text-body-md leading-relaxed text-ink">
                        {content.devCards.intro}
                      </p>
                      <div className="flex flex-col items-center justify-center md:border-l md:border-gold/40 md:pl-4">
                        <div className="mb-2 font-body text-label-sm font-bold text-crimson">
                          {content.devCards.costTitle}
                        </div>
                        <div className="flex items-center justify-center gap-1.5 sm:gap-2">
                          {(() => {
                            const expanded: (typeof RESOURCE_TYPES)[number][] = [];
                            for (const res of RESOURCE_TYPES) {
                              for (let i = 0; i < BUILDING_COSTS.dev_card[res]; i++) {
                                expanded.push(res);
                              }
                            }
                            return expanded.map((res, idx) => (
                              <React.Fragment key={`${res}-${idx}`}>
                                {idx > 0 && (
                                  <span
                                    aria-hidden="true"
                                    className="font-headline text-title-md font-bold text-ink-soft"
                                  >
                                    +
                                  </span>
                                )}
                                <div className="h-16 w-[3.1rem] shrink-0 overflow-hidden rounded-[5px] border border-ink/55 shadow-sm">
                                  <ResourceCardFace resource={res} className="h-full w-full" />
                                </div>
                              </React.Fragment>
                            ));
                          })()}
                          <span
                            aria-hidden="true"
                            className="font-headline text-[1.35rem] font-bold text-crimson"
                          >
                            =
                          </span>
                          <div className="h-[4.6rem] w-[3.6rem] shrink-0 overflow-hidden rounded-md border-2 border-gold shadow-md">
                            <DevCardStackFace className="h-full w-full" />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
                      {content.devCards.cards.map((card) => {
                        const active = card.type === selectedDevCard;
                        return (
                          <button
                            key={card.type}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setSelectedDevCard(card.type)}
                            className={`flex cursor-pointer flex-col overflow-hidden rounded-xl border-2 text-left transition-colors ${
                              active
                                ? 'border-crimson bg-vellum shadow-md ring-2 ring-gold'
                                : 'border-gold/60 bg-vellum-deep/75 hover:border-gold hover:bg-vellum hover:shadow-sm'
                            }`}
                          >
                            <div className="relative aspect-[100/128] w-full overflow-hidden">
                              <DevCardFace type={card.type} className="h-full w-full" />
                              <span className="absolute right-1.5 top-1.5 rounded-full border border-gold bg-forest px-2 py-0.5 font-mono text-[0.611rem] font-bold text-gold-bright tabular-nums shadow-sm">
                                {card.count}×
                              </span>
                            </div>
                            <div className="p-2 text-center">
                              <div className="font-headline text-title-md font-bold leading-tight text-ink">
                                {card.name}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid gap-4 rounded-sm border-2 border-gold bg-vellum p-4 shadow-sm sm:grid-cols-[9.5rem_minmax(0,1fr)] sm:items-center">
                      <div className="mx-auto aspect-[100/128] w-32 overflow-hidden rounded-xl border-2 border-gold shadow-md sm:w-full">
                        <DevCardFace type={activeDevCard.type} className="h-full w-full" />
                      </div>
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-headline text-[1.3rem] font-bold text-crimson">
                            {activeDevCard.name}
                          </h3>
                          <span className="rounded-sm border border-gold bg-forest px-2 py-0.5 font-mono text-label-sm font-bold text-gold-bright tabular-nums">
                            {content.devCards.deckCountLabel}: {activeDevCard.count} / 25
                          </span>
                        </div>

                        <div>
                          <span
                            className={`inline-flex items-center rounded-sm border px-2.5 py-1 font-body text-label-sm font-bold ${
                              activeDevCard.timingTone === 'anyTime'
                                ? 'border-res-sheep bg-res-sheep/18 text-forest'
                                : activeDevCard.timingTone === 'passive'
                                  ? 'border-gold bg-gold/25 text-gold-ink'
                                  : 'border-gold/70 bg-vellum-deep text-ink'
                            }`}
                          >
                            {activeDevCard.timingBadge}
                          </span>
                        </div>

                        <p className="font-body text-body-md text-ink">{activeDevCard.effect}</p>

                        <div className="rounded-sm border border-gold/45 bg-vellum-deep/75 px-3 py-2 font-body text-label-sm text-ink-soft">
                          <Sparkles className="mr-1.5 inline h-3.5 w-3.5 text-gold" />
                          {activeDevCard.tip}
                        </div>
                      </div>
                    </div>

                    <CalloutNote label={content.devCards.timingTitle} blockLabel>
                      <span>{content.devCards.timingNote}</span>{' '}
                      <span className="font-bold">{content.devCards.onePerTurnNote}</span>
                    </CalloutNote>
                  </div>
                )}

                {/* Chapter 7: Special Awards (vector SVG) & Scoring Summary */}
                {chapter === 'victory' && open && (
                  <div className="animate-soft-in space-y-4">
                    <p className="font-body text-body-md text-ink">{content.victory.intro}</p>

                    <h3 className="font-headline text-headline-md font-bold text-ink">
                      {content.victory.awardsTitle}
                    </h3>
                    <div className="grid gap-3.5 md:grid-cols-2">
                      {content.victory.awards.map((award) => (
                        <div
                          key={award.id}
                          className="flex flex-col gap-3 rounded-sm border-2 border-gold bg-vellum p-3.5 shadow-sm sm:flex-row sm:items-center"
                        >
                          <div className="mx-auto aspect-square w-28 shrink-0 overflow-hidden rounded-md border-2 border-gold shadow-xs sm:mx-0">
                            <AwardCardArt id={award.id} className="h-full w-full" />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="font-headline text-headline-md font-bold text-crimson">
                                {award.title}
                              </h4>
                              <span className="rounded-sm border border-gold bg-forest px-2 py-0.5 font-mono text-label-sm font-bold text-gold-bright">
                                {award.vpBadge}
                              </span>
                            </div>
                            <div className="font-body text-label-sm font-bold text-forest">
                              {award.requirement}
                            </div>
                            <p className="font-body text-body-md text-ink-soft">
                              {award.description}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>

                    <LongestRoadComparisonDiagram content={content.victory} />

                    <div>
                      <h3 className="mb-2 font-headline text-headline-md font-bold text-ink">
                        {content.victory.scoringTitle}
                      </h3>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                        {content.victory.scoringItems.map((item) => (
                          <div
                            key={item.label}
                            className="rounded-sm border border-gold/60 bg-forest px-2.5 py-2.5 text-center text-vellum shadow-xs"
                          >
                            <div className="font-mono text-[1.05rem] font-bold text-gold-bright tabular-nums">
                              {item.value}
                            </div>
                            <div className="mt-0.5 font-body text-[0.611rem] text-vellum-deep/90">
                              {item.label}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <CalloutNote label={content.noteLabel}>
                      {content.victory.endGameNote}
                    </CalloutNote>
                  </div>
                )}

                {chapter === 'expansion56' && (
                  <div className="space-y-5">
                    <p className="font-body text-body-md leading-relaxed text-ink">
                      {content.expansion56.intro}
                    </p>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                      {content.expansion56.stats.map((stat) => (
                        <div
                          key={stat.label}
                          className="rounded-sm border border-gold/60 bg-forest px-2.5 py-2.5 text-center text-vellum shadow-xs"
                        >
                          <div className="font-mono text-[1.1rem] font-bold text-gold-bright tabular-nums">
                            {stat.value}
                          </div>
                          <div className="mt-0.5 font-body text-[0.611rem] text-vellum-deep/90">
                            {stat.label}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-sm border border-gold/60 bg-vellum-deep/65 px-4 py-3">
                      <h3 className="font-headline text-headline-md font-bold text-ink">
                        {content.expansion56.componentsTitle}
                      </h3>
                      <p className="mt-1.5 font-body text-body-md leading-relaxed text-ink">
                        {content.expansion56.componentsNote}
                      </p>
                    </div>

                    <CalloutNote label={content.noteLabel}>
                      {content.expansion56.robberNote}
                    </CalloutNote>

                    <div className="rounded-sm border border-gold/60 bg-vellum-deep/65 px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <PairedMarkerBadge marker={1} active size="md" />
                        <PairedMarkerBadge marker={2} size="md" />
                        <h3 className="font-headline text-headline-md font-bold text-ink">
                          {content.expansion56.seatingTitle}
                        </h3>
                      </div>
                      <p className="mt-1.5 font-body text-body-md leading-relaxed text-ink">
                        {content.expansion56.seatingBody}
                      </p>
                    </div>

                    <div>
                      <h3 className="mb-2 font-headline text-headline-md font-bold text-ink">
                        {content.expansion56.actionsTitle}
                      </h3>
                      <div className="grid gap-3 md:grid-cols-2">
                        <div className="rounded-sm border-2 border-gold bg-vellum-deep/75 p-3.5">
                          <div className="mb-2 flex items-center gap-2">
                            <PairedMarkerBadge marker={1} active size="md" />
                            <h4 className="font-headline text-title-md font-bold text-ink">
                              {content.expansion56.firstPlayerTitle}
                            </h4>
                          </div>
                          <ul className="list-disc space-y-1 pl-4 font-body text-body-md text-ink">
                            {content.expansion56.firstPlayerActions.map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="rounded-sm border border-gold/65 bg-vellum-deep/60 p-3.5">
                          <div className="mb-2 flex items-center gap-2">
                            <PairedMarkerBadge marker={2} size="md" />
                            <h4 className="font-headline text-title-md font-bold text-ink">
                              {content.expansion56.secondPlayerTitle}
                            </h4>
                          </div>
                          <ul className="list-disc space-y-1 pl-4 font-body text-body-md text-ink">
                            {content.expansion56.secondPlayerActions.map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>

                    <div>
                      <h3 className="mb-2 font-headline text-headline-md font-bold text-ink">
                        {content.expansion56.devDeckTitle}
                      </h3>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                        {content.expansion56.devDeckItems.map((item) => (
                          <div
                            key={item.type}
                            className="flex flex-col items-center rounded-sm border border-gold/55 bg-vellum-deep/75 p-2 text-center"
                          >
                            <div className="h-14 w-11 overflow-hidden rounded-[4px] border border-ink/55 shadow-xs">
                              <DevCardFace type={item.type} className="h-full w-full" />
                            </div>
                            <span className="mt-1.5 font-headline text-[0.72rem] font-bold leading-tight text-ink">
                              {item.label}
                            </span>
                            <span className="font-mono text-label-sm font-bold text-crimson tabular-nums">
                              ×{item.count}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-sm border border-crimson/50 bg-crimson/10 px-4 py-3">
                      <h3 className="font-headline text-title-md font-bold text-crimson">
                        {content.expansion56.victoryTitle}
                      </h3>
                      <p className="mt-1 font-body text-body-md text-ink">
                        {content.expansion56.victoryBody}
                      </p>
                    </div>
                  </div>
                )}

                {chapter === 'seafarers' && seafarersSub === 'overview' && (
                  <div className="animate-soft-in space-y-4 pb-10">
                    <p className="font-body text-body-md leading-relaxed text-ink">
                      {content.seafarers.intro}
                    </p>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                      {content.seafarers.stats.map((st) => (
                        <div
                          key={st.label}
                          className="rounded-sm border border-gold/60 bg-vellum-deep/75 px-2 py-2 text-center"
                        >
                          <div className="font-headline text-headline-md font-bold text-crimson">
                            {st.value}
                          </div>
                          <div className="font-body text-[0.611rem] font-bold text-ink-soft">
                            {st.label}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-sm border border-gold/75 bg-forest/8 p-3.5 shadow-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-headline text-title-md font-bold text-ink">
                          {content.seafarers.extension56Overview.title}
                        </h3>
                        <span className="rounded-sm border border-gold bg-forest px-1.5 py-0.5 font-mono text-[0.556rem] font-bold text-gold-bright">
                          {content.seafarers.extension56Badge}
                        </span>
                      </div>
                      <p className="mt-1 font-body text-body-md text-ink">
                        {content.seafarers.extension56Overview.body}
                      </p>
                      <ul className="mt-2 list-disc space-y-1 pl-4 font-body text-label-sm text-ink-soft">
                        {content.seafarers.extension56Overview.bullets.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-3">
                      <h3 className="font-headline text-headline-md font-bold text-ink">
                        {content.seafarers.piecesSectionTitle}
                      </h3>
                      <BuildRecipeCard
                        item={content.seafarers.shipBuild}
                        stockLabel={content.building.stockLabel}
                        rightSlot={
                          <RulesModelViewer
                            modelId="ship"
                            className="h-36 w-full sm:h-full sm:min-h-[10.5rem]"
                            label={content.seafarers.modelLabels.ship}
                          />
                        }
                      />

                      {content.seafarers.featureCards.map((card) => (
                        <div
                          key={card.modelId}
                          className="grid gap-3 rounded-sm border border-gold/65 bg-vellum p-3.5 shadow-xs sm:grid-cols-[minmax(0,1fr)_11.5rem] sm:items-stretch"
                        >
                          <div className="flex flex-col gap-2">
                            <div className="flex flex-wrap items-center gap-2 border-b border-gold/35 pb-2">
                              <h4 className="font-headline text-headline-md font-bold text-crimson">
                                {card.title}
                              </h4>
                              <span className="rounded-sm border border-gold bg-forest px-1.5 py-0.5 font-mono text-[0.583rem] font-bold text-gold-bright">
                                {card.badge}
                              </span>
                            </div>
                            <p className="font-body text-body-md text-ink">{card.summary}</p>
                            <ul className="list-disc space-y-1 pl-4 font-body text-label-sm text-ink-soft">
                              {card.rules.map((r) => (
                                <li key={r}>{r}</li>
                              ))}
                            </ul>
                          </div>
                          <div className="flex flex-col">
                            <RulesModelViewer
                              modelId={card.modelId}
                              className="h-36 w-full sm:h-full sm:min-h-[10rem]"
                              label={content.seafarers.modelLabels[card.modelId]}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div>
                      <h3 className="mb-2 font-headline text-headline-md font-bold text-ink">
                        {content.seafarers.scenariosTitle}
                      </h3>
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {seafarersScenarios.map((sc) => (
                          <button
                            key={sc.id}
                            type="button"
                            onClick={() => selectSeafarersSub(sc.id)}
                            className="group flex cursor-pointer flex-col rounded-sm border border-gold/55 bg-vellum-deep/75 p-2.5 text-left transition-colors hover:border-gold hover:bg-vellum"
                          >
                            <div className="flex items-start justify-between gap-1.5">
                              <span className="font-headline text-[0.78rem] font-bold text-ink group-hover:text-crimson">
                                {sc.name}
                              </span>
                              <span className="shrink-0 rounded-sm border border-gold/60 bg-forest px-1.5 py-0.5 font-mono text-[0.528rem] font-bold text-gold-bright tabular-nums">
                                {sc.vp}
                              </span>
                            </div>
                            <p className="mt-1 flex-1 font-body text-[0.611rem] leading-snug text-ink-soft">
                              {sc.note}
                            </p>
                            <span className="mt-1.5 font-body text-[0.583rem] font-bold text-crimson">
                              {content.seafarers.openScenarioHint}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {chapter === 'seafarers' && activeScenarioEntry && (() => {
                  const mapPlayerCount: 3 | 4 | 6 = activeScenarioEntry.has3p4pVariant
                    ? seafarersMapPlayers
                    : seafarersMapPlayers === 6
                      ? 6
                      : 4;
                  const is56Preview = mapPlayerCount === 6;
                  const displayTitle =
                    is56Preview && activeScenarioEntry.name56
                      ? activeScenarioEntry.name56
                      : activeScenarioEntry.name;
                  const displayPlayersNote =
                    is56Preview && activeScenarioEntry.playersNote56
                      ? activeScenarioEntry.playersNote56
                      : activeScenarioEntry.playersNote;
                  return (
                  <div className="animate-soft-in space-y-4 pb-10">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-gold/60 bg-vellum-deep/75 px-3.5 py-2.5">
                      <div>
                        <h3 className="font-headline text-headline-md font-bold text-ink">
                          {displayTitle}
                        </h3>
                        <p className="font-body text-[0.667rem] font-bold text-ink-soft">
                          {displayPlayersNote}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <BrassSegmentedControl
                          ariaLabel={displayPlayersNote}
                          value={mapPlayerCount}
                          onChange={setSeafarersMapPlayers}
                          options={
                            activeScenarioEntry.has3p4pVariant
                              ? [
                                  { value: 3 as const, label: content.seafarers.players3Label },
                                  { value: 4 as const, label: content.seafarers.players4Label },
                                  { value: 6 as const, label: content.seafarers.players56Label },
                                ]
                              : [
                                  { value: 4 as const, label: content.seafarers.players34Label },
                                  { value: 6 as const, label: content.seafarers.players56Label },
                                ]
                          }
                          buttonClassName="px-2.5 py-1 text-[0.667rem]"
                        />
                        <span className="rounded-sm border border-gold bg-forest px-2 py-1 font-mono text-[0.667rem] font-bold text-gold-bright tabular-nums">
                          {activeScenarioEntry.vp}
                        </span>
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 font-headline text-title-md font-bold text-ink">
                        {content.seafarers.mapPreviewLabel}
                      </div>
                      <SeafarersScenarioMapSvg
                        scenarioId={activeScenarioEntry.id}
                        playerCount={mapPlayerCount}
                        locale={locale}
                      />
                    </div>

                    <div className="space-y-2.5 rounded-sm border border-gold/55 bg-vellum-deep/65 p-4">
                      {activeScenarioEntry.paragraphs.map((para, idx) => (
                        <p
                          key={idx}
                          className="font-body text-body-md leading-relaxed text-ink"
                        >
                          {para}
                        </p>
                      ))}
                    </div>

                    {activeScenarioEntry.id === 'wonders_of_catan' && (
                      <div className="space-y-2.5">
                        <div>
                          <h4 className="font-headline text-headline-md font-bold text-ink">
                            {content.seafarers.wondersSection.title}
                          </h4>
                          <p className="font-body text-label-sm text-ink-soft">
                            {content.seafarers.wondersSection.subtitle}
                          </p>
                        </div>
                        <div className="grid gap-3 lg:grid-cols-2">
                          {content.seafarers.wondersSection.items.map((w) => (
                            <div
                              key={w.id}
                              className="flex items-start gap-3 rounded-sm border border-gold/65 bg-vellum p-3 shadow-xs"
                            >
                              <div className="h-24 w-24 shrink-0 overflow-hidden rounded-lg border-2 border-gold shadow-sm">
                                <WonderCardFace id={w.id} className="h-full w-full" />
                              </div>
                              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-gold/35 pb-1">
                                  <div className="flex items-center gap-1.5">
                                    <h5 className="font-headline text-title-md font-bold text-crimson">
                                      {w.name}
                                    </h5>
                                    {w.extension56Only && (
                                      <span className="shrink-0 rounded-sm border border-gold bg-crimson px-1.5 py-0.5 font-mono text-[0.528rem] font-bold text-vellum">
                                        {content.seafarers.extension56Badge}
                                      </span>
                                    )}
                                  </div>
                                  <span className="shrink-0 rounded-sm border border-gold bg-forest px-1.5 py-0.5 font-mono text-[0.556rem] font-bold text-gold-bright">
                                    {content.seafarers.wondersSection.stagesBadge}
                                  </span>
                                </div>
                                <p className="font-body text-[0.667rem] font-bold text-ink">
                                  <span className="text-ink-soft">
                                    {content.seafarers.wondersSection.prerequisiteLabel}:
                                  </span>{' '}
                                  {w.prerequisite}
                                </p>
                                <p className="font-body text-[0.667rem] leading-snug text-ink-soft">
                                  {w.description}
                                </p>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 pt-0.5">
                                  <span className="font-mono text-[0.583rem] font-bold text-ink-soft">
                                    {content.seafarers.wondersSection.stageCostLabel}:
                                  </span>
                                  <CostEquationCards bundle={w.cost} compact />
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <CalloutNote label={content.seafarers.keyRulesLabel} blockLabel>
                      <ul className="list-disc space-y-1 pl-4 font-body text-body-md text-ink">
                        {activeScenarioEntry.highlights.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </CalloutNote>
                  </div>
                  );
                })()}
              </div>
            </div>

            {/* Compact Floating Bottom-Right Pagination Pill */}
            <div className="bg-forest-tapestry bevel-gold absolute bottom-3 right-4 z-20 flex items-center gap-1 rounded-md border border-gold px-1.5 py-1 shadow-lg">
              <button
                type="button"
                disabled={!canGoPrev}
                onClick={handlePrev}
                aria-label={content.prevChapter}
                title={content.prevChapter}
                className="artisan-btn-vellum flex cursor-pointer items-center justify-center rounded-sm px-2 py-1 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>

              <span className="px-1.5 font-mono text-[0.667rem] font-bold text-gold-bright tabular-nums">
                {chapter === 'seafarers'
                  ? `${chapterIdx + 1}.${seafarersSubIdx}`
                  : `${chapterIdx + 1} / ${RULES_CHAPTER_IDS.length}`}
              </span>

              <button
                type="button"
                disabled={!canGoNext}
                onClick={handleNext}
                aria-label={content.nextChapter}
                title={content.nextChapter}
                className="artisan-btn-forest flex cursor-pointer items-center justify-center rounded-sm px-2 py-1 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </ArtisanPanel>
    </dialog>
  );
}
