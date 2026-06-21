(function initImgCopyHistory() {
  window.saveToHistory = function saveToHistory(record) {
    var history = JSON.parse(localStorage.getItem('zrh_imgcopy_history') || '[]');
    history.unshift(record);
    if (history.length > 300) history = history.slice(0, 300);
    localStorage.setItem('zrh_imgcopy_history', JSON.stringify(history));
    window.refreshHistoryBadges();
    window.persistHistoryRecordToServer(record);
    if (document.getElementById('moAiAnalyze').classList.contains('open')) {
      window.renderAiInlineHistory();
    }
  };

  window.getCurrentAiTargetKey = function getCurrentAiTargetKey() {
    var imgElement = document.getElementById('aiTargetImage');
    return imgElement ? (imgElement.dataset.sourceKey || imgElement.dataset.url || '') : '';
  };

  window.isKeepAiResultsEnabled = function isKeepAiResultsEnabled() {
    return localStorage.getItem(KEEP_AI_RESULTS_KEY) === '1';
  };

  window.handleKeepAiResultsChange = function handleKeepAiResultsChange(checked) {
    localStorage.setItem(KEEP_AI_RESULTS_KEY, checked ? '1' : '0');
  };

  window.initAiResultRetentionToggle = function initAiResultRetentionToggle() {
    var checkbox = document.getElementById('keepAiResultsToggle');
    if (checkbox) checkbox.checked = window.isKeepAiResultsEnabled();
  };

  window.normalizeDrawResultUrls = function normalizeDrawResultUrls(drawResult) {
    if (Array.isArray(drawResult)) return drawResult.filter(Boolean);
    if (typeof drawResult === 'string') {
      var trimmed = drawResult.trim();
      if (!trimmed || trimmed === '-' || trimmed === '生成中...' || trimmed === '生成失败') return [];
      return [trimmed];
    }
    return [];
  };

  window.getHistoryPreviewContent = function getHistoryPreviewContent(record) {
    var drawPrompt = record.drawPrompt && record.drawPrompt !== '-' ? record.drawPrompt : '';
    var analyzeResult = record.analyzeResult && record.analyzeResult !== '-' ? record.analyzeResult : '';
    var drawUrls = window.normalizeDrawResultUrls(record.drawResult);
    var drawSummary = drawUrls.length > 1 ? ('已生成 ' + drawUrls.length + ' 张图片') : (drawUrls[0] || '');
    return String(drawPrompt || analyzeResult || drawSummary || '暂无内容').replace(/\n/g, ' ');
  };

  window.buildHistoryDrawResultHtml = function buildHistoryDrawResultHtml(drawResult, token) {
    if (drawResult === '生成中...') {
      return '<div class="history-draw-result is-text" style="color:var(--or)">生成中...</div>';
    }
    if (drawResult === '生成失败') {
      return '<div class="history-draw-result is-text" style="color:var(--red)">生成失败</div>';
    }
    var drawUrls = window.normalizeDrawResultUrls(drawResult);
    if (!drawUrls.length) return '<div class="history-draw-result is-text" style="color:var(--t3)">暂无结果</div>';
    return '<div class="history-draw-result is-gallery">' + drawUrls.slice(0, 4).map(function mapUrl(url) {
      var previewUrl = window.appendTokenIfNeeded(url, token);
      return '<img src="' + window.escapeHtml(previewUrl) + '" data-preview-url="' + window.escapeHtml(previewUrl) + '" loading="lazy" decoding="async" onclick="safeOpenUrl(this.dataset.previewUrl)">';
    }).join('') + (drawUrls.length > 4 ? ('<span class="history-draw-result-more">+' + (drawUrls.length - 4) + '</span>') : '') + '</div>';
  };

  window.buildHistoryDetailDrawResultHtml = function buildHistoryDetailDrawResultHtml(drawResult, token) {
    var authToken = token === undefined ? (localStorage.getItem('auth_token') || '') : token;
    if (drawResult === '生成中...') {
      return '<div style="color: var(--or);">生成中...</div>';
    }
    if (drawResult === '生成失败') {
      return '<div style="color: var(--red);">生成失败</div>';
    }
    var drawUrls = window.normalizeDrawResultUrls(drawResult);
    if (!drawUrls.length) {
      return '<div style="color: var(--t3);">暂无生图结果</div>';
    }
    return '<div style="display:flex; gap:10px; flex-wrap:wrap;">' + drawUrls.map(function mapUrl(url) {
      var previewUrl = window.appendTokenIfNeeded(url, authToken);
      return '<img src="' + window.escapeHtml(previewUrl) + '" data-preview-url="' + window.escapeHtml(previewUrl) + '" loading="lazy" decoding="async" style="width:120px; height:120px; object-fit:cover; border-radius:10px; cursor:pointer; box-shadow:0 4px 12px rgba(0,0,0,0.08);" onclick="safeOpenUrl(this.dataset.previewUrl)">';
    }).join('') + '</div>';
  };

  window.parseXhsCopyData = function parseXhsCopyData(rawText) {
    var normalized = String(rawText || '').replace(/\r/g, '').trim();
    if (!normalized) {
      return { title: '', content: '' };
    }
    var lines = normalized.split('\n').map(function trimLine(line) { return line.trim(); }).filter(Boolean);
    if (!lines.length) {
      return { title: '', content: normalized };
    }
    var title = lines[0].replace(/^#+\s*/, '').trim();
    var content = lines.slice(1).join('\n').trim() || normalized;
    return { title: title, content: content };
  };

  window.formatXhsCopyText = function formatXhsCopyText(copyTitle, copywriting, fallbackText) {
    var title = String(copyTitle || '').trim();
    var content = String(copywriting || '').replace(/\r/g, '').trim();
    var fallback = String(fallbackText || '').replace(/\r/g, '').trim();

    if (title && content) {
      var contentLines = content.split('\n').map(function trimLine(line) { return line.trim(); });
      if (contentLines[0] === title) {
        content = contentLines.slice(1).join('\n').trim();
      }

      var hashtagMatches = content.match(/#[^#\n\s][^#\n]*/g) || [];
      var uniqueTags = Array.from(new Set(hashtagMatches.map(function trimTag(tag) { return tag.trim(); }).filter(Boolean))).slice(0, 5);
      content = content.replace(/#[^#\n\s][^#\n]*/g, ' ').replace(/\s{2,}/g, ' ').trim();

      var sentences = content
        .split(/(?<=[。！？])/)
        .map(function trimSentence(sentence) { return sentence.trim(); })
        .filter(Boolean);

      var body = content;
      if (sentences.length >= 4) {
        var chunks = [];
        var chunkSize = Math.ceil(sentences.length / 3);
        for (var i = 0; i < sentences.length; i += chunkSize) {
          chunks.push(sentences.slice(i, i + chunkSize).join(''));
        }
        body = chunks.filter(Boolean).join('\n\n');
      } else if (sentences.length >= 2) {
        var mid = Math.ceil(sentences.length / 2);
        body = sentences.slice(0, mid).join('') + '\n\n' + sentences.slice(mid).join('');
      }

      body = body.replace(/\n{3,}/g, '\n\n').trim();
      var tagLine = uniqueTags.join(' ');
      return [title, body, tagLine].filter(Boolean).join('\n\n');
    }

    if (title) return title;
    if (content) return content.replace(/\n{3,}/g, '\n\n').trim();
    return fallback.replace(/\n{3,}/g, '\n\n').trim();
  };

  window.buildFullXhsCopyText = function buildFullXhsCopyText(copyTitle, copywriting, copywritingFull) {
    var full = String(copywritingFull || '').replace(/\r/g, '').trim();
    if (full) {
      var parsed = window.parseXhsCopyData(full);
      return window.formatXhsCopyText(parsed.title, parsed.content, full);
    }
    return window.formatXhsCopyText(copyTitle, copywriting);
  };

  window.normalizeHistoryCopywriting = function normalizeHistoryCopywriting(record) {
    var safeRecord = record && typeof record === 'object' ? record : {};
    var title = String(safeRecord.copyTitle || '').trim();
    var content = String(safeRecord.copywriting || '').replace(/\r/g, '').trim();
    var full = String(safeRecord.copywritingFull || '').replace(/\r/g, '').trim();

    if (full) {
      var parsedFull = window.parseXhsCopyData(full);
      var normalizedTitle = title || parsedFull.title;
      var normalizedContent = parsedFull.content || content;
      return {
        title: normalizedTitle,
        content: normalizedContent,
        full: window.buildFullXhsCopyText(normalizedTitle, normalizedContent, full)
      };
    }

    if (title && content) {
      return {
        title: title,
        content: content,
        full: window.buildFullXhsCopyText(title, content)
      };
    }

    if (content) {
      var parsedContent = window.parseXhsCopyData(content);
      var nextTitle = title || parsedContent.title;
      var nextContent = title ? content : parsedContent.content;
      return {
        title: nextTitle,
        content: nextContent,
        full: window.buildFullXhsCopyText(nextTitle, nextContent, content)
      };
    }

    return { title: title || '', content: '', full: '' };
  };

  window.getHistoryStorage = function getHistoryStorage() {
    try {
      var raw = localStorage.getItem('zrh_imgcopy_history') || '[]';
      if (raw !== _historyParseCache.raw) {
        _historyParseCache = { raw: raw, parsed: JSON.parse(raw) };
      }
      return _historyParseCache.parsed;
    } catch (e) {
      return [];
    }
  };

  window.setHistoryStorage = function setHistoryStorage(history) {
    localStorage.setItem('zrh_imgcopy_history', JSON.stringify(Array.isArray(history) ? history : []));
  };

  window.getHistoryRecordById = function getHistoryRecordById(id) {
    return window.getHistoryStorage().find(function findRecord(r) { return r.id === id; }) || null;
  };

  window.getHistoryRecordState = function getHistoryRecordState(record) {
    var drawUrls = window.normalizeDrawResultUrls(record && record.drawResult);
    if (drawUrls.length > 0) return 'done';
    if (record && record.drawResult === '生成失败') return 'failed';
    if (record && record.drawResult === '鐢熸垚澶辫触') return 'failed';
    return 'pending';
  };

  window.getHistoryRecordStateText = function getHistoryRecordStateText(record) {
    var drawUrls = window.normalizeDrawResultUrls(record && record.drawResult);
    var state = window.getHistoryRecordState(record);
    if (state === 'done') return '已生成 ' + drawUrls.length + ' 张';
    if (state === 'failed') return '生成失败';
    return '待继续生成';
  };

  window.getHistorySearchText = function getHistorySearchText(record) {
    var normalizedCopy = window.normalizeHistoryCopywriting(record);
    return [
      record && record.analyzeModel,
      record && record.drawModel,
      record && record.drawSize,
      record && record.aiSize,
      record && record.analyzePrompt,
      record && record.analyzeResult,
      record && record.drawPrompt,
      normalizedCopy.title,
      normalizedCopy.content,
      normalizedCopy.full
    ].join(' ').toLowerCase();
  };

  window.getHistoryFilterCounts = function getHistoryFilterCounts(history) {
    var counts = {
      all: history.length,
      done: 0,
      pending: 0,
      failed: 0,
      hasCopy: 0,
      missingCopy: 0,
      hasResult: 0,
      noResult: 0
    };
    history.forEach(function countRecord(record) {
      var state = window.getHistoryRecordState(record);
      var drawUrls = window.normalizeDrawResultUrls(record && record.drawResult);
      var normalizedCopy = window.normalizeHistoryCopywriting(record);
      var hasCopy = Boolean((normalizedCopy.full || normalizedCopy.content || normalizedCopy.title || '').trim());
      counts[state] += 1;
      if (hasCopy) counts.hasCopy += 1;
      else counts.missingCopy += 1;
      if (drawUrls.length) counts.hasResult += 1;
      else counts.noResult += 1;
    });
    return counts;
  };

  window.renderHistoryFilterButtons = function renderHistoryFilterButtons(history) {
    var bar = document.getElementById('historyFilterBar');
    if (!bar) return;
    var counts = window.getHistoryFilterCounts(history);
    bar.querySelectorAll('.history-filter-btn').forEach(function syncButton(btn) {
      var filter = btn.dataset.filter || 'all';
      btn.classList.toggle('active', filter === historyActiveFilter);
      var countEl = btn.querySelector('strong');
      if (countEl) countEl.textContent = String(counts[filter] || 0);
    });
  };

  window.getFilteredHistory = function getFilteredHistory(history) {
    var keyword = String(historySearchKeyword || '').trim().toLowerCase();
    return history.filter(function filterRecord(record) {
      var state = window.getHistoryRecordState(record);
      var drawUrls = window.normalizeDrawResultUrls(record && record.drawResult);
      var normalizedCopy = window.normalizeHistoryCopywriting(record);
      var hasCopy = Boolean((normalizedCopy.full || normalizedCopy.content || normalizedCopy.title || '').trim());
      var matchFilter = true;

      if (historyActiveFilter === 'done') matchFilter = state === 'done';
      else if (historyActiveFilter === 'pending') matchFilter = state === 'pending';
      else if (historyActiveFilter === 'failed') matchFilter = state === 'failed';
      else if (historyActiveFilter === 'hasCopy') matchFilter = hasCopy;
      else if (historyActiveFilter === 'missingCopy') matchFilter = !hasCopy;
      else if (historyActiveFilter === 'hasResult') matchFilter = drawUrls.length > 0;
      else if (historyActiveFilter === 'noResult') matchFilter = drawUrls.length === 0;

      if (!matchFilter) return false;
      if (!keyword) return true;
      return window.getHistorySearchText(record).indexOf(keyword) !== -1;
    });
  };

  window.buildHistoryResultStripHtml = function buildHistoryResultStripHtml(drawResult, token) {
    var drawUrls = window.normalizeDrawResultUrls(drawResult);
    if (!drawUrls.length) {
      if (drawResult === '生成失败' || drawResult === '鐢熸垚澶辫触') return '<span class="history-result-empty is-failed">失败</span>';
      return '<span class="history-result-empty">无结果</span>';
    }
    return '<div class="history-result-strip">' + drawUrls.slice(0, 3).map(function mapResult(url) {
      var previewUrl = window.appendTokenIfNeeded(url, token);
      return '<img src="' + window.escapeHtml(previewUrl) + '" data-preview-url="' + window.escapeHtml(previewUrl) + '" onclick="event.stopPropagation(); safeOpenUrl(this.dataset.previewUrl)">';
    }).join('') + (drawUrls.length > 3 ? ('<span class="history-result-count">+' + (drawUrls.length - 3) + '</span>') : '') + '</div>';
  };

  window.copyHistoryRecordField = function copyHistoryRecordField(button) {
    var id = button && button.dataset.historyId;
    var field = button && button.dataset.copyField;
    var record = window.getHistoryRecordById(id);
    if (!record) return;
    var normalizedCopy = window.normalizeHistoryCopywriting(record);
    var text = '';
    var label = '内容';
    if (field === 'analyzePrompt') {
      text = record.analyzePrompt || '';
      label = '解析提示词';
    } else if (field === 'drawPrompt') {
      text = record.drawPrompt || '';
      label = '生图口令';
    } else if (field === 'copywriting') {
      text = normalizedCopy.full || normalizedCopy.content || normalizedCopy.title || '';
      label = '小红书文案';
    }
    text = String(text || '').trim();
    if (!text || text === '-') {
      window.showToast('当前暂无可复制的' + label, 'warning');
      return;
    }
    navigator.clipboard.writeText(text).then(function onCopied() {
      window.showToast('已复制' + label, 'success');
    }).catch(function onFailed() {
      window.showToast('复制' + label + '失败', 'error');
    });
  };

  window.toggleHistoryRecordExpanded = function toggleHistoryRecordExpanded(button) {
    var card = button && button.closest('.history-record');
    if (!card) return;
    var expanded = card.classList.toggle('is-expanded');
    button.textContent = expanded ? '收起' : '展开';
  };

  window.renderAiInlineHistory = function renderAiInlineHistory() {
    var historyContainer = document.getElementById('aiInlineHistory');
    if (!historyContainer) return;

    var history = window.getHistoryStorage();
    var imgElement = document.getElementById('aiTargetImage');
    var currentTargetKey = window.getCurrentAiTargetKey();
    var targetKeys = new Set();
    if (currentTargetKey) targetKeys.add('key:' + currentTargetKey);
    if (imgElement && imgElement.dataset.url) targetKeys.add('url:' + window.normalizeHistoryImageUrl(imgElement.dataset.url));
    var filteredHistory = history;
    if (targetKeys.size) {
      filteredHistory = history.filter(function matchesTarget(r) {
        return window.getHistoryRecordMatchKeys(r).some(function hasTargetKey(key) {
          return targetKeys.has(key);
        });
      });
    }

    if (filteredHistory.length === 0) {
      historyContainer.innerHTML = '<div style="color: var(--t3); font-size: 12px; text-align: center; padding: 20px;">暂无这张图片的生成记录，后续每次生图都会沉淀在这里。</div>';
      return;
    }

    historyContainer.innerHTML = '<div class="history-timeline">' + filteredHistory.map(function mapRecord(record) {
      var d = new Date(record.time);
      var timeStr = (d.getMonth() + 1) + '-' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      var content = window.getHistoryPreviewContent(record);
      var drawUrls = window.normalizeDrawResultUrls(record.drawResult);
      var isDone = drawUrls.length > 0;
      var stateClass = isDone ? 'done' : 'pending';
      var stateText = isDone ? ('已生成 ' + drawUrls.length + ' 张') : (record.drawResult === '生成失败' ? '生成失败' : '待继续生成');
      return '\n            <div class="timeline-item" data-history-id="' + window.escapeHtml(record.id || '') + '" onclick="openHistoryDetail(this.dataset.historyId)">\n                <div class="timeline-head">\n                    <div class="timeline-title">\n                        <span class="timeline-model">' + window.escapeHtml(record.analyzeModel || 'AI 解析') + '</span>\n                        <span class="timeline-time">' + timeStr + '</span>\n                    </div>\n                    <span class="timeline-state ' + stateClass + '">' + window.escapeHtml(stateText) + '</span>\n                </div>\n                <div class="timeline-content">' + window.escapeHtml(content) + '</div>\n                <div class="timeline-subline">\n                    <span>生图模型: ' + window.escapeHtml(record.drawModel || '未设置') + '</span>\n                    <span>尺寸: ' + window.escapeHtml(record.aiSize || record.drawSize || '-') + '</span>\n                </div>\n            </div>\n        ';
    }).join('') + '</div>';
  };

  window.copyHistoryDetailField = function copyHistoryDetailField(fieldId) {
    var el = document.getElementById(fieldId);
    var text = ((el && (el.value || el.textContent)) || '').trim();
    if (!text) {
      window.showToast('当前暂无可复制内容', 'warning');
      return;
    }
    navigator.clipboard.writeText(text).then(function onCopied() {
      window.showToast('已复制内容', 'success');
    });
  };

  window.copyHistoryCardField = function copyHistoryCardField(button, fieldLabel) {
    var label = fieldLabel || '内容';
    var block = button && button.closest('.history-record-block');
    var field = block && block.querySelector('.history-record-input');
    var text = ((field && (field.value || field.textContent)) || '').trim();
    if (!text) {
      window.showToast('当前暂无可复制' + label, 'warning');
      return;
    }
    navigator.clipboard.writeText(text).then(function onCopied() {
      window.showToast('已复制' + label, 'success');
    });
  };

  window.syncHistoryDetailPushButton = function syncHistoryDetailPushButton(record) {
    var pushBtn = document.getElementById('hdPushHomeBtn');
    if (!pushBtn) return;
    var canPush = window.normalizeDrawResultUrls(record && record.drawResult).length > 0;
    pushBtn.dataset.historyId = (record && record.id) || '';
    pushBtn.disabled = !canPush;
    pushBtn.style.opacity = canPush ? '1' : '0.55';
    pushBtn.style.cursor = canPush ? 'pointer' : 'not-allowed';
    pushBtn.title = canPush ? '推送当前记录到首页' : '请等待生图完成后再推送到首页';
  };

  window.ensureHistoryCopywritingRecord = async function ensureHistoryCopywritingRecord(id) {
    var record = window.getHistoryRecordById(id);
    if (!record) return null;

    var normalizedCopy = window.normalizeHistoryCopywriting(record);
    if (normalizedCopy.title || normalizedCopy.content || normalizedCopy.full) {
      var needsUpdate =
        (record.copyTitle || '') !== normalizedCopy.title ||
        (record.copywriting || '') !== normalizedCopy.content ||
        (record.copywritingFull || '') !== normalizedCopy.full;
      if (needsUpdate) {
        window.updateHistory(id, {
          copyTitle: normalizedCopy.title,
          copywriting: normalizedCopy.content,
          copywritingFull: normalizedCopy.full
        });
        return window.getHistoryRecordById(id);
      }
      return record;
    }

    var analyzeResult = String(record.analyzeResult || '').trim();
    if (!analyzeResult || analyzeResult === '-') return record;

    var matchedModel = MODEL_REGISTRY.find(function byName(m) { return m.name === record.analyzeModel; })
      || MODEL_REGISTRY.find(function byDefault(m) { return isDefaultAnalyzeModel(m); })
      || MODEL_REGISTRY[0];
    if (!matchedModel) return record;

    try {
      var generated = await generateAiCopywritingFromAnalyze(matchedModel.key, analyzeResult);
      var parsed = window.parseXhsCopyData(generated);
      if (parsed.title || parsed.content) {
        window.updateHistory(id, {
          copyTitle: parsed.title,
          copywriting: parsed.content,
          copywritingFull: window.buildFullXhsCopyText(parsed.title, parsed.content, generated)
        });
        return window.getHistoryRecordById(id);
      }
    } catch (e) {
      console.error('补齐历史文案失败', e);
    }
    return window.getHistoryRecordById(id);
  };

  window.renderHistoryDetailRecord = function renderHistoryDetailRecord(record) {
    if (!record) return;
    var d = new Date(record.time);
    var timeStr = d.toLocaleString();
    var normalizedCopy = window.normalizeHistoryCopywriting(record);

    document.getElementById('hdSourceImg').src = window.appendTokenIfNeeded(record.sourceImage || '');
    document.getElementById('hdTime').textContent = timeStr;
    document.getElementById('hdAnalyzeModel').textContent = record.analyzeModel || '-';
    document.getElementById('hdDrawModel').textContent = record.drawModel || '-';
    document.getElementById('hdAnalyzePrompt').textContent = record.analyzePrompt || '-';
    document.getElementById('hdAnalyzeResult').textContent = record.analyzeResult || '-';
    document.getElementById('hdDrawPrompt').textContent = record.drawPrompt || '-';
    document.getElementById('hdDrawResult').innerHTML = window.buildHistoryDetailDrawResultHtml(record.drawResult);
    document.getElementById('hdCopyTitle').value = normalizedCopy.title || '-';
    document.getElementById('hdCopywriting').value = normalizedCopy.full || normalizedCopy.content || '-';
    window.syncHistoryDetailPushButton(record);
    document.getElementById('moHistoryDetail').classList.add('open');
  };

  window.openHistoryDetail = async function openHistoryDetail(id) {
    var initialRecord = window.getHistoryRecordById(id);
    if (!initialRecord) return;
    window.renderHistoryDetailRecord(initialRecord);
    var latestRecord = await window.ensureHistoryCopywritingRecord(id);
    if (latestRecord && document.getElementById('hdPushHomeBtn') && document.getElementById('hdPushHomeBtn').dataset.historyId === id) {
      window.renderHistoryDetailRecord(latestRecord);
    }
  };

  window.updateHistory = function updateHistory(id, updates) {
    var history = JSON.parse(localStorage.getItem('zrh_imgcopy_history') || '[]');
    var record = history.find(function findRecord(r) { return r.id === id; });
    if (!record) return;

    Object.assign(record, updates);
    localStorage.setItem('zrh_imgcopy_history', JSON.stringify(history));
    window.refreshHistoryBadges();
    window.persistHistoryRecordToServer(record);
    if (document.getElementById('moAiAnalyze') && document.getElementById('moAiAnalyze').classList.contains('open')) {
      window.renderAiInlineHistory();
    }
    if (document.getElementById('moHistory') && document.getElementById('moHistory').classList.contains('open')) {
      window.renderHistory();
    }
    if (document.getElementById('moHistoryDetail') && document.getElementById('moHistoryDetail').classList.contains('open')) {
      var currentId = document.getElementById('hdPushHomeBtn') && document.getElementById('hdPushHomeBtn').dataset.historyId;
      if (currentId === id) {
        window.renderHistoryDetailRecord(record);
      }
    }
  };

  window.renderHistory = function renderHistory() {
    var history = window.getHistoryStorage();
    var token = localStorage.getItem('auth_token') || '';
    var totalCount = history.length;
    var totalPageCount = Math.ceil(totalCount / historyPageSize) || 1;
    var doneCount = history.filter(function isDone(r) { return window.normalizeDrawResultUrls(r.drawResult).length > 0; }).length;
    var pendingCount = totalCount - doneCount;
    var modelCount = new Set(history.map(function modelText(r) { return String(r.drawModel || r.analyzeModel || '').trim(); }).filter(Boolean)).size;

    if (historyCurrentPage > totalPageCount) historyCurrentPage = totalPageCount;
    if (historyCurrentPage < 1) historyCurrentPage = 1;

    document.getElementById('historyTotalCount').textContent = totalCount;
    var doneEl = document.getElementById('historyDoneCount');
    var pendingEl = document.getElementById('historyPendingCount');
    var modelEl = document.getElementById('historyModelCount');
    if (doneEl) doneEl.textContent = String(doneCount);
    if (pendingEl) pendingEl.textContent = String(pendingCount);
    if (modelEl) modelEl.textContent = String(modelCount);
    document.getElementById('historyTotalPages').textContent = totalPageCount;

    var pageSelect = document.getElementById('historyPageSelect');
    pageSelect.innerHTML = '';
    for (var i = 1; i <= totalPageCount; i += 1) {
      var opt = document.createElement('option');
      opt.value = i;
      opt.textContent = i;
      if (i === historyCurrentPage) opt.selected = true;
      pageSelect.appendChild(opt);
    }

    document.getElementById('historyBtnPrev').disabled = historyCurrentPage <= 1;
    document.getElementById('historyBtnNext').disabled = historyCurrentPage >= totalPageCount;

    var startIdx = (historyCurrentPage - 1) * historyPageSize;
    var endIdx = startIdx + historyPageSize;
    var paginatedHistory = history.slice(startIdx, endIdx);
    var list = document.getElementById('historyTableBody');

    if (!paginatedHistory.length) {
      list.innerHTML = '\n          <div class="history-feed-empty">\n            <strong>还没有生成记录</strong>\n            <span>当你完成一次解析并继续生图后，这里会自动沉淀完整的创作过程，方便后续回看与复用。</span>\n          </div>\n        ';
      return;
    }

    list.innerHTML = paginatedHistory.map(function mapRecord(r) {
      var timeStr = new Date(r.time).toLocaleString();
      var sourceUrlWithToken = window.appendTokenIfNeeded(r.sourceImage, token);
      var drawResultHtml = window.buildHistoryDrawResultHtml(r.drawResult, token);
      var drawUrls = window.normalizeDrawResultUrls(r.drawResult);
      var stateText = drawUrls.length > 0 ? ('已生成 ' + drawUrls.length + ' 张') : (r.drawResult === '生成失败' ? '生成失败' : '待继续生成');
      var stateClass = drawUrls.length > 0 ? 'is-success' : (r.drawResult === '生成失败' ? 'is-failed' : 'is-running');
      var analyzePrompt = r.analyzePrompt && r.analyzePrompt !== '-' ? r.analyzePrompt : '未填写解析提示词';
      var drawPrompt = r.drawPrompt && r.drawPrompt !== '-' ? r.drawPrompt : '未填写生图口令';
      var normalizedCopy = window.normalizeHistoryCopywriting(r);
      var xhsCopywriting = normalizedCopy.full || normalizedCopy.content || '未生成小红书文案';
      var detailId = window.escapeHtml(r.id || '');

      return '\n          <article class="history-record">\n            <div class="history-record-media">\n              <img src="' + sourceUrlWithToken + '" alt="source" loading="lazy" decoding="async" onclick="safeOpenUrl(this.src)">\n            </div>\n            <div class="history-record-main">\n              <div class="history-record-head">\n                <div class="history-record-meta">\n                  <div class="history-record-title">\n                    <strong>' + window.escapeHtml(r.analyzeModel || 'AI 解析') + '</strong>\n                    <span class="history-record-time">' + timeStr + '</span>\n                    <span class="history-record-tag ' + stateClass + '">' + window.escapeHtml(stateText) + '</span>\n                    <span class="history-record-tag">生图模型: ' + window.escapeHtml(r.drawModel || '未设置') + '</span>\n                    <span class="history-record-tag">尺寸: ' + window.escapeHtml(r.drawSize || '-') + '</span>\n                  </div>\n                </div>\n                <div class="history-record-actions">\n                  <button class="btn-secondary" type="button" onclick="openHistoryDetail(\'' + detailId + '\')">查看详情</button>\n                </div>\n              </div>\n              <div class="history-record-content-row">\n                <div class="history-record-block">\n                  <div class="history-record-block-head">\n                    <label>解析提示词</label>\n                    <button class="btn-secondary history-record-copy-btn" type="button" onclick="copyHistoryCardField(this, \'解析提示词\')">复制</button>\n                  </div>\n                  <textarea class="history-record-input ef" readonly>' + window.escapeHtml(analyzePrompt) + '</textarea>\n                </div>\n                <div class="history-record-block">\n                  <div class="history-record-block-head">\n                    <label>生图口令</label>\n                    <button class="btn-secondary history-record-copy-btn" type="button" onclick="copyHistoryCardField(this, \'生图口令\')">复制</button>\n                  </div>\n                  <textarea class="history-record-input ef" readonly>' + window.escapeHtml(drawPrompt) + '</textarea>\n                </div>\n                <div class="history-record-block">\n                  <div class="history-record-block-head">\n                    <label>小红书文案</label>\n                    <button class="btn-secondary history-record-copy-btn" type="button" onclick="copyHistoryCardField(this, \'小红书文案\')">复制</button>\n                  </div>\n                  <textarea class="history-record-input ef" readonly>' + window.escapeHtml(xhsCopywriting) + '</textarea>\n                </div>\n                <div class="history-record-result">\n                  <div class="history-record-result-head">\n                    <label>生成结果</label>\n                  </div>\n                  <div class="history-record-result-content">' + drawResultHtml + '</div>\n                </div>\n              </div>\n            </div>\n          </article>\n        ';
    }).join('');
  };

  window.renderHistory = function renderHistory() {
    var history = window.getHistoryStorage();
    var filteredHistory = window.getFilteredHistory(history);
    var token = localStorage.getItem('auth_token') || '';
    var totalCount = history.length;
    var filteredCount = filteredHistory.length;
    var totalPageCount = Math.ceil(filteredCount / historyPageSize) || 1;
    var doneCount = history.filter(function isDone(r) { return window.normalizeDrawResultUrls(r.drawResult).length > 0; }).length;
    var pendingCount = history.filter(function isPending(r) { return window.getHistoryRecordState(r) !== 'done'; }).length;
    var modelCount = new Set(history.map(function modelText(r) { return String(r.drawModel || r.analyzeModel || '').trim(); }).filter(Boolean)).size;

    if (historyCurrentPage > totalPageCount) historyCurrentPage = totalPageCount;
    if (historyCurrentPage < 1) historyCurrentPage = 1;

    document.getElementById('historyTotalCount').textContent = totalCount;
    var doneEl = document.getElementById('historyDoneCount');
    var pendingEl = document.getElementById('historyPendingCount');
    var modelEl = document.getElementById('historyModelCount');
    if (doneEl) doneEl.textContent = String(doneCount);
    if (pendingEl) pendingEl.textContent = String(pendingCount);
    if (modelEl) modelEl.textContent = String(modelCount);
    document.getElementById('historyTotalPages').textContent = totalPageCount;
    window.renderHistoryFilterButtons(history);

    var pageSelect = document.getElementById('historyPageSelect');
    pageSelect.innerHTML = '';
    for (var i = 1; i <= totalPageCount; i += 1) {
      var opt = document.createElement('option');
      opt.value = i;
      opt.textContent = i;
      if (i === historyCurrentPage) opt.selected = true;
      pageSelect.appendChild(opt);
    }

    document.getElementById('historyBtnPrev').disabled = historyCurrentPage <= 1;
    document.getElementById('historyBtnNext').disabled = historyCurrentPage >= totalPageCount;

    var startIdx = (historyCurrentPage - 1) * historyPageSize;
    var endIdx = startIdx + historyPageSize;
    var paginatedHistory = filteredHistory.slice(startIdx, endIdx);
    var rangeEl = document.getElementById('historyRangeText');
    if (rangeEl) {
      var rangeStart = filteredCount ? startIdx + 1 : 0;
      var rangeEnd = Math.min(endIdx, filteredCount);
      rangeEl.textContent = rangeStart + '-' + rangeEnd + ' / ' + filteredCount;
    }
    var list = document.getElementById('historyTableBody');

    if (!paginatedHistory.length) {
      list.innerHTML = '\n          <div class="history-feed-empty">\n            <strong>' + (totalCount ? '没有匹配的生成记录' : '还没有生成记录') + '</strong>\n            <span>' + (totalCount ? '换一个筛选条件或搜索关键词，就能继续查找历史口令、文案和结果图。' : '完成解析并继续生图后，这里会自动沉淀完整的创作过程，方便后续回看与复用。') + '</span>\n          </div>\n        ';
      return;
    }

    list.innerHTML = paginatedHistory.map(function mapRecord(r) {
      var timeStr = new Date(r.time).toLocaleString();
      var sourceUrlWithToken = window.appendTokenIfNeeded(r.sourceImage, token);
      var sourceUrlSafe = window.escapeHtml(sourceUrlWithToken);
      var drawResultHtml = window.buildHistoryResultStripHtml(r.drawResult, token);
      var drawUrls = window.normalizeDrawResultUrls(r.drawResult);
      var state = window.getHistoryRecordState(r);
      var stateText = window.getHistoryRecordStateText(r);
      var stateClass = state === 'done' ? 'is-success' : (state === 'failed' ? 'is-failed' : 'is-running');
      var analyzePrompt = r.analyzePrompt && r.analyzePrompt !== '-' ? r.analyzePrompt : '未填写解析提示词';
      var drawPrompt = r.drawPrompt && r.drawPrompt !== '-' ? r.drawPrompt : '未填写生图口令';
      var normalizedCopy = window.normalizeHistoryCopywriting(r);
      var xhsCopywriting = normalizedCopy.full || normalizedCopy.content || '未生成小红书文案';
      var detailId = window.escapeHtml(r.id || '');
      var drawModel = r.drawModel || '未设置';
      var drawSize = r.drawSize || r.aiSize || '-';

      return '\n          <article class="history-record history-record-compact" data-history-id="' + detailId + '">\n            <div class="history-record-row">\n              <button class="history-record-media" type="button" data-preview-url="' + sourceUrlSafe + '" onclick="event.stopPropagation(); safeOpenUrl(this.dataset.previewUrl)">\n                <img src="' + sourceUrlSafe + '" alt="source" loading="lazy" decoding="async">\n              </button>\n              <div class="history-record-main">\n                <div class="history-record-head">\n                  <div class="history-record-meta">\n                    <div class="history-record-title">\n                      <strong>' + window.escapeHtml(r.analyzeModel || 'AI 解析') + '</strong>\n                      <span class="history-record-tag ' + stateClass + '">' + window.escapeHtml(stateText) + '</span>\n                      <span class="history-record-time">' + timeStr + '</span>\n                      <span class="history-record-tag">生图模型: ' + window.escapeHtml(drawModel) + '</span>\n                      <span class="history-record-tag">尺寸: ' + window.escapeHtml(drawSize) + '</span>\n                    </div>\n                  </div>\n                  <div class="history-record-actions">\n                    <button class="btn-secondary history-record-copy-btn" type="button" data-history-id="' + detailId + '" data-copy-field="drawPrompt" onclick="copyHistoryRecordField(this)">复制口令</button>\n                    <button class="btn-secondary history-record-copy-btn" type="button" data-history-id="' + detailId + '" data-copy-field="copywriting" onclick="copyHistoryRecordField(this)">复制文案</button>\n                    <button class="btn-secondary history-record-copy-btn" type="button" onclick="toggleHistoryRecordExpanded(this)">展开</button>\n                    <button class="btn-secondary history-record-copy-btn" type="button" data-history-id="' + detailId + '" onclick="openHistoryDetail(this.dataset.historyId)">详情</button>\n                  </div>\n                </div>\n                <div class="history-record-summary">\n                  <div class="history-record-snippet"><label>口令</label><span>' + window.escapeHtml(drawPrompt) + '</span></div>\n                  <div class="history-record-snippet"><label>文案</label><span>' + window.escapeHtml(xhsCopywriting) + '</span></div>\n                  <div class="history-record-result-mini" title="生成结果">' + drawResultHtml + '</div>\n                </div>\n              </div>\n            </div>\n            <div class="history-record-expand">\n              <div class="history-record-content-row">\n                <div class="history-record-block">\n                  <div class="history-record-block-head">\n                    <label>解析提示词</label>\n                    <button class="btn-secondary history-record-copy-btn" type="button" data-history-id="' + detailId + '" data-copy-field="analyzePrompt" onclick="copyHistoryRecordField(this)">复制</button>\n                  </div>\n                  <textarea class="history-record-input ef" readonly>' + window.escapeHtml(analyzePrompt) + '</textarea>\n                </div>\n                <div class="history-record-block">\n                  <div class="history-record-block-head">\n                    <label>生图口令</label>\n                    <button class="btn-secondary history-record-copy-btn" type="button" data-history-id="' + detailId + '" data-copy-field="drawPrompt" onclick="copyHistoryRecordField(this)">复制</button>\n                  </div>\n                  <textarea class="history-record-input ef" readonly>' + window.escapeHtml(drawPrompt) + '</textarea>\n                </div>\n                <div class="history-record-block">\n                  <div class="history-record-block-head">\n                    <label>小红书文案</label>\n                    <button class="btn-secondary history-record-copy-btn" type="button" data-history-id="' + detailId + '" data-copy-field="copywriting" onclick="copyHistoryRecordField(this)">复制</button>\n                  </div>\n                  <textarea class="history-record-input ef" readonly>' + window.escapeHtml(xhsCopywriting) + '</textarea>\n                </div>\n                <div class="history-record-result">\n                  <div class="history-record-result-head">\n                    <label>生成结果</label>\n                    <span>' + drawUrls.length + ' 张</span>\n                  </div>\n                  <div class="history-record-result-content">' + window.buildHistoryDrawResultHtml(r.drawResult, token) + '</div>\n                </div>\n              </div>\n            </div>\n          </article>\n        ';
    }).join('');
  };

  window.changeHistoryPage = function changeHistoryPage(delta) {
    historyCurrentPage += delta;
    window.renderHistory();
  };

  window.setHistoryFilter = function setHistoryFilter(filter) {
    historyActiveFilter = filter || 'all';
    historyCurrentPage = 1;
    window.renderHistory();
  };

  window.setHistorySearch = function setHistorySearch(keyword) {
    historySearchKeyword = keyword || '';
    historyCurrentPage = 1;
    window.renderHistory();
  };

  window.jumpToHistoryPage = function jumpToHistoryPage(page) {
    historyCurrentPage = parseInt(page, 10);
    window.renderHistory();
  };

  window.changeHistoryPageSize = function changeHistoryPageSize(size) {
    historyPageSize = parseInt(size, 10);
    historyCurrentPage = 1;
    window.renderHistory();
  };

  window.openHistoryModal = function openHistoryModal() {
    window.renderHistory();
    document.getElementById('moHistory').classList.add('open');
  };

  window.closeHistoryModal = function closeHistoryModal() {
    document.getElementById('moHistory').classList.remove('open');
  };

  window.drawRecordGalleryState = window.drawRecordGalleryState || {
    search: '',
    model: ''
  };

  window.collectDrawRecordImages = function collectDrawRecordImages() {
    var history = window.getHistoryStorage();
    var token = localStorage.getItem('auth_token') || '';
    var rows = [];
    history.forEach(function eachRecord(record, recordIndex) {
      var urls = window.normalizeDrawResultUrls(record && record.drawResult);
      if (!urls.length) return;
      var timeValue = record.time ? new Date(record.time) : null;
      var timeText = timeValue && !Number.isNaN(timeValue.getTime()) ? timeValue.toLocaleString() : '';
      var normalizedCopy = typeof window.normalizeHistoryCopywriting === 'function'
        ? window.normalizeHistoryCopywriting(record)
        : { full: record.copywritingFull || record.copywriting || '', content: record.copywriting || '' };
      var copywriting = normalizedCopy.full || normalizedCopy.content || '';
      urls.forEach(function eachUrl(url, imageIndex) {
        var safeUrl = window.appendTokenIfNeeded(url, token);
        rows.push({
          id: (record.id || ('record-' + recordIndex)) + '-' + imageIndex,
          recordId: record.id || '',
          imageIndex: imageIndex,
          url: safeUrl,
          rawUrl: url,
          time: timeText,
          drawModel: record.drawModel || record.analyzeModel || '未设置',
          drawSize: record.drawSize || record.aiSize || '-',
          drawPrompt: record.drawPrompt && record.drawPrompt !== '-' ? record.drawPrompt : '',
          copywriting: copywriting,
          sourceImage: window.appendTokenIfNeeded(record.sourceImage || '', token)
        });
      });
    });
    return rows;
  };

  window.getFilteredDrawRecordImages = function getFilteredDrawRecordImages(rows) {
    var state = window.drawRecordGalleryState || { search: '', model: '' };
    var keyword = String(state.search || '').trim().toLowerCase();
    var model = String(state.model || '').trim();
    return (rows || []).filter(function filterRow(row) {
      if (model && row.drawModel !== model) return false;
      if (!keyword) return true;
      return [
        row.time,
        row.drawModel,
        row.drawSize,
        row.drawPrompt,
        row.copywriting
      ].join(' ').toLowerCase().includes(keyword);
    });
  };

  window.renderDrawRecordModelOptions = function renderDrawRecordModelOptions(rows) {
    var select = document.getElementById('drawRecordModelFilter');
    if (!select) return;
    var current = window.drawRecordGalleryState.model || '';
    var models = Array.from(new Set((rows || []).map(function mapModel(row) {
      return String(row.drawModel || '').trim();
    }).filter(Boolean))).sort();
    select.innerHTML = '<option value="">全部模型</option>' + models.map(function option(model) {
      return '<option value="' + window.escapeHtml(model) + '"' + (model === current ? ' selected' : '') + '>' + window.escapeHtml(model) + '</option>';
    }).join('');
  };

  window.buildDrawRecordGalleryHtml = function buildDrawRecordGalleryHtml() {
    var rows = window.collectDrawRecordImages();
    var filtered = window.getFilteredDrawRecordImages(rows);
    var state = window.drawRecordGalleryState || { search: '', model: '' };
    var models = Array.from(new Set(rows.map(function rowModel(row) {
      return String(row.drawModel || '').trim();
    }).filter(Boolean))).sort();
    var historyCount = new Set(filtered.map(function rowRecord(row) { return row.recordId || row.id; })).size;
    var modelCount = new Set(filtered.map(function filteredModel(row) { return row.drawModel; }).filter(Boolean)).size;
    var modelOptions = '<option value="">全部模型</option>' + models.map(function option(model) {
      return '<option value="' + window.escapeHtml(model) + '"' + (model === state.model ? ' selected' : '') + '>' + window.escapeHtml(model) + '</option>';
    }).join('');

    if (!rows.length) {
      return '\n        <section class="draw-record-page">\n          ' + window.buildDrawRecordGalleryHeadHtml(0, 0, 0, modelOptions) + '\n          <div class="draw-record-grid"><div class="draw-record-empty"><strong>还没有生图结果</strong><span>完成生图后，历史里的结果图会自动出现在这里。</span></div></div>\n        </section>\n      ';
    }
    var cardsHtml = '';
    if (!filtered.length) {
      cardsHtml = '<div class="draw-record-empty"><strong>没有匹配的生图</strong><span>换一个关键词或模型筛选，再继续查找历史结果。</span></div>';
    } else {
      cardsHtml = filtered.map(function mapRow(row) {
        var promptText = row.drawPrompt || '';
        var copyText = row.copywriting || '';
        var displayPromptText = promptText || '未记录生图口令';
        
        var historyIdAttr = window.escapeHtml(row.recordId || '');
        var promptButton = row.recordId && promptText && promptText !== '-'
          ? '<button class="draw-record-card-btn" type="button" data-history-id="' + historyIdAttr + '" data-copy-field="drawPrompt" onclick="copyDrawRecordText(this)">口令</button>'
          : '';
          
        var copyButton = row.recordId && copyText && copyText !== '-'
          ? '<button class="draw-record-card-btn" type="button" data-history-id="' + historyIdAttr + '" data-copy-field="copywriting" onclick="copyDrawRecordText(this)">文案</button>'
          : '';
          
        var sourceThumb = row.sourceImage
          ? '<img class="draw-record-source" src="' + window.escapeHtml(row.sourceImage) + '" alt="source">'
          : '';
        var detailButton = row.recordId
          ? '<button class="draw-record-card-btn" type="button" data-history-id="' + window.escapeHtml(row.recordId) + '" onclick="openHistoryDetail(this.dataset.historyId)">详情</button>'
          : '';
        return '\n        <article class="draw-record-card">\n          <button class="draw-record-image-btn" type="button" data-preview-url="' + window.escapeHtml(row.url) + '" onclick="safeOpenUrl(this.dataset.previewUrl)">\n            <img src="' + window.escapeHtml(row.url) + '" alt="generated image" loading="lazy" decoding="async">\n          </button>\n          <div class="draw-record-card-body">\n            <div class="draw-record-card-meta">\n              <span>' + window.escapeHtml(row.drawModel) + '</span>\n              <span>' + window.escapeHtml(row.drawSize) + '</span>\n            </div>\n            <div class="draw-record-card-time">' + window.escapeHtml(row.time) + '</div>\n            <div class="draw-record-card-prompt" title="' + window.escapeHtml(displayPromptText) + '">' + window.escapeHtml(displayPromptText) + '</div>\n            <div class="draw-record-card-foot">\n              <div class="draw-record-source-wrap">' + sourceThumb + '</div>\n              <div class="draw-record-card-actions">\n                ' + promptButton + '\n                ' + copyButton + '\n                ' + detailButton + '\n              </div>\n            </div>\n          </div>\n        </article>\n      ';
      }).join('');
    }
    return '\n      <section class="draw-record-page">\n        ' + window.buildDrawRecordGalleryHeadHtml(filtered.length, historyCount, modelCount, modelOptions) + '\n        <div class="draw-record-grid">' + cardsHtml + '</div>\n      </section>\n    ';
  };

  window.buildDrawRecordGalleryHeadHtml = function buildDrawRecordGalleryHeadHtml(imageCount, historyCount, modelCount, modelOptions) {
    var state = window.drawRecordGalleryState || { search: '', model: '' };
    return '\n      <div class="draw-record-head draw-record-head-inline" style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 16px;">\n        <div style="display: flex; align-items: center; gap: 24px; flex-wrap: wrap;">\n          <div class="draw-record-title-wrap" style="margin: 0;">\n            <span class="draw-record-kicker">DRAW GALLERY</span>\n            <strong>生图记录</strong>\n          </div>\n          <div class="draw-record-stats" style="margin: 0;">\n            <span>生成图 <b>' + imageCount + '</b></span>\n            <span>历史记录 <b>' + historyCount + '</b></span>\n            <span>模型 <b>' + modelCount + '</b></span>\n          </div>\n        </div>\n        <div class="draw-record-toolbar" style="margin: 0; padding: 0; border: none; background: transparent; flex: 1; justify-content: flex-end; min-width: 320px; display: flex; align-items: center; gap: 12px;">\n          <div class="draw-record-search" style="max-width: 280px; flex: 1; margin: 0;">\n            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>\n            <input id="drawRecordSearchInput" type="search" value="' + window.escapeHtml(state.search || '') + '" placeholder="搜索模型 / 口令 / 文案 / 时间" oninput="setDrawRecordSearch(this.value)">\n          </div>\n          <select id="drawRecordModelFilter" class="ef draw-record-select" style="max-width: 140px; margin: 0;" onchange="setDrawRecordModelFilter(this.value)">' + modelOptions + '</select>\n          <button class="btn-secondary draw-record-reset" type="button" style="margin: 0;" onclick="resetDrawRecordFilters()">重置</button>\n        </div>\n      </div>\n    ';
  };

  window.openDrawRecordGallery = function openDrawRecordGallery() {
    if (typeof window.setGalleryView === 'function') {
      window.setGalleryView('draw_records');
    }
  };

  window.closeDrawRecordGallery = function closeDrawRecordGallery() {
    if (typeof window.setGalleryView === 'function') {
      window.setGalleryView('masonry');
    }
  };

  window.renderDrawRecordGallery = function renderDrawRecordGallery() {
    var grid = document.getElementById('drawRecordGrid');
    if (grid) grid.innerHTML = window.buildDrawRecordGalleryHtml();
  };

  window.setDrawRecordSearch = function setDrawRecordSearch(value) {
    window.drawRecordGalleryState.search = value || '';
    if (window.currentGalleryView === 'draw_records' && typeof window.renderImages === 'function') window.renderImages();
    else window.renderDrawRecordGallery();
  };

  window.setDrawRecordModelFilter = function setDrawRecordModelFilter(value) {
    window.drawRecordGalleryState.model = value || '';
    if (window.currentGalleryView === 'draw_records' && typeof window.renderImages === 'function') window.renderImages();
    else window.renderDrawRecordGallery();
  };

  window.resetDrawRecordFilters = function resetDrawRecordFilters() {
    window.drawRecordGalleryState.search = '';
    window.drawRecordGalleryState.model = '';
    var search = document.getElementById('drawRecordSearchInput');
    if (search) search.value = '';
    if (window.currentGalleryView === 'draw_records' && typeof window.renderImages === 'function') window.renderImages();
    else window.renderDrawRecordGallery();
  };

  window.copyDrawRecordText = function copyDrawRecordText(button) {
    var id = button && button.dataset ? (button.dataset.historyId || '') : '';
    var field = button && button.dataset ? (button.dataset.copyField || '') : '';
    var record = window.getHistoryRecordById(id);
    if (!record) {
      window.showToast('未找到对应的记录，无法复制', 'error');
      return;
    }
    var normalizedCopy = window.normalizeHistoryCopywriting(record);
    var text = '';
    var label = '内容';
    if (field === 'drawPrompt') {
      text = record.drawPrompt || '';
      label = '生图口令';
    } else if (field === 'copywriting') {
      text = normalizedCopy.full || normalizedCopy.content || normalizedCopy.title || '';
      label = '小红书文案';
    }
    text = String(text || '').trim();
    if (!text || text === '-') {
      window.showToast('当前暂无可复制的' + label, 'warning');
      return;
    }
    navigator.clipboard.writeText(text).then(function onCopied() {
      window.showToast('已复制' + label, 'success');
    }).catch(function onFailed() {
      window.showToast('复制' + label + '失败', 'error');
    });
  };

  window.clearHistory = async function clearHistory() {
    var ok = await window.confirmAsync('清空生成记录', '确定要清空所有生成记录吗？此操作会同时清空云端记录，且不可恢复。', { confirmText: '清空' });
    if (!ok) return;
    localStorage.removeItem('zrh_imgcopy_history');
    window.clearHistoryOnServer();
    window.renderHistory();
    window.refreshHistoryBadges();
  };

  window.repairAllHistoryCopywriting = async function repairAllHistoryCopywriting() {
    if (historyCopyRepairRunning) return;
    var history = window.getHistoryStorage();
    if (!history.length) {
      window.showToast('当前没有可扫描的生成记录', 'warning');
      return;
    }

    var button = document.getElementById('repairHistoryCopyBtn');
    var originalText = button ? button.textContent : '';
    historyCopyRepairRunning = true;
    if (button) {
      button.disabled = true;
      button.textContent = '扫描中...';
    }

    var localFixed = 0;
    var aiFixed = 0;
    var failed = 0;
    var changed = false;
    var aiCandidates = [];

    try {
      history.forEach(function eachRecord(record) {
        var normalized = window.normalizeHistoryCopywriting(record);
        var nextTitle = normalized.title || '';
        var nextContent = normalized.content || '';
        var nextFull = normalized.full || '';
        var needsLocalUpdate =
          (record.copyTitle || '') !== nextTitle ||
          (record.copywriting || '') !== nextContent ||
          (record.copywritingFull || '') !== nextFull;

        if (needsLocalUpdate) {
          record.copyTitle = nextTitle;
          record.copywriting = nextContent;
          record.copywritingFull = nextFull;
          localFixed += 1;
          changed = true;
        }

        if (!nextFull) {
          var analyzeResult = String(record.analyzeResult || '').trim();
          if (analyzeResult && analyzeResult !== '-') {
            aiCandidates.push(record);
          }
        }
      });

      if (changed) {
        window.setHistoryStorage(history);
      }

      if (aiCandidates.length > 0) {
        var shouldRunAiRepair = await window.confirmAsync('扫描文案', '本地已扫描 ' + history.length + ' 条记录，修复 ' + localFixed + ' 条。还剩 ' + aiCandidates.length + ' 条需要根据解析结果重新生成小红书文案，是否继续自动补全？', { confirmText: '继续补全' });
        if (shouldRunAiRepair) {
          if (button) button.textContent = 'AI补全中...';
          for (var i = 0; i < aiCandidates.length; i += 1) {
            var record = aiCandidates[i];
            var matchedModel = MODEL_REGISTRY.find(function byName(m) { return m.name === record.analyzeModel; })
              || MODEL_REGISTRY.find(function byDefault(m) { return isDefaultAnalyzeModel(m); })
              || MODEL_REGISTRY[0];
            if (!matchedModel) {
              failed += 1;
              continue;
            }
            try {
              var generated = await generateAiCopywritingFromAnalyze(matchedModel.key, record.analyzeResult);
              var parsed = window.parseXhsCopyData(generated);
              var rebuiltFull = window.buildFullXhsCopyText(parsed.title, parsed.content, generated);
              if (parsed.title || parsed.content || rebuiltFull) {
                record.copyTitle = parsed.title || '';
                record.copywriting = parsed.content || '';
                record.copywritingFull = rebuiltFull;
                aiFixed += 1;
                changed = true;
              } else {
                failed += 1;
              }
            } catch (e) {
              console.error('批量修复历史文案失败', e);
              failed += 1;
            }
          }
          if (changed) {
            window.setHistoryStorage(history);
          }
        }
      }

      if (changed) window.persistHistoryBulkToServer(history);
      window.refreshHistoryBadges();
      if (document.getElementById('moHistory') && document.getElementById('moHistory').classList.contains('open')) {
        window.renderHistory();
      }
      var currentId = (document.getElementById('hdPushHomeBtn') && document.getElementById('hdPushHomeBtn').dataset.historyId) || '';
      if (currentId) {
        var refreshed = window.getHistoryRecordById(currentId);
        if (refreshed && document.getElementById('moHistoryDetail') && document.getElementById('moHistoryDetail').classList.contains('open')) {
          window.renderHistoryDetailRecord(refreshed);
        }
      }

      var unresolved = Math.max(0, aiCandidates.length - aiFixed);
      window.showToast('扫描完成：本地修复 ' + localFixed + ' 条，AI补全 ' + aiFixed + ' 条，剩余 ' + (failed || unresolved) + ' 条待处理', (failed || unresolved) ? 'warning' : 'success');
    } finally {
      historyCopyRepairRunning = false;
      if (button) {
        button.disabled = false;
        button.textContent = originalText || '扫描文案';
      }
    }
  };
})();
