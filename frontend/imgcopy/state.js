(function initImgCopyState() {
  window.STORAGE_KEY = 'zrh_imgcopy_items';
  window.GALLERY_VIEW_KEY = 'zrh_imgcopy_gallery_view';
  window.GALLERY_SCOPE_KEY = 'zrh_imgcopy_gallery_scope';
  window.PUSHED_HOME_CACHE_KEY = 'zrh_imgcopy_pushed_home';
  window.ANALYZED_BADGE_CACHE_KEY = 'zrh_imgcopy_analyzed_badges';
  window.IMG_COPY_PAGE_SIZE = 24;
  window.imgCopyPageCache = new Map();

  window.items = [];
  window.currentTargetIndex = -1;
  window.currentPage = 1;
  window.totalPages = 1;
  window.currentGalleryView = (function getInitialGalleryView() {
    var storedView = localStorage.getItem(window.GALLERY_VIEW_KEY) || 'masonry';
    return ['masonry', 'manage', 'draw_records'].includes(storedView) ? storedView : 'masonry';
  })();
  window.currentGalleryScope = localStorage.getItem(window.GALLERY_SCOPE_KEY) === 'public' ? 'public' : 'my';
  window.galleryAutoLoadObserver = null;
  window.isLoadingMoreItems = false;
  window.galleryHasLoadedOnce = false;
  window.imgCopyResizeTimer = null;
  window.currentMasonryColumnCount = 0;

  window.aiParsedFiles = [];
  window.aiController = null;
  window.globalAiConfig = {};
  window.currentModalHistoryIds = [];
  window.KEEP_AI_RESULTS_KEY = 'zrh_imgcopy_keep_ai_results';

  window._historyParseCache = { raw: null, parsed: [] };
  window.historyCurrentPage = 1;
  window.historyPageSize = 20;
  window.historyActiveFilter = 'all';
  window.historySearchKeyword = '';
  window.historyCopyRepairRunning = false;
  window.pushAnalysisCurrentPage = 1;
  window.pushAnalysisPageSize = 20;
  window.pushAnalysisTotalPages = 1;
  window.pushAnalysisTotal = 0;

  window.quickPrompts = [];
  window.promptSyncState = (function createPromptSyncState() {
    try {
      var stored = JSON.parse(localStorage.getItem('zrh_imgcopy_prompt_sync_state') || 'null');
      if (stored && typeof stored === 'object') {
        return {
          lastSyncTime: stored.lastSyncTime || null,
          lastSyncStatus: stored.lastSyncStatus || null,
          totalCount: Number(stored.totalCount) || 0
        };
      }
    } catch (e) {}
    return {
      lastSyncTime: null,
      lastSyncStatus: null,
      totalCount: 0
    };
  })();

  window.lastHomePushKey = '';
  window.gallerySearchDebounce = null;
  window.selectionMode = false;
  window.selectedItemIds = new Set();
  window.imgCopyTaskFlow = {
    active: false,
    taskKey: '',
    queueIds: [],
    currentItemId: null
  };

  window.UPLOAD_LIMITS = {
    maxFiles: 12,
    maxSingleFileBytes: 15 * 1024 * 1024,
    maxTotalBytes: 60 * 1024 * 1024,
    compressAboveBytes: 2.5 * 1024 * 1024,
    maxImageDimension: 2048,
    jpegQuality: 0.85
  };

  window.ANALYZE_IMAGE_LIMITS = {
    maxImageDimension: 1568,
    jpegQuality: 0.82
  };

  window.getImgCopyGroupUrls = function getImgCopyGroupUrls(item) {
    if (!item) return [];
    if (Array.isArray(item.groupUrls)) return item.groupUrls.filter(Boolean);
    if (Array.isArray(item.group_urls)) return item.group_urls.filter(Boolean);
    var raw = item.group_urls || item.groupUrls || '';
    if (!raw) return [];
    try {
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch (e) {
      return String(raw).split('\n').map(function trimUrl(url) { return url.trim(); }).filter(Boolean);
    }
  };

  window.normalizeImgCopyGroupUrl = function normalizeImgCopyGroupUrl(url) {
    return String(url || '').split('?')[0].replace(/^https?:\/\/[^/]+/i, '').replace(/^\/+/, '');
  };

  window.dragCounter = 0;
  window.aiControllerList = [];
})();
