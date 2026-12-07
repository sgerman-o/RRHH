(function (global) {
  'use strict';

  const RRHH = (global.RRHH = global.RRHH || {});

  RRHH.AuthService = {
    login(email, password) {
      return RRHH.ApiClient.post('/auth/login', { email, password }, { skipAuthRedirect: true });
    },
    me() {
      return RRHH.ApiClient.get('/auth/me');
    },
    checkHealth() {
      return RRHH.ApiClient.get('/health');
    },
  };
})(window);
