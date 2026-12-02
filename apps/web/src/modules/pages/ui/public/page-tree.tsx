'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, type ReactNode } from 'react';
import { cn } from 'cn';
import type { Page } from '@notio/contracts';
import { Button } from '@/shared/ui/button';
import { useCreatePageAndNavigate } from '../../hooks/use-create-page-and-navigate';
import { usePageChildren } from '../../hooks/use-page-children';
import { usePageTreeExpansion } from '../../hooks/use-page-tree-expansion';
import { PageActionsMenu } from '../private/page-actions-menu';
import { PageTreeStatus } from '../private/page-tree-status';

interface PageTreeProps {
  workspaceId: string;
  /** Database rows that share a navigation level with the page rows. */
  extras?: (parentId: string | null, depth: number) => ReactNode;
  hasExtras?: (parentId: string | null) => boolean;
}

export function PageTree(props: PageTreeProps) {
  const t = useTranslations('sidebar');
  const { createPageAndNavigate, isPending } = useCreatePageAndNavigate();

  return (
    <>
      <PageBranch {...props} parentId={null} depth={0} />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={isPending}
        onClick={() => void createPageAndNavigate({ workspaceId: props.workspaceId })}
        className="mt-0.5 w-full justify-start"
      >
        <Plus data-icon="inline-start" aria-hidden="true" />
        {t('addNew')}
      </Button>
    </>
  );
}

interface PageBranchProps extends PageTreeProps {
  parentId: string | null;
  depth: number;
}

function PageBranch({ workspaceId, parentId, depth, extras, hasExtras }: PageBranchProps) {
  const t = useTranslations('sidebar');
  const children = usePageChildren(workspaceId, parentId);
  const items = children.data?.pages.flatMap((result) => result.items) ?? [];
  const extraRows = extras?.(parentId, depth);

  return (
    <ul
      role="list"
      aria-label={parentId === null ? t('pages') : undefined}
      className="flex flex-col gap-0.5"
    >
      {items.map((page) => (
        <PageTreeNode
          key={page.id}
          page={page}
          workspaceId={workspaceId}
          depth={depth}
          extras={extras}
          hasExtras={hasExtras}
        />
      ))}
      {extraRows}
      {children.isPending ? (
        <li>
          <PageTreeStatus>{t('loading')}</PageTreeStatus>
        </li>
      ) : null}
      {children.isLoadingError || children.isFetchNextPageError ? (
        <li>
          <PageTreeStatus tone="error">
            {children.isLoadingError ? t('loadFailed') : t('loadMoreFailed')}
          </PageTreeStatus>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={children.isFetching}
            onClick={() => {
              if (children.isLoadingError) {
                void children.refetch();
              } else {
                void children.fetchNextPage();
              }
            }}
          >
            {t('retry')}
          </Button>
        </li>
      ) : children.hasNextPage ? (
        <li>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={children.isFetching}
            onClick={() => void children.fetchNextPage()}
          >
            {children.isFetchingNextPage ? t('loading') : t('loadMore')}
          </Button>
        </li>
      ) : null}
      {children.isSuccess && parentId === null && items.length === 0 && !hasExtras?.(null) ? (
        <li>
          <PageTreeStatus>{t('noPages')}</PageTreeStatus>
        </li>
      ) : null}
    </ul>
  );
}

interface PageTreeNodeProps extends PageTreeProps {
  page: Page;
  depth: number;
}

function PageTreeNode({ page, workspaceId, depth, extras, hasExtras }: PageTreeNodeProps) {
  const t = useTranslations('sidebar');
  const pathname = usePathname();
  const branchId = useId();
  const { expanded, toggle } = usePageTreeExpansion(workspaceId, page.id);
  const { createPageAndNavigate, isPending } = useCreatePageAndNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const title = page.title || t('untitledFallback');
  const href = `/workspaces/${workspaceId}/${page.id}`;
  const active = pathname === href;
  const canExpand = page.hasChildren === true || hasExtras?.(page.id) === true;

  return (
    <li>
      <div
        className="group flex items-center gap-0.5 rounded-md transition-colors hover:bg-accent/60"
        style={{ paddingInlineStart: depth * 12 }}
      >
        {canExpand ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => toggle(workspaceId, page.id)}
            aria-controls={branchId}
            aria-expanded={expanded}
            aria-label={expanded ? t('collapse', { title }) : t('expand', { title })}
            className="shrink-0"
          >
            <ChevronRight
              aria-hidden="true"
              className={cn('transition-transform', expanded && 'rotate-90')}
            />
          </Button>
        ) : (
          <span className="size-6 shrink-0" aria-hidden="true" />
        )}
        <Link
          href={href}
          aria-current={active ? 'page' : undefined}
          className={cn(
            'flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-1 text-sm',
            active && 'bg-accent font-medium text-accent-foreground',
          )}
        >
          <span
            aria-hidden="true"
            className="flex size-4 shrink-0 items-center justify-center text-sm leading-none"
          >
            {page.icon ?? '📄'}
          </span>
          <span className="truncate">{title}</span>
          {page.isFavorite ? <span aria-label={t('favorites')}>★</span> : null}
        </Link>
        <div
          className={cn(
            'mr-1 flex shrink-0 items-center gap-0.5',
            !menuOpen &&
              'pointer-fine:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100',
          )}
        >
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={t('newChildPage')}
            title={t('newChildPage')}
            disabled={isPending}
            onClick={() => void createPageAndNavigate({ workspaceId, parentId: page.id })}
          >
            <Plus aria-hidden="true" />
          </Button>
          <PageActionsMenu page={page} workspaceId={workspaceId} onOpenChange={setMenuOpen} />
        </div>
      </div>
      {canExpand ? (
        <div id={branchId} hidden={!expanded}>
          {expanded ? (
            <PageBranch
              workspaceId={workspaceId}
              parentId={page.id}
              depth={depth + 1}
              extras={extras}
              hasExtras={hasExtras}
            />
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
