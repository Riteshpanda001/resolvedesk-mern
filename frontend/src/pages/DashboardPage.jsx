import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Cloud, LifeBuoy, Plus, Users, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { roles, roleLabels } from '../constants/roles';
import { ticketLabels } from '../constants/tickets';
import { dashboardService } from '../services/dashboard';
import { ticketsService } from '../services/tickets';
import { getApiError } from '../services/http';
import { useAuth } from '../hooks/useAuth';
import { labelFor } from '../utils/format';
import { Button, ErrorState, LoadingState, PageHeader, StatCard } from '../components/ui';

function chartRows(distribution, labels = {}) {
  return Object.entries(distribution || {}).map(([key, value]) => ({
    name: labelFor(key, labels),
    value,
  }));
}

const DashboardCharts = lazy(() => import('../components/DashboardCharts'));

function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [recentTickets, setRecentTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  const load = useCallback(async () => {
    try {
      const [dashboard, recent] = await Promise.all([
        dashboardService.stats(),
        ticketsService.list({ page: 1, limit: 5, sortBy: 'createdAt', sortOrder: 'desc' }),
      ]);
      setStats(dashboard);
      setRecentTickets(recent.tickets || []);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load, retry]);

  if (!user) {
    return <LoadingState label="Loading dashboard" />;
  }

  const heading = user.role === roles.EMPLOYEE
    ? 'Your support overview'
    : user.role === roles.ENGINEER
      ? 'Engineering overview'
      : 'Service desk overview';
  const subtitle = user.role === roles.EMPLOYEE
    ? 'Track requests and see the latest updates from your support team.'
    : user.role === roles.ENGINEER
      ? 'A focused view of tickets assigned to you.'
      : 'Monitor tickets, service health and team workload.';

  if (loading) {
    return (
      <>
        <PageHeader title={heading} subtitle={subtitle} />
        <div className="stats-grid">{Array.from({ length: 4 }, (_, index) => <div className="card skeleton" style={{ height: 120 }} key={index} />)}</div>
        <LoadingState label="Loading dashboard" />
      </>
    );
  }
  if (error || !stats) {
    return (
      <>
        <PageHeader title={heading} subtitle={subtitle} />
        <ErrorState description={error} onRetry={() => {
          setError('');
          setLoading(true);
          setRetry((value) => value + 1);
        }} />
      </>
    );
  }

  const statCards = user.role === roles.ADMIN
    ? [
      { label: 'Total tickets', value: stats.totalTickets, icon: LifeBuoy, tone: 'blue' },
      { label: 'Open tickets', value: stats.openTickets, icon: Activity, tone: 'purple' },
      { label: 'Total users', value: stats.totalUsers, icon: Users, tone: 'green' },
      { label: 'Cloud incidents', value: stats.cloudIncidentStats?.total, icon: Cloud, tone: 'orange' },
    ]
    : user.role === roles.ENGINEER
      ? [
        { label: 'Assigned to you', value: stats.totalTickets, icon: LifeBuoy, tone: 'blue' },
        { label: 'Awaiting work', value: stats.pendingTickets, icon: Activity, tone: 'purple' },
        { label: 'In progress', value: stats.inProgressTickets, icon: Wrench, tone: 'orange' },
        { label: 'Critical tickets', value: stats.criticalIncidents, icon: AlertTriangle, tone: 'green' },
      ]
      : [
        { label: 'My tickets', value: stats.totalTickets, icon: LifeBuoy, tone: 'blue' },
        { label: 'Open', value: stats.openTickets, icon: Activity, tone: 'purple' },
        { label: 'In progress', value: stats.inProgressTickets, icon: Wrench, tone: 'orange' },
        { label: 'Resolved', value: stats.resolvedTickets, icon: CheckCircle2, tone: 'green' },
      ];
  const statusData = chartRows(stats.statusDistribution, ticketLabels);
  const priorityData = chartRows(stats.priorityDistribution);
  const categoryData = chartRows(stats.categoryDistribution, ticketLabels);
  const activity = stats.recentActivity || [];

  return (
    <>
      <PageHeader
        title={heading}
        subtitle={`${subtitle} Signed in as ${roleLabels[user.role] || 'ResolveDesk user'}.`}
        action={user.role !== roles.ENGINEER && (
          <Link to="/tickets/new"><Button icon={Plus}>Create ticket</Button></Link>
        )}
      />
      <section className="stats-grid" aria-label="Ticket statistics">
        {statCards.map((item) => <StatCard key={item.label} {...item} />)}
      </section>
      {user.role === roles.ADMIN && (
        <div className="metric-inline" style={{ marginBottom: 18 }}>
          <span className="metric-chip">Resolved tickets <strong>{stats.resolvedTickets}</strong></span>
          <span className="metric-chip">Closed tickets <strong>{stats.closedTickets}</strong></span>
          <span className="metric-chip">Average resolution <strong>{stats.averageResolutionTimeMs == null ? '—' : `${Math.round(stats.averageResolutionTimeMs / 3600000)}h`}</strong></span>
        </div>
      )}
      {user.role === roles.EMPLOYEE && (
        <div className="metric-inline" style={{ marginBottom: 18 }}>
          <span className="metric-chip">Assigned <strong>{stats.assignedTickets}</strong></span>
          <span className="metric-chip">Closed <strong>{stats.closedTickets}</strong></span>
        </div>
      )}
      <Suspense fallback={<LoadingState label="Loading dashboard charts" />}>
        <DashboardCharts
          statusData={statusData}
          priorityData={priorityData}
          categoryData={categoryData}
          activity={activity}
          recentTickets={recentTickets}
          isAdmin={user.role === roles.ADMIN}
          engineerWorkload={stats.engineerWorkload || []}
        />
      </Suspense>
    </>
  );
}

export { DashboardPage };
