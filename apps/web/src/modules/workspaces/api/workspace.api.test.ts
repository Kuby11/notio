import { afterEach, expect, it, vi } from 'vitest';
import { createWorkspaceRepositoryApi } from './workspace.api';

afterEach(() => vi.unstubAllGlobals());

it('accepts bodyless deletion responses for members and invitations', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(null, { status: 204 })),
  );
  const workspaces = createWorkspaceRepositoryApi({ execute: async () => 'jwt' });

  await expect(workspaces.removeMember('workspace', 'member')).resolves.toBeUndefined();
  await expect(workspaces.revokeInvitation('workspace', 'token')).resolves.toBeUndefined();
});
