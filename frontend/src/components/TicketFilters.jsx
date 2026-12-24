import { Search, X } from 'lucide-react';
import { ticketCategories, ticketPriorities, ticketSeverities, ticketStatuses, ticketTypes, ticketLabels } from '../constants/tickets';
import { labelFor } from '../utils/format';

export function TicketFilters({ filters, onChange, onClear }) {
  return (
    <div className="toolbar">
      <label className="toolbar-search">
        <Search size={15} aria-hidden="true" />
        <span className="sr-only">Search tickets</span>
        <input
          className="input"
          type="search"
          value={filters.q || ''}
          maxLength={150}
          placeholder="Search tickets…"
          onChange={(event) => onChange('q', event.target.value)}
        />
      </label>
      <div className="filter-row">
        <select className="select" aria-label="Filter by status" value={filters.status || ''} onChange={(event) => onChange('status', event.target.value)}>
          <option value="">All statuses</option>
          {ticketStatuses.map((value) => <option key={value} value={value}>{labelFor(value, ticketLabels)}</option>)}
        </select>
        <select className="select" aria-label="Filter by type" value={filters.type || ''} onChange={(event) => onChange('type', event.target.value)}>
          <option value="">All types</option>
          {ticketTypes.map((value) => <option key={value} value={value}>{labelFor(value, ticketLabels)}</option>)}
        </select>
        <select className="select" aria-label="Filter by priority" value={filters.priority || ''} onChange={(event) => onChange('priority', event.target.value)}>
          <option value="">All priorities</option>
          {ticketPriorities.map((value) => <option key={value} value={value}>{labelFor(value)}</option>)}
        </select>
        <select className="select" aria-label="Filter by severity" value={filters.severity || ''} onChange={(event) => onChange('severity', event.target.value)}>
          <option value="">All severities</option>
          {ticketSeverities.map((value) => <option key={value} value={value}>{labelFor(value)}</option>)}
        </select>
        <select className="select" aria-label="Filter by category" value={filters.category || ''} onChange={(event) => onChange('category', event.target.value)}>
          <option value="">All categories</option>
          {ticketCategories.map((value) => <option key={value} value={value}>{labelFor(value, ticketLabels)}</option>)}
        </select>
        <select className="select" aria-label="Sort tickets" value={`${filters.sortBy || 'createdAt'}:${filters.sortOrder || 'desc'}`} onChange={(event) => {
          const [sortBy, sortOrder] = event.target.value.split(':');
          onChange('sortBy', sortBy);
          onChange('sortOrder', sortOrder);
        }}>
          <option value="createdAt:desc">Newest first</option>
          <option value="createdAt:asc">Oldest first</option>
          <option value="updatedAt:desc">Recently updated</option>
          <option value="priority:desc">Priority</option>
          <option value="ticketNumber:desc">Ticket number</option>
        </select>
        <button className="btn btn-quiet" type="button" onClick={onClear} aria-label="Clear filters">
          <X size={14} /> Clear
        </button>
      </div>
    </div>
  );
}
