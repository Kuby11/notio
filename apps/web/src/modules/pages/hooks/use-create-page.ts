import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useContainer } from '@/core/container';
import type { CreatePageFormInput } from '../types/ports';
import { pageKeys } from '../utils/query-keys';

export function useCreatePage() {
  const { pages } = useContainer();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreatePageFormInput) =>
      pages.create({
        ...input,
        parentId: input.parentId ?? null,
        title: input.title ?? '',
      }),
    onSuccess: (page) =>
      queryClient.invalidateQueries({ queryKey: pageKeys.all(page.workspaceId) }),
  });
}
