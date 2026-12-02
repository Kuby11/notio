'use client';

import { PAGE_TITLE_MAX_LENGTH } from '@notio/contracts';
import { Lock, Star } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Fragment, useEffect, useId, useRef, useState } from 'react';
import { cn } from 'cn';
import { toast } from '@/shared/ui/toast';
import { Button } from '@/shared/ui/button';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/shared/ui/breadcrumb';
import { formatDate } from '@/core/preferences/preferences';
import { usePreferences } from '@/core/preferences/preferences.store';
import { useSidebarStore } from '@/core/stores/sidebar.store';
import { useCreatePageAndNavigate } from '../../hooks/use-create-page-and-navigate';
import { usePageDetails } from '../../hooks/use-page-details';
import { PageTitleConflict, usePageTitleSave } from '../../hooks/use-page-title-save';
import { useUpdatePage } from '../../hooks/use-update-page';
import { editedAgo } from '../../utils/time-ago';
import { PageActionsMenu } from '../private/page-actions-menu';

interface PageHeaderProps {
  workspaceId: string;
  pageId: string;
}

/**
 * Page header.
 *
 * The top bar is sticky above the scrollable document: on the left
 * breadcrumbs "parents → page" (workspace path is already visible in
 * the sidebar so not needed in breadcrumbs), on the right — "edited N ago", favorites
 * and the page menu. The large title stays in the document flow like in
 * Notion and is disabled together with content for locked pages.
 */
/**
 * Copy document content to clipboard.
 *
 * Text is taken from the rendered editor: top-level blocks
 * are separated by blank lines, innerText preserves line breaks
 * inside blocks (hard breaks). Returns the result; translations and toasts
 * are shown by the calling component.
 */
