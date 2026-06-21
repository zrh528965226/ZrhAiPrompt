(function initImgCopyGallery() {
  var galleryFilters = window.galleryFilters || { search: '', category: 'all', sort: 'newest' };
  galleryFilters.include = Array.isArray(galleryFilters.include) ? galleryFilters.include : [];
  galleryFilters.exclude = Array.isArray(galleryFilters.exclude) ? galleryFilters.exclude : [];
  window.galleryFilters = galleryFilters;
  window.gallerySearchDebounce = window.gallerySearchDebounce || null;

  window.getCreateGalleryItemScope = function getCreateGalleryItemScope() {
    return currentGalleryScope === 'public' ? 'public' : 'private';
  };

  window.hasMoreImgCopyPages = function hasMoreImgCopyPages() {
    return currentPage < totalPages;
  };

  window.getImgCopyMasonryColumnCount = function getImgCopyMasonryColumnCount(containerWidth) {
    var width = containerWidth === undefined ? (window.innerWidth || 1440) : containerWidth;
    if (width <= 500) return 2;
    if (width <= 768) return 3;
    if (width <= 1100) return 4;
    if (width <= 1400) return 6;
    return 8;
  };

  window.updateImgCopyPaginationUi = function updateImgCopyPaginationUi(loadingMore) {
    var isLoading = !!loadingMore;
    var pagination = document.getElementById('pagination');
    var summary = document.getElementById('paginationSummary');
    var loadMoreBtn = document.getElementById('btnLoadMore');
    var sentinel = document.getElementById('galleryLoadSentinel');
    if (!pagination || !summary || !loadMoreBtn) return;

    var hasItems = items.length > 0;
    var hasMore = window.hasMoreImgCopyPages();
    pagination.style.display = hasItems ? 'flex' : 'none';
    if (sentinel) sentinel.style.display = hasItems && hasMore ? 'block' : 'none';
    summary.style.display = hasItems ? 'inline' : 'none';
    loadMoreBtn.disabled = isLoading || !hasMore;
    loadMoreBtn.textContent = isLoading ? '加载中...' : (hasMore ? '加载更多' : '已全部加载');
  };

  window.loadMoreImgCopyItems = async function loadMoreImgCopyItems(options) {
    var opts = options || {};
    if (isLoadingMoreItems || !window.hasMoreImgCopyPages()) return;
    isLoadingMoreItems = true;
    window.updateImgCopyPaginationUi(true);
    try {
      var nextPage = currentPage + 1;
      var data = await window.fetchImgCopyPage(nextPage, currentGalleryScope, opts);
      if (!data) return;
      currentPage = data.page || nextPage;
      totalPages = data.totalPages || totalPages;
      items = window.mergeItemsUnique(items, data.items || []);
      document.getElementById('currentPage').textContent = currentPage;
      document.getElementById('totalPages').textContent = totalPages;
      document.getElementById('totalCount').textContent = data.total || document.getElementById('totalCount').textContent || 0;
      window.renderImages();
      window.updateImgCopyPaginationUi(false);
      window.prefetchImgCopyPage(currentPage + 1, currentGalleryScope);
    } catch (e) {
      console.error('加载更多图片失败', e);
      window.updateImgCopyPaginationUi(false);
    } finally {
      isLoadingMoreItems = false;
    }
  };

  window.loadImgCopyItems = async function loadImgCopyItems(options) {
    var opts = options || {};
    var token = localStorage.getItem('auth_token') || '';
    if (!token) {
      galleryHasLoadedOnce = true;
      return;
    }

    try {
      var data = await window.fetchImgCopyPage(currentPage, currentGalleryScope, opts);
      if (data) {
        currentPage = data.page || currentPage;
        items = data.items || [];
        totalPages = data.totalPages || 1;

        document.getElementById('currentPage').textContent = currentPage;
        document.getElementById('totalPages').textContent = totalPages;
        document.getElementById('totalCount').textContent = data.total || 0;

        var oldLocalItems = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        if (oldLocalItems.length > 0) {
          var urlsToMigrate = oldLocalItems.map(function toUrl(item) { return item.url; });
          var migrateRes = await fetch('/api/imgcopy/items', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': 'Bearer ' + token
            },
            body: JSON.stringify({ urls: urlsToMigrate })
          });
          if (migrateRes.ok) {
            localStorage.removeItem(STORAGE_KEY);
            window.clearImgCopyPageCache();
            if (currentPage === 1) {
              await window.loadImgCopyItems({ force: true });
            }
            return;
          }
        }
        window.renderImages();
        window.updateImgCopyPaginationUi(false);
        window.prefetchImgCopyPage(currentPage + 1, currentGalleryScope);
      }
    } catch (e) {
      console.error('加载图片记录失败', e);
    } finally {
      galleryHasLoadedOnce = true;
      if (!items.length) window.renderImages();
    }
  };

  window.ensureImgCopyAutoLoadObserver = function ensureImgCopyAutoLoadObserver() {
    var sentinel = document.getElementById('galleryLoadSentinel');
    if (!sentinel || galleryAutoLoadObserver) return;
    if (typeof window.IntersectionObserver !== 'function') {
      sentinel.style.display = 'none';
      return;
    }
    galleryAutoLoadObserver = new IntersectionObserver(function onIntersect(entries) {
      if (entries.some(function isVisible(entry) { return entry.isIntersecting; })) {
        window.loadMoreImgCopyItems();
      }
    }, {
      root: null,
      rootMargin: '900px 0px 300px 0px',
      threshold: 0
    });
    galleryAutoLoadObserver.observe(sentinel);
  };

  window.handleImgCopyResize = function handleImgCopyResize() {
    if (imgCopyResizeTimer) clearTimeout(imgCopyResizeTimer);
    imgCopyResizeTimer = setTimeout(function onResizeSettled() {
      if (currentGalleryView !== 'masonry' || !items.length) return;
      var container = document.getElementById('gridContainer');
      var containerWidth = (container && container.clientWidth) || (container && container.parentElement && container.parentElement.clientWidth) || window.innerWidth || 1440;
      var nextColumnCount = window.getImgCopyMasonryColumnCount(containerWidth);
      if (nextColumnCount !== currentMasonryColumnCount) {
        window.renderImages();
      }
    }, 120);
  };

  window.mergeItemsUnique = function mergeItemsUnique(newItems, existingItems) {
    var merged = [];
    var seen = new Set();
    var source = []
      .concat(Array.isArray(newItems) ? newItems : [])
      .concat(Array.isArray(existingItems) ? existingItems : []);
    source.forEach(function eachItem(item) {
      if (!item) return;
      var key = item.id ? 'id:' + item.id : (item.url ? 'url:' + item.url : JSON.stringify(item));
      if (seen.has(key)) return;
      seen.add(key);
      merged.push(item);
    });
    return merged;
  };

  window.normalizeHistoryImageUrl = function normalizeHistoryImageUrl(url) {
    if (!url) return '';
    try {
      var parsed = new URL(url, window.location.origin);
      parsed.searchParams.delete('token');
      return parsed.toString();
    } catch (e) {
      return String(url).replace(/([?&])token=[^&]*/g, '$1').replace(/[?&]$/, '');
    }
  };

  window.getHistoryMatchKeySet = function getHistoryMatchKeySet() {
    var history = getHistoryStorage();
    var keySet = new Set();
    history.forEach(function eachRecord(record) {
      window.getHistoryRecordMatchKeys(record).forEach(function addKey(key) {
        keySet.add(key);
      });
    });
    return keySet;
  };

  window.getHistoryRecordMatchKeys = function getHistoryRecordMatchKeys(record) {
    var keys = [];
    if (!record) return keys;
    if (record.sourceImageKey) keys.push('key:' + record.sourceImageKey);
    if (record.sourceImage) keys.push('url:' + window.normalizeHistoryImageUrl(record.sourceImage));

    var drawUrls = [];
    if (typeof window.normalizeDrawResultUrls === 'function') {
      drawUrls = window.normalizeDrawResultUrls(record.drawResult);
    } else if (Array.isArray(record.drawResult)) {
      drawUrls = record.drawResult.filter(Boolean);
    } else if (typeof record.drawResult === 'string') {
      var trimmed = record.drawResult.trim();
      if (trimmed && trimmed !== '-' && trimmed !== '生成中...' && trimmed !== '生成失败') drawUrls = [trimmed];
    }
    drawUrls.forEach(function addDrawUrl(url) {
      keys.push('url:' + window.normalizeHistoryImageUrl(url));
    });
    return keys;
  };

  window.getHistoryStatsMap = function getHistoryStatsMap() {
    var history = getHistoryStorage();
    var statsMap = new Map();
    function ensureStats(key) {
      if (!key) return null;
      if (!statsMap.has(key)) {
        statsMap.set(key, { count: 0, hasText: false, hasImage: false });
      }
      return statsMap.get(key);
    }
    function addRecordStats(key, record) {
      var stats = ensureStats(key);
      if (!stats) return;
      var analyzeText = String((record && (record.analyzeResult || record.copywriting || record.copywritingFull)) || '').trim();
      var hasText = !!analyzeText && analyzeText !== '-';
      var drawUrls = typeof window.normalizeDrawResultUrls === 'function'
        ? window.normalizeDrawResultUrls(record && record.drawResult)
        : [];
      var hasImage = drawUrls.length > 0;
      stats.count += 1;
      stats.hasText = stats.hasText || hasText;
      stats.hasImage = stats.hasImage || hasImage;
    }
    history.forEach(function eachRecord(record) {
      if (!record) return;
      window.getHistoryRecordMatchKeys(record).forEach(function addKeyStats(key) {
        addRecordStats(key, record);
      });
    });
    return statsMap;
  };

  window.getImgCopyHistoryStatus = function getImgCopyHistoryStatus(item, statsMap) {
    var map = statsMap || window.getHistoryStatsMap();
    var itemSourceKey = item && item.id ? 'item:' + item.id : 'url:' + ((item && item.url) || '');
    var keys = ['key:' + itemSourceKey, 'url:' + window.normalizeHistoryImageUrl(item && item.url)];
    return keys.reduce(function reduceStatus(status, key) {
      var stats = map.get(key);
      if (!stats) return status;
      return {
        count: status.count + (stats.count || 0),
        hasText: status.hasText || !!stats.hasText,
        hasImage: status.hasImage || !!stats.hasImage
      };
    }, { count: 0, hasText: false, hasImage: false });
  };

  window.getImgCopyTaskStatus = function getImgCopyTaskStatus(item, historyStatus) {
    var status = historyStatus || window.getImgCopyHistoryStatus(item);
    if (isItemPushedHome(item)) {
      return { key: 'pushed', label: '已推首页', tone: 'success', actionLabel: '再次推首页', actionType: 'push' };
    }
    if (status.hasImage) {
      return { key: 'ready_push', label: '可推首页', tone: 'accent', actionLabel: '首页', actionType: 'push' };
    }
    if (status.hasText) {
      return { key: 'todo_draw', label: '待生图', tone: 'info', actionLabel: '继续处理', actionType: 'process' };
    }
    if (status.count > 0) {
      return { key: 'processing', label: '处理中', tone: 'warning', actionLabel: '继续处理', actionType: 'process' };
    }
    return { key: 'todo_analyze', label: '待解析', tone: 'muted', actionLabel: '解析', actionType: 'process' };
  };

  window.getImgCopyPrimarySummary = function getImgCopyPrimarySummary(item) {
    if (!item) return '';
    return [item.card_text, item.card_text_2, item.card_text_3]
      .map(function toText(value) { return String(value || '').trim(); })
      .find(Boolean) || '';
  };

  window.getImgCopyProgressSteps = function getImgCopyProgressSteps(item, historyStatus) {
    var status = historyStatus || window.getImgCopyHistoryStatus(item);
    return [
      {
        key: 'analyze',
        label: '解析',
        done: !!(status.hasText || status.hasImage || status.count > 0)
      },
      {
        key: 'draw',
        label: '生图',
        done: !!status.hasImage
      },
      {
        key: 'push',
        label: '发布',
        done: !!isItemPushedHome(item)
      }
    ];
  };

  window.buildImgCopyProgressHtml = function buildImgCopyProgressHtml(item, historyStatus) {
    var steps = window.getImgCopyProgressSteps(item, historyStatus);
    var doneCount = steps.filter(function isDone(step) { return step.done; }).length;
    var progressWidth = Math.max(0, Math.min(100, (doneCount / steps.length) * 100));
    var stepsHtml = steps.map(function mapStep(step) {
      return '<span class="img-card-progress-step' + (step.done ? ' is-done' : '') + '">' + window.escapeHtml(step.label) + '</span>';
    }).join('');
    return '\n            <div class="img-card-progress">\n                <div class="img-card-progress-head">\n                    <span class="img-card-progress-label">闭环进度</span>\n                    <span class="img-card-progress-value">' + doneCount + '/' + steps.length + '</span>\n                </div>\n                <div class="img-card-progress-track"><span class="img-card-progress-fill" style="width:' + progressWidth + '%"></span></div>\n                <div class="img-card-progress-steps">' + stepsHtml + '</div>\n            </div>';
  };

  window.getImgCopyTaskCounts = function getImgCopyTaskCounts(itemList) {
    var statsMap = window.getHistoryStatsMap();
    var mergedSet = window.getImgCopyMergedSourceSet(itemList || items);
    var counts = (itemList || []).reduce(function reduceCounts(counts, item) {
      var key = window.getImgCopyTaskStatus(item, window.getImgCopyHistoryStatus(item, statsMap)).key;
      counts[key] = (counts[key] || 0) + 1;
      if (window.isImgCopyItemMergedSource(item, mergedSet)) counts.merged += 1;
      return counts;
    }, {
      all: (itemList || []).length,
      merged: 0,
      not_merged: 0,
      todo_analyze: 0,
      processing: 0,
      todo_draw: 0,
      ready_push: 0,
      pushed: 0
    });
    counts.not_merged = Math.max(0, counts.all - counts.merged);
    return counts;
  };

  window.getImgCopyMergedSourceSet = function getImgCopyMergedSourceSet(sourceItems) {
    var mergedSet = new Set();
    (sourceItems || items || []).forEach(function eachItem(item) {
      window.getImgCopyGroupUrls(item).forEach(function eachUrl(url) {
        mergedSet.add(window.normalizeImgCopyGroupUrl(url));
      });
    });
    return mergedSet;
  };

  window.isImgCopyItemMergedSource = function isImgCopyItemMergedSource(item, mergedSet) {
    if (!item || window.getImgCopyGroupUrls(item).length) return false;
    var set = mergedSet || window.getImgCopyMergedSourceSet(items);
    return set.has(window.normalizeImgCopyGroupUrl(item.url));
  };

  window.getImgCopyTaskLabel = function getImgCopyTaskLabel(taskKey) {
    var labelMap = {
      all: '全部图片',
      not_merged: '≠被合并',
      merged: '已被合并',
      todo_analyze: '待解析',
      processing: '处理中',
      todo_draw: '待生图',
      ready_push: '可推首页',
      history: '有生成记录',
      pushed: '已推首页'
    };
    return labelMap[taskKey] || '全部图片';
  };

  window.getImgCopyTaskMeta = function getImgCopyTaskMeta(taskKey) {
    var metaMap = {
      ready_push: {
        label: '可推首页',
        desc: '图文结果已经齐备，适合直接进入首页发布。',
        actionLabel: '查看发布队列',
        primaryActionLabel: '开始发布'
      },
      todo_draw: {
        label: '待生图',
        desc: '文本内容已具备，优先补齐图片结果，尽快进入发布状态。',
        actionLabel: '查看待生图',
        primaryActionLabel: '继续处理'
      },
      processing: {
        label: '处理中',
        desc: '已经开始推进的卡片，继续处理最容易形成闭环。',
        actionLabel: '继续处理',
        primaryActionLabel: '打开处理中'
      },
      todo_analyze: {
        label: '待解析',
        desc: '新图片还没进入工作流，先做 AI 解析建立基础素材。',
        actionLabel: '开始解析',
        primaryActionLabel: '开始解析'
      },
      pushed: {
        label: '已推首页',
        desc: '已经完成发布，可以回看素材质量和复用价值。',
        actionLabel: '查看已推送',
        primaryActionLabel: '回看已推送'
      }
    };
    return metaMap[taskKey] || {
      label: window.getImgCopyTaskLabel(taskKey),
      desc: '按当前筛选条件查看卡片。',
      actionLabel: '查看队列',
      primaryActionLabel: '开始处理'
    };
  };

  window.getImgCopyPriorityRecommendation = function getImgCopyPriorityRecommendation(taskCounts) {
    var counts = taskCounts || window.getImgCopyTaskCounts(items);
    if ((counts.ready_push || 0) > 0) {
      return {
        key: 'ready_push',
        title: '优先完成可推首页内容',
        desc: '当前已有 ' + counts.ready_push + ' 张卡片具备发布条件，先完成首页推送，最容易形成可见产出。',
        actionLabel: '去推首页',
        secondaryLabel: '查看待生图'
      };
    }
    if ((counts.todo_draw || 0) > 0) {
      return {
        key: 'todo_draw',
        title: '优先补齐待生图队列',
        desc: '当前有 ' + counts.todo_draw + ' 张卡片已有文本结果，补出生图后就能进入发布环节。',
        actionLabel: '去做生图',
        secondaryLabel: '查看处理中'
      };
    }
    if ((counts.processing || 0) > 0) {
      return {
        key: 'processing',
        title: '优先推进处理中卡片',
        desc: '当前有 ' + counts.processing + ' 张卡片已经开始处理，继续推进比重新开始更容易形成闭环。',
        actionLabel: '继续处理',
        secondaryLabel: '查看待解析'
      };
    }
    if ((counts.todo_analyze || 0) > 0) {
      return {
        key: 'todo_analyze',
        title: '先处理新上传图片',
        desc: '当前有 ' + counts.todo_analyze + ' 张图片还没进入解析流程，先把原始素材转成可处理状态。',
        actionLabel: '去做解析',
        secondaryLabel: '查看全部图片'
      };
    }
    return {
      key: 'all',
      title: '当前队列已清空',
      desc: '没有待推进任务，可以浏览全部图片，或继续上传新的参考图进入处理闭环。',
      actionLabel: '查看全部图片',
      secondaryLabel: '上传新图片'
    };
  };

  window.runImgCopyPriorityAction = function runImgCopyPriorityAction() {
    var recommendation = window.getImgCopyPriorityRecommendation();
    if (recommendation.key === 'all') {
      window.resetGalleryFilters();
      return;
    }
    window.setGalleryFilterCategory(recommendation.key);
  };

  window.runImgCopySecondaryAction = function runImgCopySecondaryAction() {
    var recommendation = window.getImgCopyPriorityRecommendation();
    if (recommendation.key === 'ready_push') {
      window.setGalleryFilterCategory('todo_draw');
      return;
    }
    if (recommendation.key === 'todo_draw') {
      window.setGalleryFilterCategory('processing');
      return;
    }
    if (recommendation.key === 'processing') {
      window.setGalleryFilterCategory('todo_analyze');
      return;
    }
    if (recommendation.key === 'todo_analyze') {
      window.resetGalleryFilters();
      return;
    }
    var fileInput = document.getElementById('fileInput');
    if (fileInput) fileInput.click();
  };

  window.syncHeroTaskboard = function syncHeroTaskboard() {
    document.querySelectorAll('#heroTaskboard .hero-task-card').forEach(function eachCard(card) {
      var task = card.dataset.task;
      var isActive = task === galleryFilters.category || (task === 'not_merged' && galleryFilters.exclude.includes('merged'));
      card.classList.toggle('active', isActive);
    });
    var focusEl = document.getElementById('heroTaskFocus');
    if (focusEl) focusEl.textContent = window.getImgCopyTaskLabel(galleryFilters.category);
  };

  window.updateHeroStats = function updateHeroStats(totalCountText) {
    var totalText = totalCountText || '';
    var pageCountEl = document.getElementById('heroPageCount');
    var totalCountEl = document.getElementById('heroTotalCount');
    var viewModeEl = document.getElementById('heroViewMode');
    var taskCounts = window.getImgCopyTaskCounts(items);
    var allEl = document.getElementById('heroAllCount');
    var notMergedEl = document.getElementById('heroNotMergedCount');
    if (pageCountEl) pageCountEl.textContent = String(items.length || 0);
    if (totalCountEl) totalCountEl.textContent = String(totalText || (document.getElementById('totalCount') && document.getElementById('totalCount').textContent) || 0);
    if (viewModeEl) {
      var viewText = currentGalleryView === 'manage' ? '管理视图' : (currentGalleryView === 'draw_records' ? '生图记录' : '灵感流');
      var scopeText = currentGalleryScope === 'public' ? '公共' : '我的';
      viewModeEl.textContent = scopeText + ' / ' + viewText;
    }
    var todoAnalyzeEl = document.getElementById('heroTodoAnalyzeCount');
    var processingEl = document.getElementById('heroProcessingCount');
    var todoDrawEl = document.getElementById('heroTodoDrawCount');
    var readyPushEl = document.getElementById('heroReadyPushCount');
    var priorityTitleEl = document.getElementById('heroPriorityTitle');
    var priorityDescEl = document.getElementById('heroPriorityDesc');
    var priorityActionEl = document.getElementById('heroPriorityAction');
    var prioritySecondaryEl = document.getElementById('heroPrioritySecondary');
    var priorityPanelEl = document.querySelector('.hero-priority-panel');
    var recommendation = window.getImgCopyPriorityRecommendation(taskCounts);
    if (todoAnalyzeEl) todoAnalyzeEl.textContent = String(taskCounts.todo_analyze || 0);
    if (allEl) allEl.textContent = String(taskCounts.all || 0);
    if (notMergedEl) notMergedEl.textContent = String(taskCounts.not_merged || 0);
    if (processingEl) processingEl.textContent = String(taskCounts.processing || 0);
    if (todoDrawEl) todoDrawEl.textContent = String(taskCounts.todo_draw || 0);
    if (readyPushEl) readyPushEl.textContent = String(taskCounts.ready_push || 0);
    if (priorityTitleEl) priorityTitleEl.textContent = recommendation.title;
    if (priorityDescEl) priorityDescEl.textContent = recommendation.desc;
    if (priorityActionEl) priorityActionEl.textContent = recommendation.actionLabel;
    if (prioritySecondaryEl) prioritySecondaryEl.textContent = recommendation.secondaryLabel;
    if (priorityPanelEl) {
      priorityPanelEl.setAttribute('data-priority', recommendation.key);
    }
    window.syncHeroTaskboard();
  };

  window.syncGalleryViewButtons = function syncGalleryViewButtons() {
    document.querySelectorAll('#galleryViewSwitch .view-btn').forEach(function eachButton(btn) {
      btn.classList.toggle('active', btn.dataset.view === currentGalleryView);
    });
  };

  window.syncGalleryScopeButtons = function syncGalleryScopeButtons() {
    document.querySelectorAll('#galleryScopeSwitch .view-btn').forEach(function eachButton(btn) {
      btn.classList.toggle('active', btn.dataset.scope === currentGalleryScope);
    });
  };

  window.setGalleryView = function setGalleryView(view) {
    currentGalleryView = view === 'manage' ? 'manage' : (view === 'draw_records' ? 'draw_records' : 'masonry');
    localStorage.setItem(GALLERY_VIEW_KEY, currentGalleryView);
    window.syncGalleryViewButtons();
    window.renderImages();
    window.updateHeroStats();
  };

  window.setGalleryScope = async function setGalleryScope(scope) {
    var nextScope = scope === 'public' ? 'public' : 'my';
    if (currentGalleryScope === nextScope && currentPage === 1) {
      await window.loadImgCopyItems();
      return;
    }
    currentGalleryScope = nextScope;
    currentPage = 1;
    localStorage.setItem(GALLERY_SCOPE_KEY, currentGalleryScope);
    window.syncGalleryScopeButtons();
    window.updateHeroStats();
    await window.loadImgCopyItems();
  };

  window.getAnalyzedBadgeCache = function getAnalyzedBadgeCache() {
    try {
      var raw = localStorage.getItem(ANALYZED_BADGE_CACHE_KEY);
      var parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  };

  window.getImgCopyAnalyzedBadgeKey = function getImgCopyAnalyzedBadgeKey(item) {
    if (!item) return '';
    if (item.id != null) return 'id:' + item.id;
    var safeUrl = String(item.url || '').trim();
    return safeUrl ? 'url:' + window.normalizeHistoryImageUrl(safeUrl) : '';
  };

  window.isImgCopyManuallyAnalyzed = function isImgCopyManuallyAnalyzed(item) {
    var key = window.getImgCopyAnalyzedBadgeKey(item);
    if (!key) return false;
    return !!window.getAnalyzedBadgeCache()[key];
  };

  window.setImgCopyAnalyzedBadge = function setImgCopyAnalyzedBadge(item, analyzed) {
    var key = window.getImgCopyAnalyzedBadgeKey(item);
    if (!key) return false;
    var cache = window.getAnalyzedBadgeCache();
    if (analyzed) cache[key] = 1;
    else delete cache[key];
    localStorage.setItem(ANALYZED_BADGE_CACHE_KEY, JSON.stringify(cache));
    return true;
  };

  window.toggleImgCopyAnalyzedBadge = function toggleImgCopyAnalyzedBadge(index) {
    var item = items[index];
    if (!item) {
      window.showToast('未找到当前图片', 'warning');
      return;
    }
    var nextAnalyzed = !window.isImgCopyManuallyAnalyzed(item);
    window.setImgCopyAnalyzedBadge(item, nextAnalyzed);
    window.renderImages();
    window.showToast(nextAnalyzed ? '已添加解析角标' : '已取消解析角标', 'success');
  };

  window.syncImgCopyContextMenu = function syncImgCopyContextMenu() {
    var item = items[currentTargetIndex];
    var toggleEl = document.getElementById('cmTogglePublic');
    var editEl = document.getElementById('cmEdit');
    var deleteEl = document.getElementById('cmDelete');
    var analyzedEl = document.getElementById('cmMarkAnalyzed');
    if (!toggleEl || !editEl || !deleteEl) return;
    var isOwner = !!(item && item.isOwner) || currentGalleryScope === 'my';
    toggleEl.style.display = isOwner ? 'flex' : 'none';
    editEl.style.display = isOwner ? 'flex' : 'none';
    deleteEl.style.display = isOwner ? 'flex' : 'none';
    toggleEl.textContent = item && item.scope === 'public' ? '取消公开' : '发布到公共';
    if (analyzedEl) {
      analyzedEl.textContent = window.isImgCopyManuallyAnalyzed(item) ? '取消已解析' : '已解析';
    }
  };

  window.buildImgCopyCardHtml = function buildImgCopyCardHtml(item, index, token, historyMatchKeys, options) {
    var opts = options || {};
    var featured = !!opts.featured;
    var isManageView = currentGalleryView === 'manage';
    var originalUrl = window.appendTokenIfNeeded(item.url, token);
    var previewUrl = window.buildImgCopyPreviewUrl(item.url, token) || originalUrl;
    var escapedOriginalUrl = window.escapeHtml(originalUrl);
    var escapedPreviewUrl = window.escapeHtml(previewUrl);
    var fetchPriority = index < 6 ? 'high' : 'low';
    var aspectRatio = window.getImgCopyAspectRatio(item);
    var mediaStyle = 'cursor:zoom-in; width:100%; height:100%; object-fit:cover; aspect-ratio:' + aspectRatio + ';';
    var itemSourceKey = item.id ? 'item:' + item.id : 'url:' + item.url;
    var historyStatus = window.getImgCopyHistoryStatus(item, opts.historyStatsMap);
    var taskStatus = window.getImgCopyTaskStatus(item, historyStatus);
    var hasHistoryRecord = historyStatus.count > 0 || historyMatchKeys.has('key:' + itemSourceKey) || historyMatchKeys.has('url:' + window.normalizeHistoryImageUrl(item.url));
    var historyStateClass = historyStatus.hasImage ? ' has-image-history' : (historyStatus.hasText || hasHistoryRecord ? ' has-text-history' : '');
    var isMergedSource = window.isImgCopyItemMergedSource(item);
    var mergedOverlayHtml = isMergedSource ? '<div class="img-merged-overlay"><span>已被合并</span></div>' : '';
    var pushedBadgeHtml = isItemPushedHome(item) ? '\n        <div class="result-pushed-badge">已推送</div>\n    ' : '';
    var featuredBadgeHtml = '';
    var primarySummary = window.getImgCopyPrimarySummary(item);
    var titleText = item.card_username || item.ai_model || (primarySummary ? '已补充文案' : '待处理图片');
    var copyBlocks = [
      { label: '文案 1', value: item.card_text, copyValue: 'items[' + index + '].card_text' },
      { label: '文案 2', value: item.card_text_2, copyValue: 'items[' + index + '].card_text_2' },
      { label: '文案 3', value: item.card_text_3, copyValue: 'items[' + index + '].card_text_3' }
    ].filter(function hasValue(block) { return block.value; });
    function renderCopyBlocksHtml(compact) {
      return copyBlocks.map(function eachBlock(block, blockIndex) {
        var blockClassName = 'img-card-copy-block' + (blockIndex > 0 ? ' is-secondary' : '') + (compact ? ' is-masonry' : '');
        var textClassName = 'img-card-text card-text-scroll' + (blockIndex > 0 ? ' is-secondary' : '') + (compact ? ' is-masonry' : '');
        return '\n            <div class="' + blockClassName + '">\n                <div class="img-card-copy-head">\n                    <span class="img-card-copy-label">' + window.escapeHtml(block.label) + '</span>\n                    <button onclick="event.stopPropagation(); navigator.clipboard.writeText(' + block.copyValue + ').then(()=>showToast(\'' + window.escapeHtml(block.label) + '已复制\'))" class="card-mini-btn" style="padding: 4px 8px;">复制</button>\n                </div>\n                <div class="' + textClassName + '" title="' + window.escapeHtml(block.value) + '">' + window.escapeHtml(block.value) + '</div>\n            </div>';
      }).join('');
    }
    var cardInfoHtml = '';
    var statusChips = [
      '<span class="img-card-status-chip tone-' + taskStatus.tone + '">' + window.escapeHtml(taskStatus.label) + '</span>'
    ];
    if (historyStatus.count > 0) {
      statusChips.push('<span class="img-card-status-chip tone-ghost">记录 ' + historyStatus.count + '</span>');
    }
    if (item.scope === 'public') {
      statusChips.push('<span class="img-card-status-chip tone-ghost">公共图库</span>');
    }
    var statusRowHtml = '\n            <div class="img-card-status-row">' + statusChips.join('') + '</div>';
    var progressHtml = window.buildImgCopyProgressHtml(item, historyStatus);
    var hasMediaPrimaryOverlay = taskStatus.actionType === 'push' || taskStatus.actionType === 'process';
    var inlinePrimaryButtonHtml = hasMediaPrimaryOverlay
      ? ''
      : '<button class="img-card-primary-btn" type="button" onclick="event.stopPropagation(); openAiModal(' + index + ')">' + window.escapeHtml(taskStatus.actionLabel) + '</button>';
    var primaryActionHtml = '\n            <div class="img-card-actions-row">\n                ' + inlinePrimaryButtonHtml + '\n                ' + (item.card_link ? '<a href="' + window.escapeHtml(item.card_link) + '" target="_blank" rel="noopener noreferrer" class="img-card-secondary-link" onclick="event.stopPropagation()">打开来源</a>' : '') + '\n            </div>';
    if (isManageView) {
      if (titleText) cardInfoHtml += '<div class="img-card-title">' + window.escapeHtml(titleText) + '</div>';
      cardInfoHtml += statusRowHtml;
      if (item.card_link) cardInfoHtml += '<a href="' + window.escapeHtml(item.card_link) + '" target="_blank" rel="noopener noreferrer" class="img-card-link">' + window.escapeHtml(item.card_link) + '</a>';
      cardInfoHtml += renderCopyBlocksHtml(false);
      cardInfoHtml += primaryActionHtml;
    } else {
      cardInfoHtml += '<div class="img-card-title">' + window.escapeHtml(titleText) + '</div>';
      cardInfoHtml += statusRowHtml;
      if (item.card_link) cardInfoHtml += '<a href="' + window.escapeHtml(item.card_link) + '" target="_blank" rel="noopener noreferrer" class="img-card-link" onclick="event.stopPropagation()">' + window.escapeHtml(item.card_link) + '</a>';
      cardInfoHtml += copyBlocks.length
        ? renderCopyBlocksHtml(true)
        : '\n            <div class="img-card-summary">' + window.escapeHtml(primarySummary || '这张图还没有进入处理闭环，建议先做 AI 解析。') + '</div>';
      cardInfoHtml += primaryActionHtml;
    }

    var badgeHtml = '';
    var sizeBadgeHtml = '';
    var historyBadgeHtml = '';
    var analyzedBadgeHtml = window.isImgCopyManuallyAnalyzed(item)
      ? '<span class="img-media-badge is-analyzed">解析</span>'
      : '';
    if (item.ai_model) {
      var modelLabel = item.ai_model;
      if (modelLabel.toLowerCase().includes('gpt')) modelLabel = 'Gpt';
      else if (modelLabel.toLowerCase().includes('kling')) modelLabel = 'Kling';
      else if (modelLabel.toLowerCase().includes('mj')) modelLabel = 'Midjourney';

      badgeHtml = '\n            <div class="img-media-badges">\n                <span class="img-media-badge' + (featured ? ' is-featured' : '') + '">' + window.escapeHtml(modelLabel) + '</span>\n                ' + analyzedBadgeHtml + '\n            </div>\n        ';
      if (false && item.ai_size && item.ai_size !== '-' && item.ai_size !== 'auto') {
        sizeBadgeHtml = '\n                <div style="position: absolute; bottom: 8px; left: 8px; display: flex; gap: 4px; z-index: 5;">\n                    <span style="background: rgba(167, 243, 208, 0.9); color: #047857; padding: 4px 8px; border-radius: 4px; font-size: 11px; font-weight: bold; backdrop-filter: blur(4px); box-shadow: 0 2px 4px rgba(0,0,0,0.1); line-height: 1.2;">' + window.escapeHtml(item.ai_size) + '</span>\n                </div>\n            ';
      }
    } else {
      badgeHtml = '\n            <div class="img-media-badges">\n                <span class="img-media-badge' + (featured ? ' is-featured' : '') + '">Copy</span>\n                ' + analyzedBadgeHtml + '\n            </div>\n        ';
    }

    var timeHtml = '';
    if (item.date) {
      var d = new Date(item.date);
      var yy = String(d.getFullYear()).slice(-2);
      var mm = String(d.getMonth() + 1).padStart(2, '0');
      var dd = String(d.getDate()).padStart(2, '0');
      var hh = String(d.getHours()).padStart(2, '0');
      var min = String(d.getMinutes()).padStart(2, '0');
      timeHtml = yy + mm + dd + '-' + hh + ':' + min;
    }
    var shouldUseManageOverlayTime = currentGalleryView === 'manage' && !!timeHtml && !cardInfoHtml;
    var historyKeyAttr = window.escapeHtml('key:' + itemSourceKey);
    var historyUrlKeyAttr = window.escapeHtml('url:' + window.normalizeHistoryImageUrl(item.url));
    var canEditCard = !!item.isOwner || currentGalleryScope === 'my';
    var quickPasteHtml = canEditCard
      ? '\n                <button class="img-top-btn quick-paste" type="button" title="贴剪贴板内容到文案1" onclick="event.stopPropagation(); pasteClipboardToCardText(' + index + ')">贴文案</button>'
      : '';
    var topActionsHtml = currentGalleryView === 'masonry' && canEditCard
      ? quickPasteHtml + '\n                <button class="img-top-btn" type="button" title="编辑" onclick="event.stopPropagation(); openEditModal(' + index + ')">编辑</button>'
      : quickPasteHtml;

    var mediaPrimaryButtonHtml = '';
    if (taskStatus.actionType === 'push') {
      mediaPrimaryButtonHtml = '\n            <button class="img-media-action-btn push' + (hasHistoryRecord ? ' has-history' : '') + '" type="button" title="首页" onclick="event.stopPropagation(); pushImgCopyItemToHome(' + index + ')">首页</button>';
    } else if (taskStatus.actionType === 'process') {
      mediaPrimaryButtonHtml = '\n            <button class="img-media-action-btn ' + (taskStatus.key === 'todo_analyze' ? 'analyze' : 'process') + '" type="button" title="' + window.escapeHtml(taskStatus.actionLabel) + '" onclick="event.stopPropagation(); openAiModal(' + index + ')">' + window.escapeHtml(taskStatus.actionLabel) + '</button>';
    }
    return '\n    <div class="img-card' + (featured ? ' featured-card' : '') + historyStateClass + '" data-index="' + index + '" data-history-key="' + historyKeyAttr + '" data-history-url-key="' + historyUrlKeyAttr + '" oncontextmenu="showContextMenu(event, ' + index + ')">\n        ' + badgeHtml + '\n        ' + historyBadgeHtml + '\n        <div class="img-card-shell">\n        <div class="img-card-media">\n            ' + featuredBadgeHtml + '\n            ' + pushedBadgeHtml + '\n            <div class="img-select-check"></div>\n            <div class="img-top-actions">\n                ' + topActionsHtml + '\n                <button class="img-top-btn img-menu-btn" type="button" title="更多操作" onclick="event.stopPropagation(); showContextMenuAt(event, ' + index + ')">⋯</button>\n            </div>\n            <img src="' + escapedPreviewUrl + '" data-original-src="' + escapedOriginalUrl + '" loading="lazy" decoding="async" fetchpriority="' + fetchPriority + '" alt="' + window.escapeHtml(item.card_username || item.card_text || 'ImgCopy 图片') + '" onerror="handleImgCopyImageError(this)" onclick="event.stopPropagation(); openImgCopyImagePreviewByItemIndex(' + index + ')" style="' + mediaStyle + '" title="点击查看大图">\n            ' + mergedOverlayHtml + '\n            ' + progressHtml + '\n            ' + sizeBadgeHtml + '\n            ' + mediaPrimaryButtonHtml + '\n            ' + (shouldUseManageOverlayTime ? '<span class="manage-time-badge">' + window.escapeHtml(timeHtml) + '</span>' : '') + '\n        </div>\n        ' + ((!shouldUseManageOverlayTime && (timeHtml || cardInfoHtml)) ? '\n        <div class="img-card-meta">\n            ' + (timeHtml ? '<span class="img-card-time">' + window.escapeHtml(timeHtml) + '</span>' : '') + '\n            ' + cardInfoHtml + '\n        </div>' : '') + '\n        </div>\n    </div>\n    ';
  };

  window.getGalleryRenderEntries = function getGalleryRenderEntries() {
    var keySet = window.getHistoryMatchKeySet();
    var statsMap = window.getHistoryStatsMap();
    var entries = items.map(function mapItem(item, index) {
      return { item: item, index: index };
    });
    var q = (galleryFilters.search || '').trim().toLowerCase();
    if (q) {
      entries = entries.filter(function matchesSearch(entry) {
        var item = entry.item;
        var hay = [item.card_text, item.card_text_2, item.card_text_3, item.card_username, item.card_link, item.ai_model, item.ai_size]
          .map(function toStr(value) { return String(value || '').toLowerCase(); })
          .join(' ');
        return hay.includes(q);
      });
    }

    if (galleryFilters.category === 'history') {
      entries = entries.filter(function hasHistory(entry) {
        var item = entry.item;
        var sourceKey = item.id ? 'item:' + item.id : 'url:' + item.url;
        return keySet.has('key:' + sourceKey) || keySet.has('url:' + window.normalizeHistoryImageUrl(item.url));
      });
    } else if (galleryFilters.category === 'pushed') {
      entries = entries.filter(function isPushed(entry) {
        return isItemPushedHome(entry.item);
      });
    } else if (galleryFilters.category === 'todo_analyze' || galleryFilters.category === 'processing' || galleryFilters.category === 'todo_draw' || galleryFilters.category === 'ready_push') {
      entries = entries.filter(function matchesTask(entry) {
        return window.getImgCopyTaskStatus(entry.item, window.getImgCopyHistoryStatus(entry.item, statsMap)).key === galleryFilters.category;
      });
    }

    var includeFilters = Array.isArray(galleryFilters.include) ? galleryFilters.include : [];
    var excludeFilters = Array.isArray(galleryFilters.exclude) ? galleryFilters.exclude : [];
    if (includeFilters.length || excludeFilters.length) {
      var mergedSet = window.getImgCopyMergedSourceSet(items);
      function entryHasFilter(entry, filterKey) {
        if (filterKey === 'merged') return window.isImgCopyItemMergedSource(entry.item, mergedSet);
        if (filterKey === 'history') {
          var sourceKey = entry.item.id ? 'item:' + entry.item.id : 'url:' + entry.item.url;
          return keySet.has('key:' + sourceKey) || keySet.has('url:' + window.normalizeHistoryImageUrl(entry.item.url));
        }
        if (filterKey === 'pushed') return isItemPushedHome(entry.item);
        return window.getImgCopyTaskStatus(entry.item, window.getImgCopyHistoryStatus(entry.item, statsMap)).key === filterKey;
      }
      entries = entries.filter(function matchesMultiFilters(entry) {
        var includeOk = !includeFilters.length || includeFilters.some(function hasInclude(key) { return entryHasFilter(entry, key); });
        var excludeOk = !excludeFilters.some(function hasExclude(key) { return entryHasFilter(entry, key); });
        return includeOk && excludeOk;
      });
    }

    entries.sort(function sortEntries(a, b) {
      return galleryFilters.sort === 'oldest'
        ? ((a.item.date || 0) - (b.item.date || 0))
        : ((b.item.date || 0) - (a.item.date || 0));
    });

    return entries;
  };

  window.groupManageViewEntries = function groupManageViewEntries(entries, statsMap) {
    var order = ['ready_push', 'todo_draw', 'processing', 'todo_analyze', 'pushed'];
    var grouped = order.map(function createGroup(key) {
      return {
        key: key,
        meta: window.getImgCopyTaskMeta(key),
        entries: []
      };
    });
    var lookup = grouped.reduce(function reduceMap(map, group) {
      map[group.key] = group;
      return map;
    }, {});
    (entries || []).forEach(function eachEntry(entry) {
      var taskKey = window.getImgCopyTaskStatus(entry.item, window.getImgCopyHistoryStatus(entry.item, statsMap)).key;
      var group = lookup[taskKey];
      if (group) group.entries.push(entry);
    });
    return grouped.filter(function hasEntries(group) {
      return group.entries.length > 0;
    });
  };

  window.renderManageViewSections = function renderManageViewSections(entries, token, historyMatchKeys, historyStatsMap) {
    var groups = window.groupManageViewEntries(entries, historyStatsMap);
    if (!groups.length) return '';
    return groups.map(function mapGroup(group) {
      var cardsHtml = group.entries.map(function mapEntry(entry) {
        return window.buildImgCopyCardHtml(entry.item, entry.index, token, historyMatchKeys, { historyStatsMap: historyStatsMap });
      }).join('');
      return '\n        <section class="manage-task-section" data-task-group="' + window.escapeHtml(group.key) + '">\n            <div class="manage-task-header">\n                <div class="manage-task-copy">\n                    <div class="manage-task-title-row">\n                        <span class="manage-task-kicker">' + window.escapeHtml(group.meta.label) + '</span>\n                        <span class="manage-task-count">' + group.entries.length + ' 张</span>\n                    </div>\n                    <div class="manage-task-desc">' + window.escapeHtml(group.meta.desc) + '</div>\n                </div>\n                <div class="manage-task-actions">\n                    <button class="manage-task-action primary" type="button" onclick="runManageTaskPrimaryAction(\'' + window.escapeHtml(group.key) + '\')">' + window.escapeHtml(group.meta.primaryActionLabel || group.meta.actionLabel) + '</button>\n                    <button class="manage-task-action secondary" type="button" onclick="selectManageTaskGroup(\'' + window.escapeHtml(group.key) + '\')">全选本组</button>\n                    <button class="manage-task-action" type="button" onclick="setGalleryFilterCategory(\'' + window.escapeHtml(group.key) + '\')">' + window.escapeHtml(group.meta.actionLabel) + '</button>\n                </div>\n            </div>\n            <div class="manage-task-grid">\n                ' + cardsHtml + '\n            </div>\n        </section>\n      ';
    }).join('');
  };

  window.isGalleryFilterActive = function isGalleryFilterActive() {
    return !!galleryFilters.search.trim() || galleryFilters.category !== 'all' || galleryFilters.sort !== 'newest';
  };

  window.updateGalleryFilterCount = function updateGalleryFilterCount(visibleCount) {
    var el = document.getElementById('galleryFilterCount');
    if (!el) return;
    el.textContent = window.isGalleryFilterActive() ? ('匹配 ' + visibleCount + ' / ' + items.length + ' 张') : '';
  };

  window.renderGallerySkeletonHtml = function renderGallerySkeletonHtml() {
    var container = document.getElementById('gridContainer');
    var containerWidth = (container && container.clientWidth) || window.innerWidth || 1440;
    var columnCount = window.getImgCopyMasonryColumnCount(containerWidth);
    var heights = [180, 240, 200, 300, 160, 260, 220, 280];
    var cols = [];
    for (var c = 0; c < columnCount; c += 1) {
      var cards = '';
      for (var r = 0; r < 3; r += 1) {
        var h = heights[(c * 3 + r) % heights.length];
        cards += '<div class="skeleton-card" style="height:' + h + 'px;"></div>';
      }
      cols.push('<div class="gallery-skeleton-col">' + cards + '</div>');
    }
    return '<div class="gallery-skeleton">' + cols.join('') + '</div>';
  };

  window.renderImages = function renderImages() {
    var container = document.getElementById('gridContainer');
    window.setTimeout(function syncBackToTopAfterRender() {
      if (typeof window.syncImgCopyBackToTopButton === 'function') window.syncImgCopyBackToTopButton();
    }, 0);
    var token = localStorage.getItem('auth_token') || '';
    var historyMatchKeys = window.getHistoryMatchKeySet();
    var historyStatsMap = window.getHistoryStatsMap();
    var isManageView = currentGalleryView === 'manage';
    var isDrawRecordView = currentGalleryView === 'draw_records';
    var toolbar = document.getElementById('galleryToolbar');
    var pagination = document.getElementById('pagination');
    var sentinel = document.getElementById('galleryLoadSentinel');
    if (toolbar) toolbar.style.display = isDrawRecordView ? 'none' : '';
    if (pagination && isDrawRecordView) pagination.style.display = 'none';
    if (sentinel && isDrawRecordView) sentinel.style.display = 'none';
    container.classList.toggle('manage-view', isManageView);
    container.classList.toggle('draw-record-view', isDrawRecordView);
    container.classList.toggle('masonry-layout', !isManageView && !isDrawRecordView);
    container.classList.toggle('selection-mode', selectionMode && !isDrawRecordView);

    if (isDrawRecordView) {
      if (selectionMode) {
        selectionMode = false;
        selectedItemIds.clear();
        window.updateBulkBar();
      }
      container.innerHTML = typeof window.buildDrawRecordGalleryHtml === 'function'
        ? window.buildDrawRecordGalleryHtml()
        : '<div class="draw-record-empty"><strong>生图记录加载中</strong><span>历史模块准备好后会显示生成结果。</span></div>';
      currentMasonryColumnCount = 0;
      window.updateHeroStats();
      return;
    }

    if (!items.length && !galleryHasLoadedOnce) {
      container.classList.remove('manage-view');
      container.classList.add('masonry-layout');
      container.innerHTML = window.renderGallerySkeletonHtml();
      currentMasonryColumnCount = 0;
      return;
    }

    if (!items.length) {
      container.innerHTML = '\n            <div class="gallery-empty">\n                <strong>' + (currentGalleryScope === 'public' ? '公共图库里还没有图片' : '这里还没有图片') + '</strong>\n                <span>' + (currentGalleryScope === 'public'
          ? '切到“我的”后可以上传图片，再通过右键菜单发布到公共图库。'
          : '先上传一张图片开始工作流。你可以拖拽图片到页面，也可以直接使用顶部按钮上传，随后从卡片入口进入 AI 解析与生图。') + '</span>\n                <button class="upload-btn" type="button" onclick="document.getElementById(\'fileInput\').click()">上传第一张图片</button>\n            </div>\n        ';
      currentMasonryColumnCount = 0;
      window.updateGalleryFilterCount(0);
      window.updateHeroStats();
      return;
    }

    var entries = window.getGalleryRenderEntries();
    window.updateGalleryFilterCount(entries.length);
    if (!entries.length) {
      container.innerHTML = '\n            <div class="gallery-empty">\n                <strong>没有匹配的图片</strong>\n                <span>当前的搜索或筛选条件下没有结果，试着调整关键词或筛选项。</span>\n                <button class="btn-secondary" type="button" onclick="resetGalleryFilters()">清除筛选条件</button>\n            </div>\n        ';
      currentMasonryColumnCount = 0;
      window.updateHeroStats();
      return;
    }

    if (isManageView) {
      container.innerHTML = window.renderManageViewSections(entries, token, historyMatchKeys, historyStatsMap);
      currentMasonryColumnCount = 0;
      window.restoreSelectionClasses();
      window.updateHeroStats();
      return;
    }

    var containerWidth = container.clientWidth || (container.parentElement && container.parentElement.clientWidth) || window.innerWidth || 1440;
    var columnCount = window.getImgCopyMasonryColumnCount(containerWidth);
    currentMasonryColumnCount = columnCount;
    var featuredCount = Math.min(columnCount, entries.length);
    var columns = Array.from({ length: columnCount }, function createCol() { return []; });
    var columnHeights = new Array(columnCount).fill(0);
    entries.forEach(function eachEntry(entry, pos) {
      var featured = pos < featuredCount;
      var cardHtml = window.buildImgCopyCardHtml(entry.item, entry.index, token, historyMatchKeys, { featured: featured, historyStatsMap: historyStatsMap });
      var target = 0;
      for (var c = 1; c < columnCount; c += 1) {
        if (columnHeights[c] < columnHeights[target]) target = c;
      }
      columns[target].push(cardHtml);
      columnHeights[target] += window.estimateImgCopyCardHeightUnits(entry.item, featured);
    });
    container.innerHTML = columns.map(function mapColumn(columnCards) {
      return '\n        <div class="masonry-col">\n            ' + columnCards.join('') + '\n        </div>\n    ';
    }).join('');
    window.restoreSelectionClasses();
    window.updateHeroStats();
  };

  window.refreshHistoryBadges = function refreshHistoryBadges() {
    var keySet = window.getHistoryMatchKeySet();
    var statsMap = window.getHistoryStatsMap();
    document.querySelectorAll('#gridContainer .img-card').forEach(function eachCard(card) {
      var badge = card.querySelector('.history-record-badge');
      if (!badge) return;
      var k1 = card.dataset.historyKey;
      var k2 = card.dataset.historyUrlKey;
      var has = (k1 && keySet.has(k1)) || (k2 && keySet.has(k2));
      var s1 = k1 ? statsMap.get(k1) : null;
      var s2 = k2 ? statsMap.get(k2) : null;
      var hasImage = !!((s1 && s1.hasImage) || (s2 && s2.hasImage));
      var hasText = !!((s1 && s1.hasText) || (s2 && s2.hasText));
      badge.style.display = has ? '' : 'none';
      card.classList.toggle('has-image-history', hasImage);
      card.classList.toggle('has-text-history', !hasImage && (hasText || has));
    });
    if (galleryFilters.category !== 'all' || galleryFilters.include.length || galleryFilters.exclude.length) window.renderImages();
  };

  window.handleGallerySearchInput = function handleGallerySearchInput(value) {
    galleryFilters.search = value || '';
    var clearBtn = document.getElementById('gallerySearchClear');
    if (clearBtn) clearBtn.style.display = galleryFilters.search ? 'block' : 'none';
    if (window.gallerySearchDebounce) clearTimeout(window.gallerySearchDebounce);
    window.gallerySearchDebounce = setTimeout(function rerenderSearch() {
      window.renderImages();
    }, 180);
  };

  window.clearGallerySearch = function clearGallerySearch() {
    galleryFilters.search = '';
    var input = document.getElementById('gallerySearchInput');
    if (input) input.value = '';
    var clearBtn = document.getElementById('gallerySearchClear');
    if (clearBtn) clearBtn.style.display = 'none';
    window.renderImages();
  };

  window.setGalleryFilterCategory = function setGalleryFilterCategory(value) {
    var next = value || 'all';
    galleryFilters.category = next === 'not_merged' ? 'all' : next;
    galleryFilters.include = [];
    galleryFilters.exclude = next === 'not_merged' ? ['merged'] : [];
    var filterSel = document.getElementById('galleryFilterSelect');
    if (filterSel) filterSel.value = galleryFilters.category;
    window.syncGalleryMultiFilterUi();
    window.syncHeroTaskboard();
    window.renderImages();
  };

  window.toggleGalleryFilterMenu = function toggleGalleryFilterMenu() {
    var wrap = document.getElementById('galleryFilterMulti');
    if (wrap) wrap.classList.toggle('open');
  };

  window.syncGalleryMultiFilterUi = function syncGalleryMultiFilterUi() {
    document.querySelectorAll('[data-gallery-include]').forEach(function syncInclude(input) {
      input.checked = galleryFilters.include.includes(input.dataset.galleryInclude);
    });
    document.querySelectorAll('[data-gallery-exclude]').forEach(function syncExclude(input) {
      input.checked = galleryFilters.exclude.includes(input.dataset.galleryExclude);
    });
    var trigger = document.getElementById('galleryFilterTrigger');
    if (trigger) {
      var labels = [];
      if (galleryFilters.category && galleryFilters.category !== 'all') labels.push(window.getImgCopyTaskLabel(galleryFilters.category));
      galleryFilters.include.forEach(function addInclude(key) { labels.push(window.getImgCopyTaskLabel(key)); });
      galleryFilters.exclude.forEach(function addExclude(key) { labels.push('≠' + window.getImgCopyTaskLabel(key).replace(/^≠/, '')); });
      trigger.textContent = labels.length ? labels.join(' / ') : '全部图片';
    }
  };

  window.handleGalleryMultiFilterChange = function handleGalleryMultiFilterChange() {
    galleryFilters.category = 'all';
    galleryFilters.include = Array.from(document.querySelectorAll('[data-gallery-include]:checked')).map(function mapInput(input) {
      return input.dataset.galleryInclude;
    });
    galleryFilters.exclude = Array.from(document.querySelectorAll('[data-gallery-exclude]:checked')).map(function mapInput(input) {
      return input.dataset.galleryExclude;
    });
    var filterSel = document.getElementById('galleryFilterSelect');
    if (filterSel) filterSel.value = 'all';
    window.syncGalleryMultiFilterUi();
    window.syncHeroTaskboard();
    window.renderImages();
  };

  window.resetGalleryMultiFilters = function resetGalleryMultiFilters() {
    galleryFilters.category = 'all';
    galleryFilters.include = [];
    galleryFilters.exclude = [];
    window.syncGalleryMultiFilterUi();
    window.syncHeroTaskboard();
    window.renderImages();
  };

  window.setGallerySort = function setGallerySort(value) {
    galleryFilters.sort = value || 'newest';
    window.renderImages();
  };

  window.resetGalleryFilters = function resetGalleryFilters() {
    galleryFilters.search = '';
    galleryFilters.category = 'all';
    galleryFilters.include = [];
    galleryFilters.exclude = [];
    galleryFilters.sort = 'newest';
    var input = document.getElementById('gallerySearchInput');
    if (input) input.value = '';
    var clearBtn = document.getElementById('gallerySearchClear');
    if (clearBtn) clearBtn.style.display = 'none';
    var filterSel = document.getElementById('galleryFilterSelect');
    if (filterSel) filterSel.value = 'all';
    var sortSel = document.getElementById('gallerySortSelect');
    if (sortSel) sortSel.value = 'newest';
    window.syncGalleryMultiFilterUi();
    window.syncHeroTaskboard();
    window.renderImages();
  };

  window.toggleSelectionMode = function toggleSelectionMode(forceState) {
    selectionMode = typeof forceState === 'boolean' ? forceState : !selectionMode;
    var btn = document.getElementById('selectionToggleBtn');
    if (btn) {
      btn.classList.toggle('active', selectionMode);
      btn.textContent = selectionMode ? '退出批量' : '批量管理';
    }
    if (!selectionMode) {
      selectedItemIds.clear();
      window.stopImgCopyTaskFlow(true);
    }
    window.renderImages();
    window.updateBulkBar();
  };

  window.restoreSelectionClasses = function restoreSelectionClasses() {
    if (!selectionMode) return;
    document.querySelectorAll('#gridContainer .img-card').forEach(function eachCard(card) {
      var idx = parseInt(card.dataset.index, 10);
      var item = items[idx];
      if (item && item.id != null && selectedItemIds.has(item.id)) {
        card.classList.add('selected');
      }
    });
  };

  window.toggleItemSelection = function toggleItemSelection(index, card) {
    var item = items[index];
    if (!item) return;
    if (item.id == null) {
      window.showToast('该图片缺少 ID，暂不支持批量操作', 'warning');
      return;
    }
    if (selectedItemIds.has(item.id)) {
      selectedItemIds.delete(item.id);
      card.classList.remove('selected');
    } else {
      selectedItemIds.add(item.id);
      card.classList.add('selected');
    }
    window.updateBulkBar();
  };

  window.selectAllVisible = function selectAllVisible() {
    window.getGalleryRenderEntries().forEach(function eachEntry(entry) {
      if (entry.item && entry.item.id != null) selectedItemIds.add(entry.item.id);
    });
    window.restoreSelectionClasses();
    window.updateBulkBar();
  };

  window.clearSelection = function clearSelection() {
    selectedItemIds.clear();
    document.querySelectorAll('#gridContainer .img-card.selected').forEach(function eachCard(card) {
      card.classList.remove('selected');
    });
    window.stopImgCopyTaskFlow(true);
    window.updateBulkBar();
  };

  window.loadImgCopyMergeBitmap = async function loadImgCopyMergeBitmap(url) {
    var res = await fetch(window.appendTokenIfNeeded(url));
    if (!res.ok) throw new Error('图片读取失败: HTTP ' + res.status);
    var blob = await res.blob();
    if (typeof createImageBitmap === 'function') return await createImageBitmap(blob);
    return await new Promise(function resolveImage(resolve, reject) {
      var img = new Image();
      img.onload = function onLoad() { resolve(img); };
      img.onerror = reject;
      img.src = URL.createObjectURL(blob);
    });
  };

  window.buildImgCopyMergedCoverDataUrl = async function buildImgCopyMergedCoverDataUrl(sourceItems) {
    var urls = sourceItems.map(function toUrl(item) { return item && item.url; }).filter(Boolean);
    if (urls.length < 2) throw new Error('请至少选择 2 张图片进行合并');
    var columns = urls.length <= 2 ? urls.length : (urls.length <= 4 ? 2 : 3);
    var rows = Math.ceil(urls.length / columns);
    var cell = 420;
    var gap = 10;
    var width = columns * cell + (columns + 1) * gap;
    var height = rows * cell + (rows + 1) * gap;
    var canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, width, height);
    var bitmaps = await Promise.all(urls.map(window.loadImgCopyMergeBitmap));
    bitmaps.forEach(function drawBitmap(bitmap, index) {
      var col = index % columns;
      var row = Math.floor(index / columns);
      var x = gap + col * (cell + gap);
      var y = gap + row * (cell + gap);
      var sourceWidth = bitmap.width || bitmap.naturalWidth;
      var sourceHeight = bitmap.height || bitmap.naturalHeight;
      var scale = Math.max(cell / sourceWidth, cell / sourceHeight);
      var drawWidth = sourceWidth * scale;
      var drawHeight = sourceHeight * scale;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, cell, cell);
      ctx.clip();
      ctx.drawImage(bitmap, x + (cell - drawWidth) / 2, y + (cell - drawHeight) / 2, drawWidth, drawHeight);
      ctx.restore();
      if (typeof bitmap.close === 'function') bitmap.close();
    });
    return canvas.toDataURL('image/png', 0.92);
  };

  window.uploadImgCopyMergedCover = async function uploadImgCopyMergedCover(dataUrl, count) {
    var res = await fetch('/api/upload-images', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'ImgCopy合并组' + count + '张',
        folder: 'ImgCopy',
        files: [{ name: 'imgcopy-merged-' + Date.now() + '.png', dataUrl: dataUrl }]
      })
    });
    var data = await res.json().catch(function onJsonError() { return {}; });
    if (!res.ok || !(data && data.success) || !Array.isArray(data.paths) || !data.paths[0]) {
      throw new Error((data && (data.error || data.message)) || '合并封面上传失败');
    }
    return data.paths[0];
  };

  window.mergeSelectedImgCopyItems = async function mergeSelectedImgCopyItems() {
    var selected = window.getSelectedItems();
    if (selected.length < 2) {
      window.showToast('请至少选择 2 张图片再合并', 'warning');
      return;
    }
    var token = localStorage.getItem('auth_token') || '';
    if (!token) {
      window.showToast('请先登录后再合并图片', 'warning');
      return;
    }
    try {
      window.showToast('正在生成合并宫格...', 'info');
      var coverDataUrl = await window.buildImgCopyMergedCoverDataUrl(selected);
      var coverUrl = await window.uploadImgCopyMergedCover(coverDataUrl, selected.length);
      var groupUrls = selected.map(function toUrl(item) { return item.url; }).filter(Boolean);
      var title = '合并组 ' + selected.length + ' 张';
      var res = await fetch('/api/imgcopy/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({
          url: coverUrl,
          card_username: title,
          card_text: title,
          card_text_2: groupUrls.join('\n'),
          group_urls: groupUrls,
          ai_model: 'Copy',
          ai_size: 'group',
          scope: window.getCreateGalleryItemScope()
        })
      });
      var data = await res.json().catch(function onJsonError() { return {}; });
      if (!res.ok || !(data && data.success)) {
        throw new Error((data && (data.message || data.error)) || ('HTTP ' + res.status));
      }
      selectedItemIds.clear();
      selectionMode = false;
      window.clearImgCopyPageCache();
      currentPage = 1;
      await window.loadImgCopyItems({ force: true });
      window.updateBulkBar();
      window.showToast('已生成 ' + selected.length + ' 宫格合并卡片', 'success');
    } catch (e) {
      console.error('Merge ImgCopy items failed', e);
      window.showToast('合并失败：' + ((e && e.message) || '图片处理失败'), 'error');
    }
  };

  window.selectManageTaskGroup = function selectManageTaskGroup(taskKey) {
    var statsMap = window.getHistoryStatsMap();
    var matches = window.getGalleryRenderEntries().filter(function filterEntry(entry) {
      return window.getImgCopyTaskStatus(entry.item, window.getImgCopyHistoryStatus(entry.item, statsMap)).key === taskKey;
    });
    if (!matches.length) {
      window.showToast('当前分组没有可选图片', 'warning');
      return;
    }
    if (!selectionMode) {
      selectionMode = true;
      var btn = document.getElementById('selectionToggleBtn');
      if (btn) {
        btn.classList.add('active');
        btn.textContent = '退出批量';
      }
    }
    selectedItemIds.clear();
    matches.forEach(function eachEntry(entry) {
      if (entry.item && entry.item.id != null) selectedItemIds.add(entry.item.id);
    });
    window.renderImages();
    window.updateBulkBar();
    window.showToast('已选中“' + window.getImgCopyTaskLabel(taskKey) + '”分组，共 ' + selectedItemIds.size + ' 张', 'success');
  };

  window.clearImgCopyTaskFlow = function clearImgCopyTaskFlow() {
    imgCopyTaskFlow.active = false;
    imgCopyTaskFlow.taskKey = '';
    imgCopyTaskFlow.queueIds = [];
    imgCopyTaskFlow.currentItemId = null;
  };

  window.getImgCopyTaskFlowProgress = function getImgCopyTaskFlowProgress() {
    if (!imgCopyTaskFlow.active || !imgCopyTaskFlow.queueIds.length) {
      return {
        active: false,
        current: 0,
        total: 0,
        remaining: 0,
        label: ''
      };
    }
    var currentIndex = imgCopyTaskFlow.queueIds.indexOf(imgCopyTaskFlow.currentItemId);
    var safeIndex = currentIndex >= 0 ? currentIndex : 0;
    var total = imgCopyTaskFlow.queueIds.length;
    var current = Math.min(total, safeIndex + 1);
    return {
      active: true,
      current: current,
      total: total,
      remaining: Math.max(0, total - current),
      label: window.getImgCopyTaskLabel(imgCopyTaskFlow.taskKey)
    };
  };

  window.stopImgCopyTaskFlow = function stopImgCopyTaskFlow(silent) {
    var wasActive = !!imgCopyTaskFlow.active;
    window.clearImgCopyTaskFlow();
    window.updateBulkBar();
    if (!silent && wasActive) {
      window.showToast('已停止连续处理', 'info');
    }
  };

  window.startImgCopyTaskFlow = function startImgCopyTaskFlow(taskKey) {
    var normalizedTask = String(taskKey || '');
    var statsMap = window.getHistoryStatsMap();
    var queueIds = window.getGalleryRenderEntries()
      .filter(function filterEntry(entry) {
        return window.getImgCopyTaskStatus(entry.item, window.getImgCopyHistoryStatus(entry.item, statsMap)).key === normalizedTask;
      })
      .map(function mapEntry(entry) {
        return entry.item && entry.item.id != null ? entry.item.id : null;
      })
      .filter(function hasId(id) { return id != null; });
    imgCopyTaskFlow.active = queueIds.length > 0;
    imgCopyTaskFlow.taskKey = normalizedTask;
    imgCopyTaskFlow.queueIds = queueIds;
    imgCopyTaskFlow.currentItemId = null;
    window.updateBulkBar();
    return queueIds;
  };

  window.launchImgCopyTaskFlowItem = async function launchImgCopyTaskFlowItem(taskKey, itemId) {
    var normalizedTask = String(taskKey || '');
    var targetId = itemId == null ? null : itemId;
    if (targetId == null) return false;
    var index = items.findIndex(function findIndex(item) {
      return item && item.id === targetId;
    });
    if (index === -1) return false;
    imgCopyTaskFlow.currentItemId = targetId;
    window.updateBulkBar();
    if (normalizedTask === 'ready_push') {
      await window.pushImgCopyItemToHome(index);
      return true;
    }
    if (normalizedTask === 'todo_draw') {
      window.openAiModal(index);
      return true;
    }
    if (normalizedTask === 'processing') {
      window.openAiModal(index);
      return true;
    }
    if (normalizedTask === 'todo_analyze') {
      window.openAiModal(index);
      return true;
    }
    return false;
  };

  window.handleImgCopyTaskFlowContinue = async function handleImgCopyTaskFlowContinue(reason) {
    if (!imgCopyTaskFlow.active || !imgCopyTaskFlow.queueIds.length) return false;
    var taskKey = imgCopyTaskFlow.taskKey;
    if (taskKey === 'ready_push' && reason !== 'home_push_saved') return false;
    if (taskKey !== 'ready_push' && reason !== 'ai_closed') return false;
    var currentIndex = imgCopyTaskFlow.queueIds.indexOf(imgCopyTaskFlow.currentItemId);
    for (var i = currentIndex + 1; i < imgCopyTaskFlow.queueIds.length; i += 1) {
      var nextId = imgCopyTaskFlow.queueIds[i];
      var launched = await window.launchImgCopyTaskFlowItem(taskKey, nextId);
      if (launched) {
        window.showToast('继续处理下一张：' + window.getImgCopyTaskLabel(taskKey), 'info');
        return true;
      }
    }
    window.clearImgCopyTaskFlow();
    window.updateBulkBar();
    window.showToast('该分组已连续处理完成', 'success');
    return false;
  };

  window.runManageTaskPrimaryAction = async function runManageTaskPrimaryAction(taskKey) {
    var normalizedTask = String(taskKey || '');
    window.selectManageTaskGroup(normalizedTask);
    if (!selectedItemIds.size) return;
    if (normalizedTask === 'pushed') {
      window.clearImgCopyTaskFlow();
      window.setGalleryFilterCategory('pushed');
      window.showToast('已聚焦到已推首页队列，可继续回看已发布内容', 'info');
      return;
    }
    var queueIds = window.startImgCopyTaskFlow(normalizedTask);
    if (!queueIds.length) {
      window.showToast('当前分组暂无可连续处理的图片', 'warning');
      return;
    }
    if (queueIds.length > 1) {
      window.showToast('已启动连续处理，共 ' + queueIds.length + ' 张', 'info');
    }
    await window.launchImgCopyTaskFlowItem(normalizedTask, queueIds[0]);
  };

  window.getSelectedItems = function getSelectedItems() {
    return items.filter(function filterSelected(it) {
      return it && it.id != null && selectedItemIds.has(it.id);
    });
  };

  window.getSelectedTaskCounts = function getSelectedTaskCounts(selectedItems) {
    var statsMap = window.getHistoryStatsMap();
    return (selectedItems || []).reduce(function reduceCounts(counts, item) {
      var key = window.getImgCopyTaskStatus(item, window.getImgCopyHistoryStatus(item, statsMap)).key;
      counts[key] = (counts[key] || 0) + 1;
      return counts;
    }, {
      todo_analyze: 0,
      processing: 0,
      todo_draw: 0,
      ready_push: 0,
      pushed: 0
    });
  };

  window.getBulkRecommendation = function getBulkRecommendation(selectedItems) {
    var selected = selectedItems || window.getSelectedItems();
    var counts = window.getSelectedTaskCounts(selected);
    var focusTask = galleryFilters.category !== 'all' ? galleryFilters.category : window.getImgCopyPriorityRecommendation().key;
    if (!selected.length) {
      return {
        hint: '先勾选要处理的图片，再执行批量操作。',
        primaryLabel: '开始处理',
        primaryAction: 'none',
        secondaryLabel: focusTask === 'all' ? '全选当前' : ('全选' + window.getImgCopyTaskLabel(focusTask)),
        secondaryAction: focusTask === 'all' ? 'select_visible' : 'select_focus'
      };
    }
    if ((counts.ready_push || 0) > 0) {
      return {
        hint: '已选 ' + selected.length + ' 张，其中 ' + counts.ready_push + ' 张可推首页，建议先完成发布。',
        primaryLabel: counts.ready_push > 1 ? '批量推首页' : '推到首页',
        primaryAction: 'push_ready',
        secondaryLabel: '只选可推首页',
        secondaryAction: 'keep_ready'
      };
    }
    if ((counts.todo_draw || 0) > 0) {
      return {
        hint: '已选 ' + selected.length + ' 张，其中 ' + counts.todo_draw + ' 张待生图，建议先继续处理这组卡片。',
        primaryLabel: '继续处理',
        primaryAction: 'process_draw',
        secondaryLabel: '只选待生图',
        secondaryAction: 'keep_draw'
      };
    }
    if ((counts.processing || 0) > 0) {
      return {
        hint: '已选 ' + selected.length + ' 张，其中 ' + counts.processing + ' 张处理中，继续推进最容易形成闭环。',
        primaryLabel: '继续处理',
        primaryAction: 'process_processing',
        secondaryLabel: '只选处理中',
        secondaryAction: 'keep_processing'
      };
    }
    if ((counts.todo_analyze || 0) > 0) {
      return {
        hint: '已选 ' + selected.length + ' 张待解析图片，建议先从第一张开始进入 AI 解析。',
        primaryLabel: '开始解析',
        primaryAction: 'process_analyze',
        secondaryLabel: '只选待解析',
        secondaryAction: 'keep_analyze'
      };
    }
    return {
      hint: '当前选中的图片已处于完成状态，可以调整公开范围或删除。',
      primaryLabel: '查看已推送',
      primaryAction: 'filter_pushed',
      secondaryLabel: '清空选择',
      secondaryAction: 'clear'
    };
  };

  window.filterSelectionByTask = function filterSelectionByTask(taskKey) {
    var statsMap = window.getHistoryStatsMap();
    var keptIds = new Set();
    items.forEach(function eachItem(item) {
      if (!item || item.id == null || !selectedItemIds.has(item.id)) return;
      if (window.getImgCopyTaskStatus(item, window.getImgCopyHistoryStatus(item, statsMap)).key === taskKey) {
        keptIds.add(item.id);
      }
    });
    selectedItemIds.clear();
    keptIds.forEach(function eachId(id) { selectedItemIds.add(id); });
    window.renderImages();
    window.updateBulkBar();
  };

  window.selectFocusedTaskItems = function selectFocusedTaskItems() {
    var focusTask = galleryFilters.category !== 'all' ? galleryFilters.category : window.getImgCopyPriorityRecommendation().key;
    if (!focusTask || focusTask === 'all') {
      window.selectAllVisible();
      return;
    }
    var statsMap = window.getHistoryStatsMap();
    window.getGalleryRenderEntries().forEach(function eachEntry(entry) {
      if (!entry.item || entry.item.id == null) return;
      if (window.getImgCopyTaskStatus(entry.item, window.getImgCopyHistoryStatus(entry.item, statsMap)).key === focusTask) {
        selectedItemIds.add(entry.item.id);
      }
    });
    window.restoreSelectionClasses();
    window.updateBulkBar();
  };

  window.openFirstSelectedByTask = function openFirstSelectedByTask(taskKey) {
    var statsMap = window.getHistoryStatsMap();
    var target = window.getSelectedItems().find(function findTarget(item) {
      return window.getImgCopyTaskStatus(item, window.getImgCopyHistoryStatus(item, statsMap)).key === taskKey;
    });
    if (!target) {
      window.showToast('当前没有匹配该任务状态的已选图片', 'warning');
      return;
    }
    var index = items.findIndex(function findIndex(it) {
      return it && target && it.id === target.id;
    });
    if (index === -1) {
      window.showToast('未找到对应图片，试着刷新后重试', 'warning');
      return;
    }
    window.openAiModal(index);
    window.showToast('已打开 1 张图片，剩余选中项保留，便于继续处理', 'info');
  };

  window.pushSelectedItemsToHome = async function pushSelectedItemsToHome() {
    var selected = window.getSelectedItems();
    var targets = selected.filter(function canPushSelected(item) {
      return item && item.url && !window.isItemPushedHome(item);
    });
    var skipped = selected.length - targets.length;
    if (!targets.length) {
      window.showToast(selected.length ? '选中图片都已推送到首页' : '请先选择要推送的图片', 'info');
      return;
    }

    var ok = 0;
    var failed = 0;
    window.showToast('开始批量推送 ' + targets.length + ' 张到首页...', 'info');
    for (var i = 0; i < targets.length; i += 1) {
      var target = targets[i];
      var index = items.findIndex(function findIndex(it) {
        return it && target && it.id === target.id;
      });
      if (index === -1) {
        await window.persistHomePushLog({
          time: Date.now(),
          sourceItemId: target.id || '',
          sourceUrl: target.url || '',
          title: target.card_username || target.card_text || '',
          prompt: target.card_text || target.card_username || '',
          status: 'failed',
          reason: '批量过程中图片记录变化：选中的图片在当前列表中找不到，可能是分页刷新、删除或重新加载导致。',
          mode: 'bulk'
        });
        failed += 1;
        continue;
      }
      var pushed = await window.pushImgCopyItemToHome(index, {
        silent: true,
        deferRender: true,
        continueFlow: false,
        bulk: true
      });
      if (pushed) ok += 1;
      else failed += 1;
    }

    window.renderImages();
    window.updateBulkBar();
    var skippedText = skipped ? ('，已跳过 ' + skipped + ' 张已推送图片') : '';
    var failedText = failed ? ('，' + failed + ' 张失败') : '';
    window.showToast('批量推送完成：成功 ' + ok + ' 张' + skippedText + failedText, failed ? 'warning' : 'success');
  };

  window.runBulkPrimaryAction = async function runBulkPrimaryAction() {
    var recommendation = window.getBulkRecommendation();
    switch (recommendation.primaryAction) {
      case 'push_ready':
        await window.pushSelectedItemsToHome();
        return;
      case 'process_draw':
        window.openFirstSelectedByTask('todo_draw');
        return;
      case 'process_processing':
        window.openFirstSelectedByTask('processing');
        return;
      case 'process_analyze':
        window.openFirstSelectedByTask('todo_analyze');
        return;
      case 'filter_pushed':
        window.setGalleryFilterCategory('pushed');
        return;
      default:
        window.showToast('先选择图片，再开始批量处理', 'info');
    }
  };

  window.runBulkSecondaryAction = function runBulkSecondaryAction() {
    var recommendation = window.getBulkRecommendation();
    switch (recommendation.secondaryAction) {
      case 'select_focus':
        window.selectFocusedTaskItems();
        return;
      case 'keep_ready':
        window.filterSelectionByTask('ready_push');
        return;
      case 'keep_draw':
        window.filterSelectionByTask('todo_draw');
        return;
      case 'keep_processing':
        window.filterSelectionByTask('processing');
        return;
      case 'keep_analyze':
        window.filterSelectionByTask('todo_analyze');
        return;
      case 'clear':
        window.clearSelection();
        return;
      default:
        window.selectAllVisible();
    }
  };

  window.updateBulkBar = function updateBulkBar() {
    var bar = document.getElementById('bulkBar');
    var countEl = document.getElementById('bulkSelectedCount');
    var hintEl = document.getElementById('bulkBarHint');
    var flowStatusEl = document.getElementById('bulkBarFlowStatus');
    var primaryBtn = document.getElementById('bulkPrimaryActionBtn');
    var mergeBtn = document.getElementById('bulkMergeBtn');
    var secondaryBtn = document.getElementById('bulkSecondaryActionBtn');
    var stopFlowBtn = document.getElementById('bulkStopFlowBtn');
    var publishBtn = document.getElementById('bulkPublishBtn');
    var privateBtn = document.getElementById('bulkPrivateBtn');
    var deleteBtn = document.getElementById('bulkDeleteBtn');
    if (!bar) return;
    if (countEl) countEl.textContent = String(selectedItemIds.size);
    var selectedItems = window.getSelectedItems();
    var recommendation = window.getBulkRecommendation(selectedItems);
    var ownedCount = window.getSelectedOwnedItems().length;
    var flowProgress = window.getImgCopyTaskFlowProgress();
    if (hintEl) hintEl.textContent = recommendation.hint;
    if (flowStatusEl) {
      flowStatusEl.style.display = flowProgress.active ? 'inline-flex' : 'none';
      flowStatusEl.textContent = flowProgress.active
        ? ('连续处理: ' + flowProgress.label + ' ' + flowProgress.current + '/' + flowProgress.total + '，剩余 ' + flowProgress.remaining + ' 张')
        : '连续处理未启动';
    }
    if (primaryBtn) {
      primaryBtn.textContent = recommendation.primaryLabel;
      primaryBtn.disabled = !selectedItems.length;
    }
    if (mergeBtn) mergeBtn.disabled = selectedItems.length < 2;
    if (secondaryBtn) secondaryBtn.textContent = recommendation.secondaryLabel;
    if (stopFlowBtn) stopFlowBtn.style.display = flowProgress.active ? '' : 'none';
    if (publishBtn) publishBtn.disabled = !ownedCount;
    if (privateBtn) privateBtn.disabled = !ownedCount;
    if (deleteBtn) deleteBtn.disabled = !ownedCount;
    bar.classList.toggle('show', selectionMode);
    if (typeof window.syncImgCopyBackToTopButton === 'function') window.syncImgCopyBackToTopButton();
  };

  window.getSelectedOwnedItems = function getSelectedOwnedItems() {
    return items.filter(function filterOwned(it) {
      return it && it.id != null && selectedItemIds.has(it.id) && (it.isOwner || currentGalleryScope === 'my');
    });
  };

  window.bulkDeleteSelected = async function bulkDeleteSelected() {
    var targets = window.getSelectedOwnedItems();
    if (!targets.length) {
      window.showToast('请先选择自己的图片', 'warning');
      return;
    }
    if (!(await window.confirmAsync('批量删除', '确定删除选中的 ' + targets.length + ' 张图片吗？此操作不可恢复。', { confirmText: '删除' }))) return;

    var token = localStorage.getItem('auth_token') || '';
    var ok = 0;
    var failed = 0;
    for (var i = 0; i < targets.length; i += 1) {
      var item = targets[i];
      try {
        if (item.id) {
          var dbRes = await fetch('/api/imgcopy/items/' + item.id, {
            method: 'DELETE',
            headers: { 'Authorization': 'Bearer ' + token }
          });
          if (!dbRes.ok && dbRes.status !== 404) throw new Error('删除数据库记录失败');
        }
        var res = await fetch('/api/delete-image', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + token
          },
          body: JSON.stringify({ url: item.url })
        });
        if (!res.ok && res.status !== 404) throw new Error('删除服务器图片失败');
        ok += 1;
      } catch (e) {
        console.error('批量删除失败', e);
        failed += 1;
      }
    }
    selectedItemIds.clear();
    window.clearImgCopyPageCache();
    await window.loadImgCopyItems({ force: true });
    window.updateBulkBar();
    window.showToast('已删除 ' + ok + ' 张' + (failed ? ('，' + failed + ' 张失败') : ''), failed ? 'warning' : 'success');
  };

  window.bulkSetScope = async function bulkSetScope(nextScope) {
    var targets = window.getSelectedOwnedItems();
    if (!targets.length) {
      window.showToast('请先选择自己的图片', 'warning');
      return;
    }
    var pending = targets.filter(function needsUpdate(it) { return it.scope !== nextScope; });
    if (!pending.length) {
      window.showToast(nextScope === 'public' ? '选中的图片都已经是公开状态' : '选中的图片都不是公开状态', 'info');
      return;
    }

    var ok = 0;
    var failed = 0;
    for (var i = 0; i < pending.length; i += 1) {
      try {
        await window.updateImgCopyItemScope(pending[i], nextScope);
        ok += 1;
      } catch (e) {
        console.error('批量更新公开状态失败', e);
        failed += 1;
      }
    }
    selectedItemIds.clear();
    window.clearImgCopyPageCache();
    await window.loadImgCopyItems({ force: true });
    window.updateBulkBar();
    window.showToast((nextScope === 'public' ? '已发布' : '已取消公开') + ' ' + ok + ' 张' + (failed ? ('，' + failed + ' 张失败') : ''), failed ? 'warning' : 'success');
  };
  window.formatPushAnalysisTime = function formatPushAnalysisTime(value) {
    var time = Number(value) || 0;
    if (!time) return '-';
    var d = new Date(time);
    var pad = function pad(n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  };

  window.renderPushAnalysisRecords = function renderPushAnalysisRecords(records) {
    var listEl = document.getElementById('pushAnalysisList');
    var pageEl = document.getElementById('pushAnalysisPageInfo');
    var prevBtn = document.getElementById('pushAnalysisPrevBtn');
    var nextBtn = document.getElementById('pushAnalysisNextBtn');
    if (!listEl) return;
    var rows = Array.isArray(records) ? records : [];
    if (!rows.length) {
      listEl.innerHTML = '<div class="push-analysis-empty">暂无推送记录</div>';
    } else {
      listEl.innerHTML = rows.map(function mapRecord(record) {
        var ok = record.status === 'success';
        var thumbUrl = record.copiedUrl || record.sourceUrl || '';
        var title = record.title || record.prompt || record.sourceItemId || '未命名图片';
        var reason = ok ? '已保存为首页卡片' + (record.homeCardIndex ? (' #' + record.homeCardIndex) : '') : (record.reason || '失败原因未返回');
        return '\n          <article class="push-analysis-row">\n            <div class="push-analysis-thumb">' + (thumbUrl ? '<img src="' + window.escapeHtml(window.appendTokenIfNeeded(thumbUrl)) + '" alt="">' : '<span>无图</span>') + '</div>\n            <div class="push-analysis-main">\n              <div class="push-analysis-title-row">\n                <strong title="' + window.escapeHtml(title) + '">' + window.escapeHtml(title) + '</strong>\n                <span class="push-analysis-status ' + (ok ? 'success' : 'failed') + '">' + (ok ? '成功' : '失败') + '</span>\n              </div>\n              <div class="push-analysis-meta">\n                <span>' + window.escapeHtml(window.formatPushAnalysisTime(record.time)) + '</span>\n                <span>' + window.escapeHtml(record.mode || '-') + '</span>\n                <span>' + (record.sourceItemId ? ('源ID ' + window.escapeHtml(record.sourceItemId)) : '无源ID') + '</span>\n              </div>\n              <div class="push-analysis-reason ' + (ok ? 'success' : 'failed') + '">' + window.escapeHtml(reason) + '</div>\n              <div class="push-analysis-url" title="' + window.escapeHtml(record.sourceUrl || '') + '">' + window.escapeHtml(record.sourceUrl || '') + '</div>\n            </div>\n          </article>\n        ';
      }).join('');
    }
    if (pageEl) pageEl.textContent = '第 ' + pushAnalysisCurrentPage + ' / ' + pushAnalysisTotalPages + ' 页，共 ' + pushAnalysisTotal + ' 条';
    if (prevBtn) prevBtn.disabled = pushAnalysisCurrentPage <= 1;
    if (nextBtn) nextBtn.disabled = pushAnalysisCurrentPage >= pushAnalysisTotalPages;
  };

  window.loadPushAnalysisPage = async function loadPushAnalysisPage(page) {
    var targetPage = Math.max(Number(page) || 1, 1);
    var listEl = document.getElementById('pushAnalysisList');
    if (listEl) listEl.innerHTML = '<div class="push-analysis-empty">加载中...</div>';
    try {
      var data = await window.fetchImgCopyPushLogs(targetPage, pushAnalysisPageSize);
      pushAnalysisCurrentPage = data.page || targetPage;
      pushAnalysisTotalPages = data.totalPages || 1;
      pushAnalysisTotal = data.total || 0;
      window.renderPushAnalysisRecords(data.records || []);
    } catch (e) {
      console.error('Load push analysis failed', e);
      if (listEl) listEl.innerHTML = '<div class="push-analysis-empty error">加载失败：' + window.escapeHtml((e && e.message) || '网络或登录状态异常') + '</div>';
    }
  };

  window.openPushAnalysisModal = function openPushAnalysisModal() {
    var modal = document.getElementById('pushAnalysisModal');
    if (!modal) return;
    modal.classList.add('open');
    window.loadPushAnalysisPage(1);
  };

  window.closePushAnalysisModal = function closePushAnalysisModal() {
    var modal = document.getElementById('pushAnalysisModal');
    if (modal) modal.classList.remove('open');
  };

  window.changePushAnalysisPage = function changePushAnalysisPage(delta) {
    var nextPage = Math.min(Math.max(pushAnalysisCurrentPage + delta, 1), pushAnalysisTotalPages || 1);
    if (nextPage === pushAnalysisCurrentPage) return;
    window.loadPushAnalysisPage(nextPage);
  };
})();
