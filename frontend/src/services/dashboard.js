import api, { responseData } from './http';

export const dashboardService = {
  async stats() {
    return responseData(await api.get('/dashboard/stats')).stats;
  },
};
