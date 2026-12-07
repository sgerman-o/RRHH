(function (global, $) {
  'use strict';

  const RRHH = (global.RRHH = global.RRHH || {});

  RRHH.ProfilesModule = {
    profiles: [],
    modalInstance: null,

    init() {
      const modalEl = document.getElementById('profileModal');
      if (modalEl) {
        this.modalInstance = new global.bootstrap.Modal(modalEl);
      }
      this.bindEvents();
    },

    isAdmin() {
      const user = RRHH.Storage.getUser();
      return Boolean(user && user.role === 'ADMIN_RRHH');
    },

    bindEvents() {
      $('#btnNewProfile').on('click', () => this.openModal(null));
      $('#profileSearchInput, #profileFilterStatus').on('input change', () => this.renderList());
      $('#addCriterionRowBtn').on('click', () => this.appendCriterionRow());

      $('#criteriaRowsContainer').on('click', '.btn-remove-criterion', function () {
        if ($('#criteriaRowsContainer .criterion-row').length <= 1) {
          RRHH.UI.showToast('El perfil debe tener al menos un criterio.', 'warning');
          return;
        }
        $(this).closest('.criterion-row').remove();
      });

      $('#profileForm').on('submit', (e) => {
        e.preventDefault();
        this.saveProfile();
      });

      $('#profilesListContainer').on('click', '.btn-edit-profile', (e) => {
        const id = Number($(e.currentTarget).data('id'));
        const profile = this.profiles.find((p) => p.id === id);
        if (profile) this.openModal(profile);
      });

      $('#profilesListContainer').on('click', '.btn-toggle-profile', (e) => {
        const id = Number($(e.currentTarget).data('id'));
        const nextActive = $(e.currentTarget).data('next-active') === true;
        RRHH.ProfileService.setActive(id, nextActive)
          .done((res) => {
            RRHH.UI.showToast(res.message);
            this.load();
          })
          .fail((err) => RRHH.UI.showToast(err.message, 'danger'));
      });

      $('#profilesListContainer').on('click', '.btn-delete-profile', (e) => {
        const id = Number($(e.currentTarget).data('id'));
        const title = $(e.currentTarget).data('title');
        if (!global.confirm(`¿Eliminar el perfil "${title}"? Se eliminarán también sus evaluaciones asociadas.`)) {
          return;
        }
        RRHH.ProfileService.remove(id)
          .done((res) => {
            RRHH.UI.showToast(res.message);
            this.load();
          })
          .fail((err) => RRHH.UI.showToast(err.message, 'danger'));
      });
    },

    load() {
      const admin = this.isAdmin();
      $('#btnNewProfile').toggleClass('d-none', !admin);
      $('#profilesAssistantNotice').toggleClass('d-none', admin);

      RRHH.ProfileService.list(false)
        .done((res) => {
          this.profiles = res.data.profiles || [];
          this.renderList();
        })
        .fail((err) => RRHH.UI.showToast(err.message, 'danger'));
    },

    renderList() {
      const search = ($('#profileSearchInput').val() || '').trim().toLowerCase();
      const statusFilter = $('#profileFilterStatus').val();
      const admin = this.isAdmin();

      const filtered = this.profiles.filter((p) => {
        const matchesSearch =
          !search ||
          p.title.toLowerCase().includes(search) ||
          p.department.toLowerCase().includes(search);
        const matchesStatus =
          statusFilter === 'all' ||
          (statusFilter === 'active' && p.isActive) ||
          (statusFilter === 'inactive' && !p.isActive);
        return matchesSearch && matchesStatus;
      });

      const container = $('#profilesListContainer');
      if (filtered.length === 0) {
        container.html(
          '<div class="col-12"><div class="card-clean p-4 text-center text-muted">No se encontraron perfiles con los filtros aplicados.</div></div>'
        );
        return;
      }

      const cardsHtml = filtered
        .map((p) => {
          const criteriaBadges = p.criteria
            .map((c) => {
              const star = c.isMandatory ? '<i class="bi bi-asterisk text-danger me-1"></i>' : '';
              return `<span class="badge text-bg-light border me-1 mb-1">${star}${RRHH.UI.escapeHtml(c.name)} (${c.weight})</span>`;
            })
            .join('');

          const adminButtons = admin
            ? `
              <div class="d-flex gap-2 mt-3 pt-2 border-top">
                <button class="btn btn-sm btn-outline-primary btn-edit-profile" data-id="${p.id}">
                  <i class="bi bi-pencil me-1"></i>Editar
                </button>
                <button class="btn btn-sm btn-outline-secondary btn-toggle-profile" data-id="${p.id}" data-next-active="${!p.isActive}">
                  <i class="bi ${p.isActive ? 'bi-pause-circle' : 'bi-play-circle'} me-1"></i>${p.isActive ? 'Desactivar' : 'Activar'}
                </button>
                <button class="btn btn-sm btn-outline-danger ms-auto btn-delete-profile" data-id="${p.id}" data-title="${RRHH.UI.escapeHtml(p.title)}">
                  <i class="bi bi-trash"></i>
                </button>
              </div>
            `
            : '';

          return `
            <div class="col-lg-6">
              <div class="card-clean p-3 h-100 d-flex flex-column">
                <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
                  <div>
                    <h6 class="fw-bold mb-0">${RRHH.UI.escapeHtml(p.title)}</h6>
                    <small class="text-muted">${RRHH.UI.escapeHtml(p.department)}</small>
                  </div>
                  ${
                    p.isActive
                      ? '<span class="badge text-bg-success">Activo</span>'
                      : '<span class="badge text-bg-secondary">Inactivo</span>'
                  }
                </div>
                <p class="small text-muted mb-2">${RRHH.UI.escapeHtml(p.description || 'Sin descripción.')}</p>
                <div class="d-flex flex-wrap gap-2 mb-2">
                  <span class="badge text-bg-primary-subtle text-primary border border-primary-subtle">Aprobación: ${p.passingScore}%</span>
                  <span class="badge text-bg-light border">Exp. mín: ${p.minExperienceYears} año(s)</span>
                  <span class="badge text-bg-light border">${RRHH.UI.escapeHtml(RRHH.UI.getEducationLabel(p.requiredEducationLevel))}</span>
                </div>
                <div class="mt-auto">
                  <div class="small fw-semibold text-muted mb-1">Criterios (${p.criteria.length}):</div>
                  <div>${criteriaBadges}</div>
                </div>
                ${adminButtons}
              </div>
            </div>
          `;
        })
        .join('');

      container.html(cardsHtml);
    },

    openModal(profile) {
      if (!this.isAdmin()) return;

      $('#profileForm')[0].reset();
      $('#criteriaRowsContainer').empty();

      if (profile) {
        $('#profileModalTitle').text('Editar Perfil de Cargo');
        $('#profileIdInput').val(profile.id);
        $('#profileTitleInput').val(profile.title);
        $('#profileDepartmentInput').val(profile.department);
        $('#profileDescriptionInput').val(profile.description || '');
        $('#profileMinExpInput').val(profile.minExperienceYears);
        $('#profileEducationSelect').val(profile.requiredEducationLevel);
        $('#profilePassingScoreInput').val(profile.passingScore);
        $('#profileIsActiveCheck').prop('checked', profile.isActive);
        profile.criteria.forEach((c) => this.appendCriterionRow(c));
      } else {
        $('#profileModalTitle').text('Nuevo Perfil de Cargo');
        $('#profileIdInput').val('');
        $('#profileMinExpInput').val(1);
        $('#profileEducationSelect').val('licenciatura');
        $('#profilePassingScoreInput').val(70);
        $('#profileIsActiveCheck').prop('checked', true);
        this.appendCriterionRow();
      }

      if (this.modalInstance) this.modalInstance.show();
    },

    appendCriterionRow(data = {}) {
      const category = data.category || 'habilidad_tecnica';
      const row = $(`
        <div class="criterion-row mb-2">
          <div class="row g-2 align-items-end">
            <div class="col-md-4">
              <label class="form-label small mb-1">Nombre del criterio</label>
              <input type="text" class="form-control form-control-sm crit-name" placeholder="Ej: Node.js y Express" value="${RRHH.UI.escapeHtml(data.name || '')}" required />
            </div>
            <div class="col-md-3">
              <label class="form-label small mb-1">Categoría</label>
              <select class="form-select form-select-sm crit-category">
                <option value="habilidad_tecnica" ${category === 'habilidad_tecnica' ? 'selected' : ''}>Habilidad Técnica</option>
                <option value="experiencia" ${category === 'experiencia' ? 'selected' : ''}>Experiencia</option>
                <option value="educacion" ${category === 'educacion' ? 'selected' : ''}>Educación</option>
                <option value="idioma" ${category === 'idioma' ? 'selected' : ''}>Idioma</option>
                <option value="habilidad_blanda" ${category === 'habilidad_blanda' ? 'selected' : ''}>Habilidad Blanda</option>
                <option value="certificacion" ${category === 'certificacion' ? 'selected' : ''}>Certificación</option>
              </select>
            </div>
            <div class="col-md-2">
              <label class="form-label small mb-1">Peso</label>
              <input type="number" class="form-control form-control-sm crit-weight" min="1" max="1000" value="${Number(data.weight || 20)}" required />
            </div>
            <div class="col-md-2">
              <div class="form-check mb-1">
                <input class="form-check-input crit-mandatory" type="checkbox" ${data.isMandatory ? 'checked' : ''} />
                <label class="form-check-label small">Obligatorio</label>
              </div>
            </div>
            <div class="col-md-1 text-end">
              <button type="button" class="btn btn-sm btn-outline-danger btn-remove-criterion" title="Quitar criterio">
                <i class="bi bi-x-lg"></i>
              </button>
            </div>
            <div class="col-12">
              <label class="form-label small mb-1">Palabras clave en CV (separadas por coma)</label>
              <input type="text" class="form-control form-control-sm crit-keywords" placeholder="Ej: node, nodejs, express, api rest" value="${RRHH.UI.escapeHtml(data.keywords || '')}" required />
            </div>
          </div>
        </div>
      `);
      $('#criteriaRowsContainer').append(row);
    },

    saveProfile() {
      const criteria = [];
      $('#criteriaRowsContainer .criterion-row').each(function () {
        criteria.push({
          name: $(this).find('.crit-name').val().trim(),
          category: $(this).find('.crit-category').val(),
          weight: Number($(this).find('.crit-weight').val()),
          isMandatory: $(this).find('.crit-mandatory').is(':checked'),
          keywords: $(this).find('.crit-keywords').val().trim(),
        });
      });

      const payload = {
        title: $('#profileTitleInput').val().trim(),
        department: $('#profileDepartmentInput').val().trim(),
        description: $('#profileDescriptionInput').val().trim(),
        minExperienceYears: Number($('#profileMinExpInput').val()),
        requiredEducationLevel: $('#profileEducationSelect').val(),
        passingScore: Number($('#profilePassingScoreInput').val()),
        isActive: $('#profileIsActiveCheck').is(':checked'),
        criteria,
      };

      const id = $('#profileIdInput').val();
      const btn = $('#saveProfileBtn');
      btn.prop('disabled', true);

      const req = id
        ? RRHH.ProfileService.update(Number(id), payload)
        : RRHH.ProfileService.create(payload);

      req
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
