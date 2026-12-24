import api, { responseData } from './http';

function ticketResult(response) {
  return {
    ticket: responseData(response).ticket,
    etag: response.headers.etag,
  };
}

function withVersion(etag) {
  if (!etag) throw new Error('A current ticket ETag is required before updating this ticket.');
  return { headers: { 'If-Match': etag } };
}

export const ticketsService = {
  async list(params = {}) {
    return responseData(await api.get('/tickets', { params }));
  },
  async get(id) {
    const response = await api.get(`/tickets/${encodeURIComponent(id)}`);
    return ticketResult(response);
  },
  async create(input) {
    return ticketResult(await api.post('/tickets', input));
  },
  async update(id, etag, input) {
    return ticketResult(await api.patch(`/tickets/${encodeURIComponent(id)}`, input, withVersion(etag)));
  },
  async assign(id, etag, engineerId) {
    return ticketResult(await api.post(
      `/tickets/${encodeURIComponent(id)}/assign`,
      { engineerId },
      withVersion(etag),
    ));
  },
  async changeStatus(id, etag, status, resolutionNotes) {
    return ticketResult(await api.patch(
      `/tickets/${encodeURIComponent(id)}/status`,
      { status, ...(resolutionNotes ? { resolutionNotes } : {}) },
      withVersion(etag),
    ));
  },
  async close(id, etag) {
    return ticketResult(await api.post(`/tickets/${encodeURIComponent(id)}/close`, {}, withVersion(etag)));
  },
  async reopen(id, etag) {
    return ticketResult(await api.post(`/tickets/${encodeURIComponent(id)}/reopen`, {}, withVersion(etag)));
  },
  async listComments(id, params = {}) {
    return responseData(await api.get(`/tickets/${encodeURIComponent(id)}/comments`, { params }));
  },
  async addComment(id, body) {
    return responseData(await api.post(`/tickets/${encodeURIComponent(id)}/comments`, { body }));
  },
  async listActivity(id, params = {}) {
    return responseData(await api.get(`/tickets/${encodeURIComponent(id)}/activity`, { params }));
  },
};
