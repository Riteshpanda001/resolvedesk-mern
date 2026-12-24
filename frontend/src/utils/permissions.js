import { roles } from '../constants/roles';

function sameId(first, second) {
  return Boolean(first && second && String(first) === String(second));
}

export function canCreateTicket(user) {
  return [roles.EMPLOYEE, roles.ADMIN].includes(user?.role);
}

export function canEditTicket(user, ticket) {
  if (!user || !ticket) return false;
  if (user.role === roles.ADMIN) return true;
  if (user.role === roles.EMPLOYEE) {
    return sameId(ticket.createdBy, user.id) && ['open', 'assigned'].includes(ticket.status);
  }
  return user.role === roles.ENGINEER
    && sameId(ticket.assignedTo, user.id)
    && ['assigned', 'in_progress'].includes(ticket.status);
}

export function canStartTicket(user, ticket) {
  return Boolean(ticket && ['assigned'].includes(ticket.status)
    && (user?.role === roles.ADMIN
      || (user?.role === roles.ENGINEER && sameId(ticket.assignedTo, user.id))));
}

export function canResolveTicket(user, ticket) {
  return Boolean(ticket && ticket.status === 'in_progress'
    && (user?.role === roles.ADMIN
      || (user?.role === roles.ENGINEER && sameId(ticket.assignedTo, user.id))));
}

export function canCloseTicket(user, ticket) {
  return Boolean(ticket && ticket.status === 'resolved'
    && (user?.role === roles.ADMIN
      || (user?.role === roles.EMPLOYEE && sameId(ticket.createdBy, user.id))));
}

export function canReopenTicket(user, ticket) {
  return Boolean(ticket && ['resolved', 'closed'].includes(ticket.status)
    && (user?.role === roles.ADMIN
      || (user?.role === roles.EMPLOYEE && sameId(ticket.createdBy, user.id))));
}

export function canAssignTicket(user, ticket) {
  return user?.role === roles.ADMIN && ticket && ['open', 'assigned'].includes(ticket.status);
}
