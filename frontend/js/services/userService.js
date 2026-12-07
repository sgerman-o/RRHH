(function (global) {
  'use strict';

  const RRHH = (global.RRHH = global.RRHH || {});

  RRHH.UserService = {
    list() {
      return RRHH.ApiClient.get('/users');
    },
    create(payload) {
      return RRHH.ApiClient.post('/users', payload);
    },
    setStatus(id, isActive) {
      return RRHH.ApiClient.patch(`/users/${id}/status`, { isActive });
    },
  };
})(window);
