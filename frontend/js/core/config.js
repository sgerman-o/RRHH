(function (global) {
  'use strict';

  const RRHH = (global.RRHH = global.RRHH || {});

  const DEFAULT_API_BASE_URL = 'http://localhost:3001/api';

  RRHH.Config = {
    DEFAULT_API_BASE_URL,
    getApiBaseUrl() {
      const saved = global.localStorage.getItem('rrhh_api_base_url');
      return (saved && saved.trim()) ? saved.trim().replace(/\/+$/, '') : DEFAULT_API_BASE_URL;
    },
    setApiBaseUrl(url) {
      const cleaned = String(url || '').trim().replace(/\/+$/, '');
      if (cleaned) {
        global.localStorage.setItem('rrhh_api_base_url', cleaned);
      } else {
        global.localStorage.removeItem('rrhh_api_base_url');
      }
    },
  };
})(window);
