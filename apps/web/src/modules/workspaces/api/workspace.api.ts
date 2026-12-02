import type { WorkspaceRole } from '@notio/contracts';
import { createGatewayClient } from '../../../shared/api/gateway-client';
import type { TokenProvider } from '../../../shared/types';
import {
  InvitationResponseSchema,
  MemberListResponseSchema,
  MemberResponseSchema,
  WorkspaceListResponseSchema,
  WorkspaceResponseSchema,
} from '../types/dto';
import type { WorkspaceGateway } from '../types/ports';

export function createWorkspaceRepositoryApi(accessToken: TokenProvider): WorkspaceGateway {
  const { json, empty } = createGatewayClient(accessToken);

  return {
    async list() {
      const data = await json('/api/workspaces', WorkspaceListResponseSchema.parse);
      return data.items;
    },

    create(name: string) {
      return json('/api/workspaces', WorkspaceResponseSchema.parse, {
        method: 'POST',
        body: JSON.stringify({ name }),
      });
    },

    rename(workspaceId: string, name: string) {
      return json(`/api/workspaces/${workspaceId}`, WorkspaceResponseSchema.parse, {
        method: 'PATCH',
        body: JSON.stringify({ name }),
      });
    },

    archive(workspaceId: string) {
      return json(`/api/workspaces/${workspaceId}`, WorkspaceResponseSchema.parse, {
        method: 'DELETE',
      });
    },

    restore(workspaceId: string) {
      return json(`/api/workspaces/${workspaceId}/restore`, WorkspaceResponseSchema.parse, {
        method: 'POST',
      });
    },

    async listMembers(workspaceId: string) {
      const data = await json(
        `/api/workspaces/${workspaceId}/members`,
        MemberListResponseSchema.parse,
      );
      return data.items;
    },

    changeRole(workspaceId: string, userId: string, role: WorkspaceRole) {
      return json(`/api/workspaces/${workspaceId}/members/${userId}`, MemberResponseSchema.parse, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
    },

    removeMember(workspaceId: string, userId: string) {
      return empty(`/api/workspaces/${workspaceId}/members/${userId}`, { method: 'DELETE' });
    },

    createInvitation(workspaceId: string, role: 'editor' | 'viewer') {
      return json(`/api/workspaces/${workspaceId}/invitations`, InvitationResponseSchema.parse, {
        method: 'POST',
        body: JSON.stringify({ role }),
      });
    },

    revokeInvitation(workspaceId: string, token: string) {
      return empty(`/api/workspaces/${workspaceId}/invitations/${encodeURIComponent(token)}`, {
        method: 'DELETE',
      });
    },

    acceptInvitation(token: string) {
      return json('/api/invitations/accept', MemberResponseSchema.parse, {
        method: 'POST',
        body: JSON.stringify({ token }),
      });
    },
  };
}
