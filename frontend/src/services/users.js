import api, { responseData } from './http';

export const usersService = {
  async list(params = {}) {
    return responseData(await api.get('/users', { params }));
  },
  async create(input) {
    return responseData(await api.post('/users', input)).user;
  },
  async update(id, input) {
    return responseData(await api.patch(`/users/${encodeURIComponent(id)}`, input)).user;
  },
};
