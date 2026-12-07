(function (global) {
  'use strict';

  const RRHH = (global.RRHH = global.RRHH || {});

  RRHH.EvaluationService = {
    evaluatePdf(formData) {
      return RRHH.ApiClient.uploadFormData('/evaluations', formData);
    },
  };
})(window);
