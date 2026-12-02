import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { UpdatePageInput } from '@notio/contracts';
import { useContainer } from '@/core/container';
import { pageKeys } from '../utils/query-keys';

export function useUpdatePage() {
  const { pages } = useContainer();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      workspaceId,
      patch,
    }: {
      id: string;
      workspaceId: string;
      patch: UpdatePageInput;
    }) => pages.update(id, workspaceId, patch),
    onSuccess: (page) => {
      queryClient.setQueryData(pageKeys.detail(page.workspaceId, page.id), page);
      return queryClient.invalidateQueries({ queryKey: pageKeys.all(page.workspaceId) });
    },
  });
}
