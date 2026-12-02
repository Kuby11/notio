import { FileMetaSchema } from '@notio/contracts';
import { createGatewayClient } from '../../../shared/api/gateway-client';
import type { TokenProvider } from '../../../shared/types';
import type { MediaRepository } from '../types/ports';

export function createMediaRepositoryApi(accessToken: TokenProvider): MediaRepository {
  const { json } = createGatewayClient(accessToken);

  return {
    upload({ workspaceId, file }) {
      const form = new FormData();
      form.set('workspaceId', workspaceId);
      form.set('file', file);

      return json('/api/media/files', FileMetaSchema.parse, { method: 'POST', body: form });
    },
  };
}
