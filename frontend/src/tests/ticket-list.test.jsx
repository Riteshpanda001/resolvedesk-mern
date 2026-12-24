import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TicketListPage } from '../pages/TicketListPage';

const serviceMocks = vi.hoisted(() => ({ list: vi.fn() }));

vi.mock('../services/tickets', () => ({
  ticketsService: serviceMocks,
}));
vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'admin-1', role: 'administrator' } }),
}));

function renderTicketList() {
  return render(
    <MemoryRouter>
      <TicketListPage />
    </MemoryRouter>,
  );
}

function emptyPage(page = 1) {
  return { tickets: [], pagination: { page, totalPages: 3, total: 21 } };
}

describe('ticket list filter reset and retry state', () => {
  beforeEach(() => {
    serviceMocks.list.mockReset();
  });

  it('clears filters and returns pagination to the first page', async () => {
    const user = userEvent.setup();
    serviceMocks.list.mockImplementation(async (params) => emptyPage(params.page));
    renderTicketList();

    await screen.findByText('No tickets yet');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by status' }), 'assigned');
    await waitFor(() => expect(serviceMocks.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'assigned' })));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by category' }), 'network');
    await waitFor(() => expect(serviceMocks.list).toHaveBeenLastCalledWith(expect.objectContaining({ category: 'network' })));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Sort tickets' }), 'priority:desc');
    await waitFor(() => expect(serviceMocks.list).toHaveBeenLastCalledWith(expect.objectContaining({
      sortBy: 'priority',
      sortOrder: 'desc',
    })));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(serviceMocks.list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 })));

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => expect(serviceMocks.list).toHaveBeenLastCalledWith({
      page: 1,
      limit: 10,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    }));
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Filter by status' })).toHaveValue('');
    expect(screen.getByRole('combobox', { name: 'Filter by category' })).toHaveValue('');
    expect(screen.getByRole('combobox', { name: 'Sort tickets' })).toHaveValue('createdAt:desc');
  });

  it('clears a prior error and exits loading after a successful filter reset', async () => {
    const user = userEvent.setup();
    let finishClearRequest;
    serviceMocks.list
      .mockResolvedValueOnce(emptyPage())
      .mockRejectedValueOnce(new Error('Temporary failure'))
      .mockImplementationOnce(() => new Promise((resolve) => {
        finishClearRequest = resolve;
      }));
    renderTicketList();

    await screen.findByText('No tickets yet');
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter by status' }), { target: { value: 'assigned' } });
    expect(await screen.findByText('Temporary failure')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByRole('status', { name: 'Loading tickets' })).toBeInTheDocument();
    finishClearRequest(emptyPage());
    await screen.findByText('No tickets yet');
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(screen.queryByRole('status', { name: 'Loading tickets' })).not.toBeInTheDocument();
  });

  it('clears a stale error after a successful retry', async () => {
    const user = userEvent.setup();
    serviceMocks.list
      .mockRejectedValueOnce(new Error('Temporary failure'))
      .mockResolvedValueOnce(emptyPage());
    renderTicketList();

    expect(await screen.findByText('Temporary failure')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    await screen.findByText('No tickets yet');
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(screen.queryByRole('status', { name: 'Loading tickets' })).not.toBeInTheDocument();
  });
});
