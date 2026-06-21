﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿// Blog editor modal page adapter built on the shared editor modal controller.

(function initBlogEditorModal() {
  if (typeof window.createSharedEditorModalController !== 'function') {
    console.error('Shared editor modal controller is missing');
    return;
  }

  const getContentPermissionState = () => window.getSharedContentPermissionState();
  const renderStyledContextMenu = ({ item, actions, escapeHtml }) => {
    if (typeof window.buildBlogStyledContextMenu === 'function') {
      return window.buildBlogStyledContextMenu({
        item,
        actions,
        contentType: 'BasePop',
        contentTypeLabel: '标准文章',
        hint: '预览、编辑或快速处理',
        escapeHtml
      });
    }
    return null;
  };

  const controller = window.createSharedEditorModalController({
    getCurrentItem: () => curNote,
    setCurrentItem: (item) => { curNote = item; },
    getItems: () => notes,
    setItems: (items) => { notes = items; },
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
    clearModalContent: true,
    afterOpen: ({ readOnly }) => {
      if (!readOnly) {
        document.getElementById('moBox')?.classList.add('ultra-wide');
      }
    },
    openExistingLabel: '打开博客详情',
    openNewLabel: '打开新建博客编辑器',
    saveLabel: '保存博客',
    copyLabel: '复制博客',
    deleteLabel: '删除博客',
    deleteCurrentTitle: '删除笔记',
    deleteCurrentMessage: '确定删除这条笔记？',
    contextDeleteTitle: '删除笔记',
    contextDeleteMessage: '确定要删除这条笔记吗？',
    contextEditLabel: '编辑模式',
    contextPreviewLabel: '查看内容',
    contextDeleteActionLabel: '删除',
    enableContextPreview: true,
    getContextMenuActions: (item) => {
      if (typeof window.getBlogContextMenuActions === 'function') {
        return window.getBlogContextMenuActions(item, {
          includePreview: true,
          includeEdit: !!getContentPermissionState().canEditMode,
          includeCopyContent: true,
          includeCopyTitle: true,
          includeBadges: false,
          includePublish: true,
          includeDelete: !!getContentPermissionState().canDelete,
          previewLabel: '查看内容',
          editLabel: '编辑模式',
          deleteLabel: '删除'
        });
      }
      return null;
    },
    deleteSuccessToast: '已移至回收站',
    deleteErrorToast: '删除失败，请确保系统已重启',
    untitledLabel: '无标题笔记',
    clearDraftOnDelete: false,
    openPreviewLabel: '打开博客预览',
    openEditLabel: '打开博客编辑模式',
    badgeEmptyHtml: '<div style="color:var(--t3);text-align:center;padding:10px;">暂无角标</div>',
    renderBadgeRow: (badge) => {
      const used = notes.filter((item) => Array.isArray(item.badges) && item.badges.includes(badge)).length;
      return `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:linear-gradient(135deg,#fff7ed,#f8fafc);border:1px solid rgba(245,158,11,.16);border-radius:10px;gap:12px;">
        <span style="display:flex;flex-direction:column;gap:3px;min-width:0;"><strong style="font-weight:800;color:var(--t1);">${esc(badge)}</strong><em style="font-style:normal;color:var(--t3);font-size:.72rem;font-weight:700;">使用 ${used} 次</em></span>
        <button type="button" class="rt-btn" style="color:#dc3545;border-color:#fecaca;" data-badge-delete="${escAttr(badge)}">删除</button>
      </div>
    `;},
    onOpenBadgeModal: () => {
      const input = document.getElementById('newBadgeInput');
      if (input) input.value = '';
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
      const used = notes.filter((item) => Array.isArray(item.badges) && item.badges.includes(badge)).length;
      return `确定删除角标 "${badge}" 吗？当前有 ${used} 条内容正在使用它。`;
    },
    afterBadgeDeleted: (badge) => {
      let updated = false;
      notes.forEach((note) => {
        if (note.badges && note.badges.includes(badge)) {
          note.badges = note.badges.filter((item) => item !== badge);
          updated = true;
        }
      });
      if (updated) {
        save();
        if (typeof rC === 'function') rC();
      }
    },
    findItemById: (id) => notes.find((item) => item.id === id) || null,
    prepareExistingItem: (item) => {
      Object.assign(item, normalizeBlogItem(item));
      return item;
    },
    afterListChanged: () => {
      allTags = rebuildTags();
      rT();
      rC();
    },
    parseTags: (raw) => parseTagValues(raw),
    afterPopulateItem: (item) => {
      if (!item.createdAt) item.createdAt = item.updatedAt;
    },
    renderContextMenu: renderStyledContextMenu,
    saveAll: () => save(),
    isSaveSuccessful: (result) => result?.ok !== false,
    canUseEditMode: () => getContentPermissionState().canEditMode,
    canDeleteItem: () => getContentPermissionState().canDelete,
    moveItemToRecycle: async (item) => {
      const { res, data } = await window.blogPageServices.moveItemToRecycle(item);
      if (!res.ok) throw new Error('服务器未返回成功状态');
      return data;
    }
  });

  window.bindSharedEditorModalGlobals({
    controller,
    loadedFlag: 'BlogEditorModalLoaded',
    ensureDomReadyName: 'ensureBlogEditorModalDomReady'
  });
  window.openNew = () => {
    if (!getContentPermissionState().canEditMode) {
      window.showToast?.('当前账号只有预览权限');
      return;
    }
    return controller.openNewItem(() => ({
    id: genId(),
    title: '',
    summary: '',
    imgs: [],
    tags: ['BasePop'],
    badges: [],
    content: '',
    status: 'draft',
    publishAt: '',
    slug: '',
    metaDescription: '',
    seoKeywords: '',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    isNew: true
  }), { actionLabel: '打开新建博客编辑器' });
  };
})();
