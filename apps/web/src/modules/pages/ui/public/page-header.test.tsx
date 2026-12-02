// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Page } from '@notio/contracts';
import { gatewayStub, renderWithProviders } from '../../../../../test/auth-fixture';
import { PageHeader } from './page-header';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn<() => void>() }),
  usePathname: () => `/workspaces/${WORKSPACE_ID}/${PAGE_ID}`,
}));

const PAGE_ID = '00000000-0000-4000-8000-000000000001';
const WORKSPACE_ID = '00000000-0000-4000-8000-000000000002';
const NOW = '2026-01-01T00:00:00.000Z';
let current: Page;
let rejectRename: boolean;
let renameAttempts: number;

beforeEach(() => {
  current = {
    id: PAGE_ID,
    workspaceId: WORKSPACE_ID,
    parentId: null,
    title: 'Original title',
    position: 'a0',
    isFavorite: false,
    isTrashed: false,
    createdBy: WORKSPACE_ID,
    createdAt: NOW,
    updatedAt: NOW,
  };
  rejectRename = false;
  renameAttempts = 0;

  vi.stubGlobal(
    'fetch',
    vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'PATCH') {
        renameAttempts += 1;
        if (rejectRename) {
          return Response.json({ title: 'Unavailable' }, { status: 503 });
        }

        const patch = JSON.parse(String(init.body)) as Pick<Page, 'title'> & {
          expectedTitle: string;
        };
        if (patch.expectedTitle !== current.title) {
          return Response.json({ title: 'Title changed' }, { status: 409 });
        }
        current = { ...current, title: patch.title };
      }

      return Response.json(current);
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

function renderPageHeader() {
  const gateway = gatewayStub();
  gateway.accessToken.mockResolvedValue('jwt');
  return renderWithProviders(<PageHeader workspaceId={WORKSPACE_ID} pageId={PAGE_ID} />, gateway);
}

describe('PageHeader title saving', () => {
  it('flushes the title when navigating away inside the debounce window', async () => {
    const { unmount } = renderPageHeader();
    const title = await screen.findByDisplayValue('Original title');
    fireEvent.focus(title);
    fireEvent.change(title, { target: { value: 'Saved when leaving' } });
    expect(renameAttempts).toBe(0);

    unmount();

    await waitFor(() => expect(current.title).toBe('Saved when leaving'));
  });

  it('keeps the title after a failure and saves it on explicit retry', async () => {
    renderPageHeader();
    const title = await screen.findByDisplayValue('Original title');
    rejectRename = true;
    fireEvent.focus(title);
    fireEvent.change(title, { target: { value: 'Unsaved title' } });
    fireEvent.blur(title);

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save the title');
    expect(title).toHaveValue('Unsaved title');
    expect(renameAttempts).toBe(1);

    rejectRename = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry title save' }));

    await waitFor(() => expect(current.title).toBe('Unsaved title'));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(renameAttempts).toBe(2);
  });

  it('keeps the title draft when another editor changed the server title', async () => {
    renderPageHeader();
    const title = await screen.findByDisplayValue('Original title');
    fireEvent.focus(title);
    current = { ...current, title: 'Remote title' };
    fireEvent.change(title, { target: { value: 'My draft' } });
    fireEvent.blur(title);

    expect(await screen.findByRole('alert')).toHaveTextContent('The title changed elsewhere');
    expect(title).toHaveValue('My draft');
    expect(current.title).toBe('Remote title');
    fireEvent.click(screen.getByRole('button', { name: 'Discard title edit' }));
    expect(title).toHaveValue('Remote title');
  });
});
