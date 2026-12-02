// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { ContainerProvider, createContainer } from '../../../core/container';
import { gatewayStub } from '../../../../test/auth-fixture';
import { createFakeDatabaseRepository } from '../../../../test/database-fixture';
import type { Database, DatabaseRow } from '@notio/contracts';
import { useDatabases } from './use-databases';
import { useWorkspaceDatabases } from './use-workspace-databases';

const DB_ID = 'db-test-123';
const WORKSPACE_ID = '00000000-0000-4000-8000-000000000020';

function createWrapper(databases = createFakeDatabaseRepository()) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  const container = createContainer(gatewayStub(), {
    databases,
  });

  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <ContainerProvider container={container}>{children}</ContainerProvider>
      </QueryClientProvider>
    );
  };
}

describe('useDatabases facade hook', () => {
  it('loads the database, rows and default views', async () => {
    const { result } = renderHook(() => useDatabases(DB_ID), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.database).toBeDefined();
    });

    expect(result.current.database?.title).toBe('Project Tasks');
    expect(result.current.views.length).toBeGreaterThanOrEqual(2);
    expect(result.current.rows.length).toBeGreaterThanOrEqual(3);
    expect(result.current.activeView?.type).toBe('table');
  });

  it('switches the active view between Table and Board', async () => {
    const { result } = renderHook(() => useDatabases(DB_ID), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.views.length).toBeGreaterThanOrEqual(2);
    });

    const boardView = result.current.views.find((v) => v.type === 'board');
    expect(boardView).toBeDefined();

    act(() => {
      result.current.setActiveViewId(boardView!.id);
    });

    expect(result.current.activeView?.id).toBe(boardView!.id);
    expect(result.current.activeView?.type).toBe('board');
    expect(result.current.groups.length).toBeGreaterThan(0);
  });

  it('creates a new row in the database', async () => {
    const { result } = renderHook(() => useDatabases(DB_ID), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.database).toBeDefined();
    });

    const initialCount = result.current.rows.length;

    act(() => {
      result.current.createRow('Deploy to Cloudflare');
    });

    await waitFor(() => {
      expect(result.current.rows.length).toBe(initialCount + 1);
    });

    expect(result.current.rows.some((r) => r.title === 'Deploy to Cloudflare')).toBe(true);
  });

  it('updates a cell value in a row', async () => {
    const { result } = renderHook(() => useDatabases(DB_ID), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.database).toBeDefined();
      expect(result.current.activeView).toBeDefined();
      expect(result.current.rows.length).toBeGreaterThan(0);
    });

    const targetRow = result.current.rows[0]!;

    act(() => {
      result.current.updateCell(targetRow, 'title', 'Updated Task Name');
    });

    await waitFor(() => {
      const updated = result.current.rows.find((r) => r.id === targetRow.id);
      expect(updated?.title).toBe('Updated Task Name');
    });
  });

  it('keeps a pending cell edit after a different cell write fails', async () => {
    const repository = createFakeDatabaseRepository();
    const onSaveError = vi.fn<() => void>();
    let rejectWrite!: (reason: Error) => void;
    let finishWrite!: () => void;
    const failedWrite = new Promise<DatabaseRow>((_, reject) => {
      rejectWrite = reject;
    });
    const secondWrite = new Promise<void>((resolve) => {
      finishWrite = resolve;
    });
    const updateRow = vi
      .fn<typeof repository.updateRow>(repository.updateRow)
      .mockImplementationOnce(() => failedWrite)
      .mockImplementationOnce(async (id, input) => {
        await secondWrite;
        return repository.updateRow(id, input);
      });
    const { result } = renderHook(() => useDatabases(DB_ID, undefined, onSaveError), {
      wrapper: createWrapper({ ...repository, updateRow }),
    });
    await waitFor(() => expect(result.current.rawRows.length).toBeGreaterThan(0));
    const row = result.current.rawRows[0]!;

    act(() => {
      result.current.updateCell(row, 'checkbox', false);
      result.current.updateCell(row, 'status', 'todo');
    });
    await waitFor(() => {
      expect(result.current.rawRows[0]?.properties).toMatchObject({
        checkbox: false,
        status: 'todo',
      });
      expect(updateRow).toHaveBeenCalledTimes(1);
    });

    await act(async () => rejectWrite(new Error('Write failed')));
    await waitFor(() => {
      expect(onSaveError).toHaveBeenCalledTimes(1);
      expect(updateRow).toHaveBeenNthCalledWith(2, row.id, { propertyPatch: { status: 'todo' } });
      expect(result.current.rawRows[0]?.properties['status']).toBe('todo');
      expect(result.current.rawRows[0]?.properties['checkbox']).toBe(row.properties['checkbox']);
    });
    await act(async () => finishWrite());
    expect((await repository.getRows(DB_ID))[0]?.properties).toMatchObject({ status: 'todo' });
  });

  it('creates, renames, hides, duplicates and deletes a property', async () => {
    const { result } = renderHook(() => useDatabases(DB_ID), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.database).toBeDefined();
    });

    await act(async () => {
      await result.current.addProperty({ name: 'Estimate', type: 'number' });
    });

    await waitFor(() => {
      expect(result.current.database?.properties.some((p) => p.name === 'Estimate')).toBe(true);
    });

    const property = result.current.database!.properties.find((p) => p.name === 'Estimate')!;
    const table = result.current.views.find((view) => view.type === 'table');

    expect(table?.visiblePropertyIds).toContain(property.id);

    await act(async () => {
      await result.current.updateProperty(property.id, { name: 'Effort', type: 'text' });
    });

    await waitFor(() => {
      const updated = result.current.database?.properties.find((p) => p.id === property.id);
      expect(updated?.name).toBe('Effort');
      expect(updated?.type).toBe('text');
    });

    await act(async () => {
      await result.current.hideProperty(property.id);
    });

    await waitFor(() => {
      expect(result.current.activeView?.visiblePropertyIds).not.toContain(property.id);
    });

    await act(async () => {
      await result.current.showProperty(property.id);
    });

    await waitFor(() => {
      expect(result.current.activeView?.visiblePropertyIds).toContain(property.id);
    });

    await act(async () => {
      await result.current.duplicateProperty(property.id, 'Effort copy');
    });

    await waitFor(() => {
      expect(result.current.database?.properties.some((p) => p.name === 'Effort copy')).toBe(true);
    });

    await act(async () => {
      await result.current.deleteProperty(property.id);
    });

    await waitFor(() => {
      expect(result.current.database?.properties.some((p) => p.id === property.id)).toBe(false);
    });
  });

  it('moves a card to another kanban column', async () => {
    const { result } = renderHook(() => useDatabases(DB_ID), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.views.length).toBeGreaterThan(1);
    });

    const boardView = result.current.views.find((v) => v.type === 'board');
    act(() => {
      result.current.setActiveViewId(boardView!.id);
    });

    const targetRow = result.current.rows[0]!;

    act(() => {
      result.current.moveCard(targetRow, 'done');
    });

    await waitFor(() => {
      const updated = result.current.rows.find((r) => r.id === targetRow.id);
      expect(updated?.properties['status']).toBe('done');
    });
  });
});

describe('useWorkspaceDatabases facade hook', () => {
  it('creates and deletes a workspace database', async () => {
    const { result } = renderHook(() => useWorkspaceDatabases(WORKSPACE_ID), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    let created: Database | undefined;

    await act(async () => {
      created = await result.current.createDatabase.mutateAsync('Planning');
    });

    await waitFor(() => {
      expect(result.current.items.some((item) => item.id === created?.id)).toBe(true);
    });

    await act(async () => {
      await result.current.deleteDatabase.mutateAsync(created!.id);
    });

    await waitFor(() => {
      expect(result.current.items.some((item) => item.id === created?.id)).toBe(false);
    });
  });
});
