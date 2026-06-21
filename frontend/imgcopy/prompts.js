(function initImgCopyPrompts() {
  window.normalizeQuickPromptPayload = function normalizeQuickPromptPayload(payload) {
    var current = payload;
    for (var i = 0; i < 6; i += 1) {
      if (Array.isArray(current)) return current;
      if (current == null) return [];
      if (typeof current === 'string') {
        try {
          current = JSON.parse(current);
          continue;
        } catch (e) {
          return [];
        }
      }
      if (typeof current === 'object' && current.value !== undefined) {
        current = current.value;
        continue;
      }
      return [];
    }
    return Array.isArray(current) ? current : [];
  };

  window.renderPromptSyncStatus = function renderPromptSyncStatus() {
    var statusBar = document.getElementById('promptSyncStatus');
    var totalCountValue = document.getElementById('promptTotalCountValue');
    var lastSyncValue = document.getElementById('promptLastSyncValue');
    var syncResultValue = document.getElementById('promptSyncResultValue');
    if (!statusBar) return;

    promptSyncState.totalCount = quickPrompts.length;
    if (totalCountValue) totalCountValue.textContent = String(promptSyncState.totalCount);

    var statusText = '';
    var statusColor = '#434345';
    if (promptSyncState.lastSyncStatus === 'success') {
      statusText = '同步成功';
      statusColor = '#059669';
    } else if (promptSyncState.lastSyncStatus === 'failed') {
      statusText = '同步失败';
      statusColor = '#dc2626';
    } else {
      statusText = '未同步';
      statusColor = '#787880';
    }

    var timeText = '未记录';
    if (promptSyncState.lastSyncTime) {
      timeText = window.formatPromptMetaTime(promptSyncState.lastSyncTime);
    }
    if (lastSyncValue) lastSyncValue.textContent = timeText;
    if (syncResultValue) {
      syncResultValue.textContent = statusText;
      syncResultValue.style.color = statusColor;
    }
    statusBar.innerHTML = '';
  };

  window.persistPromptSyncState = function persistPromptSyncState() {
    promptSyncState.totalCount = quickPrompts.length;
    try {
      localStorage.setItem('zrh_imgcopy_prompt_sync_state', JSON.stringify(promptSyncState));
    } catch (e) {}
  };

  window.markPromptSyncState = function markPromptSyncState(status, timeValue) {
    var safeTime = timeValue === undefined ? new Date().toISOString() : timeValue;
    promptSyncState.lastSyncStatus = status;
    promptSyncState.lastSyncTime = safeTime;
    promptSyncState.totalCount = quickPrompts.length;
    window.persistPromptSyncState();
  };

  window.renderQuickPromptViews = function renderQuickPromptViews() {
    if (!Array.isArray(quickPrompts)) quickPrompts = [];
    window.renderQuickPrompts();
    window.renderPromptManageList();
    window.renderPromptSyncStatus();
  };

  window.formatPromptMetaTime = function formatPromptMetaTime(value) {
    if (!value) return '未记录';
    var d = new Date(value);
    if (Number.isNaN(d.getTime())) return '未记录';
    var yy = String(d.getFullYear()).slice(-2);
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    var hh = String(d.getHours()).padStart(2, '0');
    var mi = String(d.getMinutes()).padStart(2, '0');
    var ss = String(d.getSeconds()).padStart(2, '0');
    return yy + mm + dd + '-' + hh + ':' + mi + ':' + ss;
  };

  window.loadQuickPrompts = async function loadQuickPrompts(showToastMessage) {
    var shouldToast = !!showToastMessage;
    try {
      var token = localStorage.getItem('auth_token') || '';
      var res = await fetch('/api/settings/imgcopy_prompts', {
        headers: { 'Authorization': 'Bearer ' + token }
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);

      var data = await res.json();
      var parsedValue = window.normalizeQuickPromptPayload(data);
      if (Array.isArray(parsedValue) && parsedValue.length > 0) {
        quickPrompts = parsedValue;
        localStorage.setItem('zrh_imgcopy_quick_prompts', JSON.stringify(quickPrompts));
      } else if (Array.isArray(parsedValue) && parsedValue.length === 0) {
        quickPrompts = [];
      } else {
        var stored = localStorage.getItem('zrh_imgcopy_quick_prompts');
        quickPrompts = window.normalizeQuickPromptPayload(stored);
      }
    } catch (e) {
      console.warn('Failed to load quick prompts from DB, falling back to local', e);
      quickPrompts = window.normalizeQuickPromptPayload(localStorage.getItem('zrh_imgcopy_quick_prompts'));
    }

    window.persistPromptSyncState();
    window.renderQuickPromptViews();
    if (shouldToast) {
      window.showToast('已加载 ' + quickPrompts.length + ' 条提示词');
    }
    return quickPrompts;
  };

  window.forceSyncToDB = async function forceSyncToDB() {
    try {
      var token = localStorage.getItem('auth_token') || '';
      var res = await fetch('/api/settings/imgcopy_prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify({ value: JSON.stringify(quickPrompts) })
      });
      if (res.ok) {
        window.markPromptSyncState('success');
        window.showToast('成功同步到数据库', 'success');
        localStorage.setItem('zrh_imgcopy_quick_prompts', JSON.stringify(quickPrompts));
        window.renderPromptSyncStatus();
      } else {
        window.markPromptSyncState('failed');
        window.showToast('同步失败，请检查网络或登录状态', 'error');
        window.renderPromptSyncStatus();
      }
    } catch (e) {
      console.error(e);
      window.markPromptSyncState('failed');
      window.showToast('同步发生异常', 'error');
      window.renderPromptSyncStatus();
    }
  };

  window.syncQuickPrompts = async function syncQuickPrompts(showSavedToast) {
    var shouldToast = !!showSavedToast;
    localStorage.setItem('zrh_imgcopy_quick_prompts', JSON.stringify(quickPrompts));
    window.renderQuickPromptViews();
    try {
      var token = localStorage.getItem('auth_token') || '';
      var res = await fetch('/api/settings/imgcopy_prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify({ value: JSON.stringify(quickPrompts) })
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      window.markPromptSyncState('success');
      window.renderPromptSyncStatus();
      if (shouldToast) window.showToast('已保存到数据库', 'success');
      return true;
    } catch (e) {
      console.error('Failed to sync quick prompts to DB', e);
      window.markPromptSyncState('failed');
      window.renderPromptSyncStatus();
      window.showToast('保存到数据库失败，已暂存本地', 'error');
      return false;
    }
  };

  window.renderQuickPrompts = function renderQuickPrompts() {
    var container = document.getElementById('quickPromptsContainer');
    if (!container) return;
    if (!quickPrompts.length) {
      container.innerHTML = '\n            <div style="width: 100%; display: flex; align-items: center; justify-content: center; min-height: 72px; border: 1px dashed var(--bd); border-radius: 8px; color: var(--t3); font-size: 12px; background: rgba(248,250,252,0.7);">\n                暂无快捷提示词，点击“管理”添加\n            </div>\n        ';
      return;
    }
    container.innerHTML = quickPrompts.map(function mapPrompt(p) {
      return '\n        <div style="background: var(--tg); border: 1px solid var(--bd); padding: 4px 8px; border-radius: 4px; font-size: 12px; cursor: pointer; color: var(--t1); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; transition: background 0.2s;" onmouseover="this.style.background=\'var(--bd)\'" onmouseout="this.style.background=\'var(--tg)\'" data-prompt-id="' + window.escapeHtml(p.id || '') + '" onclick="applyQuickPrompt(this.dataset.promptId)" title="' + window.escapeHtml(p.content) + '">\n            ' + window.escapeHtml(p.title) + '\n        </div>\n    ';
    }).join('');
  };

  window.applyQuickPrompt = function applyQuickPrompt(id) {
    var p = quickPrompts.find(function findPrompt(x) { return x.id === id; });
    if (p) {
      document.getElementById('aiPrompt').value = p.content;
      window.showToast('已应用提示词');
    }
  };

  window.openPromptManageModal = async function openPromptManageModal() {
    await window.loadQuickPrompts();
    document.getElementById('pmTitle').value = '';
    document.getElementById('pmContent').value = '';
    document.getElementById('pmEditingId').value = '';
    window.renderPromptManageList();
    document.getElementById('moPromptManage').classList.add('open');
  };

  window.renderPromptManageList = function renderPromptManageList() {
    var container = document.getElementById('pmList');
    if (!container) return;
    if (quickPrompts.length === 0) {
      container.innerHTML = '<div style="grid-column: 1 / -1; color: var(--t3); font-size: 12px; text-align: center; padding: 20px; border: 1px dashed var(--bd); border-radius: 10px; background: rgba(248,250,252,0.7);">暂无提示词</div>';
      return;
    }
    container.innerHTML = quickPrompts.map(function mapPrompt(p) {
      return '\n        <div style="display: flex; flex-direction: column; gap: 10px; min-height: 220px; background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%); border: 1px solid rgba(226,232,240,0.95); padding: 12px; border-radius: 12px; box-shadow: 0 4px 14px rgba(15,23,42,0.04);">\n            <div style="flex: 1; min-width: 0;">\n                <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px; flex-wrap: wrap;">\n                    <div style="font-weight: 700; font-size: 14px; color: var(--t1);">' + window.escapeHtml(p.title) + '</div>\n                    <span style="display: inline-flex; align-items: center; background: rgba(245,158,11,0.08); color: #b45309; border: 1px solid rgba(245,158,11,0.2); padding: 2px 8px; border-radius: 999px; font-size: 11px;">ID: ' + window.escapeHtml(p.id || '-') + '</span>\n                </div>\n                <div style="font-size: 12px; color: var(--t3); line-height: 1.65; white-space: pre-wrap; word-break: break-word; min-height: 104px; max-height: 104px; overflow-y: auto; padding: 8px 10px; background: rgba(248,250,252,0.95); border: 1px solid rgba(226,232,240,0.9); border-radius: 8px;">' + window.escapeHtml(p.content) + '</div>\n                <div style="display: flex; gap: 14px; flex-wrap: wrap; margin-top: 8px; font-size: 11px; color: var(--t3);">\n                    <span>创建: ' + window.formatPromptMetaTime(p.createdAt || p.updatedAt) + '</span>\n                    <span>更新: ' + window.formatPromptMetaTime(p.updatedAt || p.createdAt) + '</span>\n                </div>\n            </div>\n            <div style="display: flex; gap: 8px; margin-top: auto;">\n                <button class="btn-secondary" style="flex: 1; padding: 6px 8px; font-size: 12px;" data-prompt-id="' + window.escapeHtml(p.id || '') + '" onclick="editQuickPrompt(this.dataset.promptId)">编辑</button>\n                <button class="btn-secondary" style="flex: 1; padding: 6px 8px; font-size: 12px; color: var(--red); border-color: rgba(239, 68, 68, 0.2);" data-prompt-id="' + window.escapeHtml(p.id || '') + '" onclick="deleteQuickPrompt(this.dataset.promptId)">删除</button>\n            </div>\n        </div>\n    ';
    }).join('');
  };

  window.saveQuickPrompt = async function saveQuickPrompt() {
    var title = document.getElementById('pmTitle').value.trim();
    var content = document.getElementById('pmContent').value.trim();
    var id = document.getElementById('pmEditingId').value;
    var now = new Date().toISOString();

    if (!title || !content) {
      window.showToast('标题和内容不能为空', 'warning');
      return;
    }

    if (id) {
      var p = quickPrompts.find(function findPrompt(x) { return x.id === id; });
      if (p) {
        p.title = title;
        p.content = content;
        p.updatedAt = now;
      }
    } else {
      quickPrompts.push({
        id: generateId(),
        title: title,
        content: content,
        createdAt: now,
        updatedAt: now
      });
    }

    document.getElementById('pmTitle').value = '';
    document.getElementById('pmContent').value = '';
    document.getElementById('pmEditingId').value = '';
    await window.syncQuickPrompts(true);
  };

  window.editQuickPrompt = function editQuickPrompt(id) {
    var p = quickPrompts.find(function findPrompt(x) { return x.id === id; });
    if (p) {
      document.getElementById('pmTitle').value = p.title;
      document.getElementById('pmContent').value = p.content;
      document.getElementById('pmEditingId').value = p.id;
    }
  };

  window.deleteQuickPrompt = async function deleteQuickPrompt(id) {
    var ok = await window.confirmAsync('删除提示词', '确定删除该提示词吗？', { confirmText: '删除' });
    if (!ok) return;
    quickPrompts = quickPrompts.filter(function filterPrompt(x) { return x.id !== id; });
    await window.syncQuickPrompts(true);
  };
})();
