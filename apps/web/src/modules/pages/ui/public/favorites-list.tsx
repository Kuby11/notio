'use client';

import { Star } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { toast } from '@/shared/ui/toast';
import { usePages } from '../../hooks/use-pages';
import { useUpdatePage } from '../../hooks/use-update-page';
import { PageTreeStatus } from '../private/page-tree-status';

interface FavoritesListProps {
  workspaceId: string;
  onNavigate?: () => void;
}

export function FavoritesList({ workspaceId, onNavigate }: FavoritesListProps) {
  const t = useTranslations('pages.favorites');
  const tCommon = useTranslations('common');
  const tSidebar = useTranslations('sidebar');
  const favorites = usePages(workspaceId, 'favorites');
  const updatePage = useUpdatePage();

  if (favorites.isPending) {
    return <PageTreeStatus>{t('favoritesLoading')}</PageTreeStatus>;
  }

  if (favorites.isError) {
    return <PageTreeStatus tone="error">{t('favoritesLoadFailed')}</PageTreeStatus>;
  }

  const items = favorites.data ?? [];

  if (items.length === 0) {
    return <PageTreeStatus>{t('empty')}</PageTreeStatus>;
  }

  return (
    <ul className="space-y-1" aria-label={t('list')}>
      {items.map((page) => {
        const title = page.title || tCommon('untitled');

        return (
          <li key={page.id} className="flex items-center gap-2">
            <Link
              href={`/workspaces/${workspaceId}/${page.id}`}
              onClick={onNavigate}
              className="flex min-w-0 flex-1 items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <span aria-hidden="true">{page.icon ?? '📄'}</span>
              <span className="truncate">{title}</span>
            </Link>
            <button
              type="button"
              onClick={() =>
                updatePage.mutate(
                  { id: page.id, workspaceId, patch: { isFavorite: false } },
                  { onError: () => toast(tSidebar('pageActionFailed')) },
                )
              }
              disabled={updatePage.isPending}
              aria-label={t('favoritesRemoveFrom', { title })}
              className="rounded p-1.5 text-amber-500 hover:bg-neutral-100 disabled:opacity-50 dark:hover:bg-neutral-800"
            >
              <Star className="h-4 w-4 fill-current" aria-hidden="true" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
