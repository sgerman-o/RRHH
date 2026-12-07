(function (global, $) {
  'use strict';

  const RRHH = (global.RRHH = global.RRHH || {});

  RRHH.App = {
    start() {
      RRHH.AuthModule.init((user) => this.enterWorkspace(user));
      RRHH.NavModule.init(
        (moduleName) => this.handleModuleLoaded(moduleName),
        () => this.logout()
      );
      RRHH.UploadCvModule.init();
      RRHH.ProfilesModule.init();
      RRHH.ReportsModule.init();
      RRHH.UsersModule.init();

      $(global.document).on('rrhh:unauthorized', () => {
        RRHH.Storage.clearSession();
        RRHH.AuthModule.showLogin();
        RRHH.UI.showToast('Su sesión expiró. Inicie sesión nuevamente.', 'warning');
      });

      this.restoreSession();
    },

    restoreSession() {
      const token = RRHH.Storage.getToken();
      if (!token) {
        RRHH.AuthModule.showLogin();
        return;
      }

      RRHH.AuthService.me()
        .done((res) => {
          const user = res.data.user;
          RRHH.Storage.setSession(token, user);
          this.enterWorkspace(user);
        })
        .fail(() => {
          RRHH.Storage.clearSession();
          RRHH.AuthModule.showLogin();
        });
    },

    enterWorkspace(user) {
      $('#loginView').addClass('d-none');
      $('#appShell').removeClass('d-none');
      RRHH.NavModule.applyUserContext(user);
      RRHH.NavModule.navigateTo('upload-cv');
    },

    handleModuleLoaded(moduleName) {
      if (moduleName === 'upload-cv') {
        RRHH.UploadCvModule.load();
      } else if (moduleName === 'profiles') {
        RRHH.ProfilesModule.load();
      } else if (moduleName === 'reports') {
        RRHH.ReportsModule.load();
      } else if (moduleName === 'users') {
        RRHH.UsersModule.load();
      }
    },

    logout() {
      RRHH.Storage.clearSession();
      RRHH.AuthModule.showLogin();
      RRHH.UI.showToast('Sesión cerrada correctamente.', 'info');
    },
  };

  $(function () {
    RRHH.App.start();
  });
})(window, window.jQuery);
