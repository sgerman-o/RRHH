(function (global, $) {
  'use strict';

  const RRHH = (global.RRHH = global.RRHH || {});

  RRHH.ReportsModule = {
    evaluations: [],
    detailModalInstance: null,

    init() {
      const modalEl = document.getElementById('evaluationDetailModal');
      if (modalEl) {
        this.detailModalInstance = new global.bootstrap.Modal(modalEl);
      }
      this.bindEvents();
    },

    isAdmin() {
      const user = RRHH.Storage.getUser();
      return Boolean(user && user.role === 'ADMIN_RRHH');
    },

    bindEvents() {
      $('#applyReportFiltersBtn').on('click', () => this.fetchReports());

      $('#resetReportFiltersBtn').on('click', () => {
        $('#reportFilterProfile').val('');
        $('#reportFilterStatus').val('');
        $('#reportFilterSearch').val('');
        $('#reportFilterDateFrom').val('');
        $('#reportFilterDateTo').val('');
        this.fetchReports();
      });

      $('#exportCsvBtn').on('click', () => this.exportCsv());
      $('#exportJsonBtn').on('click', () => this.exportJson());

      $('#reportsTableBody').on('click', '.btn-view-eval', (e) => {
        const id = Number($(e.currentTarget).data('id'));
        this.openDetail(id);
      });

      $('#reportsTableBody').on('click', '.btn-delete-eval', (e) => {
        const id = Number($(e.currentTarget).data('id'));
        if (!global.confirm('¿Desea eliminar esta evaluación del historial en SQLite?')) return;
        RRHH.ReportService.deleteEvaluation(id)
          .done((res) => {
            RRHH.UI.showToast(res.message);
            this.fetchReports();
          })
          .fail((err) => RRHH.UI.showToast(err.message, 'danger'));
      });
    },

    load() {
      this.loadProfileFilterOptions();
      this.fetchReports();
    },

    loadProfileFilterOptions() {
      RRHH.ProfileService.list(false).done((res) => {
        const profiles = res.data.profiles || [];
        const select = $('#reportFilterProfile');
        const current = select.val();
        select.empty().append('<option value="">Todos los cargos</option>');
        profiles.forEach((p) => {
          select.append(`<option value="${p.id}">${RRHH.UI.escapeHtml(p.title)}</option>`);
        });
        if (current) select.val(current);
      });
    },

    getFilters() {
      return {
        profileId: $('#reportFilterProfile').val(),
        recommendationStatus: $('#reportFilterStatus').val(),
        search: $('#reportFilterSearch').val().trim(),
        dateFrom: $('#reportFilterDateFrom').val(),
        dateTo: $('#reportFilterDateTo').val(),
      };
    },

    fetchReports() {
      const filters = this.getFilters();

      $.when(
        RRHH.ReportService.getSummary(filters),
        RRHH.ReportService.listEvaluations(filters)
      )
        .done((summaryRes, listRes) => {
          const summary = summaryRes[0].data.summary;
          this.evaluations = listRes[0].data.evaluations || [];
          this.renderSummary(summary);
          this.renderTable();
        })
        .fail((err) => RRHH.UI.showToast(err.message || 'Error al cargar reportes', 'danger'));
    },

    renderSummary(summary) {
      $('#kpiTotalEvaluations').text(summary.totalEvaluations);
      $('#kpiRecommended').text(summary.recommendedCount);
      $('#kpiNotRecommended').text(summary.notRecommendedCount);
      $('#kpiAverageScore').text(`${summary.averageScore}%`);
      $('#kpiRecommendationRate').text(`Tasa aprobación: ${summary.recommendationRate}%`);

      const breakdownBody = $('#reportProfileBreakdownBody');
      if (!summary.byProfile || summary.byProfile.length === 0) {
        breakdownBody.html('<tr><td colspan="5" class="text-center text-muted">Sin datos</td></tr>');
        return;
      }

      const rows = summary.byProfile
        .map(
          (row) => `
          <tr>
            <td>
              <div class="fw-semibold">${RRHH.UI.escapeHtml(row.profileTitle)}</div>
              <small class="text-muted">${RRHH.UI.escapeHtml(row.department)}</small>
            </td>
            <td class="text-center">${row.totalEvaluations}</td>
            <td class="text-center text-success fw-semibold">${row.recommendedCount}</td>
            <td class="text-center text-danger fw-semibold">${row.notRecommendedCount}</td>
            <td class="text-center fw-semibold">${row.averageScore}%</td>
          </tr>
        `
        )
        .join('');
      breakdownBody.html(rows);
    },

    renderTable() {
      const tbody = $('#reportsTableBody');
      const admin = this.isAdmin();

      if (this.evaluations.length === 0) {
        tbody.html(
          '<tr><td colspan="7" class="text-center text-muted py-4">No existen evaluaciones registradas para los filtros seleccionados.</td></tr>'
        );
        return;
      }

      const rowsHtml = this.evaluations
        .map((ev) => {
          const deleteBtn = admin
            ? `<button class="btn btn-sm btn-outline-danger btn-delete-eval" data-id="${ev.id}" title="Eliminar evaluación"><i class="bi bi-trash"></i></button>`
            : '';

          return `
            <tr>
              <td>
                <div class="fw-semibold">${RRHH.UI.escapeHtml(ev.candidateName)}</div>
                <small class="text-muted">${RRHH.UI.escapeHtml(ev.candidateEmail || ev.pdfFilename)}</small>
              </td>
              <td>
                <div>${RRHH.UI.escapeHtml(ev.profileTitle)}</div>
                <small class="text-muted">${RRHH.UI.escapeHtml(ev.department)}</small>
              </td>
              <td class="text-center fw-bold">${ev.score}%</td>
              <td class="text-center">${RRHH.UI.renderRecommendationBadge(ev.recommended)}</td>
              <td><small>${RRHH.UI.escapeHtml(ev.evaluatedByName)}</small></td>
              <td><small>${RRHH.UI.escapeHtml(RRHH.UI.formatDate(ev.createdAt))}</small></td>
              <td class="text-end text-nowrap">
                <button class="btn btn-sm btn-outline-primary btn-view-eval me-1" data-id="${ev.id}">
                  <i class="bi bi-eye me-1"></i>Detalle
                </button>
                ${deleteBtn}
              </td>
            </tr>
          `;
        })
        .join('');

      tbody.html(rowsHtml);
    },

    openDetail(id) {
      RRHH.ReportService.getEvaluationDetail(id)
        .done((res) => {
          const ev = res.data.evaluation;
          const criteriaRows = (ev.details || [])
            .map(
              (d) => `
              <tr>
                <td>
                  ${RRHH.UI.escapeHtml(d.criterionName)}
                  ${d.isMandatory ? '<span class="badge text-bg-warning ms-1">Obligatorio</span>' : ''}
                </td>
                <td>${RRHH.UI.escapeHtml((d.matchedKeywords || []).join(', ') || 'Ninguna')}</td>
                <td class="text-center">${d.earnedPoints} / ${d.weight}</td>
                <td class="text-center">${d.matched ? '<span class="badge text-bg-success">Cumple</span>' : '<span class="badge text-bg-secondary">No cumple</span>'}</td>
              </tr>
            `
            )
            .join('');

          const reasons = (ev.reasons || [])
            .map((r) => `<li>${RRHH.UI.escapeHtml(r)}</li>`)
            .join('');

          $('#evaluationDetailModalBody').html(`
            <div class="d-flex justify-content-between align-items-center mb-3 p-3 rounded ${ev.recommended ? 'bg-success-subtle' : 'bg-danger-subtle'}">
              <div>
                <h5 class="mb-0 fw-bold">${RRHH.UI.escapeHtml(ev.candidateName)}</h5>
                <small>${RRHH.UI.escapeHtml(ev.profileTitle)} · Archivo: ${RRHH.UI.escapeHtml(ev.pdfFilename)}</small>
              </div>
              <div class="text-end">
                ${RRHH.UI.renderRecommendationBadge(ev.recommended)}
                <div class="fw-bold mt-1">Puntaje: ${ev.score}% (Mín: ${ev.passingScoreSnapshot}%)</div>
              </div>
            </div>

            <div class="row g-2 mb-3 small">
              <div class="col-md-4"><strong>Email:</strong> ${RRHH.UI.escapeHtml(ev.candidateEmail || 'N/D')}</div>
              <div class="col-md-4"><strong>Teléfono:</strong> ${RRHH.UI.escapeHtml(ev.candidatePhone || 'N/D')}</div>
              <div class="col-md-4"><strong>Exp. detectada:</strong> ${ev.detectedExperienceYears} año(s)</div>
              <div class="col-md-6"><strong>Educación:</strong> ${RRHH.UI.escapeHtml(RRHH.UI.getEducationLabel(ev.detectedEducationLevel))}</div>
              <div class="col-md-6"><strong>Evaluado por:</strong> ${RRHH.UI.escapeHtml(ev.evaluatedByName)}</div>
              ${ev.notes ? `<div class="col-12"><strong>Notas RRHH:</strong> ${RRHH.UI.escapeHtml(ev.notes)}</div>` : ''}
            </div>

            <h6 class="fw-bold">Justificación</h6>
            <ul class="small mb-3">${reasons}</ul>

            <h6 class="fw-bold">Detalle de Criterios</h6>
            <div class="table-responsive mb-3">
              <table class="table table-sm table-bordered mb-0">
                <thead class="table-light">
                  <tr>
                    <th>Criterio</th>
                    <th>Palabras encontradas</th>
                    <th class="text-center">Puntos</th>
                    <th class="text-center">Estado</th>
                  </tr>
                </thead>
                <tbody>${criteriaRows}</tbody>
              </table>
            </div>

            <h6 class="fw-bold">Texto extraído del PDF</h6>
            <div class="cv-preview-box">${RRHH.UI.escapeHtml(ev.extractedText || ev.extractedTextPreview || '')}</div>
          `);

          if (this.detailModalInstance) this.detailModalInstance.show();
        })
        .fail((err) => RRHH.UI.showToast(err.message, 'danger'));
    },

    exportCsv() {
      if (this.evaluations.length === 0) {
        RRHH.UI.showToast('No hay evaluaciones para exportar.', 'warning');
        return;
      }

      const headers = [
        'ID',
        'Candidato',
        'Email',
        'Telefono',
        'Cargo',
        'Departamento',
        'Puntaje (%)',
        'Dictamen',
        'Experiencia Detectada (Anos)',
        'Educacion Detectada',
        'Archivo PDF',
        'Evaluado Por',
        'Fecha',
      ];

      const csvEscape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
      const lines = [headers.join(',')];

      this.evaluations.forEach((ev) => {
        lines.push(
          [
            ev.id,
            ev.candidateName,
            ev.candidateEmail,
            ev.candidatePhone,
            ev.profileTitle,
            ev.department,
            ev.score,
            ev.recommendationStatus,
            ev.detectedExperienceYears,
            RRHH.UI.getEducationLabel(ev.detectedEducationLevel),
            ev.pdfFilename,
            ev.evaluatedByName,
            ev.createdAt,
          ]
            .map(csvEscape)
            .join(',')
        );
      });

      RRHH.UI.downloadTextFile('reporte-evaluaciones-rrhh.csv', '\uFEFF' + lines.join('\n'), 'text/csv;charset=utf-8;');
    },

    exportJson() {
      if (this.evaluations.length === 0) {
        RRHH.UI.showToast('No hay evaluaciones para exportar.', 'warning');
        return;
      }
      RRHH.UI.downloadTextFile(
        'reporte-evaluaciones-rrhh.json',
        JSON.stringify(this.evaluations, null, 2),
        'application/json;charset=utf-8;'
      );
    },
  };
})(window, window.jQuery);
