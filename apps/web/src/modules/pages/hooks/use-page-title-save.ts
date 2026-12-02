'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useContainer } from '@/core/container';
import { useDebouncedSave } from '@/shared/hooks/use-debounced-save';
import { HttpError } from '@/shared/types';
import { normalizePageTitle } from '../utils/page';
import { pageKeys } from '../utils/query-keys';
import { useRenamePage } from './use-rename-page';

interface TitleDraft {
  title: string;
  base: { title: string };
}

export class PageTitleConflict extends Error {
  constructor() {
    super('The page title changed since editing began');
    this.name = 'PageTitleConflict';
  }
}

export function usePageTitleSave(workspaceId: string, pageId: string, untitled: string) {
  const queryClient = useQueryClient();
  const { pages } = useContainer();
  const { mutateAsync: rename } = useRenamePage();
  const save = useDebouncedSave<TitleDraft>(queryClient, `title:${workspaceId}:${pageId}`, 800);

  function changeTitle(value: string, visibleBase: TitleDraft['base']): void {
    const base = save.getSnapshot().draft?.base ?? visibleBase;

    save.schedule({ title: value, base }, async (draft, signal) => {
      const nextTitle = normalizePageTitle(draft.title, untitled);
      if (nextTitle === draft.base.title) {
        return;
      }

      try {
        await rename({
          id: pageId,
          workspaceId,
          title: nextTitle,
          expectedTitle: draft.base.title,
          signal,
        });
      } catch (error) {
        signal.throwIfAborted();
        if (!(error instanceof HttpError) || error.status !== 409) {
          throw error;
        }

        const latest = await pages.getPage(pageId, workspaceId).catch(() => undefined);
        signal.throwIfAborted();
        if (latest) {
          queryClient.setQueryData(pageKeys.detail(workspaceId, pageId), latest);
        }
        if (latest?.title !== nextTitle) {
          throw new PageTitleConflict();
        }
      }
      if (!signal.aborted) {
        draft.base.title = nextTitle;
      }
    });
  }

  return { ...save, changeTitle };
}
