(function initImgCopyUi() {
  window.toastTimer = null;

  window.showToast = function showToast(msg, type) {
    var toastType = type || 'info';
    var t = document.getElementById('toast');
    if (!t) return;
    t.className = 'toast';
    if (toastType && toastType !== 'info') t.classList.add('toast-' + toastType);
    t.textContent = msg;
    t.classList.add('show');
    if (window.toastTimer) clearTimeout(window.toastTimer);
    window.toastTimer = setTimeout(function hideToast() {
      t.classList.remove('show');
    }, toastType === 'error' ? 3600 : 2500);
  };

  window.confirmAsync = function confirmAsync(title, message, options) {
    return new Promise(function executor(resolve) {
      if (typeof window.showConfirm === 'function') {
        window.showConfirm(title, message, function onConfirm() { resolve(true); }, function onCancel() { resolve(false); }, options || null);
      } else {
        resolve(window.confirm(message));
      }
    });
  };

  window.appendTokenIfNeeded = function appendTokenIfNeeded(url, token) {
    var authToken = token || localStorage.getItem('auth_token') || '';
    var safeUrl = (url || '').trim();
    if (!safeUrl || !authToken) return safeUrl;
    if (/[?&]token=/.test(safeUrl)) return safeUrl;
    if (safeUrl.startsWith('data:') || safeUrl.startsWith('blob:')) return safeUrl;

    var protectedPathPattern = /^(\/)?(img|img_thumb)\//i;
    var protectedApiPattern = /^(\/)?api\/storage\/file\b/i;

    if (!/^(https?:)?\/\//i.test(safeUrl)) {
      var shouldAppend = protectedPathPattern.test(safeUrl) || protectedApiPattern.test(safeUrl);
      return shouldAppend ? safeUrl + (safeUrl.includes('?') ? '&' : '?') + 'token=' + authToken : safeUrl;
    }

    try {
      var parsed = new URL(safeUrl, window.location.origin);
      var isSameOrigin = parsed.origin === window.location.origin;
      var shouldAppendToken = protectedPathPattern.test(parsed.pathname) || protectedApiPattern.test(parsed.pathname);
      if (!isSameOrigin || !shouldAppendToken) return safeUrl;
      parsed.searchParams.set('token', authToken);
      return parsed.toString();
    } catch (e) {
      return safeUrl;
    }
  };

  window.buildImgCopyPreviewUrl = function buildImgCopyPreviewUrl(url, token) {
    var authToken = token || localStorage.getItem('auth_token') || '';
    var safeUrl = String(url || '').trim();
    if (!safeUrl) return '';

    try {
      var parsed = new URL(safeUrl, window.location.origin);
      var normalizedPath = parsed.pathname.replace(/^\/+/, '');
      if (/^img_thumb\//i.test(normalizedPath)) {
        return window.appendTokenIfNeeded(parsed.toString(), authToken);
      }
      if (/^img\//i.test(normalizedPath)) {
        parsed.pathname = '/' + normalizedPath.replace(/^img\//i, 'img_thumb/');
        return window.appendTokenIfNeeded(parsed.toString(), authToken);
      }
      return window.appendTokenIfNeeded(parsed.toString(), authToken);
    } catch (e) {
      if (/^\/?img_thumb\//i.test(safeUrl)) return window.appendTokenIfNeeded(safeUrl, authToken);
      if (/^\/?img\//i.test(safeUrl)) return window.appendTokenIfNeeded(safeUrl.replace(/^\/?img\//i, '/img_thumb/'), authToken);
      return window.appendTokenIfNeeded(safeUrl, authToken);
    }
  };

  window.handleImgCopyImageError = function handleImgCopyImageError(imgElement) {
    if (!imgElement) return;
    var fallbackSrc = imgElement.dataset.originalSrc || '';
    if (!fallbackSrc || imgElement.dataset.fallbackApplied === '1') return;
    imgElement.dataset.fallbackApplied = '1';
    imgElement.src = fallbackSrc;
  };

  window.escapeHtml = function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  };

  window.safeOpenUrl = function safeOpenUrl(url) {
    if (!url) return;
    var newWindow = window.open(url, '_blank', 'noopener,noreferrer');
    if (newWindow) newWindow.opener = null;
  };

  window.syncImgCopyBackToTopButton = function syncImgCopyBackToTopButton() {
    var btn = document.getElementById('imgCopyBackToTop');
    if (!btn) return;
    var scrollHeight = Math.max(
      document.documentElement.scrollHeight || 0,
      document.body.scrollHeight || 0
    );
    var canScroll = scrollHeight > window.innerHeight + 120;
    btn.classList.toggle('show', canScroll);

    var bulkBar = document.getElementById('bulkBar');
    var bulkVisible = !!(bulkBar && getComputedStyle(bulkBar).display !== 'none');
    document.body.classList.toggle('has-imgcopy-bulk-bar', bulkVisible);
  };

  window.scrollImgCopyToTop = function scrollImgCopyToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(window.syncImgCopyBackToTopButton, 260);
  };

  if (!window.__imgCopyBackToTopBound) {
    window.__imgCopyBackToTopBound = true;
    window.addEventListener('scroll', window.syncImgCopyBackToTopButton, { passive: true });
    window.addEventListener('resize', window.syncImgCopyBackToTopButton);
    document.addEventListener('DOMContentLoaded', window.syncImgCopyBackToTopButton);
    window.setTimeout(window.syncImgCopyBackToTopButton, 0);
  }

  window.copyUrl = async function copyUrl(url) {
    try {
      var fullUrl = new URL(url, window.location.origin).toString();
      await navigator.clipboard.writeText(fullUrl);
      window.showToast('图片链接已复制，访问时需保持登录', 'success');
    } catch (e) {
      window.showToast('复制失败', 'error');
    }
  };

  window.getImgCopyAspectRatio = function getImgCopyAspectRatio() {
    return '9:16';
  };

  window.estimateImgCopyCardHeightUnits = function estimateImgCopyCardHeightUnits(item) {
    var h = 16 / 9;
    var hasMeta = item.card_username || item.card_link || item.card_text || item.card_text_2 || item.card_text_3 || item.date;
    if (hasMeta) h += 0.38;
    return h;
  };

  window.formatBytes = function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
    var units = ['B', 'KB', 'MB', 'GB'];
    var value = bytes;
    var unitIndex = 0;
    while (value >= 1024 && unitIndex < units.length - 1) {
      value /= 1024;
      unitIndex += 1;
    }
    return (value >= 10 || unitIndex === 0 ? value.toFixed(0) : value.toFixed(1)) + ' ' + units[unitIndex];
  };

  window.imgCopyPreviewState = {
    entries: [],
    currentIndex: 0,
    zoom: 1,
    panX: 0,
    panY: 0,
    dragging: false,
    dragPointerId: null,
    dragStartX: 0,
    dragStartY: 0,
    dragOriginPanX: 0,
    dragOriginPanY: 0
  };

  window.IMG_COPY_PREVIEW_ZOOM_MIN = 0.5;
  window.IMG_COPY_PREVIEW_ZOOM_MAX = 4;
  window.IMG_COPY_PREVIEW_ZOOM_STEP = 0.2;

  window.clampImgCopyPreviewZoom = function clampImgCopyPreviewZoom(value) {
    var next = Number(value);
    if (!Number.isFinite(next)) next = 1;
    return Math.max(window.IMG_COPY_PREVIEW_ZOOM_MIN, Math.min(window.IMG_COPY_PREVIEW_ZOOM_MAX, next));
  };

  window.applyImgCopyPreviewZoom = function applyImgCopyPreviewZoom() {
    var image = document.getElementById('imgPreviewImage');
    var stage = document.querySelector('#imgPreviewModal .img-preview-stage');
    var zoomOutBtn = document.getElementById('imgPreviewZoomOutBtn');
    var zoomInBtn = document.getElementById('imgPreviewZoomInBtn');
    var zoomResetBtn = document.getElementById('imgPreviewZoomResetBtn');
    var zoom = window.clampImgCopyPreviewZoom(window.imgCopyPreviewState.zoom);
    window.imgCopyPreviewState.zoom = zoom;
    if (zoom <= 1) {
      window.imgCopyPreviewState.panX = 0;
      window.imgCopyPreviewState.panY = 0;
    } else if (image && stage) {
      window.clampImgCopyPreviewPan(image, stage);
    }
    if (image) {
      image.style.setProperty('--preview-scale', String(zoom));
      image.style.setProperty('--preview-offset-x', window.imgCopyPreviewState.panX + 'px');
      image.style.setProperty('--preview-offset-y', window.imgCopyPreviewState.panY + 'px');
      image.style.cursor = window.imgCopyPreviewState.dragging ? 'grabbing' : (zoom > 1 ? 'grab' : 'zoom-in');
      image.title = zoom > 1 ? ('当前缩放 ' + Math.round(zoom * 100) + '%，可滚轮缩放、双击还原、拖拽平移') : '可滚轮缩放，双击快速放大';
    }
    if (zoomOutBtn) zoomOutBtn.disabled = zoom <= window.IMG_COPY_PREVIEW_ZOOM_MIN + 0.001;
    if (zoomInBtn) zoomInBtn.disabled = zoom >= window.IMG_COPY_PREVIEW_ZOOM_MAX - 0.001;
    if (zoomResetBtn) {
      zoomResetBtn.disabled = Math.abs(zoom - 1) < 0.001;
      zoomResetBtn.textContent = Math.round(zoom * 100) + '%';
    }
  };

  window.setImgCopyPreviewZoom = function setImgCopyPreviewZoom(value) {
    window.imgCopyPreviewState.zoom = window.clampImgCopyPreviewZoom(value);
    window.applyImgCopyPreviewZoom();
  };

  window.clampImgCopyPreviewPan = function clampImgCopyPreviewPan(image, stage) {
    var imageEl = image || document.getElementById('imgPreviewImage');
    var stageEl = stage || document.querySelector('#imgPreviewModal .img-preview-stage');
    if (!imageEl || !stageEl) return;
    var zoom = window.clampImgCopyPreviewZoom(window.imgCopyPreviewState.zoom);
    if (zoom <= 1) {
      window.imgCopyPreviewState.panX = 0;
      window.imgCopyPreviewState.panY = 0;
      return;
    }
    var scaledWidth = imageEl.clientWidth * zoom;
    var scaledHeight = imageEl.clientHeight * zoom;
    var maxPanX = Math.max(0, (scaledWidth - stageEl.clientWidth) / 2);
    var maxPanY = Math.max(0, (scaledHeight - stageEl.clientHeight) / 2);
    window.imgCopyPreviewState.panX = Math.max(-maxPanX, Math.min(maxPanX, window.imgCopyPreviewState.panX || 0));
    window.imgCopyPreviewState.panY = Math.max(-maxPanY, Math.min(maxPanY, window.imgCopyPreviewState.panY || 0));
  };

  window.zoomInImgCopyPreview = function zoomInImgCopyPreview() {
    window.setImgCopyPreviewZoom((window.imgCopyPreviewState.zoom || 1) + window.IMG_COPY_PREVIEW_ZOOM_STEP);
  };

  window.zoomOutImgCopyPreview = function zoomOutImgCopyPreview() {
    window.setImgCopyPreviewZoom((window.imgCopyPreviewState.zoom || 1) - window.IMG_COPY_PREVIEW_ZOOM_STEP);
  };

  window.resetImgCopyPreviewZoom = function resetImgCopyPreviewZoom() {
    window.imgCopyPreviewState.panX = 0;
    window.imgCopyPreviewState.panY = 0;
    window.setImgCopyPreviewZoom(1);
  };

  window.toggleImgCopyPreviewZoom = function toggleImgCopyPreviewZoom() {
    if ((window.imgCopyPreviewState.zoom || 1) > 1.01) {
      window.resetImgCopyPreviewZoom();
    } else {
      window.imgCopyPreviewState.panX = 0;
      window.imgCopyPreviewState.panY = 0;
      window.setImgCopyPreviewZoom(2);
    }
  };

  window.stopImgCopyPreviewDrag = function stopImgCopyPreviewDrag() {
    if (!window.imgCopyPreviewState.dragging) return;
    window.imgCopyPreviewState.dragging = false;
    window.imgCopyPreviewState.dragPointerId = null;
    window.applyImgCopyPreviewZoom();
  };

  window.getImgCopyPreviewDisplayText = function getImgCopyPreviewDisplayText(text) {
    var chars = Array.from(String(text || '').replace(/\s+/g, ' ').trim());
    if (chars.length <= 30) return chars.join('');
    return chars.slice(0, 30).join('') + '...';
  };

  window.copyCurrentImgCopyPreviewText = function copyCurrentImgCopyPreviewText() {
    var entries = window.imgCopyPreviewState.entries || [];
    var current = entries[window.imgCopyPreviewState.currentIndex || 0];
    var text = current && (current.copyText || current.title || '');
    if (!text) {
      if (typeof showToast === 'function') showToast('暂无可复制文案', 'warning');
      return;
    }
    navigator.clipboard.writeText(text).then(function onCopied() {
      if (typeof showToast === 'function') showToast('文案已复制', 'success');
    }).catch(function onCopyFailed() {
      if (typeof showToast === 'function') showToast('复制失败', 'error');
    });
  };

  window.renderImgCopyImagePreview = function renderImgCopyImagePreview() {
    var modal = document.getElementById('imgPreviewModal');
    var image = document.getElementById('imgPreviewImage');
    var titleEl = document.getElementById('imgPreviewTitle');
    var copyBtn = document.getElementById('imgPreviewCopyTextBtn');
    var counterEl = document.getElementById('imgPreviewCounter');
    var prevBtn = document.getElementById('imgPreviewPrevBtn');
    var nextBtn = document.getElementById('imgPreviewNextBtn');
    var entries = window.imgCopyPreviewState.entries || [];
    var currentIndex = window.imgCopyPreviewState.currentIndex || 0;
    var current = entries[currentIndex];
    if (!modal || !image || !current) return;
    var stage = image.parentElement;
    var oldGrid = stage && stage.querySelector('.img-preview-grid');
    if (oldGrid) oldGrid.remove();
    if (window.imgCopyPreviewState.viewMode === 'grid') {
      var cols = entries.length <= 2 ? entries.length : (entries.length === 4 ? 2 : Math.min(3, entries.length));
      var grid = document.createElement('div');
      grid.className = 'img-preview-grid';
      grid.style.setProperty('--preview-cols', String(cols || 1));
      grid.innerHTML = entries.map(function renderGridItem(entry, index) {
        return '<button class="img-preview-grid-item" type="button" onclick="openImgCopyImagePreview(this.dataset.url, this.dataset.title)" data-url="' + window.escapeHtml(entry.url) + '" data-title="' + window.escapeHtml(entry.copyText || entry.title || '') + '"><img src="' + window.escapeHtml(entry.url) + '" alt=""><span class="img-preview-grid-index">' + (index + 1) + '</span></button>';
      }).join('');
      image.style.display = 'none';
      if (stage) stage.appendChild(grid);
      if (titleEl) {
        titleEl.textContent = current.title || '合并组详情';
        titleEl.title = entries.map(function toText(entry) { return entry.copyText || entry.url || ''; }).join('\n');
      }
      if (copyBtn) copyBtn.style.display = 'none';
      if (counterEl) counterEl.textContent = entries.length + ' 张';
      if (prevBtn) prevBtn.disabled = true;
      if (nextBtn) nextBtn.disabled = true;
      modal.classList.add('open');
      return;
    }
    image.style.display = '';
    image.src = current.url;
    image.alt = current.title || '图片预览';
    if (titleEl) {
      titleEl.textContent = window.getImgCopyPreviewDisplayText(current.copyText || current.title || '大图预览');
      titleEl.title = current.copyText || current.title || '';
    }
    if (copyBtn) copyBtn.style.display = (current.copyText || current.title) ? 'inline-flex' : 'none';
    if (counterEl) counterEl.textContent = (currentIndex + 1) + ' / ' + entries.length;
    if (prevBtn) prevBtn.disabled = currentIndex <= 0;
    if (nextBtn) nextBtn.disabled = currentIndex >= entries.length - 1;
    modal.classList.add('open');
    window.resetImgCopyPreviewZoom();
  };

  window.openImgCopyImagePreview = function openImgCopyImagePreview(url, title) {
    if (!url) return;
    window.imgCopyPreviewState.viewMode = 'single';
    window.imgCopyPreviewState.entries = [{ url: url, title: title || '大图预览' }];
    window.imgCopyPreviewState.currentIndex = 0;
    window.renderImgCopyImagePreview();
  };

  window.openImgCopyImagePreviewByItemIndex = function openImgCopyImagePreviewByItemIndex(itemIndex) {
    var sourceItems = Array.isArray(window.items) ? window.items : (typeof items !== 'undefined' ? items : []);
    var currentItem = sourceItems[itemIndex];
    var groupUrls = typeof window.getImgCopyGroupUrls === 'function' ? window.getImgCopyGroupUrls(currentItem) : [];
    if (groupUrls.length) {
      window.imgCopyPreviewState.viewMode = 'grid';
      var groupTitle = currentItem.card_username || currentItem.card_text || ('合并组 ' + groupUrls.length + ' 张');
      window.imgCopyPreviewState.entries = groupUrls.map(function mapGroupUrl(url, groupIndex) {
        return {
          url: window.appendTokenIfNeeded(url),
          title: groupTitle + ' · ' + (groupIndex + 1) + '/' + groupUrls.length,
          copyText: url,
          itemIndex: itemIndex
        };
      });
      window.imgCopyPreviewState.currentIndex = 0;
      window.renderImgCopyImagePreview();
      return;
    }
    window.imgCopyPreviewState.viewMode = 'single';
    var renderEntries = typeof window.getGalleryRenderEntries === 'function' ? window.getGalleryRenderEntries() : [];
    var previewEntries = renderEntries.map(function mapEntry(entry) {
      var item = entry && entry.item;
      var originalUrl = window.appendTokenIfNeeded(item && item.url ? item.url : '');
      return {
        url: originalUrl,
        title: (item && (item.card_username || item.card_text || item.ai_model)) || 'ImgCopy 图片',
        copyText: (item && (item.card_text || item.card_text_2 || item.card_text_3 || item.card_username || item.ai_model)) || '',
        itemIndex: entry && typeof entry.index === 'number' ? entry.index : -1
      };
    }).filter(function hasUrl(entry) {
      return !!entry.url;
    });
    var activeIndex = previewEntries.findIndex(function findEntry(entry) {
      return entry.itemIndex === itemIndex;
    });
    if (activeIndex < 0) {
      var fallbackItem = sourceItems[itemIndex];
      if (!fallbackItem) return;
      previewEntries = [{
        url: window.appendTokenIfNeeded(fallbackItem.url || ''),
        title: fallbackItem.card_username || fallbackItem.card_text || fallbackItem.ai_model || 'ImgCopy 图片',
        copyText: fallbackItem.card_text || fallbackItem.card_text_2 || fallbackItem.card_text_3 || fallbackItem.card_username || fallbackItem.ai_model || '',
        itemIndex: itemIndex
      }].filter(function hasFallbackUrl(entry) {
        return !!entry.url;
      });
      activeIndex = 0;
    }
    if (!previewEntries.length) return;
    window.imgCopyPreviewState.entries = previewEntries;
    window.imgCopyPreviewState.currentIndex = Math.max(0, activeIndex);
    window.renderImgCopyImagePreview();
  };

  window.showPrevImgCopyPreview = function showPrevImgCopyPreview() {
    if ((window.imgCopyPreviewState.currentIndex || 0) <= 0) return;
    window.imgCopyPreviewState.currentIndex -= 1;
    window.renderImgCopyImagePreview();
  };

  window.showNextImgCopyPreview = function showNextImgCopyPreview() {
    var entries = window.imgCopyPreviewState.entries || [];
    if ((window.imgCopyPreviewState.currentIndex || 0) >= entries.length - 1) return;
    window.imgCopyPreviewState.currentIndex += 1;
    window.renderImgCopyImagePreview();
  };

  window.downloadCurrentImgCopyPreview = function downloadCurrentImgCopyPreview() {
    var entries = window.imgCopyPreviewState.entries || [];
    var current = entries[window.imgCopyPreviewState.currentIndex || 0];
    if (!current || !current.url) return;
    var filename = 'imgcopy-image';
    try {
      var parsed = new URL(current.url, window.location.origin);
      var basename = (parsed.pathname.split('/').pop() || '').trim();
      if (basename) filename = basename;
    } catch (e) {
      // ignore filename parse failures and use fallback name
    }
    var link = document.createElement('a');
    link.href = current.url;
    link.download = filename;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  window.closeImgCopyImagePreview = function closeImgCopyImagePreview() {
    var modal = document.getElementById('imgPreviewModal');
    var image = document.getElementById('imgPreviewImage');
    if (!modal || !image) return;
    modal.classList.remove('open');
    image.src = '';
    image.alt = '';
    image.style.removeProperty('--preview-scale');
    image.style.removeProperty('--preview-offset-x');
    image.style.removeProperty('--preview-offset-y');
    window.imgCopyPreviewState.entries = [];
    window.imgCopyPreviewState.currentIndex = 0;
    window.imgCopyPreviewState.zoom = 1;
    window.imgCopyPreviewState.panX = 0;
    window.imgCopyPreviewState.panY = 0;
    window.imgCopyPreviewState.dragging = false;
    window.imgCopyPreviewState.dragPointerId = null;
  };

  var previewModal = document.getElementById('imgPreviewModal');
  var previewImage = document.getElementById('imgPreviewImage');
  var previewStage = document.querySelector('#imgPreviewModal .img-preview-stage');
  if (previewModal && previewImage && previewStage && !previewModal.dataset.zoomBound) {
    previewModal.addEventListener('wheel', function onPreviewWheel(event) {
      if (!previewModal.classList.contains('open')) return;
      if (!(event.target && event.target.id === 'imgPreviewImage')) return;
      event.preventDefault();
      if (event.deltaY < 0) {
        window.zoomInImgCopyPreview();
      } else if (event.deltaY > 0) {
        window.zoomOutImgCopyPreview();
      }
    }, { passive: false });
    previewImage.addEventListener('dblclick', function onPreviewDoubleClick(event) {
      if (!previewModal.classList.contains('open')) return;
      event.preventDefault();
      window.toggleImgCopyPreviewZoom();
    });
    previewImage.addEventListener('pointerdown', function onPreviewPointerDown(event) {
      if (!previewModal.classList.contains('open')) return;
      if ((window.imgCopyPreviewState.zoom || 1) <= 1) return;
      event.preventDefault();
      window.imgCopyPreviewState.dragging = true;
      window.imgCopyPreviewState.dragPointerId = event.pointerId;
      window.imgCopyPreviewState.dragStartX = event.clientX;
      window.imgCopyPreviewState.dragStartY = event.clientY;
      window.imgCopyPreviewState.dragOriginPanX = window.imgCopyPreviewState.panX || 0;
      window.imgCopyPreviewState.dragOriginPanY = window.imgCopyPreviewState.panY || 0;
      if (typeof previewImage.setPointerCapture === 'function') {
        try { previewImage.setPointerCapture(event.pointerId); } catch (e) {}
      }
      window.applyImgCopyPreviewZoom();
    });
    previewImage.addEventListener('pointermove', function onPreviewPointerMove(event) {
      if (!previewModal.classList.contains('open')) return;
      if (!window.imgCopyPreviewState.dragging || window.imgCopyPreviewState.dragPointerId !== event.pointerId) return;
      window.imgCopyPreviewState.panX = (window.imgCopyPreviewState.dragOriginPanX || 0) + (event.clientX - window.imgCopyPreviewState.dragStartX);
      window.imgCopyPreviewState.panY = (window.imgCopyPreviewState.dragOriginPanY || 0) + (event.clientY - window.imgCopyPreviewState.dragStartY);
      window.clampImgCopyPreviewPan(previewImage, previewStage);
      window.applyImgCopyPreviewZoom();
    });
    previewImage.addEventListener('pointerup', function onPreviewPointerUp(event) {
      if (typeof previewImage.releasePointerCapture === 'function' && window.imgCopyPreviewState.dragPointerId === event.pointerId) {
        try { previewImage.releasePointerCapture(event.pointerId); } catch (e) {}
      }
      window.stopImgCopyPreviewDrag();
    });
    previewImage.addEventListener('pointercancel', function onPreviewPointerCancel(event) {
      if (typeof previewImage.releasePointerCapture === 'function' && window.imgCopyPreviewState.dragPointerId === event.pointerId) {
        try { previewImage.releasePointerCapture(event.pointerId); } catch (e) {}
      }
      window.stopImgCopyPreviewDrag();
    });
    document.addEventListener('keydown', function onPreviewKeydown(event) {
      if (!previewModal.classList.contains('open')) return;
      if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        window.zoomInImgCopyPreview();
      } else if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        window.zoomOutImgCopyPreview();
      } else if (event.key === '0') {
        event.preventDefault();
        window.resetImgCopyPreviewZoom();
      }
    });
    window.addEventListener('resize', function onPreviewResize() {
      if (!previewModal.classList.contains('open')) return;
      window.clampImgCopyPreviewPan(previewImage, previewStage);
      window.applyImgCopyPreviewZoom();
    });
    previewModal.dataset.zoomBound = '1';
  }
})();
