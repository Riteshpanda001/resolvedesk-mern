module.exports = Object.freeze({
  TYPES: Object.freeze(['it_support', 'cloud_incident']),
  STATUSES: Object.freeze(['open', 'assigned', 'in_progress', 'resolved', 'closed']),
  PRIORITIES: Object.freeze(['low', 'medium', 'high', 'critical']),
  SEVERITIES: Object.freeze(['low', 'medium', 'high', 'critical']),
  CATEGORIES: Object.freeze([
    'hardware',
    'software',
    'network',
    'account_access',
    'cloud_infrastructure',
    'other',
  ]),
});
