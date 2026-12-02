'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  ListFilter,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  UserRound,
  Users,
} from 'lucide-react';
import { cn } from 'cn';
import { useAuth } from '@/modules/auth';
import { shortAgo, useCreatePageAndNavigate, usePages } from '@/modules/pages';
import { useWorkspaces } from '@/modules/workspaces';
import { Button } from '@/shared/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
import { readPageVisits } from '../../preferences/last-page';
import { LIBRARY_COLUMNS, type HideableLibraryColumn } from './library-columns';
import { buildLibraryRows, type LibrarySourceFilter, type LibraryTab } from './library-page-list';
import { LibraryRow } from './library-row';

interface LibraryViewProps {
  workspaceId: string;
}

const TABS: readonly { id: LibraryTab; icon: typeof Clock }[] = [
  { id: 'recent', icon: Clock },
  { id: 'favorites', icon: Star },
  { id: 'others', icon: Users },
  { id: 'mine', icon: UserRound },
];

const SOURCES: readonly LibrarySourceFilter[] = ['all', 'root', 'nested'];
const HIDEABLE_COLUMNS = LIBRARY_COLUMNS.filter((column) => column.id !== 'name');

const TAB_CLASS =
  'flex h-7 items-center gap-1.5 rounded-md px-2 text-sm transition-colors whitespace-nowrap';
const TOOL_BUTTON_CLASS =
  'flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground';

/**
 * Library: the workspace home as a sortable table of every page.
 *
 * The table uses the full workspace page list, so filters include pages outside
 * the currently loaded sidebar branches. Filtering switches the table to a flat list
 * sorted by edit time; the "Recent" tab without filters keeps the tree order
 * and the expand chevrons.
 *
 * The component lives in `core` because it assembles the pages module (rows),
 * the workspaces module (creator names) and the auth session (who "mine" is).
 */
