import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDate, labelFor } from '../utils/format';
import { PriorityBadge, StatusBadge } from './Badges';
import { EmptyState } from './ui';

export function TicketTable({ tickets = [], emptyTitle = 'No tickets found', emptyDescription }) {
  if (!tickets.length) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Ticket</th>
            <th>Type / category</th>
            <th>Priority</th>
            <th>Status</th>
            <th>Updated</th>
            <th><span className="sr-only">Open</span></th>
          </tr>
        </thead>
        <tbody>
          {tickets.map((ticket) => (
            <tr key={ticket.id}>
              <td>
                <Link to={`/tickets/${ticket.id}`}>
                  <div className="table-primary">{ticket.title}</div>
                  <div className="table-secondary">{ticket.ticketNumber}</div>
                </Link>
              </td>
              <td>
                <div>{labelFor(ticket.type)}</div>
                <div className="table-secondary">{labelFor(ticket.category)}</div>
              </td>
              <td><PriorityBadge priority={ticket.priority} /></td>
              <td><StatusBadge status={ticket.status} /></td>
              <td>{formatDate(ticket.updatedAt)}</td>
              <td>
                <Link className="icon-btn" to={`/tickets/${ticket.id}`} aria-label={`Open ${ticket.ticketNumber}`}>
                  <ArrowUpRight size={15} />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
