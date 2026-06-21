(function initImgCopyApi() {
  window.getImgCopyPageCacheKey = function getImgCopyPageCacheKey(page, scope) {
    var targetPage = page === undefined ? window.currentPage : page;
    var targetScope = scope === undefined ? window.currentGalleryScope : scope;
    return targetScope + ':' + targetPage;
  };

  window.clearImgCopyPageCache = function clearImgCopyPageCache(scope) {
    var targetScope = scope || '';
    if (!targetScope) {
      window.imgCopyPageCache.clear();
      return;
    }
    var prefix = targetScope + ':';
    Array.from(window.imgCopyPageCache.keys()).forEach(function eachCacheKey(key) {
      if (key.startsWith(prefix)) window.imgCopyPageCache.delete(key);
    });
  };

  window.fetchImgCopyPage = async function fetchImgCopyPage(page, scope, options) {
    var targetPage = page === undefined ? window.currentPage : page;
    var targetScope = scope === undefined ? window.currentGalleryScope : scope;
    var opts = options || {};
    var force = !!opts.force;
    var token = localStorage.getItem('auth_token') || '';
    if (!token) return null;

    var cacheKey = window.getImgCopyPageCacheKey(targetPage, targetScope);
    if (!force && window.imgCopyPageCache.has(cacheKey)) {
      return window.imgCopyPageCache.get(cacheKey);
    }

    var res = await fetch('/api/imgcopy/items?page=' + targetPage + '&limit=' + window.IMG_COPY_PAGE_SIZE + '&view=' + encodeURIComponent(targetScope), {
      headers: { Authorization: 'Bearer ' + token }
    });
    if (!res.ok) {
      throw new Error('加载图片记录失败: HTTP ' + res.status);
    }

    var data = await res.json();
    window.imgCopyPageCache.set(cacheKey, data);
    return data;
  };

  window.prefetchImgCopyPage = function prefetchImgCopyPage(page, scope) {
    var targetPage = page === undefined ? (window.currentPage + 1) : page;
    var targetScope = scope === undefined ? window.currentGalleryScope : scope;
    if (targetPage < 1 || targetPage > window.totalPages) return;
    window.fetchImgCopyPage(targetPage, targetScope).catch(function onPrefetchError(err) {
      console.warn('预取图片分页失败', err);
    });
  };

  window.loadHistoryFromServer = async function loadHistoryFromServer() {
    try {
      var token = localStorage.getItem('auth_token') || '';
      if (!token) return;
      var res = await fetch('/api/imgcopy/history', {
        headers: { Authorization: 'Bearer ' + token }
      });
      if (!res.ok) return;
      var data = await res.json();
      var records = Array.isArray(data) ? data : (Array.isArray(data.records) ? data.records : []);
      if (!records.length) return;
      window.setHistoryStorage(records);
      if (typeof window.refreshHistoryBadges === 'function') window.refreshHistoryBadges();
      if (document.getElementById('moHistory') && document.getElementById('moHistory').classList.contains('open')) window.renderHistory();
      if (document.getElementById('moAiAnalyze') && document.getElementById('moAiAnalyze').classList.contains('open')) window.renderAiInlineHistory();
    } catch (e) {
      console.warn('Failed to load ImgCopy history from server', e);
    }
  };

  window.persistHistoryRecordToServer = async function persistHistoryRecordToServer(record) {
    try {
      var token = localStorage.getItem('auth_token') || '';
      if (!token || !record || !record.id) return false;
      var res = await fetch('/api/imgcopy/history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify(record)
      });
      return !!res.ok;
    } catch (e) {
      return false;
    }
  };

  window.persistHistoryBulkToServer = async function persistHistoryBulkToServer(records) {
    try {
      var token = localStorage.getItem('auth_token') || '';
      var list = (Array.isArray(records) ? records : []).filter(function filterRecord(r) { return r && r.id; });
      if (!token || !list.length) return false;
      var res = await fetch('/api/imgcopy/history/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ records: list })
      });
      return !!res.ok;
    } catch (e) {
      return false;
    }
  };

  window.fetchImgCopyPushLogs = async function fetchImgCopyPushLogs(page, limit) {
    var token = localStorage.getItem('auth_token') || '';
    if (!token) return { success: false, records: [], total: 0, page: 1, totalPages: 1 };
    var targetPage = Math.max(Number(page) || 1, 1);
    var targetLimit = Math.max(Number(limit) || 20, 1);
    var res = await fetch('/api/imgcopy/push-logs?page=' + targetPage + '&limit=' + targetLimit, {
      headers: { Authorization: 'Bearer ' + token }
    });
    var data = await res.json().catch(function onJsonError() { return {}; });
    if (!res.ok || !(data && data.success)) {
      throw new Error((data && data.message) || ('HTTP ' + res.status));
    }
    return data;
  };

  window.persistImgCopyPushLog = async function persistImgCopyPushLog(log) {
    try {
      var token = localStorage.getItem('auth_token') || '';
      if (!token || !log) return false;
      var res = await fetch('/api/imgcopy/push-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify(log)
      });
      return !!res.ok;
    } catch (e) {
      console.warn('Failed to save ImgCopy push log', e);
      return false;
    }
  };

  window.deleteHistoryRecordFromServer = async function deleteHistoryRecordFromServer(id) {
    try {
      var token = localStorage.getItem('auth_token') || '';
      if (!token || !id) return false;
      var res = await fetch('/api/imgcopy/history/' + encodeURIComponent(id), {
        method: 'DELETE',
        headers: { Authorization: 'Bearer ' + token }
      });
      return !!res.ok;
    } catch (e) {
      return false;
    }
  };

  window.clearHistoryOnServer = async function clearHistoryOnServer() {
    try {
      var token = localStorage.getItem('auth_token') || '';
      if (!token) return false;
      var res = await fetch('/api/imgcopy/history', {
        method: 'DELETE',
        headers: { Authorization: 'Bearer ' + token }
      });
      return !!res.ok;
    } catch (e) {
      return false;
    }
  };

  window.updateImgCopyItemScope = async function updateImgCopyItemScope(item, nextScope) {
    if (!(item && item.id)) throw new Error('当前记录缺少 id，无法更新公开状态');
    var token = localStorage.getItem('auth_token') || '';
    var res = await fetch('/api/imgcopy/items/' + item.id + '/scope', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token
      },
      body: JSON.stringify({ scope: nextScope })
    });
    var data = await res.json();
    if (!res.ok || !(data && data.success)) {
      throw new Error((data && data.message) || '更新公开状态失败');
    }
    item.scope = data.scope || nextScope;
    window.clearImgCopyPageCache();
    return item.scope;
  };

  window.readResponsePayload = async function readResponsePayload(res) {
    var contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      try {
        return await res.json();
      } catch (e) {
        return { message: 'JSON 解析失败' };
      }
    }
    return await res.text();
  };

  window.formatResponseError = function formatResponseError(status, payload) {
    if (typeof payload === 'string') {
      return 'HTTP ' + status + ': ' + payload.slice(0, 300);
    }
    var message = payload && (payload.error || payload.message || payload.msg || (payload.base_resp && payload.base_resp.status_msg));
    return 'HTTP ' + status + ': ' + (message || JSON.stringify(payload).slice(0, 300));
  };

  window.fetchJsonSafe = async function fetchJsonSafe(url, options) {
    var res = await fetch(url, options || {});
    var payload = await window.readResponsePayload(res);
    if (!res.ok) {
      throw new Error(window.formatResponseError(res.status, payload));
    }
    return payload;
  };

  window.fetchBlobSafe = async function fetchBlobSafe(url, options) {
    var res = await fetch(url, options || {});
    if (!res.ok) {
      var payload = await window.readResponsePayload(res);
      throw new Error(window.formatResponseError(res.status, payload));
    }
    return await res.blob();
  };

  window.saveImageToServer = async function saveImageToServer(imageUrl, prompt, index, options) {
    var safePrompt = prompt || '';
    var safeIndex = index || 0;
    var opts = options || {};
    try {
      var targetFolder = String(opts.folder || 'ImgCopy').trim() || 'ImgCopy';
      var promptSeed = String(safePrompt || '').replace(/[\/\\:*?"<>|\n\r\s]/g, '').trim().slice(0, 12) || 'imgcopy';
      var filename = 'ImgCopy+' + promptSeed + '+' + Date.now() + (safeIndex > 0 ? '_' + safeIndex : '') + '.png';
      var token = localStorage.getItem('auth_token') || '';

      try {
        var blob = await window.fetchBlobSafe(window.appendTokenIfNeeded(imageUrl), {
          headers: token ? { Authorization: 'Bearer ' + token } : {}
        });
        var base64 = await window.readBlobAsDataURL(blob);
        var data = await window.fetchJsonSafe('/api/save-ai-image', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + token
          },
          body: JSON.stringify({ base64: base64, filename: filename, folder: targetFolder })
        });
        return data.success ? data.path : imageUrl;
      } catch (fetchErr) {
        var fallbackData = await window.fetchJsonSafe('/api/save-ai-image', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + token
          },
          body: JSON.stringify({ imageUrl: imageUrl, filename: filename, folder: targetFolder })
        });
        return fallbackData.success ? fallbackData.path : imageUrl;
      }
    } catch (e) {
      console.error('Failed to save image to server', e);
      return imageUrl;
    }
  };
})();
