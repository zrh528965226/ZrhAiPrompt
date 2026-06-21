// News editor modal page adapter built on the shared editor modal controller.

(function initNewsEditorModal() {
  if (typeof window.createSharedEditorModalController !== 'function') {
    console.error('Shared editor modal controller is missing');
    return;
  }

  const getContentPermissionState = () => window.getSharedContentPermissionState();

  const controller = window.createSharedEditorModalController({
    getCurrentItem: () => curNews,
    setCurrentItem: (item) => { curNews = item; },
    getItems: () => newsItems,
    setItems: (items) => { newsItems = items; },
    getState: (name) => ({
      editorDirty,
      editorFocusMode,
      editorHeadCollapsed,
      editorOutlineCollapsed
    })[name],
    setState: (name, value) => {
      if (name === 'editorDirty') editorDirty = value;
      else if (name === 'editorFocusMode') editorFocusMode = value;
      else if (name === 'editorHeadCollapsed') editorHeadCollapsed = value;
      else if (name === 'editorOutlineCollapsed') editorOutlineCollapsed = value;
    },
    getBadgeOptions: () => allBadgeOptions,
    clearModalContent: false,
    afterOpen: ({ readOnly }) => {
      if (!readOnly) {
        document.getElementById('moBox')?.classList.add('ultra-wide');
      }
    },
    openExistingLabel: '打开资讯详情',
    openNewLabel: '打开新建编辑器',
    saveLabel: '保存资讯',
    copyLabel: '复制资讯',
    deleteLabel: '删除资讯',
    deleteCurrentTitle: '删除资讯',
    deleteCurrentMessage: '确定删除这条资讯？',
    contextDeleteTitle: '删除记录',
    contextDeleteMessage: '确定要删除这条记录吗？',
    contextEditLabel: '编辑模式',
    contextDeleteActionLabel: '删除',
    deleteSuccessToast: '已移至回收站',
    deleteErrorToast: '删除失败，请确保系统已重启并有权限',
    untitledLabel: '无标题资讯',
    clearDraftOnDelete: true,
    openPreviewLabel: '打开资讯预览',
    openEditLabel: '打开资讯编辑模式',
    badgeEmptyHtml: '<div style="color:var(--t3);font-size:0.85rem;text-align:center;padding:10px 0;">暂无角标</div>',
    renderBadgeRow: (badge) => {
      const used = newsItems.filter((item) => Array.isArray(item.badges) && item.badges.includes(badge)).length;
      return `
      <div style="display:flex;justify-content:space-between;align-items:center;background:linear-gradient(135deg,#fff7ed,#f8fafc);border:1px solid rgba(245,158,11,.16);padding:10px 12px;border-radius:10px;gap:12px;">
        <span style="display:flex;flex-direction:column;gap:3px;min-width:0;"><strong style="font-size:0.9rem;font-weight:800;color:var(--t1);">${esc(badge)}</strong><em style="font-style:normal;color:var(--t3);font-size:.72rem;font-weight:700;">使用 ${used} 次</em></span>
        <button type="button" class="del-btn" style="padding:4px 8px;font-size:0.7rem;margin:0;" data-badge-delete="${escAttr(badge)}">删除</button>
      </div>
    `;},
    onDomMissing: (missing, _message) => {
      if (typeof pushNewsDebug === 'function') pushNewsDebug(`editor-modal:dom-missing ${missing.join('|')}`);
    },
    onTemplateError: (error) => {
      if (typeof pushNewsDebug === 'function') pushNewsDebug(`editor-modal:template-error ${error?.message || error}`);
    },
    addBadgeOption: (badge) => {
      if (allBadgeOptions.includes(badge)) return false;
      allBadgeOptions.push(badge);
      return true;
    },
    removeBadgeOption: (badge) => {
      allBadgeOptions = allBadgeOptions.filter((item) => item !== badge);
    },
    saveBadges: () => saveBadgesToServer(),
    getDeleteBadgeConfirm: (badge) => {
      const used = newsItems.filter((item) => Array.isArray(item.badges) && item.badges.includes(badge)).length;
      return `确定删除角标 "${badge}" 吗？当前有 ${used} 条内容正在使用它。`;
    },
    findItemById: (id) => newsItems.find((item) => item.id === id) || null,
    prepareExistingItem: (item) => {
      document.getElementById('flyout')?.classList.remove('show');
      Object.assign(item, normalizeNewsItem(item));
      return item;
    },
    afterListChanged: ({ reason }) => {
      if (reason === 'save') renderTags();
      renderView();
    },
    parseTags: (raw) => String(raw || '').replace(/，/g, ',').split(',').map((item) => item.trim()).filter(Boolean),
    saveAll: () => save(),
    isSaveSuccessful: (result) => result?.ok !== false,
    canUseEditMode: () => getContentPermissionState().canEditMode,
    canDeleteItem: () => getContentPermissionState().canDelete,
    moveItemToRecycle: async (item) => {
      const { res, data } = await window.newsPageServices.moveItemToRecycle(item);
      if (!res.ok) throw new Error('服务器未返回成功状态');
      return data;
    }
  });

  window.bindSharedEditorModalGlobals({
    controller,
    loadedFlag: 'NewsEditorModalLoaded',
    ensureDomReadyName: 'ensureEditorModalDomReady'
  });
  window.openNew = () => {
    if (!getContentPermissionState().canEditMode) {
      window.showToast?.('当前账号只有预览权限');
      return;
    }
    return controller.openNewItem(() => normalizeNewsItem({
    id: genId(),
    title: '',
    summary: '',
    imgs: [],
    tags: [],
    content: '',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    isRead: false,
    order: 0,
    isNew: true
  }), { actionLabel: '打开新建编辑器' });
  };
  window.openNewForDate = (dateStr) => {
    if (!getContentPermissionState().canEditMode) {
      window.showToast?.('当前账号只有预览权限');
      return;
    }
    return controller.openNewItem(() => {
    const d = new Date(`${dateStr}T12:00:00`);
    const timestamp = Number.isNaN(d.getTime()) ? Date.now() : d.getTime();
    return normalizeNewsItem({
      id: genId(),
      title: '',
      summary: '',
      imgs: [],
      tags: [],
      content: '',
      createdAt: timestamp,
      updatedAt: Date.now(),
      isRead: false,
      order: 0,
      isNew: true
    });
  }, { actionLabel: '打开日期编辑器' });
  };
})();
