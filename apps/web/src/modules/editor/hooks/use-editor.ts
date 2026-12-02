'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DatabaseViewType } from '@notio/contracts';
import { useCallback } from 'react';
import { useContainer } from '../../../core/container';
import { databaseKeys } from '../../databases';
import { pageKeys } from '../../pages';
import { useEditorStore } from '../stores/editor.store';
import { editorKeys } from '../utils/query-keys';
import { useDocumentAutosave } from './use-document-autosave';

export type { SaveStatus as AutosaveStatus } from '@/shared/hooks/use-debounced-save';

/** Supplies the editor document, page permissions, and related operations. */
export function useEditor(pageId: string, workspaceId: string) {
  const { editor, pages, databases } = useContainer();
  const queryClient = useQueryClient();
  const setSelectedBlock = useEditorStore((state) => state.setSelectedBlock);

  const document = useQuery({
    queryKey: editorKeys.document(pageId),
    queryFn: () => editor.listByPage(pageId),
    staleTime: 30_000,
  });

  // Page state: locked and trashed pages are both read-only. We read the same
  // detail key as the page header — the menu mutation invalidates pageKeys.all,
  // and both subscriptions refresh at once.
  const pageState = useQuery({
    queryKey: pageKeys.detail(workspaceId, pageId),
    queryFn: () => pages.getPage(pageId, workspaceId),
    select: (page) => ({ isLocked: page.isLocked === true, isTrashed: page.isTrashed }),
    staleTime: 30_000,
  });

  // A sub-page is an ordinary page with parentId = the current one. The sidebar
  // tree refreshes through invalidation of the pages module keys.
  const createSubPage = useMutation({
    mutationFn: () => pages.create({ workspaceId, parentId: pageId, title: '' }),
    onSuccess: async (page) => {
      await queryClient.invalidateQueries({ queryKey: pageKeys.all(page.workspaceId) });
    },
  });

  /**
   * Creates the row behind a database block.
   *
   * The block is inserted immediately and gets its id when this resolves, so
   * the orchestration (row + optional chart view + sidebar invalidation) lives
   * here: the editor component must not know about the query cache or the
   * databases port.
   */
  const createDatabaseBlock = useCallback(
    async (input: {
      title: string;
      isInline: boolean;
      chartType?: DatabaseViewType;
      chartTitle?: string;
    }): Promise<{ id: string; title: string; viewId?: string }> => {
      const created = await databases.create({
        workspaceId,
        // Both kinds belong to the page they are inserted into, so the
        // sidebar tree shows them next to that page's child pages.
        parentId: pageId,
        title: input.title,
        isInline: input.isInline,
      });

      let viewId: string | undefined;

      // A chart block owns a dedicated view of its new database. The block
      // stores the view id, so the chart stays selected after reload.
      if (input.chartType) {
        const view = await databases.createView({
          databaseId: created.id,
          name: input.chartTitle ?? input.title,
          type: input.chartType,
          visiblePropertyIds: [],
        });

        viewId = view.id;
        await queryClient.invalidateQueries({ queryKey: databaseKeys.views(created.id) });
      }

      // The sidebar tree stays mounted: refresh its list so the new database
      // appears there too.
      await queryClient.invalidateQueries({ queryKey: databaseKeys.list(workspaceId) });

      return { id: created.id, title: created.title, viewId };
    },
    [databases, workspaceId, pageId, queryClient],
  );

  /** Title for a database link chip: the page keeps its name after renaming. */
  const getDatabaseBlock = useCallback(
    async (databaseId: string): Promise<{ id: string; title: string }> => {
      const database = await databases.get(databaseId);

      return { id: database.id, title: database.title };
    },
    [databases],
  );

  const autosave = useDocumentAutosave(pageId, workspaceId, document.data);

  return {
    document,
    isPageEditable: pageState.data?.isLocked !== true && pageState.data?.isTrashed !== true,
    setSelectedBlock,
    createSubPage,
    createDatabaseBlock,
    getDatabaseBlock,
    autosave,
  };
}