export function LibraryView({ workspaceId }: LibraryViewProps) {
  const t = useTranslations('library');
  const locale = useLocale();
  const allPages = usePages(workspaceId, 'all');
  const { createPageAndNavigate, isPending: isCreatingPage } = useCreatePageAndNavigate();
  const { members } = useWorkspaces(workspaceId);
  const { session } = useAuth();

  const [tab, setTab] = useState<LibraryTab>('recent');
  const [source, setSource] = useState<LibrarySourceFilter>('all');
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [hiddenColumns, setHiddenColumns] = useState<ReadonlySet<HideableLibraryColumn>>(new Set());
  // Collapsed parents by id: the tree is expanded by default, so a missing
  // entry means "children are visible".
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  // Visit times live in localStorage: read after mount, otherwise the server
  // and the client would render different cells.
  const [visits, setVisits] = useState<Record<string, string>>({});
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setVisits(readPageVisits(workspaceId));
  }, [workspaceId]);

  // The field is always mounted at zero width: focus it as soon as it opens,
  // otherwise the user would have to click a second time.
  useEffect(() => {
    if (searchOpen) {
      searchRef.current?.focus();
    }
  }, [searchOpen]);

  const me = session.data?.user.id ?? null;

  const creators = useMemo(() => {
    const map = new Map<string, string>();

    for (const member of members.data ?? []) {
      map.set(member.userId, member.user.name.trim() || member.user.email);
    }

    return map;
  }, [members.data]);

  /** Fallback for the current user: their own pages keep a name even if the member list fails. */
  const myName = session.data?.user.name.trim() || session.data?.user.email || null;

  const { rows, filtered } = useMemo(
    () => buildLibraryRows(allPages.data ?? [], { tab, source, query, authorId: me, collapsed }),
    [allPages.data, tab, source, query, me, collapsed],
  );
  const visibleColumns = LIBRARY_COLUMNS.filter(
    ({ id }) => id === 'name' || !hiddenColumns.has(id),
  );
  const visibleColumnIds = visibleColumns.map(({ id }) => id);

  const formatTime = useMemo(() => {
    // `short` rather than `narrow`: the narrow Russian form drops the "ago"
    // word and renders as "-3d", which reads like a duration, not a point in time.
    const formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' });

    return (iso: string): string => {
      const ago = shortAgo(iso);

      return ago === null ? '—' : formatter.format(ago.value, ago.unit);
    };
  }, [locale]);

  function toggleCollapsed(pageId: string): void {
    setCollapsed((current) => {
      const next = new Set(current);

      if (next.has(pageId)) {
        next.delete(pageId);
      } else {
        next.add(pageId);
      }

      return next;
    });
  }

  function toggleColumn(column: HideableLibraryColumn): void {
    setHiddenColumns((current) => {
      const next = new Set(current);

      if (next.has(column)) {
        next.delete(column);
      } else {
        next.add(column);
      }

      return next;
    });
  }

  const loading = allPages.isPending;
  const failed = allPages.isError;
  const status = loading
    ? t('loading')
    : failed
      ? t('loadFailed')
      : rows.length === 0
        ? t(filtered ? 'emptyFiltered' : 'empty')
        : null;

  return (
    <div className="pt-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <Button
          onClick={() => void createPageAndNavigate({ workspaceId })}
          disabled={isCreatingPage}
          size="sm"
        >
          <Plus data-icon="inline-start" aria-hidden="true" />
          {t('newPage')}
        </Button>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-0.5 overflow-x-auto">
          {TABS.map(({ id, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-pressed={tab === id}
              className={cn(
                TAB_CLASS,
                tab === id
                  ? 'bg-muted font-medium text-foreground'
                  : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
              )}
            >
              <Icon className="size-3.5 shrink-0" aria-hidden="true" />
              {t(`tabs.${id}`)}
            </button>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <Popover>
            <PopoverTrigger
              render={
                <button
                  type="button"
                  aria-label={t('filter')}
                  title={t('filter')}
                  className={cn(TOOL_BUTTON_CLASS, source !== 'all' && 'bg-muted text-foreground')}
                />
              }
            >
              <ListFilter className="size-4" aria-hidden="true" />
            </PopoverTrigger>
            <PopoverContent align="end" className="w-48">
              <p className="px-1 text-xs font-medium text-muted-foreground">{t('filter')}</p>
              {SOURCES.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setSource(option)}
                  className="flex items-center justify-between rounded px-1.5 py-1 text-left text-sm hover:bg-muted"
                >
                  {t(`filters.${option}`)}
                  {source === option ? <Check className="size-3.5" aria-hidden="true" /> : null}
                </button>
              ))}
            </PopoverContent>
          </Popover>

          {/* Search grows out of its own icon: the field stays mounted with a
              zero width, so the toolbar never reflows and no separate row is
              needed. */}
          <div
            className={cn(
              'flex h-7 items-center overflow-hidden rounded-md border transition-[width,background-color,border-color] duration-200 ease-out',
              searchOpen ? 'w-56 border-border bg-muted/40' : 'w-7 border-transparent',
            )}
          >
            <button
              type="button"
              onClick={() => {
                if (searchOpen) {
                  setQuery('');
                }

                setSearchOpen(!searchOpen);
              }}
              aria-label={t('search')}
              aria-expanded={searchOpen}
              title={t('search')}
              className={cn(TOOL_BUTTON_CLASS, 'shrink-0', searchOpen && 'text-foreground')}
            >
              <Search className="size-4" aria-hidden="true" />
            </button>
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  setQuery('');
                  setSearchOpen(false);
                }
              }}
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchPlaceholder')}
              aria-hidden={!searchOpen}
              tabIndex={searchOpen ? 0 : -1}
              className={cn(
                'h-7 min-w-0 flex-1 bg-transparent pr-2 text-sm outline-none transition-opacity duration-200 placeholder:text-muted-foreground',
                searchOpen ? 'opacity-100' : 'opacity-0',
              )}
            />
          </div>

          <Popover>
            <PopoverTrigger
              render={
                <button
                  type="button"
                  aria-label={t('display')}
                  title={t('display')}
                  className={TOOL_BUTTON_CLASS}
                />
              }
            >
              <SlidersHorizontal className="size-4" aria-hidden="true" />
            </PopoverTrigger>
            <PopoverContent align="end" className="w-52">
              <p className="px-1 text-xs font-medium text-muted-foreground">{t('columnsTitle')}</p>
              {HIDEABLE_COLUMNS.map(({ id, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => toggleColumn(id)}
                  aria-pressed={!hiddenColumns.has(id)}
                  className="flex items-center justify-between gap-2 rounded px-1.5 py-1 text-left text-sm hover:bg-muted"
                >
                  <span className="flex items-center gap-2">
                    <Icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    {t(`columns.${id}`)}
                  </span>
                  {hiddenColumns.has(id) ? null : <Check className="size-3.5" aria-hidden="true" />}
                </button>
              ))}
            </PopoverContent>
          </Popover>
        </div>
      </div>

      <div className="mt-3 overflow-hidden rounded-lg border border-border/70">
        <table className="w-full table-fixed border-collapse" aria-label={t('tableLabel')}>
          <thead className="bg-muted/40">
            <tr className="text-xs text-muted-foreground">
              {visibleColumns.map(({ id, width, icon: Icon }) => (
                <th
                  key={id}
                  scope="col"
                  style={{ width }}
                  className={cn('py-2 pr-2 text-left font-medium', id === 'name' && 'pl-2')}
                >
                  <span className="flex items-center gap-1.5">
                    <Icon className="size-3.5" aria-hidden="true" />
                    {t(`columns.${id}`)}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {status !== null ? (
              <tr>
                <td colSpan={visibleColumns.length} className="px-2 py-6 text-center text-sm">
                  <span
                    role={failed ? 'alert' : 'status'}
                    className={failed ? 'text-destructive' : 'text-muted-foreground'}
                  >
                    {status}
                  </span>
                </td>
              </tr>
            ) : null}

            {rows.map(({ page, depth, parent, expandable, expanded }) => (
              <LibraryRow
                key={page.id}
                workspaceId={workspaceId}
                page={page}
                depth={depth}
                parent={parent}
                creatorName={
                  creators.get(page.createdBy) ??
                  (me !== null && page.createdBy === me ? myName : null)
                }
                visitedAt={visits[page.id] ?? null}
                columns={visibleColumnIds}
                expandable={expandable}
                expanded={expanded}
                onToggle={() => toggleCollapsed(page.id)}
                formatTime={formatTime}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
