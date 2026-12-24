import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDate, labelFor } from '../utils/format';
import { StatusBadge } from './Badges';
import { Card, EmptyState } from './ui';

const chartColors = ['#2563eb', '#7c3aed', '#d97706', '#16a34a', '#64748b', '#dc2626'];

function DashboardCharts({ statusData, priorityData, categoryData, activity, recentTickets, isAdmin, engineerWorkload = [] }) {
  return (
    <>
      <div className="dashboard-grid">
        <Card title="Ticket status" action={<Link to="/tickets" className="table-secondary">View tickets <ArrowUpRight size={12} style={{ verticalAlign: 'middle' }} /></Link>}>
          {statusData.every((row) => row.value === 0)
            ? <EmptyState title="No ticket activity yet" description="Your ticket status distribution will appear here." />
            : (
              <div className="chart-wrap" role="img" aria-label="Ticket status distribution chart">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={58} outerRadius={88} paddingAngle={3}>
                      {statusData.map((entry, index) => <Cell key={entry.name} fill={chartColors[index % chartColors.length]} />)}
                    </Pie>
                    <Tooltip />
                    <Legend verticalAlign="bottom" height={32} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
        </Card>
        <Card title="Recent tickets" action={<Link to="/tickets" className="table-secondary">See all</Link>}>
          {recentTickets.length === 0
            ? <EmptyState title="No tickets yet" description="New requests and incidents will appear here." />
            : recentTickets.map((ticket) => (
              <Link to={`/tickets/${ticket.id}`} className="recent-row" key={ticket.id}>
                <div>
                  <div className="recent-title">{ticket.title}</div>
                  <div className="recent-subtitle">{ticket.ticketNumber} · {formatDate(ticket.updatedAt)}</div>
                </div>
                <StatusBadge status={ticket.status} />
              </Link>
            ))}
        </Card>
      </div>
      <div className="dashboard-lower">
        <Card title="Priority distribution">
          {priorityData.every((row) => row.value === 0)
            ? <EmptyState title="No priority data" />
            : (
              <div className="chart-wrap" role="img" aria-label="Ticket priority chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={priorityData} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Bar dataKey="value" name="Tickets" fill="#2563eb" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
        </Card>
        <Card title="Recent activity">
          {activity.length === 0
            ? <EmptyState title="No recent activity" description="Ticket updates will appear here." />
            : activity.slice(0, 7).map((item) => (
              <Link className="recent-row" to={`/tickets/${item.ticket?.id}`} key={item.id}>
                <div>
                  <div className="recent-title">{labelFor(item.action)}</div>
                  <div className="recent-subtitle">{item.actor?.name || 'A team member'} · {item.ticket?.ticketNumber || 'Ticket'} · {formatDate(item.createdAt, { time: true })}</div>
                </div>
                <ArrowUpRight size={14} color="#94a3b8" aria-hidden="true" />
              </Link>
            ))}
        </Card>
      </div>
      {isAdmin && (
        <Card title="Category distribution" bodyClassName="chart-wrap" style={{ marginTop: 18 }}>
          {categoryData.every((row) => row.value === 0)
            ? <EmptyState title="No categories to display" />
            : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData} margin={{ top: 10, right: 10, left: -18, bottom: 25 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 9 }} axisLine={false} tickLine={false} angle={-15} textAnchor="end" interval={0} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="value" name="Tickets" fill="#7c3aed" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
        </Card>
      )}
      {isAdmin && (
        <Card title="Engineer workload" style={{ marginTop: 18 }}>
          {engineerWorkload.length === 0
            ? <EmptyState title="No active engineers" description="Active support engineers will appear here." />
            : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Engineer</th><th>Assigned</th><th>In progress</th><th>Resolved</th></tr></thead>
                  <tbody>
                    {engineerWorkload.map((entry) => (
                      <tr key={entry.engineer.id}>
                        <td><span className="table-primary">{entry.engineer.name}</span></td>
                        <td>{entry.assignedTickets}</td>
                        <td>{entry.inProgressTickets}</td>
                        <td>{entry.resolvedTickets}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </Card>
      )}
    </>
  );
}

export default DashboardCharts;
