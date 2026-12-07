(function (global, $) {
  'use strict';

  const RRHH = (global.RRHH = global.RRHH || {});

  const EDUCATION_LABELS = {
    ninguno: 'Sin requisito específico',
    bachiller: 'Bachiller / Secundaria',
    tecnico: 'Técnico / Tecnólogo',
    licenciatura: 'Licenciatura / Ingeniería',
    maestria: 'Maestría / Posgrado',
    doctorado: 'Doctorado',
  };

  const CATEGORY_LABELS = {
    habilidad_tecnica: 'Habilidad Técnica',
    idioma: 'Idioma',
    educacion: 'Educación',
    experiencia: 'Experiencia',
    habilidad_blanda: 'Habilidad Blanda',
    certificacion: 'Certificación',
  };

  RRHH.UI = {
    escapeHtml(value) {
      return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },

    getEducationLabel(code) {
      return EDUCATION_LABELS[code] || code || 'N/D';
    },

    getCategoryLabel(code) {
      return CATEGORY_LABELS[code] || code || 'General';
    },

    formatDate(isoOrSqlite) {
      if (!isoOrSqlite) return '-';
      const normalized = isoOrSqlite.includes('T') ? isoOrSqlite : isoOrSqlite.replace(' ', 'T') + 'Z';
      const date = new Date(normalized);
      if (Number.isNaN(date.getTime())) return isoOrSqlite;
      return date.toLocaleString('es-ES', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    },

    formatBytes(bytes) {
      const size = Number(bytes || 0);
      if (size < 1024) return `${size} B`;
      if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
      return `${(size / (1024 * 1024)).toFixed(2)} MB`;
    },

    renderRecommendationBadge(recommended) {
      return recommended
        ? '<span class="badge text-bg-success"><i class="bi bi-check-circle-fill me-1"></i>RECOMENDADO</span>'
        : '<span class="badge text-bg-danger"><i class="bi bi-x-circle-fill me-1"></i>NO RECOMENDADO</span>';
    },

    renderRoleBadge(role, roleLabel) {
      const cls = role === 'ADMIN_RRHH' ? 'badge-role-admin' : 'badge-role-assistant';
      const label = roleLabel || (role === 'ADMIN_RRHH' ? 'Administrador de RRHH' : 'Asistente de RRHH');
      return `<span class="badge ${cls}">${this.escapeHtml(label)}</span>`;
    },

    showToast(message, type = 'success') {
      const container = $('#toastContainer');
      const bgClass =
        type === 'danger'
          ? 'text-bg-danger'
          : type === 'warning'
            ? 'text-bg-warning'
            : type === 'info'
              ? 'text-bg-primary'
              : 'text-bg-success';

      const icon =
        type === 'danger'
          ? 'bi-exclamation-triangle-fill'
          : type === 'warning'
            ? 'bi-exclamation-circle-fill'
            : 'bi-check-circle-fill';

      const toastEl = $(`
        <div class="toast align-items-center ${bgClass} border-0 mb-2" role="alert" aria-live="assertive" aria-atomic="true">
          <div class="d-flex">
            <div class="toast-body">
              <i class="bi ${icon} me-2"></i>${this.escapeHtml(message)}
            </div>
            <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Cerrar"></button>
          </div>
        </div>
      `);

      container.append(toastEl);
      const toast = new global.bootstrap.Toast(toastEl[0], { delay: 4000 });
      toastEl.on('hidden.bs.toast', function () {
        $(this).remove();
      });
      toast.show();
    },

    downloadTextFile(filename, content, mimeType) {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },
  };
})(window, window.jQuery);
