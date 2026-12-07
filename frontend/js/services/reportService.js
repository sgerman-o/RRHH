(function (global) {
  'use strict';

  const RRHH = (global.RRHH = global.RRHH || {});

  RRHH.ReportService = {
    getSummary(filters = {}) {
      return RRHH.ApiClient.get('/reports/summary', cleanFilters(filters));
    },
    listEvaluations(filters = {}) {
      return RRHH.ApiClient.get('/reports/evaluations', cleanFilters(filters));
    },
    getEvaluationDetail(id) {
      return RRHH.ApiClient.get(`/reports/evaluations/${id}`);
    },
    deleteEvaluation(id) {
      return RRHH.ApiClient.delete(`/reports/evaluations/${id}`);
    },
  };

  function cleanFilters(filters) {
    const out = {};
    Object.keys(filters).forEach((key) => {
      const val = filters[key];
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        out[key] = val;
      }
    });
    return out;
  }
})(window);
