'use client';

import type { WorkspaceListItem } from '@notio/contracts';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { welcomeWorkspaceId } from '@/core/workspace-onboarding';
import { useCreatePage } from '@/modules/pages';
import { useWorkspaces } from '@/modules/workspaces';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';

export default function WorkspacesPage() {
  const t = useTranslations('workspace');
  const tError = useTranslations('errors');
  const { list, createWorkspace } = useWorkspaces();
  const [name, setName] = useState('');
  const welcome = useWelcomePage(list.data);

  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-semibold">{t('listTitle')}</h1>
      <form
        className="mt-6 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim()) {
            createWorkspace.mutate(name.trim(), { onSuccess: () => setName('') });
          }
        }}
      >
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-label={t('namePlaceholder')}
          placeholder={t('namePlaceholder')}
        />
        <Button type="submit" disabled={createWorkspace.isPending}>
          <Plus data-icon="inline-start" aria-hidden="true" />
          {t('create')}
        </Button>
      </form>

      {createWorkspace.isError ? <p role="alert">{t('createFailed')}</p> : null}
      {list.isPending ? <p role="status">{t('loading')}</p> : null}
      {list.isError ? (
        <div className="mt-4 flex items-center gap-3">
          <p role="alert">{t('loadFailed')}</p>
          <Button variant="outline" onClick={() => void list.refetch()}>
            {tError('retry')}
          </Button>
        </div>
      ) : null}
      {welcome.failed ? (
        <div className="mt-4 flex items-center gap-3">
          <p role="alert">{t('welcomeFailed')}</p>
          <Button variant="outline" onClick={() => void welcome.retry()}>
            {tError('retry')}
          </Button>
        </div>
      ) : null}

      <div className="mt-6 flex flex-col gap-3">
        {list.data?.map((workspace) => (
          <Card key={workspace.id}>
            <CardHeader>
              <CardTitle>
                <Link href={`/workspaces/${workspace.id}`} className="hover:underline">
                  {workspace.name}
                </Link>
              </CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground text-sm">
              {workspace.currentUserRole
                ? t('role', { role: t(`roles.${workspace.currentUserRole}`) })
                : t('noAccess')}
            </CardContent>
          </Card>
        ))}
      </div>
    </main>
  );
}

function useWelcomePage(workspaces: WorkspaceListItem[] | undefined) {
  const { mutateAsync } = useCreatePage();
  const router = useRouter();
  const t = useTranslations('onboarding');
  const attemptedWorkspace = useRef<string | null>(null);
  const mounted = useRef(false);
  const [failedWorkspace, setFailedWorkspace] = useState<string | null>(null);
  const eligibleWorkspace = welcomeWorkspaceId(workspaces);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const createWelcome = useCallback(
    async (workspaceId: string) => {
      setFailedWorkspace(null);
      try {
        const page = await mutateAsync({
          workspaceId,
          parentId: null,
          title: t('pageTitle'),
          document: {
            requestId: 'workspace-welcome',
            blocks: [
              { type: 'heading', level: 1, content: t('heading') },
              { type: 'paragraph', content: t('intro') },
              { type: 'paragraph', content: t('tipSlash') },
              { type: 'toDo', checked: false, content: t('todoSidebar') },
              { type: 'toDo', checked: false, content: t('todoDatabase') },
              { type: 'toDo', checked: false, content: t('todoSettings') },
            ],
          },
        });

        sessionStorage.setItem(`onboarded:${workspaceId}`, '1');
        if (mounted.current && !page.isTrashed) {
          router.replace(`/workspaces/${workspaceId}/${page.id}`);
        }
      } catch {
        if (mounted.current) setFailedWorkspace(workspaceId);
      }
    },
    [mutateAsync, router, t],
  );

  useEffect(() => {
    if (!eligibleWorkspace || attemptedWorkspace.current === eligibleWorkspace) return;
    attemptedWorkspace.current = eligibleWorkspace;
    if (!sessionStorage.getItem(`onboarded:${eligibleWorkspace}`)) {
      void createWelcome(eligibleWorkspace);
    }
  }, [createWelcome, eligibleWorkspace]);

  return {
    failed: failedWorkspace !== null,
    retry: () => failedWorkspace && createWelcome(failedWorkspace),
  };
}
