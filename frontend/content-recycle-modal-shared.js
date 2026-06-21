(function initContentRecycleModalShared() {
  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatTime(value) {
    if (!value) return '未知时间';
    try {
      return new Date(value)
        .toLocaleString('zh-CN', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit'
        })
        .replace(/\//g, '-');
    } catch (err) {
      return '未知时间';
    }
  }

  function defaultThumbSrc(item) {
    const originalImg = (item?.imgs && item.imgs[0]) || item?.imgSrc || '';
    return originalImg.replace(/^(?:\.\/)?img\//, 'img_thumb/');
  }

  function runWithConfirm(title, message, handler) {
    if (typeof window.showConfirm === 'function') {
      window.showConfirm(title, message, handler);
      return;
    }
    handler();
  }

  window.createContentRecycleModalController = function createContentRecycleModalController(config = {}) {
    const {
      services,
      modalId = 'moRecycle',
      contentId = 'recycleContent',
      canOpen = () => true,
      permissionDeniedMessage = '无权限访问回收站，请联系管理员',
      loadingHtml = '<div style="padding:20px;text-align:center;color:#666;">加载中...</div>',
      emptyHtml = '<div style="padding:40px 20px;text-align:center;color:#999;font-size:0.95rem;background:#f9fafb;border-radius:12px;">回收站是空的</div>',
      errorRenderer = (message) => `<div style="padding:20px;text-align:center;color:#ef4444;">${escapeHtml(message)}</div>`,
      getItemId = (item) => item?.id ?? item?.index,
      getItemTitle = (item) => item?.title || '无标题',
      getItemTag = (item) => (item?.tags && item.tags.length ? item.tags[0] : ''),
      getDeletedTime = (item) => item?.deletedAt || item?.updatedAt,
      buildThumbSrc = defaultThumbSrc,
      emptyThumbHtml = '<div style="width:48px;height:48px;border-radius:6px;overflow:hidden;margin-right:16px;flex-shrink:0;background:#f3f4f6;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:24px;">📄</div>',
      restoreConfirmTitle = '恢复提示词',
      restoreConfirmMessage = '确定恢复这条提示词吗？',
      deleteConfirmTitle = '彻底删除',
      deleteConfirmMessage = '彻底删除后无法恢复，确定要删除吗？',
      restoreSuccessMessage = '已恢复',
      deleteSuccessMessage = '已彻底删除',
      restoreButtonText = '恢复',
      deleteButtonText = '彻底删除',
      onRestoreSuccess,
      onDeleteSuccess,
      logActivity
    } = config;

    if (!services) {
      throw new Error('content recycle modal services 未配置');
    }

    const state = {
      items: [],
      bound: false
    };

    function getModal() {
      return document.getElementById(modalId);
    }

    function getContent() {
      return document.getElementById(contentId);
    }

    function ensureBound() {
      if (state.bound) return;
      const content = getContent();
      if (!content) return;
      content.addEventListener('click', async (event) => {
        const actionButton = event.target.closest('[data-rb-action]');
        if (!actionButton) return;
        const action = actionButton.getAttribute('data-rb-action');
        const id = actionButton.getAttribute('data-rb-id');
        if (!id) return;
        if (action === 'restore') {
          await restoreItem(id);
        } else if (action === 'delete') {
          await deleteItem(id);
        }
      });
      state.bound = true;
    }

    function setLoading() {
      const content = getContent();
      if (content) content.innerHTML = loadingHtml;
    }

    function renderItems(items) {
      const content = getContent();
      if (!content) return;
      if (!items.length) {
        content.innerHTML = emptyHtml;
        return;
      }

      let html = '';
      items.forEach((item) => {
        const itemId = getItemId(item);
        const deletedTime = formatTime(getDeletedTime(item));
        const tag = getItemTag(item);
        const thumbSrc = buildThumbSrc(item);
        html += `
            <div style="display:flex;align-items:center;padding:12px 16px;background:#fff;border:1px solid #eee;border-radius:10px;box-shadow:0 2px 8px rgba(0,0,0,0.02);transition:transform 0.2s, box-shadow 0.2s;" onmouseover="this.style.transform='translateY(-2px)';this.style.boxShadow='0 4px 12px rgba(0,0,0,0.06)'" onmouseout="this.style.transform='none';this.style.boxShadow='0 2px 8px rgba(0,0,0,0.02)'">
                ${thumbSrc ? `<div style="width:48px;height:48px;border-radius:6px;overflow:hidden;margin-right:16px;flex-shrink:0;background:#f3f4f6;">
                    <img src="${escapeHtml(thumbSrc)}" style="width:100%;height:100%;object-fit:cover;" onerror="this.style.display='none'">
                </div>` : emptyThumbHtml}
                <div style="flex:1;min-width:0;">
                    <div style="font-weight:600;color:#333;margin-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:0.95rem;">${escapeHtml(getItemTitle(item))}</div>
                    <div style="font-size:0.75rem;color:#888;display:flex;align-items:center;gap:12px;">
                        <span>删除于: ${deletedTime}</span>
                        ${tag ? `<span style="background:#f1f5f9;padding:2px 6px;border-radius:4px;color:#64748b;">${escapeHtml(tag)}</span>` : ''}
                    </div>
                </div>
                <div style="display:flex;gap:8px;margin-left:16px;flex-shrink:0;">
                    <button data-rb-action="restore" data-rb-id="${escapeHtml(itemId)}" style="padding:6px 12px;background:#e0e7ff;color:#0284c7;border:none;border-radius:6px;cursor:pointer;font-size:0.8rem;font-weight:500;transition:background 0.2s;" onmouseover="this.style.background='#c7d2fe'" onmouseout="this.style.background='#e0e7ff'">${restoreButtonText}</button>
                    <button data-rb-action="delete" data-rb-id="${escapeHtml(itemId)}" style="padding:6px 12px;background:#fee2e2;color:#ef4444;border:none;border-radius:6px;cursor:pointer;font-size:0.8rem;font-weight:500;transition:background 0.2s;" onmouseover="this.style.background='#fecaca'" onmouseout="this.style.background='#fee2e2'">${deleteButtonText}</button>
                </div>
            </div>`;
      });
      content.innerHTML = html;
    }

    async function loadItems() {
      ensureBound();
      setLoading();
      try {
        const { res, data } = await services.listRecycleItems();
        if (!res.ok) {
          if (res.status === 401 || res.status === 403) throw new Error('无权限访问回收站');
          throw new Error('加载失败');
        }
        state.items = Array.isArray(data) ? data : [];
        renderItems(state.items);
      } catch (err) {
        const content = getContent();
        if (content) content.innerHTML = errorRenderer(err.message || '加载失败');
      }
    }

    async function openModal() {
      const allowed = canOpen();
      if (allowed !== true) {
        if (typeof window.showToast === 'function') {
          window.showToast(typeof allowed === 'string' ? allowed : permissionDeniedMessage);
        }
        return;
      }
      const modal = getModal();
      if (!modal) return;
      modal.classList.add('open');
      document.body.style.overflow = 'hidden';
      await loadItems();
    }

    function closeModal() {
      const modal = getModal();
      if (!modal) return;
      if (modal.classList.contains('open')) {
        modal.classList.add('closing');
        modal.classList.remove('open');
        setTimeout(() => {
          modal.classList.remove('closing');
          document.body.style.overflow = '';
        }, 300);
      } else {
        modal.classList.remove('open');
        document.body.style.overflow = '';
      }
    }

    async function restoreItem(id) {
      const item = state.items.find((entry) => String(getItemId(entry)) === String(id));
      runWithConfirm(restoreConfirmTitle, restoreConfirmMessage, async () => {
        try {
          const { res, data } = await services.restoreRecycleItem(id);
          if (!res.ok) throw new Error('恢复失败');
          const restoredItem = data?.item || item || null;
          if (typeof onRestoreSuccess === 'function') {
            await onRestoreSuccess(restoredItem, data);
          }
          if (typeof logActivity === 'function' && restoredItem) {
            logActivity('恢复', getItemTitle(restoredItem));
          }
          if (typeof window.showToast === 'function') {
            window.showToast(restoreSuccessMessage);
          }
          await loadItems();
        } catch (err) {
          if (typeof window.showToast === 'function') {
            window.showToast(err.message || '恢复失败', 'error');
          }
        }
      });
    }

    async function deleteItem(id) {
      runWithConfirm(deleteConfirmTitle, deleteConfirmMessage, async () => {
        try {
          const { res } = await services.deleteRecycleItem(id);
          if (!res.ok) throw new Error('删除失败');
          if (typeof onDeleteSuccess === 'function') {
            await onDeleteSuccess(id);
          }
          if (typeof window.showToast === 'function') {
            window.showToast(deleteSuccessMessage);
          }
          await loadItems();
        } catch (err) {
          if (typeof window.showToast === 'function') {
            window.showToast(err.message || '删除失败', 'error');
          }
        }
      });
    }

    return {
      openModal,
      closeModal,
      loadItems,
      restoreItem,
      deleteItem
    };
  };
})();
