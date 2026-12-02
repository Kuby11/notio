import { createGatewayClient } from '../../../shared/api/gateway-client';
import type { TokenProvider } from '../../../shared/types';
import type { BlockRepository } from '../types/ports';
import { toBlock, toBlockList } from '../utils/mapper';

export function createBlockRepositoryApi(accessToken: TokenProvider): BlockRepository {
  const { json, empty } = createGatewayClient(accessToken);

  return {
    async listByPage(pageId) {
      return (await json(`/api/pages/${pageId}/blocks`, toBlockList)).items;
    },

    create(pageId, content, afterBlockId) {
      return json('/api/blocks', toBlock, {
        method: 'POST',
        body: JSON.stringify({ pageId, content, afterBlockId }),
      });
    },

    update(id, content, expectedUpdatedAt) {
      return json(`/api/blocks/${id}`, toBlock, {
        method: 'PATCH',
        body: JSON.stringify({ content, expectedUpdatedAt }),
      });
    },

    delete(id, expectedUpdatedAt) {
      const query = expectedUpdatedAt ? `?${new URLSearchParams({ expectedUpdatedAt })}` : '';
      return empty(`/api/blocks/${id}${query}`, { method: 'DELETE' });
    },

    move(id, afterBlockId, expectedUpdatedAt) {
      return json(`/api/blocks/${id}/move`, toBlock, {
        method: 'POST',
        body: JSON.stringify({ afterBlockId, expectedUpdatedAt }),
      });
    },
  };
}
