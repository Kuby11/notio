import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from '@/shared/ui/toast';
import { usePageTreeStore } from '../stores/page-tree.store';
import type { CreatePageFormInput } from '../types/ports';
import { useCreatePage } from './use-create-page';

export function useCreatePageAndNavigate() {
  const router = useRouter();
  const t = useTranslations('sidebar');
  const createPage = useCreatePage();
  const setExpanded = usePageTreeStore((state) => state.setExpanded);

  async function createPageAndNavigate(input: CreatePageFormInput): Promise<void> {
    try {
      const page = await createPage.mutateAsync(input);
      if (page.parentId !== null) {
        setExpanded(page.workspaceId, page.parentId, true);
      }
      router.push(`/workspaces/${page.workspaceId}/${page.id}`);
    } catch {
      toast(t('createFailed'));
    }
  }

  return { createPageAndNavigate, isPending: createPage.isPending };
}
