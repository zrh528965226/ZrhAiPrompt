(function initImgCopyHomePush() {
  window.getPushedHomeCache = function getPushedHomeCache() {
    try {
      var raw = localStorage.getItem(PUSHED_HOME_CACHE_KEY);
      var parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  };

  window.setPushedHomeCache = function setPushedHomeCache(url, pushed) {
    var safeUrl = String(url || '').trim();
    var shouldPush = pushed === undefined ? true : pushed;
    if (!safeUrl) return;
    var cache = window.getPushedHomeCache();
    if (shouldPush) cache[safeUrl] = 1;
    else delete cache[safeUrl];
    localStorage.setItem(PUSHED_HOME_CACHE_KEY, JSON.stringify(cache));
  };

  window.isItemPushedHome = function isItemPushedHome(item) {
    if (item && item.pushedHome) return true;
    var safeUrl = String((item && item.url) || '').trim();
    if (!safeUrl) return false;
    return !!window.getPushedHomeCache()[safeUrl];
  };

  window.markItemAsPushedHome = function markItemAsPushedHome(item) {
    if (!item) return false;
    item.pushedHome = 1;
    window.setPushedHomeCache(item.url, true);
    return true;
  };

  window.openHomePushDialog = function openHomePushDialog(url) {
    var modal = document.getElementById('homePushModal');
    var frame = document.getElementById('homePushFrame');
    if (!modal || !frame || !url) return;
    frame.src = url;
    modal.style.display = 'flex';
  };

  window.closeHomePushDialog = function closeHomePushDialog() {
    var modal = document.getElementById('homePushModal');
    var frame = document.getElementById('homePushFrame');
    if (!modal || !frame) return;
    modal.style.display = 'none';
    frame.src = 'about:blank';
    if (lastHomePushKey) {
      try { localStorage.removeItem(lastHomePushKey); } catch (e) {}
      lastHomePushKey = '';
    }
    window.pendingImgCopyHomePush = null;
  };

  window.addEventListener('message', function onHomePushSaved(event) {
    if (!(event && event.data && event.data.type === 'HOME_PUSH_SAVED')) return;
    var pendingPush = window.pendingImgCopyHomePush || null;
    window.pendingImgCopyHomePush = null;
    if (pendingPush && pendingPush.item) {
      window.markItemAsPushedHome(pendingPush.item);
      if (typeof window.renderImages === 'function') window.renderImages();
      window.persistHomePushLog({
        time: pendingPush.startedAt || Date.now(),
        sourceItemId: pendingPush.item.id || '',
        sourceUrl: pendingPush.sourceUrl || pendingPush.item.url || '',
        copiedUrl: pendingPush.copiedUrl || '',
        homeCardIndex: event.data.payload && event.data.payload.item && event.data.payload.item.index,
        title: pendingPush.title || '',
        prompt: pendingPush.prompt || '',
        status: 'success',
        mode: pendingPush.mode || 'card_dialog'
      });
    }
    window.closeHomePushDialog();
    window.showToast('已推送到首页并完成保存', 'success');
    if (typeof window.handleImgCopyTaskFlowContinue === 'function') {
      window.handleImgCopyTaskFlowContinue('home_push_saved');
    }
  });

  window.getHomePushTitle = function getHomePushTitle(promptText) {
    var normalized = String(promptText || '').replace(/[\r\n]+/g, ' ').trim();
    return normalized.slice(0, 15) || 'AI生图';
  };

  window.getHomePushModelTag = function getHomePushModelTag(modelLabel) {
    var raw = String(modelLabel || '').trim();
    if (!raw || raw === '-') return '';
    return raw.split(/[—-]/)[0].trim();
  };

  window.getHomePushTagList = function getHomePushTagList(modelLabel, sizeLabel) {
    var tags = [];
    var modelTag = window.getHomePushModelTag(modelLabel);
    var sizeTag = String(sizeLabel || '').trim();
    if (modelTag) tags.push(modelTag);
    if (sizeTag && sizeTag !== '-') tags.push(sizeTag);
    return tags;
  };

  window.getHomePushFailureReason = function getHomePushFailureReason(error, context) {
    var message = String((error && error.message) || error || '').trim();
    var ctx = context || {};
    if (ctx.copyUnchanged) {
      return '图片复制失败：复制后路径没变化，可能是源图地址取不到、文件不存在、权限 token 失效，或远程图下载失败。';
    }
    if (message.includes('/api/prompt') || message.includes('HTTP 401') || message.includes('HTTP 403')) {
      return '保存首页卡片失败：账号可能没有 add_card/edit_index/edit_card 权限，或登录状态已失效。' + (message ? ' 原始错误：' + message : '');
    }
    if (message.includes('HTTP')) {
      return '接口返回失败：' + message;
    }
    return message || '推送失败：未获取到明确错误，请检查图片复制、权限和网络状态。';
  };

  window.persistHomePushLog = async function persistHomePushLog(payload) {
    if (typeof window.persistImgCopyPushLog !== 'function') return false;
    return await window.persistImgCopyPushLog({
      time: payload.time || Date.now(),
      sourceItemId: payload.sourceItemId || '',
      sourceUrl: payload.sourceUrl || '',
      copiedUrl: payload.copiedUrl || '',
      homeCardIndex: payload.homeCardIndex || null,
      title: payload.title || '',
      prompt: payload.prompt || '',
      status: payload.status === 'success' ? 'success' : 'failed',
      reason: payload.reason || '',
      mode: payload.mode || ''
    });
  };

  window.buildHomePushTargetUrl = function buildHomePushTargetUrl(options) {
    var opts = options || {};
    var pushData = {
      imageUrl: opts.imageUrl || '',
      imageUrls: Array.isArray(opts.imageUrls) ? opts.imageUrls.filter(Boolean) : [],
      prompt: opts.prompt || '',
      title: opts.title || '',
      tags: opts.tags || [],
      copywriting: opts.copywriting || ''
    };
    var pushKey = 'home_push_' + Date.now();
    localStorage.setItem(pushKey, JSON.stringify(pushData));
    lastHomePushKey = pushKey;
    return 'index.html?action=new_card&embedded=1&push_key=' + pushKey;
  };

  window.getNextHomePromptIndex = async function getNextHomePromptIndex() {
    var token = localStorage.getItem('auth_token') || '';
    var fallback = Date.now();
    try {
      var res = await fetch('/api/prompts?page=1&limit=1&fields=list', {
        headers: { Authorization: 'Bearer ' + token }
      });
      if (!res.ok) return fallback;
      var data = await res.json();
      var rows = Array.isArray(data) ? data : (Array.isArray(data && data.data) ? data.data : []);
      var maxIndex = rows.reduce(function reduceMax(max, item) {
        return Math.max(max, Number(item && item.index) || 0);
      }, 0);
      return maxIndex + 1;
    } catch (e) {
      console.warn('Failed to read next home prompt index', e);
      return fallback;
    }
  };

  window.syncHomePromptLocalCache = function syncHomePromptLocalCache(card) {
    if (!card || !card.index) return;
    try {
      var cached = JSON.parse(localStorage.getItem('zrh_cards2') || '[]');
      if (!Array.isArray(cached)) cached = [];
      var next = cached.filter(function removeSame(item) {
        return String(item && item.index) !== String(card.index);
      });
      next.unshift(card);
      localStorage.setItem('zrh_cards2', JSON.stringify(next));
    } catch (e) {}
  };

  window.saveHomePromptCardDirect = async function saveHomePromptCardDirect(options) {
    var opts = options || {};
    var imageUrl = String(opts.imageUrl || '').trim();
    if (!imageUrl) throw new Error('缺少首页图片路径');

    var prompt = String(opts.prompt || '').trim();
    var copywriting = String(opts.copywriting || '').trim();
    var title = String(opts.title || '').trim() || window.getHomePushTitle(prompt || copywriting);
    var tags = Array.isArray(opts.tags) ? opts.tags.filter(Boolean) : [];
    var now = Date.now();
    var user = localStorage.getItem('auth_user') || '未知';
    var index = await window.getNextHomePromptIndex();
    var card = {
      index: index,
      title: title || '未命名卡片',
      imgs: [imageUrl],
      imgSrc: imageUrl,
      imgAlt: title || '未命名卡片',
      tags: tags,
      emojiTags: [],
      showP: false,
      showXHS: true,
      showCheck: false,
      customTags: [],
      prompt_en: '',
      prompt_cn: prompt,
      copywriting: copywriting,
      createdAt: now,
      updatedAt: now,
      creator: user,
      editor: user
    };

    var token = localStorage.getItem('auth_token') || '';
    var res = await fetch('/api/prompt', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token
      },
      body: JSON.stringify(card)
    });
    var data = {};
    try { data = await res.json(); } catch (e) {}
    if (!res.ok || !(data && data.success)) {
      throw new Error((data && (data.message || data.error)) || ('HTTP ' + res.status));
    }
    window.syncHomePromptLocalCache(card);
    return card;
  };

  window.pushCopiedImageToHomeDirect = async function pushCopiedImageToHomeDirect(options, behavior) {
    var mode = behavior || {};
    var card = await window.saveHomePromptCardDirect(options || {});
    if (!mode.silent) window.showToast('已直接推送到首页', 'success');
    if (mode.continueFlow !== false && typeof window.handleImgCopyTaskFlowContinue === 'function') {
      window.handleImgCopyTaskFlowContinue('home_push_saved');
    }
    return card;
  };

  window.cleanupStaleHomePushKeys = function cleanupStaleHomePushKeys() {
    try {
      var keys = [];
      for (var i = 0; i < localStorage.length; i += 1) {
        var k = localStorage.key(i);
        if (k && k.startsWith('home_push_')) keys.push(k);
      }
      keys.forEach(function removeKey(k) {
        localStorage.removeItem(k);
      });
    } catch (e) {}
    lastHomePushKey = '';
  };

  window.pushRecordToHome = async function pushRecordToHome(record, fallbackPrompt) {
    var safeFallbackPrompt = fallbackPrompt || '';
    if (!record) {
      throw new Error('未找到可推送记录');
    }
    var drawUrls = window.normalizeDrawResultUrls(record.drawResult);
    if (!drawUrls.length) {
      throw new Error(record.drawResult === '生成失败' ? '当前生图失败，无法推送到首页' : '请等待生图完成后再推送到首页');
    }

    var pushPrompt = record.drawPrompt || safeFallbackPrompt || '';
    var pushTitle = window.getHomePushTitle(pushPrompt);
    var pushTags = window.getHomePushTagList(record.drawModel, record.drawSize);
    var fullCopywriting = window.buildFullXhsCopyText(record.copyTitle, record.copywriting, record.copywritingFull);
    var copiedImgUrl = await saveImageToServer(drawUrls[0], pushPrompt, 0, { folder: 'index' });
    if (!copiedImgUrl || copiedImgUrl === drawUrls[0]) {
      throw new Error('图片复制到首页目录失败');
    }

    await window.pushCopiedImageToHomeDirect({
      imageUrl: copiedImgUrl,
      prompt: pushPrompt,
      title: pushTitle,
      tags: pushTags,
      copywriting: fullCopywriting
    });
  };

  window.pushRecordToHome = async function pushRecordToHome(record, fallbackPrompt) {
    var startedAt = Date.now();
    var safeFallbackPrompt = fallbackPrompt || '';
    if (!record) {
      throw new Error('未找到可推送记录');
    }
    var drawUrls = window.normalizeDrawResultUrls(record.drawResult);
    if (!drawUrls.length) {
      throw new Error(record.drawResult === '生成失败' ? '当前生图失败，无法推送到首页' : '请等待生图完成后再推送到首页');
    }

    var pushPrompt = record.drawPrompt || safeFallbackPrompt || '';
    var pushTitle = window.getHomePushTitle(pushPrompt);
    var pushTags = window.getHomePushTagList(record.drawModel, record.drawSize);
    var fullCopywriting = window.buildFullXhsCopyText(record.copyTitle, record.copywriting, record.copywritingFull);
    var sourceUrl = drawUrls[0];
    var copiedImgUrl = '';
    try {
      copiedImgUrl = await saveImageToServer(sourceUrl, pushPrompt, 0, { folder: 'index' });
      if (!copiedImgUrl || copiedImgUrl === sourceUrl) {
        throw new Error('图片复制到首页目录失败');
      }

      var card = await window.pushCopiedImageToHomeDirect({
        imageUrl: copiedImgUrl,
        prompt: pushPrompt,
        title: pushTitle,
        tags: pushTags,
        copywriting: fullCopywriting
      });
      await window.persistHomePushLog({
        time: startedAt,
        sourceItemId: record.id || '',
        sourceUrl: sourceUrl,
        copiedUrl: copiedImgUrl,
        homeCardIndex: card && card.index,
        title: pushTitle,
        prompt: pushPrompt,
        status: 'success',
        mode: 'history'
      });
    } catch (e) {
      await window.persistHomePushLog({
        time: startedAt,
        sourceItemId: record.id || '',
        sourceUrl: sourceUrl,
        copiedUrl: copiedImgUrl,
        title: pushTitle,
        prompt: pushPrompt,
        status: 'failed',
        reason: window.getHomePushFailureReason(e, { copyUnchanged: !copiedImgUrl || copiedImgUrl === sourceUrl }),
        mode: 'history'
      });
      throw e;
    }
  };

  window.reuseHistoryDetailForDraw = async function reuseHistoryDetailForDraw() {
    var id = (document.getElementById('hdPushHomeBtn') && document.getElementById('hdPushHomeBtn').dataset.historyId) || '';
    var record = window.getHistoryRecordById(id);
    if (!record) {
      window.showToast('未找到该记录', 'warning');
      return;
    }
    var url = record.sourceImage || '';
    if (!url) {
      window.showToast('该记录缺少原图，无法重新生图', 'warning');
      return;
    }
    document.getElementById('moHistoryDetail').classList.remove('open');
    await imgCopyAiAnalyzeModal.open({
      imageUrl: window.appendTokenIfNeeded(url),
      sourceKey: record.sourceImageKey || ('url:' + url)
    });
    var analyzePromptEl = document.getElementById('aiPrompt');
    if (analyzePromptEl && record.analyzePrompt && record.analyzePrompt !== '-') {
      analyzePromptEl.value = record.analyzePrompt;
    }
    var drawPrompt = (record.drawPrompt && record.drawPrompt !== '-') ? record.drawPrompt : '';
    if (drawPrompt) {
      var firstInput = document.querySelector('.draw-prompt-input');
      if (firstInput) firstInput.value = drawPrompt;
      else addDrawPrompt(drawPrompt);
    }
    window.showToast('已载入历史口令，可直接重新生图', 'success');
  };

  window.pushHistoryRecordToHome = async function pushHistoryRecordToHome() {
    var historyId = (document.getElementById('hdPushHomeBtn') && document.getElementById('hdPushHomeBtn').dataset.historyId) || '';
    if (!historyId) {
      window.showToast('未找到对应的历史记录', 'warning');
      return;
    }
    try {
      var record = await window.ensureHistoryCopywritingRecord(historyId);
      await window.pushRecordToHome(record);
    } catch (e) {
      console.error('Push history record to home failed', e);
      window.showToast('推送到首页失败：' + ((e && e.message) || '图片复制失败'), 'error');
    }
  };

  window.pushGeneratedResultToHome = async function pushGeneratedResultToHome(button) {
    try {
      var promptItem = button && button.closest('.draw-prompt-item');
      if (!promptItem) return;

      var container = document.getElementById('drawPromptsContainer');
      var promptIndex = Array.from((container && container.children) || []).indexOf(promptItem);
      if (promptIndex < 0) {
        window.showToast('未找到对应的生图记录', 'warning');
        return;
      }

      var historyId = promptItem.dataset.historyId || currentModalHistoryIds[promptIndex] || '';
      if (!historyId) {
        window.showToast('请先完成生图，再推送到首页', 'warning');
        return;
      }

      var history = [];
      try {
        history = JSON.parse(localStorage.getItem('zrh_imgcopy_history') || '[]');
      } catch (e) {}

      var record = history.find(function findRecord(r) { return r.id === historyId; });
      if (!record) {
        window.showToast('未找到对应的生图记录', 'warning');
        return;
      }

      var liveCopywriting = getAiCopywritingText();
      if (liveCopywriting && !record.copywriting) {
        var parsedCopy = window.parseXhsCopyData(liveCopywriting);
        var fullText = window.buildFullXhsCopyText(parsedCopy.title, parsedCopy.content, liveCopywriting);
        window.updateHistory(historyId, {
          copyTitle: parsedCopy.title,
          copywriting: parsedCopy.content,
          copywritingFull: fullText
        });
        record.copyTitle = parsedCopy.title;
        record.copywriting = parsedCopy.content;
        record.copywritingFull = fullText;
      }

      await window.pushRecordToHome(record, (promptItem.querySelector('.draw-prompt-input') && promptItem.querySelector('.draw-prompt-input').value) || '');
    } catch (e) {
      console.error('Push generated result to home failed', e);
      window.showToast('推送到首页失败：' + ((e && e.message) || '图片复制失败'), 'error');
    }
  };

  window.syncPromptPushButtonState = function syncPromptPushButtonState(promptItem, historyId) {
    var safeHistoryId = historyId === undefined ? ((promptItem && promptItem.dataset.historyId) || '') : historyId;
    if (!promptItem) return;
    var pushBtn = promptItem.querySelector('.push-home-btn');
    if (!pushBtn) return;

    promptItem.dataset.historyId = safeHistoryId || '';
    var statusText = '等待生图完成后可推送';
    var canPush = false;

    if (safeHistoryId) {
      try {
        var history = window.getHistoryStorage();
        var record = history.find(function findRecord(r) { return r.id === safeHistoryId; });
        var drawUrls = window.normalizeDrawResultUrls(record && record.drawResult);
        if (drawUrls.length > 0) {
          canPush = true;
          statusText = '可推送首页，使用' + (drawUrls.length > 1 ? '首张结果图' : '当前结果图');
        } else if (record && record.drawResult === '生成失败') {
          statusText = '生图失败，暂不可推送';
        } else {
          statusText = '等待生图完成后可推送';
        }
      } catch (e) {}
    }

    pushBtn.disabled = !canPush;
    pushBtn.title = statusText;
    pushBtn.style.opacity = canPush ? '1' : '0.55';
    pushBtn.style.cursor = canPush ? 'pointer' : 'not-allowed';
  };
})();
