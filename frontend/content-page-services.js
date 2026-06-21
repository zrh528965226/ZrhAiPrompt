// Shared page service helpers for Blog/News style content pages.

(function initContentPageServices() {
  async function safeJson(res) {
    try {
      return await res.json();
    } catch (err) {
      return null;
    }
  }

  function getAuthToken() {
    return localStorage.getItem('auth_token') || '';
  }

  function withAuthHeaders(headers = {}) {
    const token = getAuthToken();
    return {
      ...headers,
      Authorization: `Bearer ${token}`
    };
  }

  window.createContentPageServices = function createContentPageServices(config = {}) {
    const {
      pageName = '内容页面',
      saveEndpoint,
      recycleEndpoint
    } = config;

    async function requestJson(url, options = {}) {
      const {
        method = 'GET',
        headers = {},
        body,
        includeAuth = true
      } = options;

      const finalHeaders = includeAuth ? withAuthHeaders(headers) : { ...headers };
      const res = await fetch(url, {
        method,
        headers: finalHeaders,
        body: body === undefined ? undefined : JSON.stringify(body)
      });
      const data = await safeJson(res);
      return { res, data };
    }

    async function saveCollection(items, options = {}) {
      if (!saveEndpoint) throw new Error('saveEndpoint 未配置');
      const { headers = {} } = options;
      return requestJson(saveEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: items
      });
    }

    async function saveItem(item, options = {}) {
      if (!saveEndpoint) throw new Error('saveEndpoint 未配置');
      const { headers = {} } = options;
      return requestJson(saveEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: item
      });
    }

    async function moveItemToRecycle(item) {
      if (!recycleEndpoint) throw new Error('recycleEndpoint 未配置');
      return requestJson(recycleEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: item
      });
    }

    async function listRecycleItems() {
      if (!recycleEndpoint) throw new Error('recycleEndpoint 未配置');
      return requestJson(recycleEndpoint);
    }

    async function restoreRecycleItem(id) {
      if (!recycleEndpoint) throw new Error('recycleEndpoint 未配置');
      return requestJson(`${recycleEndpoint}/${encodeURIComponent(id)}/restore`, {
        method: 'POST'
      });
    }

    async function deleteRecycleItem(id) {
      if (!recycleEndpoint) throw new Error('recycleEndpoint 未配置');
      return requestJson(`${recycleEndpoint}/${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
    }

    async function clearRecycleBin() {
      if (!recycleEndpoint) throw new Error('recycleEndpoint 未配置');
      return requestJson(`${recycleEndpoint}/clear`, {
        method: 'DELETE'
      });
    }

    async function logActivity(action, targetTitle) {
      const username = localStorage.getItem('auth_user');
      if (!username) return { ok: false, skipped: true };
      const role = localStorage.getItem('auth_role') || 'user';
      try {
        const { res } = await requestJson('/api/activities', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: {
            username,
            role,
            page: pageName,
            action,
            target: targetTitle
          }
        });
        return { ok: res.ok };
      } catch (err) {
        console.error('记录活动失败', err);
        return { ok: false, error: err };
      }
    }

    return {
      getAuthToken,
      requestJson,
      saveCollection,
      saveItem,
      moveItemToRecycle,
      listRecycleItems,
      restoreRecycleItem,
      deleteRecycleItem,
      clearRecycleBin,
      logActivity
    };
  };
})();
