export const ticketStatuses = Object.freeze([
  'open',
  'assigned',
  'in_progress',
  'resolved',
  'closed',
]);

export const ticketTypes = Object.freeze(['it_support', 'cloud_incident']);
export const ticketPriorities = Object.freeze(['low', 'medium', 'high', 'critical']);
export const ticketSeverities = Object.freeze(['low', 'medium', 'high', 'critical']);
export const ticketCategories = Object.freeze([
  'hardware',
  'software',
  'network',
  'account_access',
  'cloud_infrastructure',
  'other',
]);

export const ticketLabels = Object.freeze({
  it_support: 'IT support',
  cloud_incident: 'Cloud incident',
  account_access: 'Account access',
  cloud_infrastructure: 'Cloud infrastructure',
  in_progress: 'In progress',
});
