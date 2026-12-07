(function (global) {
  'use strict';

  const RRHH = (global.RRHH = global.RRHH || {});
  const TOKEN_KEY = 'rrhh_auth_token';
  const USER_KEY = 'rrhh_auth_user';

  RRHH.Storage = {
    getToken() {
      return global.localStorage.getItem(TOKEN_KEY) || '';
    },
    getUser() {
      const raw = global.localStorage.getItem(USER_KEY);
      if (!raw) return null;
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    },
    setSession(token, user) {
      global.localStorage.setItem(TOKEN_KEY, token);
      global.localStorage.setItem(USER_KEY, JSON.stringify(user));
    },
    clearSession() {
      global.localStorage.removeItem(TOKEN_KEY);
      global.localStorage.removeItem(USER_KEY);
    },
  };
})(window);
