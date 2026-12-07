(function (global, $) {
  'use strict';

  const RRHH = (global.RRHH = global.RRHH || {});

  function buildErrorMessage(jqXHR) {
    if (jqXHR.responseJSON && jqXHR.responseJSON.message) {
      return jqXHR.responseJSON.message;
    }
    if (jqXHR.status === 0) {
      return 'No se pudo conectar con la API del backend. Verifique que esté ejecutándose.';
    }
    return `Error HTTP ${jqXHR.status}: ${jqXHR.statusText || 'Error de comunicación'}`;
  }

  /**
   * Cliente HTTP desacoplado basado en jQuery $.ajax.
   * Consume exclusivamente respuestas JSON del backend.
   */
  RRHH.ApiClient = {
    request({ method = 'GET', path, data = null, isFormData = false, skipAuthRedirect = false }) {
      const baseUrl = RRHH.Config.getApiBaseUrl();
      const token = RRHH.Storage.getToken();

      const ajaxOptions = {
        url: `${baseUrl}${path}`,
        method,
        dataType: 'json',
        headers: {},
      };

      if (token) {
        ajaxOptions.headers.Authorization = `Bearer ${token}`;
      }

      if (isFormData) {
        ajaxOptions.data = data;
        ajaxOptions.processData = false;
        ajaxOptions.contentType = false;
      } else if (data !== null && method !== 'GET') {
        ajaxOptions.data = JSON.stringify(data);
        ajaxOptions.contentType = 'application/json; charset=utf-8';
      } else if (data !== null && method === 'GET') {
        ajaxOptions.data = data;
      }

      const deferred = $.Deferred();

      $.ajax(ajaxOptions)
        .done((response) => {
          if (response && response.ok === false) {
            deferred.reject(new Error(response.message || 'Respuesta inválida de la API'));
            return;
          }
          deferred.resolve(response);
        })
        .fail((jqXHR) => {
          if (jqXHR.status === 401 && !skipAuthRedirect) {
            $(global.document).trigger('rrhh:unauthorized');
          }
          deferred.reject(new Error(buildErrorMessage(jqXHR)));
        });

      return deferred.promise();
    },

    get(path, query = null) {
      return this.request({ method: 'GET', path, data: query });
    },

    post(path, body, options = {}) {
      return this.request({ method: 'POST', path, data: body, ...options });
    },

    put(path, body) {
      return this.request({ method: 'PUT', path, data: body });
    },

    patch(path, body) {
      return this.request({ method: 'PATCH', path, data: body });
    },

    delete(path) {
      return this.request({ method: 'DELETE', path });
    },

    uploadFormData(path, formData) {
      return this.request({ method: 'POST', path, data: formData, isFormData: true });
    },
  };
})(window, window.jQuery);
