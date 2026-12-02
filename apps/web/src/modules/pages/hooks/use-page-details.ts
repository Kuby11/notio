import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query';
import { useContainer } from '@/core/container';
import { pageKeys } from '../utils/query-keys';

export function usePageDetails(workspaceId: string, pageId: string) {
  const { pages } = useContainer();
  const queryClient = useQueryClient();
  const detailOptions = (id: string) =>
    queryOptions({
      queryKey: pageKeys.detail(workspaceId, id),
      queryFn: () => pages.getPage(id, workspaceId),
    });

  const pageDetail = useQuery({
    ...detailOptions(pageId),
    // Block autosave changes the edit time without invalidating the page queries.
    refetchInterval: 30_000,
  });
  const breadcrumb = useQuery({
    queryKey: pageKeys.breadcrumb(workspaceId, pageId),
    queryFn: async () => {
      let current = await queryClient.fetchQuery(detailOptions(pageId));
      const chain = [current];
      const visited = new Set([current.id]);

      while (current.parentId && !visited.has(current.parentId) && chain.length <= 20) {
        current = await queryClient.fetchQuery(detailOptions(current.parentId));
        chain.unshift(current);
        visited.add(current.id);
      }

      return chain;
    },
  });

  return { pageDetail, breadcrumb };
}
