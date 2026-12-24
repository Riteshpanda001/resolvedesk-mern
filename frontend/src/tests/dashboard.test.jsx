import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/auth-context';
import { DashboardPage } from '../pages/DashboardPage';
import DashboardCharts from '../components/DashboardCharts';
import { roles } from '../constants/roles';

const dashboardMocks = vi.hoisted(() => ({ stats: vi.fn() }));
const ticketMocks = vi.hoisted(() => ({ list: vi.fn() }));

vi.mock('../services/dashboard', () => ({ dashboardService: dashboardMocks }));
vi.mock('../services/tickets', () => ({ ticketsService: ticketMocks }));

const emptyStats = {
  totalTickets: 0,
  openTickets: 0,
  assignedTickets: 0,
  inProgressTickets: 0,
  resolvedTickets: 0,
  closedTickets: 0,
  statusDistribution: { open: 0, assigned: 0, in_progress: 0, resolved: 0, closed: 0 },
  priorityDistribution: { low: 0, medium: 0, high: 0, critical: 0 },
  categoryDistribution: { hardware: 0, software: 0, network: 0, account_access: 0, cloud_infrastructure: 0, other: 0 },
  recentActivity: [],
};

function renderDashboard() {
  return render(
    <AuthContext.Provider value={{
      user: { id: 'employee-1', name: 'Taylor Employee', role: roles.EMPLOYEE, department: 'Operations' },
      token: null,
      loading: false,
      sessionError: null,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      retrySession: vi.fn(),
    }}>
      <MemoryRouter><DashboardPage /></MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('dashboard states', () => {
  beforeEach(() => {
    dashboardMocks.stats.mockReset();
    ticketMocks.list.mockReset();
  });

  it('shows role-scoped metrics and empty states without fabricated ticket data', async () => {
    dashboardMocks.stats.mockResolvedValue(emptyStats);
    ticketMocks.list.mockResolvedValue({ tickets: [], pagination: { page: 1, totalPages: 1, total: 0 } });
    renderDashboard();
    expect(await screen.findByText('My tickets')).toBeInTheDocument();
    expect(screen.getByText('Your support overview')).toBeInTheDocument();

    const statistics = screen.getByRole('region', { name: 'Ticket statistics' });
    expect(within(statistics).getByText('Open')).toBeInTheDocument();
    expect(within(statistics).getByText('In progress')).toBeInTheDocument();
    expect(within(statistics).getByText('Resolved')).toBeInTheDocument();
    expect(within(statistics).getAllByText('0')).toHaveLength(4);

    expect(await screen.findByText('No tickets yet')).toBeInTheDocument();
    expect(await screen.findByText('No ticket activity yet')).toBeInTheDocument();
    expect(await screen.findByText('No priority data')).toBeInTheDocument();
    expect(screen.queryByLabelText('Loading dashboard charts')).not.toBeInTheDocument();
  });

  it('shows a loading state while dashboard services are pending', async () => {
    dashboardMocks.stats.mockReturnValue(new Promise(() => {}));
    ticketMocks.list.mockReturnValue(new Promise(() => {}));
    renderDashboard();
    expect(await screen.findByText('Loading dashboard…')).toBeInTheDocument();
  });

  it('renders an actionable error when the dashboard API fails', async () => {
    dashboardMocks.stats.mockRejectedValue(new Error('network down'));
    ticketMocks.list.mockResolvedValue({ tickets: [], pagination: { page: 1, totalPages: 1, total: 0 } });
    renderDashboard();
    expect(await screen.findByText('We could not load this data')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

describe('dashboard chart empty states', () => {
  it('shows explicit empty states instead of fabricated ticket data', () => {
    render(
      <MemoryRouter>
        <DashboardCharts
          statusData={[{ name: 'Open', value: 0 }]}
          priorityData={[{ name: 'Low', value: 0 }]}
          categoryData={[{ name: 'Software', value: 0 }]}
          recentTickets={[]}
          activity={[]}
          engineerWorkload={[{
            engineer: { id: 'engineer-1', name: 'Engineer One' },
            assignedTickets: 2,
            inProgressTickets: 1,
            resolvedTickets: 3,
          }]}
          isAdmin
        />
      </MemoryRouter>,
    );
    expect(screen.getByText('No tickets yet')).toBeInTheDocument();
    expect(screen.getByText('No recent activity')).toBeInTheDocument();
    expect(screen.getByText('No priority data')).toBeInTheDocument();
    expect(screen.getByText('No categories to display')).toBeInTheDocument();
    expect(screen.getByText('Engineer One')).toBeInTheDocument();
    expect(screen.getByText('Assigned')).toBeInTheDocument();
  });
});
