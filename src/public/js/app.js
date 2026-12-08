(function () {
  'use strict';

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) {
      return '0 KB';
    }
    if (bytes >= 1024 * 1024) {
      return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    }
    return Math.max(1, Math.round(bytes / 1024)) + ' KB';
  }

  function initMobileNav() {
    var toggle = document.querySelector('[data-nav-toggle]');
    var nav = document.querySelector('[data-primary-nav]');
    if (!toggle || !nav) {
      return;
    }

    toggle.addEventListener('click', function () {
      var expanded = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', expanded ? 'false' : 'true');
      nav.classList.toggle('is-open', !expanded);
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && nav.classList.contains('is-open')) {
        toggle.setAttribute('aria-expanded', 'false');
        nav.classList.remove('is-open');
        toggle.focus();
      }
    });
  }

  function initAjaxUpload() {
    var forms = document.querySelectorAll('form[data-ajax-upload]');
    if (!forms.length) {
      return;
    }

    var summaryEl = document.querySelector('[data-upload-summary]');

    forms.forEach(function (form) {
      var card = form.closest('[data-doc-card]');
      var fileInput = form.querySelector('input[type="file"]');
      var previewEl = form.querySelector('[data-file-preview]');
      var progressWrap = form.querySelector('[data-progress-wrap]');
      var progressFill = form.querySelector('[data-progress-fill]');
      var progressText = form.querySelector('[data-progress-text]');
      var feedbackEl = form.querySelector('[data-upload-feedback]');
      var submitBtn = form.querySelector('button[type="submit"]');
      var isUploading = false;

      function showFeedback(message, isSuccess) {
        if (!feedbackEl) {
          return;
        }
        feedbackEl.className = 'alert upload-feedback ' + (isSuccess ? 'alert-success' : 'alert-error');
        feedbackEl.setAttribute('role', isSuccess ? 'status' : 'alert');
        feedbackEl.textContent = message;
        feedbackEl.hidden = false;
      }

      if (fileInput && previewEl) {
        fileInput.addEventListener('change', function () {
          var file = fileInput.files && fileInput.files[0];
          if (!file) {
            previewEl.hidden = true;
            previewEl.textContent = '';
            return;
          }
          var nameLabel = form.getAttribute('data-label-name') || 'File:';
          var typeLabel = form.getAttribute('data-label-type') || 'Type:';
          var sizeLabel = form.getAttribute('data-label-size') || 'Size:';
          var tooLargeMsg = form.getAttribute('data-msg-too-large') || 'File exceeds 2 MB.';

          previewEl.hidden = false;
          previewEl.textContent =
            nameLabel + ' ' + file.name + ' | ' +
            typeLabel + ' ' + (file.type || '-') + ' | ' +
            sizeLabel + ' ' + formatBytes(file.size);

          if (file.size === 0) {
            showFeedback(form.getAttribute('data-msg-empty-file') || 'Empty file cannot be uploaded.', false);
          } else if (file.size > 2 * 1024 * 1024) {
            showFeedback(tooLargeMsg, false);
          } else if (feedbackEl) {
            feedbackEl.hidden = true;
          }
        });
      }

      form.addEventListener('submit', function (ev) {
        if (!window.XMLHttpRequest || !window.FormData) {
          return;
        }
        ev.preventDefault();
        if (isUploading) {
          return;
        }

        var file = fileInput && fileInput.files && fileInput.files[0];
        if (!file) {
          showFeedback(form.getAttribute('data-msg-no-file') || 'Select a file first.', false);
          return;
        }

        if (file.size === 0) {
          showFeedback(form.getAttribute('data-msg-empty-file') || 'Empty file cannot be uploaded.', false);
          return;
        }

        if (file.size > 2 * 1024 * 1024) {
          showFeedback(form.getAttribute('data-msg-too-large') || 'File exceeds 2 MB.', false);
          return;
        }

        isUploading = true;
        if (submitBtn) {
          submitBtn.disabled = true;
        }
        if (progressWrap) {
          progressWrap.hidden = false;
        }
        if (progressFill) {
          progressFill.style.width = '0%';
        }
        if (progressText) {
          progressText.textContent = (form.getAttribute('data-msg-uploading') || 'Uploading...') + ' (0%)';
        }
        if (feedbackEl) {
          feedbackEl.hidden = true;
        }

        var xhr = new XMLHttpRequest();
        xhr.open('POST', form.getAttribute('action'), true);
        xhr.setRequestHeader('Accept', 'application/json');
        xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');

        xhr.upload.addEventListener('progress', function (e) {
          if (e.lengthComputable && progressFill && progressText) {
            var pct = Math.min(100, Math.round((e.loaded / e.total) * 100));
            progressFill.style.width = pct + '%';
            progressText.textContent =
              (form.getAttribute('data-msg-uploading') || 'Uploading...') + ' (' + pct + '%)';
          }
        });

        xhr.addEventListener('load', function () {
          isUploading = false;
          if (submitBtn) {
            submitBtn.disabled = false;
          }

          var payload = null;
          try {
            payload = JSON.parse(xhr.responseText || '{}');
          } catch (_err) {
            payload = null;
          }

          if (xhr.status >= 200 && xhr.status < 300 && payload && payload.sukses) {
            if (progressFill) {
              progressFill.style.width = '100%';
            }
            if (progressText) {
              progressText.textContent = (form.getAttribute('data-msg-success-short') || 'Uploaded') + ' (100%)';
            }
            showFeedback(payload.pesan, true);

            if (card && payload.berkas) {
              var badge = card.querySelector('[data-doc-badge]');
              if (badge) {
                badge.className = 'badge-status badge-menunggu-verifikasi';
                badge.textContent = payload.berkas.statusLabel || payload.berkas.statusBerkas;
              }
              var savedMeta = card.querySelector('[data-saved-file-meta]');
              if (savedMeta) {
                savedMeta.hidden = false;
                var nameSpan = savedMeta.querySelector('[data-saved-name]');
                var sizeSpan = savedMeta.querySelector('[data-saved-size]');
                var typeSpan = savedMeta.querySelector('[data-saved-type]');
                var viewLink = savedMeta.querySelector('[data-saved-link]');
                if (nameSpan) nameSpan.textContent = payload.berkas.namaFile;
                if (sizeSpan) sizeSpan.textContent = String(payload.berkas.ukuranKb) + ' KB';
                if (typeSpan) typeSpan.textContent = payload.berkas.mimeType;
                if (viewLink) viewLink.setAttribute('href', payload.berkas.viewUrl);
              }
              var labelEl = form.querySelector('[data-input-label]');
              if (labelEl) {
                labelEl.textContent = form.getAttribute('data-label-replace') || labelEl.textContent;
              }
              if (submitBtn) {
                submitBtn.textContent = form.getAttribute('data-btn-update') || submitBtn.textContent;
              }
            }

            if (summaryEl && payload.checklistSummary) {
              var tpl = summaryEl.getAttribute('data-summary-template') || '';
              if (tpl) {
                summaryEl.textContent = tpl
                  .replace('{uploaded}', String(payload.checklistSummary.uploadedMandatory))
                  .replace('{total}', String(payload.checklistSummary.totalMandatory));
              }
            }

            if (fileInput) {
              fileInput.value = '';
            }
            if (previewEl) {
              previewEl.textContent = '';
              previewEl.hidden = true;
            }
          } else {
            var errMsg = (payload && payload.pesan) || form.getAttribute('data-msg-fail-short') || 'Upload failed.';
            showFeedback(errMsg, false);
            if (progressWrap) {
              progressWrap.hidden = true;
            }
          }
        });

        xhr.addEventListener('error', function () {
          isUploading = false;
          if (submitBtn) {
            submitBtn.disabled = false;
          }
          if (progressWrap) {
            progressWrap.hidden = true;
          }
          showFeedback(form.getAttribute('data-msg-fail-short') || 'Network error while uploading.', false);
        });

        xhr.send(new FormData(form));
      });
    });
  }

  function initOfficerInteractive() {
    var root = document.querySelector('[data-officer-review]');
    if (!root || !window.fetch) {
      return;
    }

    var feedbackBox = root.querySelector('[data-officer-feedback]');
    var decisionFeedback = root.querySelector('[data-decision-feedback]');
    var statusBadge = root.querySelector('[data-app-status-badge]');
    var historyList = root.querySelector('[data-verification-history]');
    var decisionSection = root.querySelector('[data-decision-section]');
    var decisionForm = root.querySelector('form[data-officer-decision-form]');
    var downloadPdfWrap = root.querySelector('[data-download-pdf-wrap]');

    function showOfficerFeedback(msg, isSuccess, alsoInDecision) {
      if (feedbackBox) {
        feedbackBox.className = 'alert ' + (isSuccess ? 'alert-success' : 'alert-error');
        feedbackBox.setAttribute('role', isSuccess ? 'status' : 'alert');
        feedbackBox.textContent = msg;
        feedbackBox.hidden = false;
      }
      if (decisionFeedback) {
        if (alsoInDecision) {
          decisionFeedback.className = 'alert ' + (isSuccess ? 'alert-success' : 'alert-error');
          decisionFeedback.setAttribute('role', isSuccess ? 'status' : 'alert');
          decisionFeedback.textContent = msg;
          decisionFeedback.hidden = false;
        } else {
          decisionFeedback.hidden = true;
        }
      }
    }

    function statusToBadgeClass(status) {
      if (status === 'Disetujui' || status === 'Sesuai') return 'badge-disetujui';
      if (status === 'Ditolak' || status === 'Tidak Sesuai') return 'badge-ditolak';
      if (status === 'Perlu Perbaikan') return 'badge-perlu-perbaikan';
      if (status === 'Menunggu Verifikasi' || status === 'Terunggah') return 'badge-menunggu-verifikasi';
      return 'badge-draf';
    }

    // AJAX pemeriksaan tiap dokumen
    var docForms = root.querySelectorAll('form[data-officer-doc-form]');
    docForms.forEach(function (docForm) {
      var busy = false;
      docForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (busy) {
          return;
        }
        busy = true;
        var row = docForm.closest('tr');
        var rowBtns = row ? row.querySelectorAll('button[type="submit"]') : [];
        rowBtns.forEach(function (b) { b.disabled = true; });

        var formData = new URLSearchParams(new FormData(docForm));
        fetch(docForm.getAttribute('action'), {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          body: formData.toString()
        })
          .then(function (res) {
            return res.json().then(function (data) {
              return { ok: res.ok, data: data };
            });
          })
          .then(function (result) {
            busy = false;
            rowBtns.forEach(function (b) { b.disabled = false; });

            if (!result.ok || !result.data.sukses) {
              showOfficerFeedback((result.data && result.data.pesan) || 'Error', false, true);
              return;
            }

            if (row) {
              var docBadge = row.querySelector('[data-officer-doc-badge]');
              if (docBadge) {
                docBadge.className = 'badge-status ' + statusToBadgeClass(result.data.statusBerkas);
                docBadge.textContent = result.data.statusLabel || result.data.statusBerkas;
              }
            }
            showOfficerFeedback(result.data.pesan, true);
          })
          .catch(function () {
            busy = false;
            rowBtns.forEach(function (b) { b.disabled = false; });
            showOfficerFeedback(
              root.getAttribute('data-msg-doc-net-error') || 'Gagal memproses pemeriksaan dokumen.',
              false
            );
          });
      });
    });

    // AJAX keputusan akhir petugas (mencegah klik ganda & mempertahankan posisi scroll)
    if (decisionForm) {
      var submittingDecision = false;
      var submitBtn = decisionForm.querySelector('button[type="submit"]');
      var selectHasil = decisionForm.querySelector('[name="hasil"]');
      var catatanInput = decisionForm.querySelector('[name="catatan"]');
      var notesReqBadge = decisionForm.querySelector('[data-notes-req]');
      var notesHintEl = decisionForm.querySelector('[data-notes-hint]');

      function syncNotesRequirement() {
        var val = selectHasil ? selectHasil.value : '';
        var needsNotes = val === 'Ditolak' || val === 'Perlu Perbaikan';
        if (notesReqBadge) {
          notesReqBadge.hidden = !needsNotes;
        }
        if (catatanInput) {
          catatanInput.required = needsNotes;
        }
        if (notesHintEl) {
          notesHintEl.textContent = needsNotes
            ? (decisionForm.getAttribute('data-msg-hint-required') || notesHintEl.textContent)
            : (decisionForm.getAttribute('data-msg-hint-optional') || notesHintEl.textContent);
        }
      }

      if (selectHasil) {
        selectHasil.addEventListener('change', syncNotesRequirement);
        syncNotesRequirement();
      }

      decisionForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (submittingDecision) {
          return;
        }

        var hasilVal = selectHasil ? selectHasil.value : '';
        var catatanVal = catatanInput ? catatanInput.value.trim() : '';
        if (!hasilVal) {
          showOfficerFeedback(
            decisionForm.getAttribute('data-msg-choose-decision') ||
              'Pilih keputusan verifikasi terlebih dahulu.',
            false,
            true
          );
          if (selectHasil) {
            selectHasil.focus();
          }
          return;
        }
        if ((hasilVal === 'Ditolak' || hasilVal === 'Perlu Perbaikan') && catatanVal.length < 5) {
          showOfficerFeedback(
            decisionForm.getAttribute('data-msg-reason-required') ||
              'Catatan alasan wajib diisi (minimal 5 karakter).',
            false,
            true
          );
          if (catatanInput) {
            catatanInput.focus();
          }
          return;
        }

        submittingDecision = true;
        var originalLabel = submitBtn ? submitBtn.textContent : '';
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = decisionForm.getAttribute('data-msg-saving') || 'Saving...';
        }

        var bodyParams = new URLSearchParams(new FormData(decisionForm));
        fetch(decisionForm.getAttribute('action'), {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          body: bodyParams.toString()
        })
          .then(function (res) {
            return res.json().then(function (data) {
              return { ok: res.ok, data: data };
            });
          })
          .then(function (result) {
            if (!result.ok || !result.data.sukses) {
              submittingDecision = false;
              if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = originalLabel;
              }
              showOfficerFeedback((result.data && result.data.pesan) || 'Error', false, true);
              return;
            }

            if (statusBadge) {
              statusBadge.className = 'badge-status ' + statusToBadgeClass(result.data.status);
              statusBadge.textContent = result.data.statusLabel || result.data.status;
            }

            if (result.data.pdfUrl && downloadPdfWrap) {
              downloadPdfWrap.hidden = false;
              var pdfLink = downloadPdfWrap.querySelector('a');
              if (pdfLink) {
                pdfLink.setAttribute('href', result.data.pdfUrl);
              }
            }

            if (historyList && Array.isArray(result.data.riwayatVerifikasi)) {
              var officerLabel = historyList.getAttribute('data-label-officer') || 'Officer:';
              var noteLabel = historyList.getAttribute('data-label-note') || 'Note:';
              var noNote = historyList.getAttribute('data-label-no-note') || '-';
              var nipLabel = historyList.getAttribute('data-label-nip') || 'NIP:';
              historyList.innerHTML = '';

              result.data.riwayatVerifikasi.forEach(function (v) {
                var article = document.createElement('article');
                article.className = 'msg-card';

                var head = document.createElement('div');
                head.className = 'msg-head';
                var strong = document.createElement('strong');
                strong.textContent = v.hasilLabel || v.hasil;
                var tag = document.createElement('span');
                tag.className = 'msg-tag';
                tag.textContent = String(v.tglVerifikasi || '').slice(0, 19).replace('T', ' ');
                head.appendChild(strong);
                head.appendChild(tag);

                var body = document.createElement('p');
                body.className = 'msg-body';
                body.style.margin = '0';
                body.appendChild(
                  document.createTextNode(
                    officerLabel + ' ' + v.namaPetugas + ' (' + nipLabel + ' ' + v.nipPetugas + ')'
                  )
                );
                body.appendChild(document.createElement('br'));
                body.appendChild(document.createTextNode(noteLabel + ' ' + (v.catatan || noNote)));

                article.appendChild(head);
                article.appendChild(body);
                historyList.appendChild(article);
              });
            }

            // Kunci kontrol pemeriksaan dokumen & form keputusan setelah status final
            root.querySelectorAll('form[data-officer-doc-form] button').forEach(function (btn) {
              btn.disabled = true;
            });
            if (decisionSection) {
              var lockedText = decisionForm.getAttribute('data-msg-locked') || '';
              if (selectHasil) selectHasil.disabled = true;
              if (catatanInput) catatanInput.disabled = true;
              if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = originalLabel;
              }
              if (lockedText) {
                var note = document.createElement('p');
                note.className = 'doc-meta';
                note.textContent = lockedText;
                decisionForm.appendChild(note);
              }
            }

            showOfficerFeedback(result.data.pesan, true, true);
          })
          .catch(function () {
            submittingDecision = false;
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = originalLabel;
            }
            showOfficerFeedback(
              decisionForm.getAttribute('data-msg-decision-net-error') ||
                'Gagal menyimpan keputusan verifikasi.',
              false,
              true
            );
          });
      });
    }
  }

  function initPaymentUi() {
    var payRoot = document.querySelector('[data-payment-page]');
    if (!payRoot) {
      return;
    }

    var copyFeedback = payRoot.querySelector('[data-copy-feedback]');
    var copyBtns = payRoot.querySelectorAll('[data-copy-target]');
    copyBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var targetId = btn.getAttribute('data-copy-target');
        var targetEl = targetId ? document.getElementById(targetId) : null;
        if (!targetEl) {
          return;
        }
        var textToCopy = (targetEl.textContent || '').trim();
        var okMsg = btn.getAttribute('data-msg-copied') || 'Copied';
        var errMsg = btn.getAttribute('data-msg-copy-err') || 'Copy failed';

        function reportCopy(success) {
          if (!copyFeedback) {
            return;
          }
          copyFeedback.className = 'alert ' + (success ? 'alert-success' : 'alert-error');
          copyFeedback.textContent = success ? okMsg + ': ' + textToCopy : errMsg;
          copyFeedback.hidden = false;
        }

        function fallbackCopy() {
          try {
            var tmp = document.createElement('textarea');
            tmp.value = textToCopy;
            tmp.setAttribute('readonly', '');
            tmp.style.position = 'absolute';
            tmp.style.left = '-9999px';
            document.body.appendChild(tmp);
            tmp.select();
            var copied = document.execCommand('copy');
            document.body.removeChild(tmp);
            reportCopy(copied);
          } catch (_err) {
            reportCopy(false);
          }
        }

        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard
            .writeText(textToCopy)
            .then(function () { reportCopy(true); })
            .catch(function () { fallbackCopy(); });
        } else {
          fallbackCopy();
        }
      });
    });

    // Sorot kartu channel pembayaran sesuai metode terpilih
    var methodSelect = payRoot.querySelector('#metode');
    var channelCards = payRoot.querySelectorAll('[data-channel-method]');
    function syncChannelHighlight() {
      if (!methodSelect) {
        return;
      }
      var selected = methodSelect.value;
      channelCards.forEach(function (card) {
        var isMatch = card.getAttribute('data-channel-method') === selected;
        card.classList.toggle('is-selected', isMatch);
      });
    }
    if (methodSelect) {
      methodSelect.addEventListener('change', syncChannelHighlight);
      syncChannelHighlight();
    }

    // Tombol Periksa Status Pembayaran nyata (hanya membaca DB, tidak menandai lunas)
    var checkBtn = payRoot.querySelector('[data-check-payment-status]');
    var statusMsgBox = payRoot.querySelector('[data-payment-status-feedback]');
    if (checkBtn && window.fetch) {
      checkBtn.addEventListener('click', function () {
        var url = checkBtn.getAttribute('data-status-url');
        if (!url) {
          return;
        }
        checkBtn.disabled = true;
        fetch(url, { headers: { Accept: 'application/json' } })
          .then(function (r) {
            return r.json().then(function (data) {
              return { ok: r.ok, data: data };
            });
          })
          .then(function (res) {
            checkBtn.disabled = false;
            if (!statusMsgBox) {
              return;
            }
            if (!res.ok || !res.data || !res.data.sukses) {
              statusMsgBox.className = 'alert alert-error';
              statusMsgBox.setAttribute('role', 'alert');
              statusMsgBox.textContent =
                (res.data && res.data.pesan) ||
                checkBtn.getAttribute('data-msg-status-error') ||
                'Error';
              statusMsgBox.hidden = false;
              return;
            }
            statusMsgBox.className = 'alert ' + (res.data.paid ? 'alert-success' : 'alert-info');
            statusMsgBox.setAttribute('role', 'status');
            statusMsgBox.textContent = res.data.pesan || '';
            statusMsgBox.hidden = false;
          })
          .catch(function () {
            checkBtn.disabled = false;
            if (statusMsgBox) {
              var errText = checkBtn.getAttribute('data-msg-status-error');
              if (errText) {
                statusMsgBox.className = 'alert alert-error';
                statusMsgBox.textContent = errText;
                statusMsgBox.hidden = false;
              }
            }
          });
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    initMobileNav();
    initAjaxUpload();
    initOfficerInteractive();
    initPaymentUi();
  });
})();
