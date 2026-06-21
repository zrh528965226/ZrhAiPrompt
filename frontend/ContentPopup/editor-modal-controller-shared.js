// Shared editor modal controller used by Blog and News pages.

(function initSharedEditorModalController() {
  const DEFAULT_TEMPLATE_MARKERS = [
    'id="edTitle"',
    'id="edSummary"',
    'id="edContent"',
    'id="editorSaveState"',
    'id="editorOutlineList"'
  ];

  function getEscAttr(value) {
    if (typeof window.escAttr === 'function') return window.escAttr(value);
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function maybeAwait(value) {
    if (value && typeof value.then === 'function') return value;
    return Promise.resolve(value);
  }

  window.getSharedContentPermissionState = function getSharedContentPermissionState(options = {}) {
    const {
      permissionStorageKey = 'auth_permissions',
      roleStorageKey = 'auth_role',
      adminRoles = ['admin'],
      editPermissions = ['content_edit_mode', 'edit_card', 'edit_index'],
      deletePermissions = ['delete_card', 'content_edit_mode']
    } = options;

    let perms = [];
    try {
      const parsed = JSON.parse(localStorage.getItem(permissionStorageKey) || '[]');
      perms = Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      perms = [];
    }

    const role = localStorage.getItem(roleStorageKey);
    const isAdmin = adminRoles.includes(role);
    return {
      perms,
      role,
      isAdmin,
      canEditMode: isAdmin || editPermissions.some((permission) => perms.includes(permission)),
      canDelete: isAdmin || deletePermissions.some((permission) => perms.includes(permission))
    };
  };

  window.bindSharedEditorModalGlobals = function bindSharedEditorModalGlobals(options = {}) {
    const {
      controller,
      loadedFlag,
      ensureDomReadyName = 'ensureEditorModalDomReady'
    } = options;

    if (!controller) return;
    if (loadedFlag) window[loadedFlag] = true;
    window[ensureDomReadyName] = controller.ensureDomReady;
    window.toggleWideMode = controller.toggleWideMode;
    window.closeModal = controller.closeModal;
    window.openBadgeModal = controller.openBadgeModal;
    window.closeBadgeModal = controller.closeBadgeModal;
    window.renderBadgeList = controller.renderBadgeList;
    window.addNewBadges = controller.addNewBadges;
    window.deleteBadge = controller.deleteBadge;
    window.handleRightClick = controller.handleRightClick;
    window.openNote = (id) => controller.openExistingPreview(id);
    window.saveNote = () => controller.saveCurrentItem();
    window.copyNoteContent = () => controller.copyCurrentItem();
    window.deleteNote = () => controller.deleteCurrentItem();
  };

  window.createSharedEditorModalController = function createSharedEditorModalController(config = {}) {
    const templateMarkers = Array.isArray(config.templateMarkers) && config.templateMarkers.length
      ? config.templateMarkers
      : DEFAULT_TEMPLATE_MARKERS;
    let templateHtml = '';

    function getCurrentItem() {
      return typeof config.getCurrentItem === 'function' ? config.getCurrentItem() : null;
    }

    function setCurrentItem(item) {
      if (typeof config.setCurrentItem === 'function') config.setCurrentItem(item);
    }

    function getItems() {
      return typeof config.getItems === 'function' ? config.getItems() : [];
    }

    function setItems(items) {
      if (typeof config.setItems === 'function') config.setItems(items);
    }

    function getState(name, fallbackValue) {
      if (typeof config.getState === 'function') {
        const value = config.getState(name);
        return value === undefined ? fallbackValue : value;
      }
      return fallbackValue;
    }

    function setState(name, value) {
      if (typeof config.setState === 'function') {
        config.setState(name, value);
        return;
      }
      window[name] = value;
    }

    let contextMenuElement = null;
    let contextMenuBound = false;
    let contextMenuItemId = '';

    function validateTemplateHtml(template) {
      const missing = templateMarkers.filter((marker) => !String(template || '').includes(marker));
      if (missing.length) {
        throw new Error(`编辑器模板不完整，缺少关键节点: ${missing.join(', ')}`);
      }
      return template;
    }

    function ensureDomReady(actionLabel) {
      const requiredIds = ['modalContent', 'edTitle', 'edSummary', 'edContent', 'editorSaveState'];
      const missing = requiredIds.filter((id) => !document.getElementById(id));
      if (!missing.length) return true;

      const message = `${actionLabel || '编辑器操作'}失败，缺少关键节点: ${missing.join(', ')}`;
      console.error(message);
      if (typeof config.onDomMissing === 'function') config.onDomMissing(missing, message);
      if (typeof window.showToast === 'function') {
        window.showToast(config.domMissingToast || '编辑器加载不完整，请刷新页面后重试');
      }
      return false;
    }

    async function loadCardTemplate() {
      if (!templateHtml) {
        try {
          const res = await fetch(config.templatePath || 'ContentPopup/BasePop.html');
          if (!res.ok) throw new Error(`模板加载失败: ${res.status}`);
          templateHtml = validateTemplateHtml(await res.text());
        } catch (e) {
          console.error(config.templateLoadErrorLog || 'Failed to load editor card template', e);
          if (typeof config.onTemplateError === 'function') config.onTemplateError(e);
          templateHtml = config.templateLoadFallbackHtml || '<div style="padding:20px;text-align:center;color:#dc2626;">编辑器模板加载失败，请刷新页面后重试</div>';
        }
      }
      return templateHtml;
    }

    function toggleWideMode() {
      document.getElementById('moBox')?.classList.toggle('ultra-wide');
    }

    function resetModalState() {
      if (typeof window.clearSelectedEditorImage === 'function') window.clearSelectedEditorImage();
      if (typeof window.hideEditorSelectionToolbar === 'function') window.hideEditorSelectionToolbar();
      if (typeof window.applyEditorPresentationState === 'function') window.applyEditorPresentationState();
      const mo = document.getElementById('mo');
      if (mo && mo.classList.contains('open')) {
        mo.classList.add('closing');
        mo.classList.remove('open');
        setTimeout(() => {
          mo.classList.remove('closing');
          resetModalDom();
        }, 300);
      } else {
        if (mo) mo.classList.remove('open');
        resetModalDom();
      }
    }

    function resetModalDom() {
      document.body.style.overflow = '';
      if (config.clearModalContent) {
        const modalContent = document.getElementById('modalContent');
        if (modalContent) modalContent.innerHTML = '';
      }
      const moBox = document.getElementById('moBox');
      if (moBox) {
        moBox.classList.remove('ultra-wide');
        moBox.classList.remove('editor-focus-mode');
      }
    }

    function closeModal() {
      closeContextMenu();
      window.closeEditorHistoryModal?.();
      const currentItem = getCurrentItem();
      if (currentItem && currentItem.isNew) {
        if (getState('editorDirty', false)) window.saveEditorDraft?.({ immediate: true });
        setItems(getItems().filter((item) => item.id !== currentItem.id));
        if (typeof config.afterListChanged === 'function') config.afterListChanged({ reason: 'close-new-item', item: currentItem });
      } else if (getState('editorDirty', false) && currentItem) {
        window.saveEditorDraft?.({ immediate: true });
      }
      setCurrentItem(null);
      setState('editorDirty', false);
      setState('editorFocusMode', false);
      setState('editorHeadCollapsed', true);
      setState('editorOutlineCollapsed', false);
      window.setEditorReadonlyMode?.(false, { viewMode: 'edit' });
      resetModalState();
    }

    function openBadgeModal() {
      document.getElementById('moBadge')?.classList.add('open');
      if (typeof config.onOpenBadgeModal === 'function') config.onOpenBadgeModal();
      renderBadgeList();
    }

    function closeBadgeModal() {
      const moBadge = document.getElementById('moBadge');
      if (moBadge && moBadge.classList.contains('open')) {
        moBadge.classList.add('closing');
        moBadge.classList.remove('open');
        setTimeout(() => { moBadge.classList.remove('closing'); }, 300);
      } else if (moBadge) {
        moBadge.classList.remove('open');
      }
      const selected = Array.from(document.querySelectorAll('.badge-cb:checked')).map((cb) => cb.value);
      const box = document.getElementById('badgeCheckboxes');
      if (box) box.innerHTML = window.renderBadgeCheckboxes?.(selected) || '';
    }

    function renderBadgeList() {
      const list = document.getElementById('badgeList');
      if (!list) return;
      const badges = typeof config.getBadgeOptions === 'function' ? (config.getBadgeOptions() || []) : [];
      if (!badges.length) {
        list.innerHTML = config.badgeEmptyHtml || '<div style="color:var(--t3);text-align:center;padding:10px;">暂无角标</div>';
        return;
      }

      const rowRenderer = typeof config.renderBadgeRow === 'function'
        ? config.renderBadgeRow
        : ((badge) => `
            <div style="display:flex;justify-content:space-between;align-items:center;background:var(--bg);padding:8px 12px;border-radius:8px;">
              <span style="font-size:0.9rem;font-weight:600;color:var(--t1);">${window.esc ? window.esc(badge) : badge}</span>
              <button type="button" class="del-btn" style="padding:4px 8px;font-size:0.7rem;margin:0;" data-badge-delete="${getEscAttr(badge)}">删除</button>
            </div>
          `);
      list.innerHTML = badges.map((badge) => rowRenderer(badge)).join('');
    }

    async function addNewBadges() {
      const input = document.getElementById('newBadgeInput');
      const value = input?.value.trim();
      if (!value) return;

      const nextBadges = value.split(/[,，]/).map((item) => item.trim()).filter(Boolean);
      let changed = false;
      nextBadges.forEach((badge) => {
        if (typeof config.addBadgeOption === 'function') {
          changed = config.addBadgeOption(badge) || changed;
        }
      });

      if (changed) {
        await maybeAwait(config.saveBadges?.());
        renderBadgeList();
      }
      if (input) input.value = '';
    }

    async function deleteBadge(badge) {
      const actualBadge = String(badge || '');
      const confirmTitle = config.deleteBadgeTitle || '删除角标';
      const confirmMessage = typeof config.getDeleteBadgeConfirm === 'function'
        ? config.getDeleteBadgeConfirm(actualBadge)
        : `确定删除角标 "${actualBadge}" 吗？`;
      window.showConfirm?.(confirmTitle, confirmMessage, async () => {
        if (typeof config.removeBadgeOption === 'function') config.removeBadgeOption(actualBadge);
        await maybeAwait(config.saveBadges?.());
        if (typeof config.afterBadgeDeleted === 'function') await maybeAwait(config.afterBadgeDeleted(actualBadge));
        renderBadgeList();
      });
    }

    async function moveItemToRecycle(item, action) {
      if (!item) return false;
      if (typeof config.moveItemToRecycle === 'function') {
        await maybeAwait(config.moveItemToRecycle(item, action));
        return true;
      }
      return false;
    }

    function getContextMenuActions(item) {
      if (typeof config.getContextMenuActions === 'function') {
        const customActions = config.getContextMenuActions(item);
        if (Array.isArray(customActions) && customActions.length) {
          return customActions;
        }
      }
      const actions = [];
      if (config.enableContextPreview) {
        actions.push({
          key: 'preview',
          label: config.contextPreviewLabel || '查看内容',
          description: config.contextPreviewDescription || '以预览方式查看当前内容',
          className: ''
        });
      }
      const canUseEditMode = typeof config.canUseEditMode === 'function'
        ? !!config.canUseEditMode(item)
        : true;
      const canDeleteItem = typeof config.canDeleteItem === 'function'
        ? !!config.canDeleteItem(item)
        : canUseEditMode;
      if (canUseEditMode) {
        actions.push({
          key: 'edit',
          label: config.contextEditLabel || '编辑模式',
          description: config.contextEditDescription || '进入可修改状态，继续编辑当前内容',
          className: ''
        });
      }
      actions.push({
        key: 'copy-content',
        label: '复制内容',
        description: '复制标题、摘要和正文文本',
        className: ''
      });
      actions.push({
        key: 'copy-title',
        label: '复制标题',
        description: '只复制当前内容标题',
        className: ''
      });
      actions.push({
        key: 'publish',
        label: item.published ? '取消发布' : '已发布',
        description: item.published ? '移除已发布标记' : '标记为已发布状态',
        className: item.published ? '' : 'is-publish'
      });
      if (canDeleteItem) {
        actions.push({
          key: 'delete',
          label: config.contextDeleteActionLabel || '删除',
          description: config.contextDeleteActionDescription || '移入回收站，可稍后恢复',
          className: 'is-danger'
        });
      }
      return actions;
    }

    function ensureContextMenu() {
      if (!document?.body) return null;
      if (!contextMenuElement) {
        contextMenuElement = document.createElement('div');
        contextMenuElement.className = 'content-context-menu';
        contextMenuElement.hidden = true;
        contextMenuElement.addEventListener('click', async (event) => {
          const button = event.target.closest('[data-context-action]');
          if (!button) return;
          event.preventDefault();
          event.stopPropagation();
          const action = button.getAttribute('data-context-action') || '';
          const item = typeof config.findItemById === 'function' ? config.findItemById(contextMenuItemId) : null;
          closeContextMenu();
          if (!item) return;
          if (action === 'preview') {
            await openExistingPreview(item.id);
            return;
          }
          if (action === 'edit') {
            await openExistingEdit(item.id);
            return;
          }
          if (action === 'publish') {
            item.published = !item.published;
            await maybeAwait(config.saveAll?.());
            if (typeof config.afterListChanged === 'function') config.afterListChanged({ reason: 'publish', item });
            window.showToast?.(item.published ? '已标记为发布' : '已取消发布');
            return;
          }
          if (action === 'copy-content') {
            await copyTextToClipboard([item.title, item.summary, typeof window.toPlainText === 'function' ? window.toPlainText(item.content || '') : String(item.content || '').replace(/<[^>]+>/g, ' ')].filter(Boolean).join('\n\n'));
            window.showToast?.('内容已复制');
            return;
          }
          if (action === 'copy-title') {
            await copyTextToClipboard(item.title || '');
            window.showToast?.('标题已复制');
            return;
          }
          if (action === 'delete') {
            await confirmContextDelete(item);
          }
        });
        document.body.appendChild(contextMenuElement);
      }
      if (!contextMenuBound) {
        contextMenuBound = true;
        document.addEventListener('click', closeContextMenu);
        document.addEventListener('scroll', closeContextMenu, true);
        window.addEventListener('resize', closeContextMenu);
        document.addEventListener('keydown', (event) => {
          if (event.key === 'Escape') closeContextMenu();
        });
      }
      return contextMenuElement;
    }

    function closeContextMenu() {
      if (!contextMenuElement) return;
      contextMenuElement.hidden = true;
      contextMenuElement.innerHTML = '';
      contextMenuItemId = '';
    }

    function openContextMenu(item, actions, position) {
      document.querySelectorAll('.content-context-menu').forEach((menu) => {
        menu.hidden = true;
        menu.className = 'content-context-menu';
        menu.innerHTML = '';
      });
      const menu = ensureContextMenu();
      if (!menu || !item || !actions.length) return false;
      contextMenuItemId = String(item.id || '');
      const renderedMenu = typeof config.renderContextMenu === 'function'
        ? config.renderContextMenu({ item, actions, escapeHtml: getEscAttr })
        : null;
      if (renderedMenu && typeof renderedMenu.html === 'string') {
        menu.className = renderedMenu.className || 'content-context-menu';
        menu.innerHTML = renderedMenu.html;
      } else {
        menu.innerHTML = actions.map((action) => `
          <button type="button" class="content-context-menu-btn ${action.className || ''}" data-context-action="${getEscAttr(action.key)}">
            <span class="content-context-menu-btn-label">${getEscAttr(action.label)}</span>
            ${action.description ? `<span class="content-context-menu-btn-desc">${getEscAttr(action.description)}</span>` : ''}
          </button>
        `).join('');
        const title = getEscAttr(item.title || config.untitledLabel || '无标题');
        const menuTitle = config.contextMenuTitle || '内容操作';
        const menuHint = config.contextMenuHint || '选择要执行的操作';
        menu.innerHTML = `
          <div class="content-context-menu-head">
            <div class="content-context-menu-title">${getEscAttr(menuTitle)}</div>
            <div class="content-context-menu-item-title">${title}</div>
            <div class="content-context-menu-hint">${getEscAttr(menuHint)}</div>
          </div>
          <div class="content-context-menu-actions">
            ${menu.innerHTML}
          </div>
        `;
      }
      menu.hidden = false;
      menu.style.left = '0px';
      menu.style.top = '0px';
      const rect = menu.getBoundingClientRect();
      const gap = 12;
      const maxLeft = Math.max(window.innerWidth - rect.width - gap, gap);
      const maxTop = Math.max(window.innerHeight - rect.height - gap, gap);
      menu.style.left = `${Math.max(gap, Math.min(position.x, maxLeft))}px`;
      menu.style.top = `${Math.max(gap, Math.min(position.y, maxTop))}px`;
      return true;
    }

    function copyTextToClipboard(text) {
      const value = String(text || '');
      if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(value);
      const textarea = document.createElement('textarea');
      textarea.value = value;
      textarea.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        return Promise.resolve();
      } catch (err) {
        return Promise.reject(err);
      } finally {
        textarea.remove();
      }
    }

    async function confirmContextDelete(item) {
      window.showConfirm?.(
        config.contextDeleteTitle || '删除记录',
        config.contextDeleteMessage || '确定要删除这条记录吗？',
        async () => {
          const previousItems = getItems().slice();
          try {
            await moveItemToRecycle(item, 'context');
          } catch (err) {
            window.showToast?.(err.message || config.contextDeleteErrorToast || '删除失败', 'error');
            return;
          }
          setItems(previousItems.filter((entry) => entry.id !== item.id));
          const saveResult = await maybeAwait(config.saveAll?.());
          if (typeof config.isSaveSuccessful === 'function' && !config.isSaveSuccessful(saveResult)) {
            if (saveResult?.reason !== 'conflict') {
              setItems(previousItems);
              if (typeof config.afterListChanged === 'function') config.afterListChanged({ reason: 'context-delete-rollback', item, saveResult });
            }
            window.showToast?.(saveResult?.message || config.contextDeleteErrorToast || '删除失败', 'error');
            return;
          }
          if (typeof config.afterListChanged === 'function') config.afterListChanged({ reason: 'context-delete', item });
          window.showToast?.(config.deleteSuccessToast || '已移至回收站');
          window.logActivity?.('删除', item.title || config.untitledLabel || '无标题');
        }
      );
    }

    async function handleRightClick(event, id) {
      const item = typeof config.findItemById === 'function' ? config.findItemById(id) : null;
      if (!item) return;
      const actions = getContextMenuActions(item);
      if (!actions.length) {
        closeContextMenu();
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      openContextMenu(item, actions, {
        x: Number(event.clientX || 0),
        y: Number(event.clientY || 0)
      });
    }

    async function openModalForItem(item, options = {}) {
      const {
        isNew = false,
        actionLabel = '打开编辑器',
        afterOpen,
        readOnly = false,
        viewMode
      } = options;
      if (!item) return;
      closeContextMenu();
      if (typeof config.beforeOpen === 'function') config.beforeOpen({ item, isNew });
      setState('editorFocusMode', !!readOnly);
      setState('editorHeadCollapsed', true);

      const tpl = await loadCardTemplate();
      document.getElementById('modalContent').innerHTML = window.buildModalFromTemplate(tpl, item, isNew);
      if (!ensureDomReady(actionLabel)) return;

      requestAnimationFrame(() => {
        if (!isNew) {
          const content = document.getElementById('edContent');
          if (content) content.innerHTML = typeof window.processContentHtml === 'function' ? window.processContentHtml(item.content || '') : (item.content || '');
        }
        window.initializeEditorWorkspace?.(isNew);
        if (!readOnly) {
          window.maybeRestoreEditorDraft?.(item);
        }
        window.setEditorReadonlyMode?.(!!readOnly, {
          viewMode: viewMode || (readOnly ? 'preview' : 'edit')
        });
        window.handleEditorKeyup?.();
        if (typeof afterOpen === 'function') afterOpen(item);
      });

      document.getElementById('mo')?.classList.add('open');
      document.body.style.overflow = 'hidden';
      if (typeof config.afterOpen === 'function') config.afterOpen({ item, isNew, readOnly, viewMode });
    }

    async function openExistingItem(id, options = {}) {
      const item = typeof config.findItemById === 'function' ? config.findItemById(id) : null;
      if (!item) return;
      const prepared = typeof config.prepareExistingItem === 'function' ? (config.prepareExistingItem(item) || item) : item;
      setCurrentItem(prepared);
      await openModalForItem(prepared, {
        isNew: false,
        actionLabel: options.actionLabel || config.openExistingLabel || '打开编辑器',
        readOnly: !!options.readOnly,
        viewMode: options.viewMode
      });
    }

    async function openExistingPreview(id) {
      return openExistingItem(id, {
        actionLabel: config.openPreviewLabel || '打开预览',
        readOnly: true,
        viewMode: 'preview'
      });
    }

    async function openExistingEdit(id) {
      return openExistingItem(id, {
        actionLabel: config.openEditLabel || '打开编辑模式',
        readOnly: false,
        viewMode: 'edit'
      });
    }

    async function openNewItem(itemOrFactory, options = {}) {
      const item = typeof itemOrFactory === 'function' ? itemOrFactory(options) : itemOrFactory;
      if (!item) return;
      const items = getItems().slice();
      items.unshift(item);
      setItems(items);
      setCurrentItem(item);
      await openModalForItem(item, {
        isNew: true,
        actionLabel: options.actionLabel || config.openNewLabel || '打开新建编辑器',
        afterOpen: () => document.getElementById('edTitle')?.focus()
      });
    }

    async function saveCurrentItem() {
      const item = getCurrentItem();
      if (!item) return;
      if (!ensureDomReady(config.saveLabel || '保存')) return;

      const isNew = !!item.isNew;
      if (isNew) delete item.isNew;
      item.title = document.getElementById('edTitle').value.trim() || '无标题';
      item.summary = document.getElementById('edSummary').value.trim();
      item.imgs = document.getElementById('edImgs').value.split(',').map((s) => s.trim()).filter(Boolean);
      if (typeof config.parseTags === 'function') item.tags = config.parseTags(document.getElementById('edTags').value);
      item.content = typeof window.processContentHtml === 'function'
        ? window.processContentHtml(document.getElementById('edContent').innerHTML)
        : document.getElementById('edContent').innerHTML;
      item.status = ['draft', 'scheduled', 'published', 'archived'].includes(document.getElementById('edStatus')?.value)
        ? document.getElementById('edStatus').value
        : (['draft', 'scheduled', 'published', 'archived'].includes(item.status) ? item.status : 'draft');
      item.publishAt = document.getElementById('edPublishAt')?.value ?? item.publishAt ?? '';
      item.slug = document.getElementById('edSlug')?.value?.trim() ?? item.slug ?? '';
      item.metaDescription = document.getElementById('edMetaDescription')?.value?.trim() ?? item.metaDescription ?? '';
      item.seoKeywords = document.getElementById('edSeoKeywords')?.value?.trim() ?? item.seoKeywords ?? '';
      item.badges = Array.from(document.querySelectorAll('.badge-cb:checked')).map((cb) => cb.value);
      item.updatedAt = Date.now();
      if (typeof config.afterPopulateItem === 'function') config.afterPopulateItem(item, { isNew });

      if (typeof window.canProceedEditorSave === 'function' && !window.canProceedEditorSave()) {
        window.setEditorSaveState?.('error', '请先处理发布前检查');
        return;
      }

      const historySnapshot = {
        title: item.title,
        summary: item.summary,
        imgs: item.imgs.join(', '),
        tags: Array.isArray(item.tags) ? item.tags.join(', ') : String(item.tags || ''),
        content: item.content,
        badges: item.badges.slice(),
        status: item.status,
        publishAt: item.publishAt,
        slug: item.slug,
        metaDescription: item.metaDescription,
        seoKeywords: item.seoKeywords
      };

      window.setEditorSaveState?.('saving');
      const saveResult = await maybeAwait(config.saveAll?.());
      if (typeof config.isSaveSuccessful === 'function' && !config.isSaveSuccessful(saveResult)) {
        window.setEditorSaveState?.('error');
        return;
      }

      window.saveEditorHistoryEntry?.(item, historySnapshot, { source: isNew ? '首次保存' : '手动保存' });
      window.clearEditorDraft?.({ id: item.id, isNew });
      setState('editorDirty', false);
      window.setEditorSaveState?.('saved');
      if (typeof config.afterListChanged === 'function') config.afterListChanged({ reason: 'save', item, isNew, saveResult });
      const savedTitle = item.title;
      closeModal();
      window.showToast?.('已保存！');
      window.logActivity?.(isNew ? '添加' : '编辑', savedTitle);
    }

    async function copyCurrentItem() {
      if (!ensureDomReady(config.copyLabel || '复制')) return;
      const title = document.getElementById('edTitle')?.value.trim() || '';
      const summary = document.getElementById('edSummary')?.value.trim() || '';
      const contentText = typeof window.toPlainText === 'function'
        ? window.toPlainText(document.getElementById('edContent')?.innerHTML || '')
        : '';
      const text = [title, summary, contentText].filter(Boolean).join('\n\n').trim();
      if (!text) {
        window.showToast?.('当前没有可复制的内容');
        return;
      }
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        window.showToast?.('已复制内容');
      } catch (err) {
        console.error(config.copyErrorLog || '复制失败:', err);
        window.showToast?.(config.copyErrorToast || '复制失败，请手动复制');
      }
    }

    async function deleteCurrentItem() {
      const item = getCurrentItem();
      if (!item) return;
      if (!ensureDomReady(config.deleteLabel || '删除')) return;
      window.showConfirm?.(
        config.deleteCurrentTitle || '删除',
        config.deleteCurrentMessage || '确定删除这条记录？',
        async () => {
          const previousItems = getItems().slice();
          try {
            await moveItemToRecycle(item, 'current');
          } catch (err) {
            console.error(config.deleteErrorLog || '移动到回收站失败:', err);
            window.showToast?.(config.deleteErrorToast || '删除失败', 'error');
            return;
          }
          if (config.clearDraftOnDelete) window.clearEditorDraft?.(item);
          setItems(previousItems.filter((entry) => entry.id !== item.id));
          const saveResult = await maybeAwait(config.saveAll?.());
          if (typeof config.isSaveSuccessful === 'function' && !config.isSaveSuccessful(saveResult)) {
            if (saveResult?.reason !== 'conflict') {
              setItems(previousItems);
              if (typeof config.afterListChanged === 'function') config.afterListChanged({ reason: 'delete-current-rollback', item, saveResult });
            }
            window.showToast?.(saveResult?.message || config.deleteErrorToast || '删除失败', 'error');
            return;
          }
          if (typeof config.afterListChanged === 'function') config.afterListChanged({ reason: 'delete-current', item });
          closeModal();
          window.showToast?.(config.deleteSuccessToast || '已移至回收站');
          window.logActivity?.('删除', item.title || config.untitledLabel || '无标题');
        }
      );
    }

    return {
      ensureDomReady,
      toggleWideMode,
      closeModal,
      openBadgeModal,
      closeBadgeModal,
      renderBadgeList,
      addNewBadges,
      deleteBadge,
      handleRightClick,
      openExistingItem,
      openExistingPreview,
      openExistingEdit,
      openNewItem,
      saveCurrentItem,
      copyCurrentItem,
      deleteCurrentItem
    };
  };
})();
