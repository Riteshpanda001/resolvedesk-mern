import { labelFor } from '../utils/format';

export function StatusBadge({ status }) {
  return <span className={`badge badge-status-${status}`}>{labelFor(status)}</span>;
}

export function PriorityBadge({ priority }) {
  return <span className={`badge badge-priority-${priority}`}>{labelFor(priority)}</span>;
}
