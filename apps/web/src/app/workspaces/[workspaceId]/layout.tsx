import type { ReactNode } from 'react';
import { AppLayout } from '@/core/ui/app-layout';

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;

  return (
    <AppLayout key={workspaceId} workspaceId={workspaceId}>
      {children}
    </AppLayout>
  );
}
