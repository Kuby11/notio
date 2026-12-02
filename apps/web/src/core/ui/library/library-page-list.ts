import type { Page } from '@notio/contracts';

export type LibraryTab = 'recent' | 'favorites' | 'others' | 'mine';
export type LibrarySourceFilter = 'all' | 'root' | 'nested';

interface LibraryFilters {
  tab: LibraryTab;
  source: LibrarySourceFilter;
  query: string;
  authorId: string | null;
  collapsed: ReadonlySet<string>;
}

export interface LibraryPageRow {
  page: Page;
  parent?: Page;
  depth: number;
  expandable: boolean;
  expanded: boolean;
}

export function buildLibraryRows(
  pages: readonly Page[],
  { tab, source, query, authorId, collapsed }: LibraryFilters,
): { rows: LibraryPageRow[]; filtered: boolean } {
  const byId = new Map(pages.map((page) => [page.id, page]));
  const getParent = (page: Page) => (page.parentId === null ? undefined : byId.get(page.parentId));
  const needle = query.trim().toLowerCase();
  const filtered = tab !== 'recent' || source !== 'all' || needle.length > 0;

  if (filtered) {
    const rows = pages
      .filter((page) => {
        if (tab === 'favorites' && !page.isFavorite) return false;
        if (tab === 'others' && (authorId === null || page.createdBy === authorId)) return false;
        if (tab === 'mine' && (authorId === null || page.createdBy !== authorId)) return false;
        if (source === 'root' && page.parentId !== null) return false;
        if (source === 'nested' && page.parentId === null) return false;
        return needle.length === 0 || page.title.toLowerCase().includes(needle);
      })
      .toSorted((left, right) => right.updatedAt.localeCompare(left.updatedAt))
      .map((page) => ({
        page,
        parent: getParent(page),
        depth: 0,
        expandable: false,
        expanded: false,
      }));

    return { rows, filtered };
  }

  // A page whose parent is unavailable appears at the top level.
  const childrenByParent = new Map<string | null, Page[]>();
  for (const page of pages) {
    const parentId = getParent(page)?.id ?? null;
    const children = childrenByParent.get(parentId);
    if (children) {
      children.push(page);
    } else {
      childrenByParent.set(parentId, [page]);
    }
  }
  const rows: LibraryPageRow[] = [];
  function appendBranch(parentId: string | null, depth: number) {
    for (const page of childrenByParent.get(parentId) ?? []) {
      const expandable = childrenByParent.has(page.id);
      const expanded = expandable && !collapsed.has(page.id);
      rows.push({ page, parent: getParent(page), depth, expandable, expanded });
      if (expanded) {
        appendBranch(page.id, depth + 1);
      }
    }
  }

  appendBranch(null, 0);
  return { rows, filtered };
}
