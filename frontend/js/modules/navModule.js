(function (global, $) {
  'use strict';

  const RRHH = (global.RRHH = global.RRHH || {});

  const MODULE_TITLES = {
    'upload-cv': 'Cargar y Evaluar Currículum (PDF)',
    profiles: 'Perfiles de Cargo y Criterios',
    reports: 'Reportes e Historial de Evaluaciones',
    users: 'Gestión de Usuarios de RRHH',
  };

  RRHH.NavModule = {
    currentModule: 'upload-cv',

    init(onModuleChange, onLogout) {
      this.onModuleChange = onModuleChange;
      this.onLogout = onLogout;

      $('.nav-module-link').on('click', (e) => {
        e.preventDefault();
        const mod = $(e.currentTarget).data('module');
        this.navigateTo(mod);
      });

      $('#logoutBtn').on('click', () => {
        if (typeof this.onLogout === 'function') {
          this.onLogout();
        }
      });
    },

    applyUserContext(user) {
      const isAdmin = user.role === 'ADMIN_RRHH';
      $('#sidebarUserName').text(user.fullName);
      $('#sidebarUserRole').html(RRHH.UI.renderRoleBadge(user.role, user.roleLabel));
      $('#topbarUserBadge').html(
        `${RRHH.UI.renderRoleBadge(user.role, user.roleLabel)} <span class="ms-2 text-muted small d-none d-md-inline">${RRHH.UI.escapeHtml(user.email)}</span>`
      );

      $('#navUsersItem').toggleClass('d-none', !isAdmin);
    },

    navigateTo(moduleName) {
      const user = RRHH.Storage.getUser();
      if (moduleName === 'users' && (!user || user.role !== 'ADMIN_RRHH')) {
        moduleName = 'upload-cv';
      }

      this.currentModule = moduleName;
      $('.nav-module-link').removeClass('active');
      $(`.nav-module-link[data-module="${moduleName}"]`).addClass('active');

      $('.app-module-section').addClass('d-none');
      $(`#module-${moduleName}`).removeClass('d-none');
      $('#topbarModuleTitle').text(MODULE_TITLES[moduleName] || 'Panel RRHH');

      if (typeof this.onModuleChange === 'function') {
        this.onModuleChange(moduleName);
      }
    },
  };
})(window, window.jQuery);
