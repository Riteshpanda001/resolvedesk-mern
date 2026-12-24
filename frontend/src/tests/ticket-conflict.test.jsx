import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { RequireAuth } from '../routes/Guards';
import { AppLayout } from '../layouts/AppLayout';
import { TicketDetailPage } from '../pages/TicketDetailPage';
import { roles } from '../constants/roles';

const authMocks = vi.hoisted(() => ({ login: vi.fn(), register: vi.fn(), me: vi.fn() }));
const ticketMocks = vi.hoisted(() => ({
  get: vi.fn(),
  listComments: vi.fn(),
  listActivity: vi.fn(),
  changeStatus: vi.fn(),
}));

vi.mock('../services/auth', () => ({ authService: authMocks }));
vi.mock('../services/tickets', () => ({ ticketsService: ticketMocks }));

const ticket = {
  id: 'ticket-1',
  ticketNumber: 'RD-000001',
  title: 'Assigned test ticket',
  description: 'A test incident assigned to an engineer.',
  type: 'it_support',
  category: 'software',
  status: 'assigned',
  priority: 'high',
  severity: 'medium',
  createdBy: 'employee-1',
  createdByUser: { id: 'employee-1', name: 'Employee Example', role: roles.EMPLOYEE },
  assignedTo: 'engineer-1',
  assignedToUser: { id: 'engineer-1', name: 'Engineer Example', role: roles.ENGINEER },
  version: 4,
  createdAt: '2025-01-01T00:00:00.000Z',
  updatedAt: '2025-01-01T00:00:00.000Z',
};

describe('ticket stale-version handling', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.sessionStorage.setItem('resolvedesk.session-token', 'test-token');
    authMocks.me.mockReset().mockResolvedValue({
      user: { id: 'engineer-1', name: 'Engineer Example', role: roles.ENGINEER, department: 'IT' },
    });
    ticketMocks.get.mockReset().mockResolvedValue({ ticket, etag: '"4"' });
    ticketMocks.listComments.mockReset().mockResolvedValue({ comments: [], pagination: { page: 1, totalPages: 1, total: 0 } });
    ticketMocks.listActivity.mockReset().mockResolvedValue({ activities: [], pagination: { page: 1, totalPages: 1, total: 0 } });
    ticketMocks.changeStatus.mockReset().mockRejectedValue({
      response: { status: 409, data: { error: { message: 'Ticket was changed by another request; reload and retry.' } } },
    });
  });

  it('offers a reload when the backend rejects a stale ticket version', async () => {
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/tickets/ticket-1']}>
          <Routes>
            <Route element={<RequireAuth />}>
              <Route element={<AppLayout />}>
                <Route path="/tickets/:ticketId" element={<TicketDetailPage />} />
              </Route>
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );
    expect(screen.queryByRole('button', { name: 'Assign engineer' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Close ticket' })).not.toBeInTheDocument();
    expect(await screen.findByText('Employee · Employee Example')).toBeInTheDocument();
    expect(await screen.findByText('IT Support Engineer · Engineer Example')).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Start work' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This ticket changed');
    expect(screen.getByRole('button', { name: 'Reload latest' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reload latest' }));
    await waitFor(() => expect(ticketMocks.get).toHaveBeenCalledTimes(2));
  });
});
