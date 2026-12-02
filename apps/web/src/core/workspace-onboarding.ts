import type { WorkspaceListItem } from '@notio/contracts';

const WELCOME_WINDOW_MS = 60_000;

export function welcomeWorkspaceId(workspaces: WorkspaceListItem[] | undefined): string | null {
  const workspace = workspaces?.[0];
  if (workspaces?.length !== 1 || workspace?.currentUserRole !== 'owner') {
    return null;
  }

  return Date.now() - Date.parse(workspace.createdAt) <= WELCOME_WINDOW_MS ? workspace.id : null;
}
