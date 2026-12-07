(function (global, $) {
  'use strict';

  const RRHH = (global.RRHH = global.RRHH || {});

  RRHH.AuthModule = {
    init(onAuthenticated) {
      this.onAuthenticated = onAuthenticated;
      this.bindEvents();
      this.loadApiUrlConfig();
      this.checkApiHealth();
    },

    bindEvents() {
      $('#loginForm').on('submit', (e) => {
        e.preventDefault();
        this.handleLogin();
      });

      $('.btn-demo-fill').on('click', function () {
        $('#loginEmail').val($(this).data('email'));
        $('#loginPassword').val($(this).data('password'));
        $('#loginErrorAlert').addClass('d-none');
      });

      $('#saveApiUrlBtn').on('click', () => {
        const url = $('#apiUrlInput').val();
        RRHH.Config.setApiBaseUrl(url);
        RRHH.UI.showToast('URL de la API actualizada.', 'info');
        this.checkApiHealth();
      });
    },

    loadApiUrlConfig() {
      $('#apiUrlInput').val(RRHH.Config.getApiBaseUrl());
    },

    checkApiHealth() {
      const badge = $('#apiHealthBadge');
      badge
        .removeClass('text-bg-success text-bg-danger')
        .addClass('text-bg-secondary')
        .text('Verificando API...');

      RRHH.AuthService.checkHealth()
        .done((res) => {
          const version = res?.data?.nodeVersion || '';
          badge
            .removeClass('text-bg-secondary text-bg-danger')
            .addClass('text-bg-success')
            .text(`API JSON en línea (${version})`);
        })
        .fail(() => {
          badge
            .removeClass('text-bg-secondary text-bg-success')
            .addClass('text-bg-danger')
            .text('API desconectada');
        });
    },

    handleLogin() {
      const email = $('#loginEmail').val().trim();
      const password = $('#loginPassword').val();
      const btn = $('#loginSubmitBtn');
      const alertBox = $('#loginErrorAlert');

      alertBox.addClass('d-none').text('');
      btn.prop('disabled', true).html('<span class="spinner-border spinner-border-sm me-2"></span>Ingresando...');

      RRHH.AuthService.login(email, password)
        .done((res) => {
          const { token, user } = res.data;
          RRHH.Storage.setSession(token, user);
          RRHH.UI.showToast(`Bienvenido, ${user.fullName}`);
          if (typeof this.onAuthenticated === 'function') {
            this.onAuthenticated(user);
          }
        })
        .fail((err) => {
          alertBox.removeClass('d-none').text(err.message || 'Error al iniciar sesión');
        })
        .always(() => {
          btn.prop('disabled', false).html('<i class="bi bi-box-arrow-in-right me-2"></i>Iniciar Sesión');
        });
    },

    showLogin() {
      $('#appShell').addClass('d-none');
      $('#loginView').removeClass('d-none');
      this.checkApiHealth();
    },
  };
})(window, window.jQuery);
