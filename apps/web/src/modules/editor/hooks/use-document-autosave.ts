'use client';

import type { Block, Page } from '@notio/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { useContainer } from '@/core/container';
import { useDebouncedSave } from '@/shared/hooks/use-debounced-save';
import { HttpError } from '@/shared/types';
import { pageKeys } from '../../pages';
import type { BlockRepository } from '../types/ports';
import {
  AUTOSAVE_DELAY_MS,
  checkAutosavePlan,
  contentEquals,
  DocumentSaveConflict,
  planAutosave,
  planMoves,
} from '../utils/autosave';
import {
  blocksToEditorDocument,
  editorDocumentToBlocks,
  type EditorDocument,
} from '../utils/block';
import { editorKeys } from '../utils/query-keys';

interface DocumentSaveState {
  blocks: Block[] | null;
  assignedIds: Map<string, string>;
}

interface DocumentDraft {
  document: EditorDocument;
  state: DocumentSaveState;
}

function moveAfter(blocks: Block[], moved: Block, afterId: string): Block[] {
  const next = blocks.filter((block) => block.id !== moved.id);
  next.splice(next.findIndex((block) => block.id === afterId) + 1, 0, moved);
  return next;
}

async function saveDocument(
  repository: BlockRepository,
  pageId: string,
  { document, state }: DocumentDraft,
  signal: AbortSignal,
  publishBlocks: (blocks: Block[]) => void,
): Promise<boolean> {
  const baseline = state.blocks ?? [];
  const entries = editorDocumentToBlocks(document).map((entry) => ({
    ...entry,
    id: entry.id === null ? null : (state.assignedIds.get(entry.id) ?? entry.id),
  }));
  const plan = planAutosave(baseline, entries);
  const deleted = new Set(plan.deletes);
  const orderAfterCreates = [
    ...baseline.filter((block) => !deleted.has(block.id)).map((block) => block.id),
    ...plan.creates.map((create) => create.clientId),
  ];
  const reorder = planMoves(plan.order, orderAfterCreates).length > 0;

  if (!reorder && plan.deletes.length + plan.updates.length + plan.creates.length === 0) {
    return false;
  }

  let current = await repository.listByPage(pageId);
  const currentById = new Map(current.map((block) => [block.id, block]));
  let wrote = false;
  let known = baseline;

  try {
    signal.throwIfAborted();
    checkAutosavePlan(plan, baseline, current, reorder);

    for (const id of plan.deletes) {
      signal.throwIfAborted();
      const latest = currentById.get(id);
      if (latest) {
        await repository.delete(id, latest.updatedAt);
        current = current.filter((block) => block.id !== id);
        wrote = true;
      }
      known = known.filter((block) => block.id !== id);
    }

    for (const update of plan.updates) {
      signal.throwIfAborted();
      const latest = currentById.get(update.id);
      const next =
        latest && contentEquals(latest.content, update.content)
          ? latest
          : await repository.update(update.id, update.content, latest?.updatedAt);

      if (next !== latest) {
        current = current.map((block) => (block.id === next.id ? next : block));
        wrote = true;
      }
      known = known.map((block) =>
        block.id === next.id ? { ...next, position: block.position } : block,
      );
    }

    for (const create of plan.creates) {
      signal.throwIfAborted();
      const created = await repository.create(pageId, create.content);
      state.assignedIds.set(create.clientId, created.id);
      current = [...current, created];
      known = [...known, created];
      wrote = true;
    }

    if (reorder) {
      const finalOrder = plan.order.map((id) => state.assignedIds.get(id) ?? id);
      const intendedIds = new Set(finalOrder);
      const currentOrder = current
        .filter((block) => intendedIds.has(block.id))
        .map((block) => block.id);
      const currentIds = new Set(currentOrder);

      for (const move of planMoves(
        finalOrder.filter((id) => currentIds.has(id)),
        currentOrder,
      )) {
        signal.throwIfAborted();
        const latest = current.find((block) => block.id === move.id);
        const moved = await repository.move(move.id, move.afterBlockId, latest?.updatedAt);
        current = moveAfter(current, moved, move.afterBlockId);

        const visible = known.find((block) => block.id === move.id);
        if (visible) {
          // The move acknowledges position and revision, while the editor still shows its own content.
          known = moveAfter(
            known,
            { ...moved, type: visible.type, content: visible.content },
            move.afterBlockId,
          );
        }
        wrote = true;
      }
    }

    return wrote;
  } catch (error) {
    if (!signal.aborted && error instanceof HttpError && error.status === 409) {
      current = await repository.listByPage(pageId).catch(() => current);
      throw new DocumentSaveConflict();
    }
    throw error;
  } finally {
    // Keep acknowledged operations for a retry, while keeping unseen blocks out of the local baseline.
    if (!signal.aborted) {
      state.blocks = known;
      publishBlocks(current);
    }
  }
}

/** Owns the document shown in one editor session and its acknowledged writes. */
export function useDocumentAutosave(
  pageId: string,
  workspaceId: string,
  blocks: Block[] | undefined,
) {
  const queryClient = useQueryClient();
  const { editor } = useContainer();
  const { getSnapshot, schedule, flush, discard, status, error } = useDebouncedSave<DocumentDraft>(
    queryClient,
    `document:${workspaceId}:${pageId}`,
    AUTOSAVE_DELAY_MS,
  );
  const state = useMemo<DocumentSaveState>(
    () => getSnapshot().draft?.state ?? { blocks: null, assignedIds: new Map() },
    [getSnapshot],
  );

  const hydrate = useCallback(
    (loadedBlocks: Block[]) => {
      const pending = getSnapshot().draft;
      if (pending) {
        return pending.document;
      }

      state.blocks = loadedBlocks;
      state.assignedIds.clear();
      return blocksToEditorDocument(loadedBlocks);
    },
    [getSnapshot, state],
  );

  const scheduleDocument = useCallback(
    (document: EditorDocument) => {
      state.blocks ??= blocks ?? null;
      if (state.blocks === null) {
        return;
      }

      schedule({ document, state }, async (draft, signal) => {
        const queryKey = editorKeys.document(pageId);
        const wrote = await saveDocument(editor, pageId, draft, signal, (current) => {
          queryClient.setQueryData(queryKey, current);
        });

        if (wrote && !signal.aborted) {
          queryClient.setQueryData<Page>(pageKeys.detail(workspaceId, pageId), (old) =>
            old ? { ...old, updatedAt: new Date().toISOString() } : old,
          );
        }
      });
    },
    [blocks, editor, pageId, queryClient, schedule, state, workspaceId],
  );

  return { schedule: scheduleDocument, flush, discard, hydrate, status, error };
}
