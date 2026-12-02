'use client';

import {
  CHART_AGGREGATIONS,
  CHART_COLOR_MODES,
  ChartConfigSchema,
  type ChartAggregation,
  type ChartColorMode,
  type ChartConfig,
  type ChartSortMode,
  type DatabaseProperty,
  type DatabaseView,
  type UpdateViewInput,
} from '@notio/contracts';
import {
  ArrowDownUp,
  ChevronRight,
  Database,
  Hash,
  Info,
  Link2,
  ListFilter,
  Paintbrush,
  Plus,
  Rows3,
  Sigma,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { Button } from '@/shared/ui/button';
import { DropdownMenuItem } from '@/shared/ui/dropdown-menu';
import { Input } from '@/shared/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/shared/ui/sheet';
import { cn } from 'cn';
import { chartGroupProperty } from '../../utils/chart-data';
import { CHART_VIEW_TYPES, isChartViewType, VIEW_TYPE_KEYS } from '../../utils/view-types';
import { FilterEditor, singleFilter } from './chart-filter-editor';
import { SettingMenu } from './chart-setting-menu';
import { chartTypeIcon } from './chart-type-icon';

const SORT_KEYS: Record<ChartSortMode, string> = {
  count_desc: 'sortCountDesc',
  count_asc: 'sortCountAsc',
  label_asc: 'sortLabelAsc',
  label_desc: 'sortLabelDesc',
};

const AGGREGATION_KEYS: Record<ChartAggregation, string> = {
  count_all: 'count',
  sum: 'sum',
  average: 'average',
  min: 'min',
  max: 'max',
  median: 'median',
};

const COLOR_KEYS: Record<ChartColorMode, string> = {
  auto: 'colorAuto',
  green: 'colorGreen',
  blue: 'colorBlue',
  purple: 'colorPurple',
  orange: 'colorOrange',
  red: 'colorRed',
};

const SETTING_PROPS_EXCLUDED = new Set([
  'title',
  'multi_select',
  'files',
  'relation',
  'rollup',
  'formula',
  'created_by',
  'last_edited_by',
]);

interface ChartSettingsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  properties: DatabaseProperty[];
  view: DatabaseView;
  databaseTitle: string;
  onSaveView: (input: UpdateViewInput) => Promise<unknown>;
}

interface SettingRowProps {
  icon: LucideIcon;
  label: string;
  value: string;
}

function SettingRow({ icon: Icon, label, value }: SettingRowProps) {
  return (
    <div className="flex items-center gap-2 px-2 py-2 text-sm">
      <Icon className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate text-left">{label}</span>
      <span className="text-muted-foreground max-w-[50%] truncate text-right text-xs">{value}</span>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-1">
      <h3 className="text-muted-foreground px-2 text-xs font-medium">{title}</h3>
      {children}
    </section>
  );
}

const DEFAULT_CHART = ChartConfigSchema.parse({});

