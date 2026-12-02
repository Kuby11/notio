import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useContainer } from '@/core/container';
import { normalizePageTitle } from '../utils/page';
import { pageKeys } from '../utils/query-keys';

export function useRenamePage() {
  const { pages } = useContainer();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      workspaceId,
      title,
      expectedTitle,
      signal,
    }: {
      id: string;
      workspaceId: string;
      title: string;
      expectedTitle?: string;
      signal?: AbortSignal;
    }) => {
      signal?.throwIfAborted();
      return pages.update(id, workspaceId, { title: normalizePageTitle(title), expectedTitle });
    },
    onSuccess: (page, { signal }) => {
      if (signal?.aborted) {
        return;
      }
      queryClient.setQueryData(pageKeys.detail(page.workspaceId, page.id), page);
      return queryClient.invalidateQueries({ queryKey: pageKeys.all(page.workspaceId) });
    },
  });
}
