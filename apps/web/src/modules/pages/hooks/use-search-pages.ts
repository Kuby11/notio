import { useQuery } from '@tanstack/react-query';
import { useContainer } from '@/core/container';
import { pageKeys } from '../utils/query-keys';

export function useSearchPages(workspaceId: string, text: string, enabled: boolean) {
  const { pages } = useContainer();
  const query = text.trim();

  return useQuery({
    queryKey: pageKeys.search(workspaceId, query),
    queryFn: () => pages.search(workspaceId, query),
    staleTime: 15_000,
    enabled: enabled && query.length > 0,
  });
}
