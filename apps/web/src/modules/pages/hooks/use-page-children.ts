import { useInfiniteQuery } from '@tanstack/react-query';
import { useContainer } from '@/core/container';
import { pageKeys } from '../utils/query-keys';

export function usePageChildren(workspaceId: string, parentId: string | null) {
  const { pages } = useContainer();

  return useInfiniteQuery({
    queryKey: pageKeys.children(workspaceId, parentId),
    queryFn: ({ pageParam }) =>
      pages.listChildren(workspaceId, parentId, false, pageParam || undefined),
    initialPageParam: '',
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}
