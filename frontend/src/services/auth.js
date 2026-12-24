import api, { responseData } from './http';

export const authService = {
  async login(credentials) {
    return responseData(await api.post('/auth/login', credentials));
  },
  async register(details) {
    return responseData(await api.post('/auth/register', details));
  },
  async me() {
    return responseData(await api.get('/auth/me'));
  },
};
