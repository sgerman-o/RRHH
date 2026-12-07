(function (global, $) {
  'use strict';

  const RRHH = (global.RRHH = global.RRHH || {});

  RRHH.UploadCvModule = {
    activeProfiles: [],
    selectedFile: null,

    init() {
      this.bindEvents();
    },

    bindEvents() {
      const dropzone = $('#cvDropzone');
      const fileInput = $('#cvPdfInput');

      dropzone.on('click', (e) => {
        if ($(e.target).closest('#clearCvFileBtn').length) return;
        fileInput.trigger('click');
      });

      fileInput.on('change', (e) => {
        const file = e.target.files && e.target.files[0];
        this.setSelectedFile(file || null);
      });

      dropzone.on('dragover', (e) => {
        e.preventDefault();
        dropzone.addClass('drag-over');
      });

      dropzone.on('dragleave drop', (e) => {
        e.preventDefault();
        dropzone.removeClass('drag-over');
      });

      dropzone.on('drop', (e) => {
        const files = e.originalEvent.dataTransfer && e.originalEvent.dataTransfer.files;
        if (files && files.length > 0) {
          this.setSelectedFile(files[0]);
        }
      });

      $('#clearCvFileBtn').on('click', (e) => {
        e.stopPropagation();
        this.setSelectedFile(null);
      });

      $('#cvProfileSelect').on('change', () => {
        this.renderSelectedProfilePreview();
      });

      $('#uploadCvForm').on('submit', (e) => {
        e.preventDefault();
        this.submitEvaluation();
      });
    },

    load() {
      RRHH.ProfileService.list(true)
        .done((res) => {
          this.activeProfiles = res.data.profiles || [];
          const select = $('#cvProfileSelect');
          const previousVal = select.val();
          select.empty();

          if (this.activeProfiles.length === 0) {
            select.append('<option value="">No hay perfiles activos disponibles</option>');
          } else {
            select.append('<option value="">-- Seleccione el cargo a evaluar --</option>');
            this.activeProfiles.forEach((p) => {
              select.append(
                `<option value="${p.id}">${RRHH.UI.escapeHtml(p.title)} (${RRHH.UI.escapeHtml(p.department)})</option>`
              );
            });
            if (previousVal && this.activeProfiles.some((p) => String(p.id) === String(previousVal))) {
              select.val(previousVal);
            }
          }
          this.renderSelectedProfilePreview();
        })
        .fail((err) => {
          RRHH.UI.showToast(err.message, 'danger');
        });
    },

    setSelectedFile(file) {
      if (!file) {
        this.selectedFile = null;
        $('#cvPdfInput').val('');
        $('#cvDropzone').removeClass('has-file');
        $('#cvSelectedFileName').html(
          '<span class="text-muted">Arrastre un archivo PDF aquí o haga clic para seleccionar</span>'
        );
        $('#clearCvFileBtn').addClass('d-none');
        return;
      }

      const isPdf =
        file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      if (!isPdf) {
        RRHH.UI.showToast('Solo se admiten currículums en formato PDF (.pdf).', 'warning');
        return;
      }

      this.selectedFile = file;
      $('#cvDropzone').addClass('has-file');
      $('#cvSelectedFileName').html(
        `<strong class="text-success"><i class="bi bi-file-earmark-pdf-fill me-1"></i>${RRHH.UI.escapeHtml(file.name)}</strong> <span class="text-muted small">(${RRHH.UI.formatBytes(file.size)})</span>`
      );
      $('#clearCvFileBtn').removeClass('d-none');
    },

    renderSelectedProfilePreview() {
      const container = $('#selectedProfilePreview');
      const profileId = Number($('#cvProfileSelect').val());
      const profile = this.activeProfiles.find((p) => p.id === profileId);

      if (!profile) {
        container.html(
          '<div class="text-muted small"><i class="bi bi-info-circle me-1"></i>Seleccione un perfil de cargo para visualizar los criterios que evaluará el sistema.</div>'
        );
        return;
      }

      const criteriaHtml = profile.criteria
        .map((c) => {
          const mandatoryTag = c.isMandatory
            ? '<span class="badge text-bg-warning ms-1">Obligatorio</span>'
            : '';
          return `
            <li class="list-group-item px-0 py-2 d-flex justify-content-between align-items-start">
              <div>
                <div class="fw-semibold small">${RRHH.UI.escapeHtml(c.name)} ${mandatoryTag}</div>
                <div class="text-muted" style="font-size: 0.78rem;">Palabras clave: ${RRHH.UI.escapeHtml(c.keywords)}</div>
              </div>
              <span class="badge text-bg-light border">Peso: ${c.weight}</span>
            </li>
          `;
        })
        .join('');

      container.html(`
        <div class="d-flex justify-content-between align-items-start mb-2">
          <div>
            <h6 class="mb-0 fw-bold">${RRHH.UI.escapeHtml(profile.title)}</h6>
            <span class="text-muted small">${RRHH.UI.escapeHtml(profile.department)}</span>
          </div>
          <span class="badge text-bg-primary">Mínimo: ${profile.passingScore}%</span>
        </div>
        <p class="small text-muted mb-2">${RRHH.UI.escapeHtml(profile.description || 'Sin descripción adicional.')}</p>
        <div class="d-flex flex-wrap gap-2 mb-3">
          <span class="badge text-bg-light border"><i class="bi bi-briefcase me-1"></i>Exp. mín: ${profile.minExperienceYears} año(s)</span>
          <span class="badge text-bg-light border"><i class="bi bi-mortarboard me-1"></i>Educación: ${RRHH.UI.escapeHtml(RRHH.UI.getEducationLabel(profile.requiredEducationLevel))}</span>
        </div>
        <div class="fw-semibold small text-uppercase text-muted mb-1">Criterios establecidos</div>
        <ul class="list-group list-group-flush">${criteriaHtml}</ul>
      `);
    },

    submitEvaluation() {
      const profileId = $('#cvProfileSelect').val();
      if (!profileId) {
        RRHH.UI.showToast('Seleccione el cargo o perfil a evaluar.', 'warning');
        return;
      }
      if (!this.selectedFile) {
        RRHH.UI.showToast('Adjunte el archivo PDF del currículum.', 'warning');
        return;
      }

      const formData = new FormData();
      formData.append('profileId', profileId);
      formData.append('candidateName', $('#cvCandidateName').val().trim());
      formData.append('candidateEmail', $('#cvCandidateEmail').val().trim());
      formData.append('candidatePhone', $('#cvCandidatePhone').val().trim());
      formData.append('notes', $('#cvNotes').val().trim());
      formData.append('cvPdf', this.selectedFile);

      const btn = $('#evaluateCvBtn');
      btn.prop('disabled', true).html('<span class="spinner-border spinner-border-sm me-2"></span>Analizando PDF...');

      RRHH.EvaluationService.evaluatePdf(formData)
        .done((res) => {
          const ev = res.data.evaluation;
          RRHH.UI.showToast(
            `Evaluación guardada en SQLite: ${ev.recommendationStatus}`,
            ev.recommended ? 'success' : 'warning'
          );
          this.renderResult(ev);
        })
        .fail((err) => {
          RRHH.UI.showToast(err.message, 'danger');
        })
        .always(() => {
          btn.prop('disabled', false).html('<i class="bi bi-cpu me-2"></i>Analizar y Evaluar Currículum');
        });
    },

    renderResult(ev) {
      const container = $('#evaluationResultContainer');
      const bannerCls = ev.recommended ? 'recommended' : 'not-recommended';
      const iconCls = ev.recommended ? 'bi-check-circle-fill' : 'bi-x-octagon-fill';
      const barCls = ev.recommended ? 'bg-success' : 'bg-danger';

      const reasonsHtml = (ev.reasons || [])
        .map((r) => `<li class="mb-1">${RRHH.UI.escapeHtml(r)}</li>`)
        .join('');

      const detailsHtml = (ev.details || [])
        .map((d) => {
          const matchedKeywords =
            d.matchedKeywords && d.matchedKeywords.length > 0
              ? d.matchedKeywords.map((k) => `<span class="badge text-bg-success-subtle text-success border border-success-subtle me-1">${RRHH.UI.escapeHtml(k)}</span>`).join('')
              : '<span class="text-muted small">Sin coincidencias</span>';

          return `
            <tr>
              <td>
                <div class="fw-semibold">${RRHH.UI.escapeHtml(d.criterionName)}</div>
                <small class="text-muted">${RRHH.UI.escapeHtml(RRHH.UI.getCategoryLabel(d.category))}</small>
                ${d.isMandatory ? '<span class="badge text-bg-warning ms-1">Obligatorio</span>' : ''}
              </td>
              <td>${matchedKeywords}</td>
              <td class="text-center">${d.earnedPoints} / ${d.weight}</td>
              <td class="text-center">
                ${
                  d.matched
                    ? '<span class="badge text-bg-success">Cumple</span>'
                    : '<span class="badge text-bg-secondary">No cumple</span>'
                }
              </td>
            </tr>
          `;
        })
        .join('');

      container.html(`
        <div class="card-clean p-4">
          <div class="verdict-banner ${bannerCls} mb-4">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
              <div class="d-flex align-items-center gap-3">
                <i class="bi ${iconCls} fs-1"></i>
                <div>
                  <div class="text-uppercase small fw-semibold">Resultado de Evaluación</div>
                  <h4 class="mb-0 fw-bold">${RRHH.UI.escapeHtml(ev.recommendationStatus)}</h4>
                  <div class="small">Candidato: <strong>${RRHH.UI.escapeHtml(ev.candidateName)}</strong> · Cargo: <strong>${RRHH.UI.escapeHtml(ev.profileTitle)}</strong></div>
                </div>
              </div>
              <div class="text-end">
                <div class="display-6 fw-bold mb-0">${ev.score}%</div>
                <div class="small">Umbral mínimo: ${ev.passingScoreSnapshot}%</div>
              </div>
            </div>
            <div class="progress mt-3" style="height: 10px;">
              <div class="progress-bar ${barCls}" style="width: ${Math.min(100, ev.score)}%"></div>
            </div>
          </div>

          <div class="row g-3 mb-4">
            <div class="col-md-4">
              <div class="p-3 bg-light rounded border h-100">
                <div class="small text-muted">Datos Detectados</div>
                <div class="fw-semibold mt-1">${RRHH.UI.escapeHtml(ev.candidateEmail || 'Email no detectado')}</div>
                <div class="small text-muted">${RRHH.UI.escapeHtml(ev.candidatePhone || 'Teléfono no detectado')}</div>
              </div>
            </div>
            <div class="col-md-4">
              <div class="p-3 bg-light rounded border h-100">
                <div class="small text-muted">Experiencia Estimada</div>
                <div class="fs-5 fw-bold mt-1">${ev.detectedExperienceYears} año(s)</div>
              </div>
            </div>
            <div class="col-md-4">
              <div class="p-3 bg-light rounded border h-100">
                <div class="small text-muted">Nivel Educativo Detectado</div>
                <div class="fw-bold mt-1">${RRHH.UI.escapeHtml(RRHH.UI.getEducationLabel(ev.detectedEducationLevel))}</div>
              </div>
            </div>
          </div>

          <h6 class="fw-bold mb-2"><i class="bi bi-list-check me-2"></i>Justificación del Dictamen</h6>
          <ul class="small mb-4">${reasonsHtml}</ul>

          <h6 class="fw-bold mb-2"><i class="bi bi-sliders me-2"></i>Desglose por Criterio</h6>
          <div class="table-responsive mb-3">
            <table class="table table-sm table-bordered align-middle mb-0">
              <thead class="table-light">
                <tr>
                  <th>Criterio</th>
                  <th>Coincidencias Encontradas</th>
                  <th class="text-center">Puntos</th>
                  <th class="text-center">Estado</th>
                </tr>
              </thead>
              <tbody>${detailsHtml}</tbody>
            </table>
          </div>

          <div>
            <button class="btn btn-sm btn-outline-secondary" type="button" data-bs-toggle="collapse" data-bs-target="#extractedCvTextCollapse">
              <i class="bi bi-file-text me-1"></i>Ver texto extraído del PDF
            </button>
            <div class="collapse mt-2" id="extractedCvTextCollapse">
              <div class="cv-preview-box">${RRHH.UI.escapeHtml(ev.extractedText || ev.extractedTextPreview || '')}</div>
            </div>
          </div>
        </div>
      `);
    },
  };
})(window, window.jQuery);
