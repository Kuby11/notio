import { useQuery } from '@tanstack/react-query';
import { useContainer } from '@/core/container';
import { pageKeys } from '../utils/query-keys';

type PageList = 'all' | 'favorites' | 'trash';

export function usePages(workspaceId: string, list: PageList) {
  const { pages } = useContainer();
  const sources = {
    all: { key: pageKeys.flat, read: () => pages.listAll(workspaceId) },
    favorites: { key: pageKeys.favorites, read: () => pages.listFavorites(workspaceId) },
    trash: { key: pageKeys.trash, read: () => pages.listTrashed(workspaceId) },
  };
  const { key, read } = sources[list];

  return useQuery({ queryKey: key(workspaceId), queryFn: read });
}
