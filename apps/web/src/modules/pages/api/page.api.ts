import { createGatewayClient } from '../../../shared/api/gateway-client';
import type { TokenProvider } from '../../../shared/types';
import type { PageRepository } from '../types/ports';
import { toPage, toPageList } from '../utils/mapper';

function pagesUrl(path: string, workspaceId: string) {
  return `/api/pages${path}?${new URLSearchParams({ workspaceId })}`;
}

export function createPageRepositoryApi(accessToken: TokenProvider): PageRepository {
  const { json } = createGatewayClient(accessToken);

  return {
    listChildren(workspaceId, parentId, includeTrashed, cursor) {
      const params = new URLSearchParams({ workspaceId, includeTrashed: String(includeTrashed) });
      if (parentId !== null) params.set('parentId', parentId);
      if (cursor !== undefined) params.set('cursor', cursor);

      return json(`/api/pages?${params}`, toPageList);
    },

    async listFavorites(workspaceId) {
      return (await json(pagesUrl('/favorites', workspaceId), toPageList)).items;
    },

    async listTrashed(workspaceId) {
      return (await json(pagesUrl('/trash', workspaceId), toPageList)).items;
    },

    async listAll(workspaceId) {
      return (await json(pagesUrl('/all', workspaceId), toPageList)).items;
    },

    async search(workspaceId, query) {
      const params = new URLSearchParams({ workspaceId, q: query });
      return (await json(`/api/pages/search?${params}`, toPageList)).items;
    },

    create(input) {
      return json('/api/pages', toPage, {
        method: 'POST',
        body: JSON.stringify(input),
      });
    },

    getPage(id, workspaceId) {
      return json(pagesUrl(`/${id}`, workspaceId), toPage);
    },

    update(id, workspaceId, patch) {
      return json(pagesUrl(`/${id}`, workspaceId), toPage, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
    },

    duplicate(id, workspaceId) {
      return json(pagesUrl(`/${id}/duplicate`, workspaceId), toPage, { method: 'POST' });
    },

    move(id, workspaceId, input) {
      return json(pagesUrl(`/${id}/move`, workspaceId), toPage, {
        method: 'POST',
        body: JSON.stringify(input),
      });
    },
  };
}
