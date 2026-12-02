// @vitest-environment jsdom
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type {
  ChartConfig,
  DatabaseProperty,
  DatabaseView,
  DatabaseViewType,
  UpdateViewInput,
} from '@notio/contracts';
import { renderWithIntl } from '../../../../../test/auth-fixture';
import { ChartSettingsSheet } from './chart-settings-sheet';

const PROPERTIES: DatabaseProperty[] = [
  { id: 'title', name: 'Name', type: 'title' },
  {
    id: 'status',
    name: 'Status',
    type: 'status',
    statusConfig: {
      options: [{ id: 'done', name: 'Done', color: 'green', group: 'complete' }],
    },
  },
  { id: 'due', name: 'Due date', type: 'date' },
  { id: 'amount', name: 'Amount', type: 'number' },
];

function chart(overrides: Partial<ChartConfig> = {}): ChartConfig {
  return {
    sort: 'count_desc',
    aggregation: 'count_all',
    referenceLines: [],
    color: 'auto',
    ...overrides,
  };
}

function view(type: DatabaseViewType): DatabaseView {
  return {
    id: 'view-1',
    databaseId: 'db-1',
    name: 'Chart',
    type,
    sorts: [],
    visiblePropertyIds: [],
    chart: chart({ groupPropertyId: 'status' }),
  };
}

function renderSheet(
  type: DatabaseViewType,
  onSaveView = vi.fn<(input: UpdateViewInput) => Promise<void>>().mockResolvedValue(undefined),
) {
  const onOpenChange = vi.fn<(open: boolean) => void>();
  renderWithIntl(
    <ChartSettingsSheet
      open
      onOpenChange={onOpenChange}
      properties={PROPERTIES}
      view={view(type)}
      databaseTitle="Tasks"
      onSaveView={onSaveView}
    />,
  );

  return { onSaveView, onOpenChange };
}

describe('ChartSettingsSheet', () => {
  it('shows X and Y settings for cartesian charts', () => {
    renderSheet('chart_vertical');

    expect(screen.getByText('View settings')).toBeInTheDocument();
    expect(screen.getByText('X axis')).toBeInTheDocument();
    expect(screen.getByText('Y axis')).toBeInTheDocument();
    expect(screen.getByText('Style')).toBeInTheDocument();
  });

  it('shows only data settings for donut charts', () => {
    renderSheet('chart_donut');

    expect(screen.getByText('Data')).toBeInTheDocument();
    expect(screen.getByText('Group by')).toBeInTheDocument();
    expect(screen.queryByText('X axis')).not.toBeInTheDocument();
    expect(screen.queryByText('Y axis')).not.toBeInTheDocument();
    expect(screen.queryByText('Style')).not.toBeInTheDocument();
  });

  it('shows only data settings for number charts', () => {
    renderSheet('chart_number');

    expect(screen.getByText('Data')).toBeInTheDocument();
    expect(screen.getByText('What to show')).toBeInTheDocument();
    expect(screen.queryByText('X axis')).not.toBeInTheDocument();
    expect(screen.queryByText('Y axis')).not.toBeInTheDocument();
    expect(screen.queryByText('Group by')).not.toBeInTheDocument();
  });

  it('updates the chart grouping from the X axis control', async () => {
    const user = userEvent.setup();
    const { onSaveView } = renderSheet('chart_vertical');

    const groupControl = screen.getAllByText('What to show')[0];

    if (!groupControl) {
      throw new Error('X axis property control not found');
    }

    await user.click(groupControl);
    await user.click(await screen.findByRole('menuitem', { name: 'Due date' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(onSaveView).toHaveBeenCalledWith({
      chart: chart({ groupPropertyId: 'due' }),
    });
  });

  it('keeps the edited chart name in the draft until saved', async () => {
    const user = userEvent.setup();
    const { onSaveView } = renderSheet('chart_vertical');
    const input = screen.getByRole('textbox', { name: 'Chart name' });

    await user.clear(input);
    await user.type(input, 'Revenue');
    await user.tab();
    expect(onSaveView).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(onSaveView).toHaveBeenCalledWith({ name: 'Revenue' });
  });

  it('sets a filter from the hidden filter editor', async () => {
    const user = userEvent.setup();
    const { onSaveView } = renderSheet('chart_vertical');

    await user.click(screen.getByRole('button', { name: /Filter/ }));
    await user.click(screen.getByText('Choose property'));
    await user.click(await screen.findByRole('menuitem', { name: 'Status' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(onSaveView).toHaveBeenCalledWith({
      filter: { propertyId: 'status', operator: 'is_not_empty' },
    });
  });

  it('uses a numeric property with an aggregation for the chart value', async () => {
    const user = userEvent.setup();
    const { onSaveView } = renderSheet('chart_vertical');
    const valueControl = screen.getAllByText('What to show')[1];

    if (!valueControl) {
      throw new Error('Y axis value control not found');
    }

    await user.click(valueControl);
    await user.click(await screen.findByRole('menuitem', { name: 'Amount' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(onSaveView).toHaveBeenCalledWith({
      chart: chart({
        groupPropertyId: 'status',
        valuePropertyId: 'amount',
        aggregation: 'sum',
      }),
    });
  });

  it('saves rapid changes together and preserves the draft when a write fails', async () => {
    const user = userEvent.setup();
    let rejectSave!: (reason: Error) => void;
    const request = new Promise<void>((_, reject) => {
      rejectSave = reject;
    });
    const { onSaveView, onOpenChange } = renderSheet(
      'chart_vertical',
      vi
        .fn<(input: UpdateViewInput) => Promise<void>>()
        .mockImplementationOnce(() => request)
        .mockResolvedValue(undefined),
    );
    await user.click(screen.getAllByText('What to show')[0]!);
    await user.click(await screen.findByRole('menuitem', { name: 'Due date' }));
    await user.click(screen.getAllByText('What to show')[1]!);
    await user.click(await screen.findByRole('menuitem', { name: 'Amount' }));

    expect(onSaveView).not.toHaveBeenCalled();
    const changes = {
      chart: chart({ groupPropertyId: 'due', valuePropertyId: 'amount', aggregation: 'sum' }),
    };
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(onSaveView).toHaveBeenCalledExactlyOnceWith(changes);
    expect(screen.getByRole('button', { name: 'Saving changes…' })).toBeDisabled();

    await act(async () => rejectSave(new Error('Request failed')));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save chart settings');
    expect(onOpenChange).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(onSaveView).toHaveBeenNthCalledWith(2, changes);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
