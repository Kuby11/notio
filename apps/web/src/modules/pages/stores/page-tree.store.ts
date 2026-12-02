import { create } from 'zustand';

/**
 * UI state for the page tree: which nodes are expanded.
 *
 * Server data is not stored here — only UI state.
 * Zustand for UI, TanStack Query for data: the boundary is respected.
 */
interface PageTreeState {
  expanded: Record<string, Record<string, boolean>>;
  toggle: (workspaceId: string, id: string) => void;
  setExpanded: (workspaceId: string, id: string, expanded: boolean) => void;
  reset: () => void;
}

export const usePageTreeStore = create<PageTreeState>((set, get) => ({
  expanded: {},
  toggle: (workspaceId, id) => {
    const { expanded, setExpanded } = get();
    setExpanded(workspaceId, id, !expanded[workspaceId]?.[id]);
  },
  setExpanded: (workspaceId, id, expanded) =>
    set((state) => {
      const workspace = state.expanded[workspaceId];
      if ((workspace?.[id] ?? false) === expanded) {
        return state;
      }
      return { expanded: { ...state.expanded, [workspaceId]: { ...workspace, [id]: expanded } } };
    }),
  reset: () => set({ expanded: {} }),
}));
