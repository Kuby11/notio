'use client';

import {
  ClipboardCopy,
  Copy,
  Lock,
  LockOpen,
  MoreHorizontal,
  Pencil,
  Plus,
  Star,
  StarOff,
  Trash,
} from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { toast } from '@/shared/ui/toast';
import { useDuplicatePage } from '../../hooks/use-duplicate-page';
import { useRenamePage } from '../../hooks/use-rename-page';
import { useUpdatePage } from '../../hooks/use-update-page';
import { normalizePageTitle } from '../../utils/page';
import type { Page } from '@notio/contracts';

interface PageActionsMenuProps {
  page: Page;
  workspaceId: string;
  /** Side the content appears on. */
  align?: 'start' | 'end';
  /** Notifies owner when menu opens/closes (anchor must not hide). */
  onOpenChange?: (open: boolean) => void;
  /** Show "Copy content" (only in editor header). */
  onCopyContent?: () => void;
  /** Show page lock option (only in editor header). */
  showLock?: boolean;
  /** Show "New child page"; only owner can create. */
  onCreateChildPage?: () => void;
}

/**
 * Page "three dots" menu: favorites, duplicate, rename
 * (via dialog), trash. Used in both the sidebar tree and the editor
 * header; the header additionally includes copying content
 * and locking the page.
 */
export function PageActionsMenu({
  page,
  workspaceId,
  align = 'start',
  onOpenChange,
  onCopyContent,
  showLock = false,
  onCreateChildPage,
}: PageActionsMenuProps) {
  const t = useTranslations('pages.menu');
  const tRename = useTranslations('pages.rename');
  const tSidebar = useTranslations('sidebar');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const pathname = usePathname();
  const duplicatePage = useDuplicatePage();
  const renamePage = useRenamePage();
  const updatePage = useUpdatePage();
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState(page.title);

  async function submitRename(): Promise<void> {
    const next = normalizePageTitle(renameValue, tCommon('untitled'));

    try {
      if (next !== page.title) {
        await renamePage.mutateAsync({ id: page.id, workspaceId, title: next });
      }
      setRenameOpen(false);
    } catch {
      showActionError();
    }
  }

  function showActionError(): void {
    toast(tSidebar('pageActionFailed'));
  }

  /** Trashing the open page must leave it immediately: the route is read-only in trash. */
  async function moveToTrash(): Promise<void> {
    try {
      await updatePage.mutateAsync({
        id: page.id,
        workspaceId,
        patch: { isTrashed: true },
      });

      if (pathname === `/workspaces/${workspaceId}/${page.id}`) {
        router.push(`/workspaces/${workspaceId}`);
      }
    } catch {
      showActionError();
    }
  }

  return (
    <>
      <DropdownMenu onOpenChange={onOpenChange}>
        <DropdownMenuTrigger
          render={
            <Button type="button" variant="ghost" size="icon-xs" aria-label={tSidebar('pageMenu')}>
              <MoreHorizontal aria-hidden="true" />
            </Button>
          }
        />
        <DropdownMenuContent align={align} className="w-48!">
          {onCreateChildPage ? (
            <DropdownMenuItem className="text-xs" onClick={onCreateChildPage}>
              <Plus aria-hidden="true" />
              {tSidebar('newChildPage')}
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem
            className="text-xs"
            onClick={() =>
              updatePage.mutate(
                { id: page.id, workspaceId, patch: { isFavorite: !page.isFavorite } },
                { onError: showActionError },
              )
            }
            disabled={updatePage.isPending}
          >
            {page.isFavorite ? <StarOff aria-hidden="true" /> : <Star aria-hidden="true" />}
            {page.isFavorite ? t('favoriteRemove') : t('favoriteAdd')}
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-xs"
            onClick={() =>
              duplicatePage.mutate({ id: page.id, workspaceId }, { onError: showActionError })
            }
            disabled={duplicatePage.isPending}
          >
            <Copy aria-hidden="true" />
            {t('duplicate')}
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-xs"
            onClick={() => {
              setRenameValue(page.title);
              setRenameOpen(true);
            }}
          >
            <Pencil aria-hidden="true" />
            {t('rename')}
          </DropdownMenuItem>
          {onCopyContent ? (
            <DropdownMenuItem className="text-xs" onClick={onCopyContent}>
              <ClipboardCopy aria-hidden="true" />
              {t('copyContent')}
            </DropdownMenuItem>
          ) : null}
          {showLock ? (
            <DropdownMenuItem
              className="text-xs"
              onClick={() =>
                updatePage.mutate(
                  { id: page.id, workspaceId, patch: { isLocked: !page.isLocked } },
                  { onError: showActionError },
                )
              }
              disabled={updatePage.isPending}
            >
              {page.isLocked ? <LockOpen aria-hidden="true" /> : <Lock aria-hidden="true" />}
              {page.isLocked ? t('unlock') : t('lock')}
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-xs"
            variant="destructive"
            disabled={updatePage.isPending}
            onClick={() => {
              void moveToTrash();
            }}
          >
            <Trash aria-hidden="true" />
            {t('trash')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{tRename('title')}</DialogTitle>
          </DialogHeader>
          <Input
            value={renameValue}
            onChange={(event) => setRenameValue(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === 'Enter' &&
                !event.nativeEvent.isComposing &&
                !renamePage.isPending
              ) {
                void submitRename();
              }
            }}
            aria-label={tRename('inputLabel')}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameOpen(false)}>
              {tCommon('cancel')}
            </Button>
            <Button disabled={renamePage.isPending} onClick={() => void submitRename()}>
              {tRename('submit')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
