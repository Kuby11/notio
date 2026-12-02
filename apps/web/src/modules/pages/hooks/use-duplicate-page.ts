import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useContainer } from '@/core/container';
import { pageKeys } from '../utils/query-keys';

export function useDuplicatePage() {
  const { pages } = useContainer();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, workspaceId }: { id: string; workspaceId: string }) =>
      pages.duplicate(id, workspaceId),
    onSuccess: (page) =>
      queryClient.invalidateQueries({ queryKey: pageKeys.all(page.workspaceId) }),
  });
}
