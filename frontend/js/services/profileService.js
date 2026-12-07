(function (global) {
  'use strict';

  const RRHH = (global.RRHH = global.RRHH || {});

  RRHH.ProfileService = {
    list(onlyActive = false) {
      return RRHH.ApiClient.get('/profiles', onlyActive ? { active: 'true' } : null);
    },
    getById(id) {
      return RRHH.ApiClient.get(`/profiles/${id}`);
    },
    create(payload) {
      return RRHH.ApiClient.post('/profiles', payload);
    },
    update(id, payload) {
      return RRHH.ApiClient.put(`/profiles/${id}`, payload);
    },
    setActive(id, isActive) {
      return RRHH.ApiClient.patch(`/profiles/${id}/status`, { isActive });
    },
    remove(id) {
      return RRHH.ApiClient.delete(`/profiles/${id}`);
    },
  };
})(window);