export function ChartSettingsSheet({
  open,
  onOpenChange,
  properties,
  view,
  databaseTitle,
  onSaveView,
}: ChartSettingsSheetProps) {
  const t = useTranslations('databases.chart');
  const tViews = useTranslations('databases.views');
  const [copied, setCopied] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draft, setDraft] = useState<UpdateViewInput>({});
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const name = draft.name ?? view.name;
  const canSave = !saving && name.trim().length > 0 && Object.keys(draft).length > 0;
  const currentType = draft.type ?? view.type;
  const chart = draft.chart ?? view.chart ?? DEFAULT_CHART;
  const filter = draft.filter === undefined ? view.filter : draft.filter;
  const chartType = isChartViewType(currentType) ? currentType : 'chart_vertical';
  const isCartesian =
    chartType === 'chart_horizontal' ||
    chartType === 'chart_vertical' ||
    chartType === 'chart_line';
  const groupProperty = chartGroupProperty(properties, { ...view, chart });
  const ChartIcon = chartTypeIcon(chartType);
  const { sort, aggregation, color, range, referenceLines, valuePropertyId, seriesPropertyId } =
    chart;
  const valueProperty = properties.find((property) => property.id === valuePropertyId);
  const seriesProperty = properties.find((property) => property.id === seriesPropertyId);
  const single = singleFilter(filter ?? undefined);
  const groupableProperties = properties.filter(
    (property) => !SETTING_PROPS_EXCLUDED.has(property.type),
  );
  const numericProperties = properties.filter((property) => property.type === 'number');
  const seriesProperties = groupableProperties.filter(
    (property) => property.id !== groupProperty?.id,
  );

  function updateChart(
    patch: Partial<ChartConfig> | ((chart: ChartConfig) => Partial<ChartConfig>),
  ) {
    setDraft((current) => {
      const previous = current.chart ?? chart;
      const next = typeof patch === 'function' ? patch(previous) : patch;
      return { ...current, chart: { ...previous, ...next } };
    });
  }

  async function save() {
    if (!canSave) return;
    setSaving(true);
    setSaveFailed(false);
    try {
      await onSaveView({
        ...draft,
        ...(draft.name === undefined ? {} : { name: draft.name.trim() }),
      });
      setDraft({});
      onOpenChange(false);
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }

  function selectValueProperty(property: DatabaseProperty | null) {
    if (!property) {
      updateChart({ valuePropertyId: null, aggregation: 'count_all' });
      return;
    }

    updateChart({
      valuePropertyId: property.id,
      aggregation: aggregation === 'count_all' ? 'sum' : aggregation,
    });
  }

  function updateRange(key: 'min' | 'max', raw: string) {
    const value = raw === '' ? null : Number(raw);

    if (value !== null && !Number.isFinite(value)) {
      return;
    }

    updateChart((current) => ({
      range: {
        mode: 'custom',
        min: current.range?.min ?? null,
        max: current.range?.max ?? null,
        [key]: value,
      },
    }));
  }

  function updateReferenceLine(index: number, raw: string) {
    const value = Number(raw);

    if (!Number.isFinite(value)) {
      return;
    }

    updateChart((current) => ({
      referenceLines: current.referenceLines.map((line, position) =>
        position === index ? value : line,
      ),
    }));
  }

  async function copyLink() {
    const url = new URL(window.location.href);
    url.searchParams.set('view', view.id);

    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const groupMenu = (
    <>
      <DropdownMenuItem className="text-xs" onClick={() => updateChart({ groupPropertyId: null })}>
        {t('none')}
      </DropdownMenuItem>
      {groupableProperties.map((property) => (
        <DropdownMenuItem
          key={property.id}
          className="text-xs"
          onClick={() => updateChart({ groupPropertyId: property.id })}
        >
          {property.name}
        </DropdownMenuItem>
      ))}
    </>
  );

  const seriesMenu = (
    <>
      <DropdownMenuItem className="text-xs" onClick={() => updateChart({ seriesPropertyId: null })}>
        {t('none')}
      </DropdownMenuItem>
      {seriesProperties.map((property) => (
        <DropdownMenuItem
          key={property.id}
          className="text-xs"
          onClick={() => updateChart({ seriesPropertyId: property.id })}
        >
          {property.name}
        </DropdownMenuItem>
      ))}
    </>
  );

  const valueMenu = (
    <>
      <DropdownMenuItem className="text-xs" onClick={() => selectValueProperty(null)}>
        {t('count')}
      </DropdownMenuItem>
      {numericProperties.map((property) => (
        <DropdownMenuItem
          key={property.id}
          className="text-xs"
          onClick={() => selectValueProperty(property)}
        >
          {property.name}
        </DropdownMenuItem>
      ))}
    </>
  );

  const aggregationMenu = (
    <>
      {CHART_AGGREGATIONS.map((mode) => (
        <DropdownMenuItem
          key={mode}
          className="text-xs"
          onClick={() =>
            updateChart({
              aggregation: mode,
              ...(mode === 'count_all' ? { valuePropertyId: null } : {}),
            })
          }
        >
          {t(AGGREGATION_KEYS[mode])}
        </DropdownMenuItem>
      ))}
    </>
  );

  const sortSetting = (
    <SettingMenu icon={ArrowDownUp} label={t('sortBy')} value={t(SORT_KEYS[sort])}>
      {(Object.keys(SORT_KEYS) as ChartSortMode[]).map((mode) => (
        <DropdownMenuItem
          key={mode}
          className="text-xs"
          onClick={() => updateChart({ sort: mode })}
        >
          {t(SORT_KEYS[mode])}
        </DropdownMenuItem>
      ))}
    </SettingMenu>
  );

  const colorMenu = (
    <>
      {CHART_COLOR_MODES.map((mode) => (
        <DropdownMenuItem
          key={mode}
          className="text-xs"
          onClick={() => updateChart({ color: mode })}
        >
          {t(COLOR_KEYS[mode])}
        </DropdownMenuItem>
      ))}
    </>
  );

  const rangeMenu = (
    <>
      <DropdownMenuItem
        className="text-xs"
        onClick={() => updateChart({ range: { mode: 'auto' } })}
      >
        {t('auto')}
      </DropdownMenuItem>
      <DropdownMenuItem
        className="text-xs"
        onClick={() =>
          updateChart({
            range: {
              mode: 'custom',
              min: range?.min ?? 0,
              max: range?.max ?? null,
            },
          })
        }
      >
        {t('custom')}
      </DropdownMenuItem>
    </>
  );

  const referenceMenu = (
    <>
      <DropdownMenuItem className="text-xs" onClick={() => updateChart({ referenceLines: [] })}>
        {t('none')}
      </DropdownMenuItem>
      <DropdownMenuItem
        className="text-xs"
        disabled={referenceLines.length >= 5}
        onClick={() => updateChart({ referenceLines: [...referenceLines, 0] })}
      >
        <Plus className="size-3.5" aria-hidden="true" />
        {t('addReferenceLine')}
      </DropdownMenuItem>
    </>
  );

  const valueLabel =
    valueProperty && aggregation !== 'count_all'
      ? `${t(AGGREGATION_KEYS[aggregation])} · ${valueProperty.name}`
      : t('count');
  const valueSettings = (
    <>
      <SettingMenu icon={Hash} label={t('whatToShow')} value={valueLabel}>
        {valueMenu}
      </SettingMenu>
      {valueProperty ? (
        <SettingMenu icon={Sigma} label={t('aggregation')} value={t(AGGREGATION_KEYS[aggregation])}>
          {aggregationMenu}
        </SettingMenu>
      ) : null}
    </>
  );
  const rangeValue = range?.mode === 'custom' ? t('custom') : t('auto');
  const referenceValue =
    referenceLines.length === 0
      ? t('zeroLines')
      : t('linesCount', { count: referenceLines.length });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-sm">
        <SheetHeader>
          <SheetTitle>{t('viewSettings')}</SheetTitle>
          <SheetDescription className="sr-only">{t('settingsDescription')}</SheetDescription>
        </SheetHeader>

        <fieldset
          disabled={saving}
          className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto pr-1"
        >
          <div className="bg-muted/40 flex items-center gap-2 rounded-lg px-2.5 py-2">
            <span className="bg-background text-muted-foreground flex size-7 items-center justify-center rounded-md border">
              <ChartIcon className="size-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <Input
                aria-label={t('chartName')}
                value={name}
                maxLength={255}
                onChange={(event) => {
                  const value = event.target.value;
                  setDraft((current) => ({ ...current, name: value }));
                }}
                className="h-7 border-0 bg-transparent px-0 text-sm font-medium shadow-none focus-visible:ring-0"
              />
              <p className="text-muted-foreground text-xs">{t('chart')}</p>
            </div>
            <Info className="text-muted-foreground size-4" aria-hidden="true" />
          </div>

          <Section title={t('chartType')}>
            <div className="grid grid-cols-5 gap-1.5">
              {CHART_VIEW_TYPES.map((type) => {
                const Icon = chartTypeIcon(type);
                const selected = type === chartType;

                return (
                  <Button
                    key={type}
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={tViews(`types.${VIEW_TYPE_KEYS[type]}`)}
                    title={tViews(`types.${VIEW_TYPE_KEYS[type]}`)}
                    aria-pressed={selected}
                    className={cn(
                      'h-10 w-full',
                      selected &&
                        'border-primary/50 bg-primary/10 text-primary hover:bg-primary/15',
                    )}
                    onClick={() => {
                      if (!selected) {
                        setDraft((current) => ({ ...current, type }));
                      }
                    }}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </Button>
                );
              })}
            </div>
          </Section>

          {isCartesian ? (
            <>
              <Section title={t('xAxis')}>
                <SettingMenu
                  icon={Rows3}
                  label={t('whatToShow')}
                  value={groupProperty?.name ?? t('none')}
                >
                  {groupMenu}
                </SettingMenu>
                {sortSetting}
              </Section>

              <Section title={t('yAxis')}>
                {valueSettings}
                <SettingMenu
                  icon={Rows3}
                  label={t('groupBy')}
                  value={seriesProperty?.name ?? t('none')}
                >
                  {seriesMenu}
                </SettingMenu>
                <SettingMenu icon={ArrowDownUp} label={t('range')} value={rangeValue}>
                  {rangeMenu}
                </SettingMenu>
                {range?.mode === 'custom' ? (
                  <div className="flex items-center gap-2 px-2 py-1">
                    <Input
                      aria-label={t('rangeMin')}
                      type="number"
                      value={range.min ?? ''}
                      onChange={(event) => updateRange('min', event.target.value)}
                      className="h-8"
                    />
                    <span className="text-muted-foreground text-xs">—</span>
                    <Input
                      aria-label={t('rangeMax')}
                      type="number"
                      value={range.max ?? ''}
                      onChange={(event) => updateRange('max', event.target.value)}
                      className="h-8"
                    />
                  </div>
                ) : null}
                <SettingMenu icon={ListFilter} label={t('referenceLine')} value={referenceValue}>
                  {referenceMenu}
                </SettingMenu>
                {referenceLines.map((line, index) => (
                  <div key={`reference-${index}`} className="flex items-center gap-2 px-2 py-1">
                    <Input
                      aria-label={t('referenceLineValue')}
                      type="number"
                      value={line}
                      onChange={(event) => updateReferenceLine(index, event.target.value)}
                      className="h-8"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={t('removeReferenceLine')}
                      onClick={() =>
                        updateChart({
                          referenceLines: referenceLines.filter(
                            (_, lineIndex) => lineIndex !== index,
                          ),
                        })
                      }
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                ))}
              </Section>

              <Section title={t('style')}>
                <SettingMenu icon={Paintbrush} label={t('color')} value={t(COLOR_KEYS[color])}>
                  {colorMenu}
                </SettingMenu>
              </Section>
            </>
          ) : (
            <Section title={t('data')}>
              {chartType === 'chart_donut' ? (
                <>
                  <SettingMenu
                    icon={Rows3}
                    label={t('groupBy')}
                    value={groupProperty?.name ?? t('none')}
                  >
                    {groupMenu}
                  </SettingMenu>
                  {sortSetting}
                </>
              ) : null}
              {valueSettings}
            </Section>
          )}

          <Section title={t('source')}>
            <SettingRow icon={Database} label={t('source')} value={databaseTitle} />
            <button
              type="button"
              aria-expanded={filterOpen}
              className="hover:bg-muted/60 flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm transition-colors"
              onClick={() => setFilterOpen((current) => !current)}
            >
              <ListFilter className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1 text-left">{t('filter')}</span>
              <span className="text-muted-foreground text-xs">
                {!filter ? t('noFilters') : single ? t('oneFilter') : t('filtersActive')}
              </span>
              <ChevronRight
                className={cn(
                  'text-muted-foreground size-3.5 shrink-0 transition-transform',
                  filterOpen && 'rotate-90',
                )}
                aria-hidden="true"
              />
            </button>
            {filterOpen ? (
              <FilterEditor
                filter={single}
                hasCompoundFilter={Boolean(filter && !single)}
                properties={properties}
                onUpdate={(next) => setDraft((current) => ({ ...current, filter: next }))}
              />
            ) : null}
          </Section>

          <div className="border-t pt-3">
            <Button
              type="button"
              variant="ghost"
              className="text-muted-foreground hover:text-foreground w-full justify-start gap-2 px-2"
              onClick={() => {
                void copyLink();
              }}
            >
              <Link2 className="size-4" aria-hidden="true" />
              {copied ? t('copied') : t('copyLink')}
            </Button>
          </div>
        </fieldset>
        <div className="flex flex-col gap-2 border-t pt-3">
          {saveFailed ? (
            <p role="alert" className="text-destructive text-sm">
              {t('saveFailed')}
            </p>
          ) : null}
          <Button type="button" disabled={!canSave} onClick={() => void save()}>
            {saving ? t('savingSettings') : t('saveSettings')}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
