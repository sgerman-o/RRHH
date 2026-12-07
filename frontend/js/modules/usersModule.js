(function (global, $) {
  'use strict';

  const RRHH = (global.RRHH = global.RRHH || {});

  RRHH.UsersModule = {
    modalInstance: null,

    init() {
      const modalEl = document.getElementById('userModal');
      if (modalEl) {
        this.modalInstance = new global.bootstrap.Modal(modalEl);
      }
      this.bindEvents();
    },

    bindEvents() {
      $('#btnNewUser').on('click', () => {
        $('#userForm')[0].reset();
        if (this.modalInstance) this.modalInstance.show();
      });

      $('#userForm').on('submit', (e) => {
        e.preventDefault();
        this.createUser();
      });

      $('#usersTableBody').on('click', '.btn-toggle-user', (e) => {
        const id = Number($(e.currentTarget).data('id'));
        const nextActive = $(e.currentTarget).data('next-active') === true;
        RRHH.UserService.setStatus(id, nextActive)
          .done((res) => {
            RRHH.UI.showToast(res.message);
            this.load();
          })
          .fail((err) => RRHH.UI.showToast(err.message, 'danger'));
      });
    },

    load() {
      const user = RRHH.Storage.getUser();
      if (!user || user.role !== 'ADMIN_RRHH') return;

      RRHH.UserService.list()
        .done((res) => {
          const users = res.data.users || [];
          const tbody = $('#usersTableBody');
          const rows = users
            .map((u) => {
              const isSelf = u.id === user.id;
              return `
                <tr>
                  <td class="fw-semibold">${RRHH.UI.escapeHtml(u.fullName)}</td>
                  <td>${RRHH.UI.escapeHtml(u.email)}</td>
                  <td>${RRHH.UI.renderRoleBadge(u.role, u.roleLabel)}</td>
                  <td>
                    ${
                      u.isActive
                        ? '<span class="badge text-bg-success">Activo</span>'
                        : '<span class="badge text-bg-secondary">Inactivo</span>'
                    }
                  </td>
                  <td><small>${RRHH.UI.escapeHtml(RRHH.UI.formatDate(u.createdAt))}</small></td>
                  <td class="text-end">
                    <button class="btn btn-sm btn-outline-secondary btn-toggle-user" data-id="${u.id}" data-next-active="${!u.isActive}" ${isSelf ? 'disabled title="No puede desactivar su propia cuenta"' : ''}>
                      ${u.isActive ? 'Desactivar' : 'Activar'}
                    </button>
                  </td>
                </tr>
              `;
            })
            .join('');
          tbody.html(rows);
        })
        .fail((err) => RRHH.UI.showToast(err.message, 'danger'));
    },

    createUser() {
      const payload = {
        fullName: $('#userFullNameInput').val().trim(),
        email: $('#userEmailInput').val().trim(),
        password: $('#userPasswordInput').val(),
        role: $('#userRoleSelect').val(),
      };

      const btn = $('#saveUserBtn');
      btn.prop('disabled', true);

      RRHH.UserService.create(payload)
        .done((res) => {
          RRHH.UI.showToast(res.message);
          if (this.modalInstance) this.modalInstance.hide();
          this.load();
        })
        .fail((err) => RRHH.UI.showToast(err.message, 'danger'))
        .always(() => btn.prop('disabled', false));
    },
  };
})(window, window.jQuery);
