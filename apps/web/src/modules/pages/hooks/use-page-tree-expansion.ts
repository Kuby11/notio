import { usePageTreeStore } from '../stores/page-tree.store';

export function usePageTreeExpansion(workspaceId: string, pageId: string | null = null) {
  const expanded = usePageTreeStore(
    (state) => pageId !== null && (state.expanded[workspaceId]?.[pageId] ?? false),
  );
  const toggle = usePageTreeStore((state) => state.toggle);
  const setExpanded = usePageTreeStore((state) => state.setExpanded);

  return { expanded, toggle, setExpanded };
}