async function copyDocumentContent(): Promise<'copied' | 'failed'> {
  const doc = document.querySelector('.ProseMirror');

  if (!doc) {
    return 'failed';
  }

  const text = [...doc.children]
    .map((node) => (node instanceof HTMLElement ? node.innerText : (node.textContent ?? '')))
    .map((blockText) => blockText.trim())
    .join('\n\n');

  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

export function PageHeader(props: PageHeaderProps) {
  return <PageHeaderContent key={`${props.workspaceId}:${props.pageId}`} {...props} />;
}

function PageHeaderContent({ workspaceId, pageId }: PageHeaderProps) {
  const t = useTranslations('pages.header');
  const sidebarCollapsed = useSidebarStore((state) => state.collapsed);
  const tMenu = useTranslations('pages.menu');
  const tCommon = useTranslations('common');
  const locale = useLocale();
  const preferences = usePreferences();
  const { breadcrumb, pageDetail } = usePageDetails(workspaceId, pageId);
  const { createPageAndNavigate, isPending: isCreatingPage } = useCreatePageAndNavigate();
  const updatePage = useUpdatePage();
  const [, refreshTime] = useState(0);
  const [focusedTitle, setFocusedTitle] = useState<string | null>(null);
  const titleBase = useRef<{ title: string } | null>(null);
  const saveStatusId = useId();

  const chain = breadcrumb.data ?? [];
  // Get metadata from detail: it's polled more frequently and contains isLocked.
  const page = pageDetail.data ?? chain.at(-1) ?? null;
  const isLocked = page?.isLocked === true;
  const isTrashed = page?.isTrashed === true;
  const isReadOnly = !page || isLocked || isTrashed;
  const titleSave = usePageTitleSave(workspaceId, pageId, tCommon('untitled'));
  const displayedTitle = focusedTitle ?? titleSave.draft?.title ?? page?.title ?? '';
  const saveFailed = titleSave.status === 'error';
  const isSaving = titleSave.status === 'pending' || titleSave.status === 'saving';

  // Tick every 30 seconds so "time ago" updates automatically.
  useEffect(() => {
    const interval = setInterval(() => refreshTime((value) => value + 1), 30_000);

    return () => clearInterval(interval);
  }, []);

  // Time units translated here: utility returns structure.
  const ago = page ? editedAgo(page.updatedAt) : null;
  const agoText =
    ago === null
      ? ''
      : ago.unit === 'now'
        ? t('justNow')
        : ago.unit === 'minutes'
          ? t('minutesAgo', { count: ago.value })
          : ago.unit === 'hours'
            ? t('hoursAgo', { count: ago.value })
            : ago.unit === 'days'
              ? t('daysAgo', { count: ago.value })
              : formatDate(ago.value, preferences, locale);

  return (
    <>
      {/* Panel is a direct child of scrollable main: sticky is bounded
          by parent, inside a column wrapper it wouldn't stick. Negative
          horizontal margins cancel px-6 on main — panel spans full width.
          Top padding on main is absent (see AppLayout), so the panel
          sticks to the very top when scrolling. While the sidebar is
          collapsed the panel also swallows the gutter the shell keeps for
          the floating reopen button, so the border still reaches the edge. */}
      <div
        className={cn(
          'sticky top-0 z-30 border-b bg-background transition-[margin,padding] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]',
          sidebarCollapsed ? '-ml-12 -mr-6 pr-6 pl-12' : '-mx-6 px-6',
        )}
      >
        <div className="mx-auto flex h-12 w-full max-w-52rem items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1">
            <Breadcrumb>
              <BreadcrumbList>
                {chain.map((item, index) => {
                  const isLast = index === chain.length - 1;

                  // Separator is a sibling of BreadcrumbItem, not a child: li
                  // inside li breaks hydration (React nested li error).
                  return (
                    <Fragment key={item.id}>
                      <BreadcrumbItem>
                        {isLast ? (
                          <BreadcrumbPage>
                            <span aria-hidden="true">{item.icon ?? '📄'}</span>
                            <span className="ml-1">{item.title || tCommon('untitled')}</span>
                          </BreadcrumbPage>
                        ) : (
                          <BreadcrumbLink href={`/workspaces/${workspaceId}/${item.id}`}>
                            <span aria-hidden="true">{item.icon ?? '📄'}</span>
                            <span className="ml-1">{item.title || tCommon('untitled')}</span>
                          </BreadcrumbLink>
                        )}
                      </BreadcrumbItem>
                      {!isLast ? <BreadcrumbSeparator /> : null}
                    </Fragment>
                  );
                })}
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {page ? (
              <span className="text-muted-foreground flex items-center gap-1 text-xs whitespace-nowrap">
                {isReadOnly ? (
                  <span title={isTrashed ? t('trashed') : t('locked')}>
                    <Lock className="size-3.5" aria-hidden="true" />
                  </span>
                ) : null}
                {agoText && t('editedAgo', { time: agoText })}
              </span>
            ) : null}
            <button
              type="button"
              aria-label={page?.isFavorite ? tMenu('favoriteRemove') : tMenu('favoriteAdd')}
              aria-pressed={page?.isFavorite ?? false}
              disabled={!page || updatePage.isPending}
              title={page?.isFavorite ? tMenu('favoriteRemove') : tMenu('favoriteAdd')}
              onClick={() =>
                page &&
                updatePage.mutate({
                  id: page.id,
                  workspaceId,
                  patch: { isFavorite: !page.isFavorite },
                })
              }
              className="text-muted-foreground hover:text-foreground rounded p-1 transition-colors"
            >
              {page?.isFavorite ? (
                <Star className="h-4 w-4 fill-current" aria-hidden="true" />
              ) : (
                <Star className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            {page ? (
              <PageActionsMenu
                page={page}
                workspaceId={workspaceId}
                align="end"
                onCopyContent={async () => {
                  const result = await copyDocumentContent();

                  if (result === 'copied') {
                    toast(tMenu('copySuccess'), 'success');
                  } else {
                    toast(tMenu('copyFailed'));
                  }
                }}
                onCreateChildPage={
                  isCreatingPage
                    ? undefined
                    : () => {
                        void createPageAndNavigate({ workspaceId, parentId: pageId, title: '' });
                      }
                }
                showLock
              />
            ) : null}
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-52rem">
        <input
          value={displayedTitle}
          placeholder={tCommon('untitled')}
          aria-label={t('titleLabel')}
          aria-invalid={saveFailed || undefined}
          aria-describedby={saveFailed || isSaving ? saveStatusId : undefined}
          disabled={isReadOnly}
          maxLength={PAGE_TITLE_MAX_LENGTH}
          title={isTrashed ? t('trashed') : isLocked ? t('locked') : undefined}
          onFocus={() => {
            titleBase.current = titleSave.draft?.base ?? { title: page?.title ?? '' };
            setFocusedTitle(displayedTitle);
          }}
          onChange={(event) => {
            setFocusedTitle(event.target.value);
            titleSave.changeTitle(
              event.target.value,
              titleBase.current ?? { title: page?.title ?? '' },
            );
          }}
          onBlur={() => {
            titleBase.current = null;
            setFocusedTitle(null);
            if (titleSave.getSnapshot().status === 'pending') {
              void titleSave.flush();
            }
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
          className="focus-visible:ring-ring mt-4 mb-2 w-full rounded bg-transparent text-center text-4xl font-bold outline-none placeholder:text-neutral-300 focus-visible:ring-2 disabled:cursor-default disabled:opacity-60 dark:placeholder:text-neutral-700"
        />
        {isSaving && (
          <p id={saveStatusId} role="status" className="text-muted-foreground text-center text-sm">
            {t('savingTitle')}
          </p>
        )}
        {saveFailed && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <p id={saveStatusId} role="alert" className="text-destructive text-sm">
              {t(
                titleSave.error instanceof PageTitleConflict ? 'titleConflict' : 'titleSaveFailed',
              )}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void titleSave.flush()}
            >
              {t('retryTitleSave')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                titleSave.discard();
                setFocusedTitle(null);
              }}
            >
              {t('discardTitleDraft')}
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
