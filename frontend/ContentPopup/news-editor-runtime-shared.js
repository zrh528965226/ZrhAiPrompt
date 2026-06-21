(function () {
  window.NewsEditorRuntimeSharedLoaded = true;

  function getModalOpenState() {
    return !!document.getElementById('mo')?.classList.contains('open');
  }

  function getGlobalFn(name) {
    return typeof window[name] === 'function' ? window[name] : null;
  }

  function getSharedRuntimeConfig() {
    return window.__sharedEditorRuntimeConfig || {};
  }

  function mergeObject(base, extra) {
    return Object.assign({}, base || {}, extra || {});
  }

  function getMessages() {
    return mergeObject({
      historyReadError: '读取版本历史失败:',
      historySaveError: '保存版本历史失败:',
      draftSaveError: '保存本地草稿失败:',
      draftClearError: '清理本地草稿失败:',
      draftLoadError: '读取本地草稿失败:',
      openHistoryNoItem: '请先打开一条内容后再查看历史',
      openHistoryForNew: '请先保存这条新内容，再查看历史版本',
      historyEmpty: '还没有可恢复的保存版本。<br>你每次点击“保存”后，这里都会生成一条快照。',
      historySourceDefault: '手动保存',
      historyUntitled: '无标题版本',
      historyNoSummary: '该版本没有摘要内容',
      historyMissing: '历史版本不存在',
      historyPreviewTitle: '版本预览',
      restoreHistoryTitle: '恢复版本',
      restoreHistoryConfirm: '确定将编辑器恢复到这个历史版本吗？恢复后不会立即覆盖内容，需要你再次点击保存。',
      restoreHistoryState: '已恢复历史版本',
      restoreHistoryToast: '已恢复到历史版本，请记得保存',
      restoreDraftState: '已恢复草稿',
      restoreDraftToast: '已恢复本地草稿',
      restoreDraftConfirm: '检测到未保存的本地草稿，是否恢复？',
      deleteCodeBlockConfirm: '即将删除整块代码内容，是否继续？',
      deleteTableBlockConfirm: '即将删除整张表格，是否继续？',
      deleteImageConfirm: '即将删除当前图片，是否继续？',
      deleteGalleryImageConfirm: '当前图片属于图集，删除后会影响整组排版，是否继续？',
      saveBlockedToast: '请先处理必填项后再保存',
      saveWarningConfirm: '检测到以下待完善项，是否仍然继续保存？',
      pasteSanitizedToast: '已按编辑器规范清理粘贴内容',
      validationTitle: '发布前检查',
      validationEmpty: '当前内容通过基础检查',
      validationErrorPrefix: '错误',
      validationWarningPrefix: '提醒',
      importSuccessToast: '已导入到当前编辑器',
      exportSuccessToast: '已开始导出当前内容',
      aiWritingMissingConfig: '未检测到 AI 写作配置，请先在系统设置中配置 DeepSeek',
      aiWritingRouteMissing: 'AI 写作接口尚未生效，请先重启服务',
      aiWritingFailed: 'AI 写作请求失败，请稍后重试',
      aiWritingEmpty: 'AI 未返回可用结果',
      aiWritingApplied: '已写回编辑器'
    }, getSharedRuntimeConfig().messages);
  }

  window.configureSharedEditorRuntimeConfig = function configureSharedEditorRuntimeConfig(config = {}) {
    const prev = getSharedRuntimeConfig();
    window.__sharedEditorRuntimeConfig = {
      ...prev,
      ...config,
      stateGetters: mergeObject(prev.stateGetters, config.stateGetters),
      stateSetters: mergeObject(prev.stateSetters, config.stateSetters),
      messages: mergeObject(prev.messages, config.messages)
    };
  };

  function getSharedState(name, fallback = null) {
    const getter = getSharedRuntimeConfig().stateGetters?.[name];
    if (typeof getter === 'function') {
      try {
        return getter();
      } catch (err) {
        return fallback;
      }
    }
    return typeof window[name] !== 'undefined' ? window[name] : fallback;
  }

  function setSharedState(name, value) {
    const setter = getSharedRuntimeConfig().stateSetters?.[name];
    if (typeof setter === 'function') {
      setter(value);
      return value;
    }
    window[name] = value;
    return value;
  }

  function getCurrentEditorItem() {
    const getter = getSharedRuntimeConfig().getCurrentItem;
    if (typeof getter === 'function') {
      try {
        return getter();
      } catch (err) {
        return null;
      }
    }
    return null;
  }

  function getEditorDraftPrefix() {
    return getSharedRuntimeConfig().draftPrefix || 'editor_draft_';
  }

  function getEditorHistoryPrefix() {
    return getSharedRuntimeConfig().historyPrefix || 'editor_history_';
  }

  function getEditorHistoryLimit() {
    return Number(getSharedRuntimeConfig().historyLimit || 20);
  }

  function getBadgeOptions() {
    const getter = getSharedRuntimeConfig().getBadgeOptions;
    if (typeof getter === 'function') {
      try {
        const result = getter();
        return Array.isArray(result) ? result : [];
      } catch (err) {
        return [];
      }
    }
    return Array.isArray(window.allBadgeOptions) ? window.allBadgeOptions : [];
  }

  window.appendTokenToImageUrl = function appendTokenToImageUrl(src, token = '') {
    const raw = String(src || '').trim();
    if (!raw || raw.startsWith('http') || raw.startsWith('data:') || raw.startsWith('blob:')) return raw;
    try {
      const [base, query = ''] = raw.split('?');
      const params = new URLSearchParams(query);
      params.delete('token');
      if (token) params.set('token', token);
      const finalQuery = params.toString();
      return finalQuery ? `${base}?${finalQuery}` : base;
    } catch (err) {
      return raw;
    }
  };

  window.buildEditorImageSrc = function buildEditorImageSrc(src, token = '', preferThumb = false) {
    const raw = String(src || '').trim();
    if (!raw) return '';
    if (raw.startsWith('http') || raw.startsWith('data:') || raw.startsWith('blob:')) return raw;
    let normalized = raw.replace(/\?token=[^&]+/g, '');
    if (preferThumb) normalized = normalized.replace(/^(?:\.\/)?img\//, 'img_thumb/');
    else normalized = normalized.replace(/^(?:\.\/)?img_thumb\//, 'img/');
    return window.appendTokenToImageUrl(normalized, token);
  };

  window.buildNewsImageSrc = function buildNewsImageSrc(src, token = '', preferThumb = false) {
    return window.buildEditorImageSrc(src, token, preferThumb);
  };

  function normalizeEditorImageMode(mode) {
    return ['editor-image-inline', 'editor-image-center', 'editor-image-wide'].includes(mode) ? mode : 'editor-image-center';
  }

  function normalizeEditorImageRatio(ratio) {
    return ['original', 'square', 'landscape', 'portrait'].includes(ratio) ? ratio : 'original';
  }

  function normalizeEditorGalleryLayout(layout) {
    return ['grid', 'slider', 'compare'].includes(layout) ? layout : 'grid';
  }



  function normalizeEditorPublishStatus(status) {
    return ['draft', 'scheduled', 'published', 'archived'].includes(status) ? status : 'draft';
  }

  function normalizeEditorPublishAt(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return '';
    const offset = date.getTimezoneOffset();
    const localDate = new Date(date.getTime() - offset * 60000);
    return localDate.toISOString().slice(0, 16);
  }

  function normalizeEditorSlug(value) {
    return String(value || '')
      .trim()
      .toLowerCase()
      .replace(/[\u4e00-\u9fa5]+/g, '')
      .replace(/[^a-z0-9\s-]/g, ' ')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 80);
  }

  function normalizeEditorSeoKeywords(value) {
    return String(value || '')
      .replace(/，/g, ',')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .filter((item, index, list) => list.indexOf(item) === index)
      .slice(0, 12)
      .join(', ');
  }

  function buildEditorPlainTextHtml(text) {
    const raw = String(text || '').replace(/\r\n/g, '\n');
    if (!raw.trim()) return '';
    const esc = typeof window.esc === 'function'
      ? window.esc
      : (value) => String(value || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return raw
      .split(/\n{2,}/)
      .map((block) => `<p>${esc(block).replace(/\n/g, '<br>')}</p>`)
      .join('');
  }

  function escapeEditorInlineHtml(text) {
    return typeof window.esc === 'function'
      ? window.esc(text || '')
      : String(text || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function normalizeEditorInlineMarkdown(text) {
    const escaped = escapeEditorInlineHtml(text || '');
    return escaped
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/__([^_]+)__/g, '<strong>$1</strong>')
      .replace(/(^|[^\*])\*([^*]+)\*/g, '$1<em>$2</em>')
      .replace(/(^|[^_])_([^_]+)_/g, '$1<em>$2</em>')
      .replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_match, label, url) => {
        const href = String(url || '').trim();
        return `<a href="${escapeEditorInlineHtml(href)}">${label}</a>`;
      });
  }

  function buildEditorMarkdownHtml(markdown) {
    const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
    const parts = [];
    let codeFence = null;
    let codeLines = [];
    let listType = '';
    let listItems = [];
    let paragraphLines = [];

    function flushParagraph() {
      if (!paragraphLines.length) return;
      parts.push(`<p>${paragraphLines.map((line) => normalizeEditorInlineMarkdown(line)).join('<br>')}</p>`);
      paragraphLines = [];
    }

    function flushList() {
      if (!listItems.length || !listType) return;
      parts.push(`<${listType}>${listItems.map((item) => `<li>${normalizeEditorInlineMarkdown(item)}</li>`).join('')}</${listType}>`);
      listItems = [];
      listType = '';
    }

    function flushCodeFence() {
      if (!codeFence) return;
      const lang = escapeEditorInlineHtml(codeFence || 'plaintext');
      const code = escapeEditorInlineHtml(codeLines.join('\n'));
      parts.push(`<pre class="editor-code-block" data-lang="${lang}" data-wrap="false"><code>${code}</code></pre>`);
      codeFence = null;
      codeLines = [];
    }

    lines.forEach((rawLine) => {
      const line = String(rawLine || '');
      const fenceMatch = line.match(/^(```|~~~)\s*([\w-]+)?\s*$/);
      if (fenceMatch) {
        flushParagraph();
        flushList();
        if (codeFence) flushCodeFence();
        else {
          codeFence = fenceMatch[2] || 'plaintext';
          codeLines = [];
        }
        return;
      }
      if (codeFence) {
        codeLines.push(line);
        return;
      }
      if (!line.trim()) {
        flushParagraph();
        flushList();
        return;
      }
      const headingMatch = line.match(/^(#{1,5})\s+(.*)$/);
      if (headingMatch) {
        flushParagraph();
        flushList();
        parts.push(`<h${headingMatch[1].length}>${normalizeEditorInlineMarkdown(headingMatch[2])}</h${headingMatch[1].length}>`);
        return;
      }
      if (/^(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line.trim())) {
        flushParagraph();
        flushList();
        parts.push('<hr>');
        return;
      }
      const imageMatch = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
      if (imageMatch) {
        flushParagraph();
        flushList();
        if (typeof window.buildEditorImageTag === 'function') {
          parts.push(window.buildEditorImageTag(imageMatch[2], '', 'editor-image-center', { alt: imageMatch[1] || '' }));
        } else {
          parts.push(`<p><img src="${escapeEditorInlineHtml(imageMatch[2])}" alt="${escapeEditorInlineHtml(imageMatch[1] || '')}"></p>`);
        }
        return;
      }
      const orderedMatch = line.match(/^\d+\.\s+(.*)$/);
      if (orderedMatch) {
        flushParagraph();
        if (listType && listType !== 'ol') flushList();
        listType = 'ol';
        listItems.push(orderedMatch[1]);
        return;
      }
      const unorderedMatch = line.match(/^[-*+]\s+(.*)$/);
      if (unorderedMatch) {
        flushParagraph();
        if (listType && listType !== 'ul') flushList();
        listType = 'ul';
        listItems.push(unorderedMatch[1]);
        return;
      }
      const quoteMatch = line.match(/^>\s?(.*)$/);
      if (quoteMatch) {
        flushParagraph();
        flushList();
        parts.push(`<blockquote><p>${normalizeEditorInlineMarkdown(quoteMatch[1])}</p></blockquote>`);
        return;
      }
      paragraphLines.push(line);
    });

    flushParagraph();
    flushList();
    flushCodeFence();
    return parts.join('');
  }

  function downloadEditorBlob(filename, mimeType, content) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  function unwrapEditorNode(node) {
    if (!node?.parentNode) return;
    while (node.firstChild) node.parentNode.insertBefore(node.firstChild, node);
    node.remove();
  }

  function getEditorParagraphMetrics(text) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    return {
      text: clean,
      length: clean.length
    };
  }

  function getEditorValidationSummaryText(issues = []) {
    return issues.map((issue) => `- ${issue.message}`).join('\n');
  }

  function getEditorImageFigure(img) {
    return img?.closest?.('figure.editor-figure') || null;
  }

  function getEditorImageGallery(img) {
    return getEditorImageFigure(img)?.closest?.('.editor-image-grid') || null;
  }

  function getEditorImageCaptionNode(img) {
    return getEditorImageFigure(img)?.querySelector('.editor-image-caption') || null;
  }

  function getEditorImageMode(img) {
    const figure = getEditorImageFigure(img);
    if (figure?.dataset.imageMode) return normalizeEditorImageMode(figure.dataset.imageMode);
    if (img?.classList.contains('editor-image-inline')) return 'editor-image-inline';
    if (img?.classList.contains('editor-image-wide')) return 'editor-image-wide';
    return 'editor-image-center';
  }

  function getEditorImageRatio(img) {
    return normalizeEditorImageRatio(getEditorImageFigure(img)?.dataset.imageRatio || img?.dataset.imageRatio || 'original');
  }

  function syncEditorImageCaptionState(img) {
    const captionNode = getEditorImageCaptionNode(img);
    if (!captionNode) return;
    const hasCaption = !!String(captionNode.textContent || '').trim();
    captionNode.classList.toggle('is-empty', !hasCaption);
  }

  function ensureEditorImageFigure(img) {
    if (!img) return null;
    const existingFigure = getEditorImageFigure(img);
    if (existingFigure) {
      existingFigure.dataset.imageMode = getEditorImageMode(img);
      existingFigure.dataset.imageRatio = getEditorImageRatio(img);
      syncEditorImageCaptionState(img);
      return existingFigure;
    }
    const figure = document.createElement('figure');
    const caption = document.createElement('figcaption');
    const mode = getEditorImageMode(img);
    const ratio = getEditorImageRatio(img);
    const captionText = String(img.dataset.caption || img.getAttribute('title') || '').trim();
    figure.className = `editor-figure ${mode}`;
    figure.dataset.imageMode = mode;
    figure.dataset.imageRatio = ratio;
    caption.className = `editor-image-caption${captionText ? '' : ' is-empty'}`;
    caption.setAttribute('data-placeholder', '添加图片说明');
    caption.textContent = captionText;
    img.classList.remove('editor-image-inline', 'editor-image-center', 'editor-image-wide');
    img.classList.add('editor-media-image');
    img.after(figure);
    figure.appendChild(img);
    figure.appendChild(caption);
    return figure;
  }

  function setEditorImageCaption(img, caption) {
    const figure = ensureEditorImageFigure(img);
    const captionNode = figure?.querySelector('.editor-image-caption');
    if (!captionNode) return;
    captionNode.textContent = String(caption || '').trim();
    syncEditorImageCaptionState(img);
  }

  window.buildEditorImageTag = function buildEditorImageTag(path, token = '', className = 'editor-image-center', options = {}) {
    const rawPath = String(path || '').trim();
    if (!rawPath || typeof window.escAttr !== 'function') return '';
    const displaySrc = window.buildEditorImageSrc(rawPath, token, false) || rawPath;
    const imageMode = normalizeEditorImageMode(String(className || '').trim());
    const imageRatio = normalizeEditorImageRatio(String(options.ratio || 'original').trim());
    const alt = String(options.alt || '').trim();
    const caption = String(options.caption || '').trim();
    return `<figure class="editor-figure ${window.escAttr(imageMode)}" data-image-mode="${window.escAttr(imageMode)}" data-image-ratio="${window.escAttr(imageRatio)}"><img class="editor-media-image" src="${window.escAttr(displaySrc)}" data-raw-src="${window.escAttr(rawPath)}" alt="${window.escAttr(alt)}"><figcaption class="editor-image-caption${caption ? '' : ' is-empty'}" data-placeholder="添加图片说明">${typeof window.esc === 'function' ? window.esc(caption) : caption}</figcaption></figure>`;
  };



  window.processContentHtml = function processContentHtml(html) {
    if (!html) return '';
    const clean = window.DOMPurify
      ? window.DOMPurify.sanitize(String(html), {
        ALLOWED_TAGS: ['p', 'br', 'div', 'span', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'blockquote', 'pre', 'code', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'a', 'img', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr'],
        ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'class', 'style', 'target', 'rel', 'data-raw-src', 'data-checked', 'data-lang', 'data-wrap', 'data-callout-type', 'data-image-mode', 'data-image-ratio', 'data-gallery-layout', 'data-placeholder', 'colspan', 'rowspan']
      })
      : String(html);
    const token = localStorage.getItem('auth_token') || '';
    const container = document.createElement('div');
    container.innerHTML = clean;
    container.querySelectorAll('*').forEach((node) => {
      Array.from(node.attributes || []).forEach((attr) => {
        if (/^on/i.test(attr.name)) node.removeAttribute(attr.name);
      });
    });
    container.querySelectorAll('a').forEach((link) => {
      const href = (link.getAttribute('href') || '').trim();
      if (/^\s*javascript:/i.test(href)) {
        link.removeAttribute('href');
      } else if (href) {
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
      }
    });
    container.querySelectorAll('img').forEach((img) => {
      const rawSrc = (img.getAttribute('data-raw-src') || img.getAttribute('src') || '').trim().replace(/\?token=[^&]+/g, '');
      const finalSrc = window.buildEditorImageSrc(rawSrc, token, false);
      if (!finalSrc) {
        img.remove();
        return;
      }
      img.setAttribute('src', finalSrc);
      img.setAttribute('data-raw-src', rawSrc);
      img.removeAttribute('onerror');
    });
    container.querySelectorAll('img').forEach((img) => {
      if (img.closest('figure.editor-figure')) return;
      ensureEditorImageFigure(img);
    });
    container.querySelectorAll('figure.editor-figure img').forEach((img) => {
      const figure = getEditorImageFigure(img);
      if (!figure) return;
      figure.dataset.imageMode = 'editor-image-center';
      figure.dataset.imageRatio = 'landscape';
      figure.className = 'editor-figure editor-image-center';
      img.classList.remove('editor-image-inline', 'editor-image-center', 'editor-image-wide');
      img.classList.add('editor-media-image');
      syncEditorImageCaptionState(img);
    });
    container.querySelectorAll('.editor-image-grid').forEach((grid) => {
      grid.dataset.galleryLayout = normalizeEditorGalleryLayout(grid.dataset.galleryLayout || 'grid');
    });
    return container.innerHTML;
  };

  window.renderBadgeCheckboxes = function renderBadgeCheckboxes(selectedBadges) {
    const badges = getBadgeOptions();
    if (!badges.length || typeof window.esc !== 'function' || typeof window.escAttr !== 'function') return '';
    const selectedSet = new Set(Array.isArray(selectedBadges) ? selectedBadges : []);
    return badges.map((badge) => `
        <label style="display:flex;align-items:center;gap:4px;font-size:0.8rem;color:var(--t1);cursor:pointer;">
            <input type="checkbox" class="badge-cb" value="${window.escAttr(badge)}" ${selectedSet.has(badge) ? 'checked' : ''}>
            ${window.esc(badge)}
        </label>
    `).join('');
  };

  window.renderThumbs = function renderThumbs(imgs) {
    const list = Array.isArray(imgs) ? imgs.filter(Boolean) : [];
    const renderItem = getSharedRuntimeConfig().renderThumbItem;
    if (typeof renderItem !== 'function') {
      return '<div id="thumbRow" class="thumb-row"></div>';
    }
    return `<div id="thumbRow" class="thumb-row">${list.map((src, index) => {
      try {
        return renderItem({ src, index, imgs: list.slice() }) || '';
      } catch (err) {
        return '';
      }
    }).join('')}</div>`;
  };

  window.refreshThumbs = function refreshThumbs() {
    const val = document.getElementById('edImgs')?.value.trim() || '';
    const imgs = val ? val.split(',').map((s) => s.trim()).filter(Boolean) : [];
    const thumbContainer = document.getElementById('thumbContainer');
    if (thumbContainer) thumbContainer.innerHTML = window.renderThumbs(imgs);

    window.updateEditorStats?.();
  };

  window.getEditorImageList = function getEditorImageList() {
    const raw = document.getElementById('edImgs')?.value.trim() || '';
    return raw ? raw.split(',').map((s) => s.trim()).filter(Boolean) : [];
  };

  window.setEditorImageList = function setEditorImageList(imgs, { markDirty: shouldMarkDirty = true } = {}) {
    const edImgs = document.getElementById('edImgs');
    if (!edImgs) return;
    edImgs.value = Array.isArray(imgs) ? imgs.filter(Boolean).join(', ') : '';
    window.refreshThumbs?.();
    if (shouldMarkDirty) window.markEditorDirty?.();
  };

  window.reorderEditorThumbs = function reorderEditorThumbs(fromIndex, toIndex) {
    const imgs = window.getEditorImageList?.() || [];
    const from = Number(fromIndex);
    const to = Number(toIndex);
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= imgs.length || to >= imgs.length || from === to) return false;
    const [moved] = imgs.splice(from, 1);
    imgs.splice(to, 0, moved);
    window.setEditorImageList?.(imgs);
    window.showToast?.(to === 0 ? '已更新封面顺序' : '已调整图片顺序');
    return true;
  };



  window.buildModalFromTemplate = function buildModalFromTemplate(template, note, isNew) {
    const normalized = {
      title: '',
      summary: '',
      badges: [],
      imgs: [],
      tags: [],
      status: 'draft',
      publishAt: '',
      slug: '',
      metaDescription: '',
      seoKeywords: '',
      ...note
    };
    const formatDate = getSharedRuntimeConfig().formatDate || getGlobalFn('fmtDate') || ((value) => String(value));
    const imgsVal = (normalized.imgs || []).join(', ');
    const thumbs = window.renderThumbs(normalized.imgs || []);
    const badges = window.renderBadgeCheckboxes(normalized.badges || []);
    const meta = !isNew
      ? `<div style="margin-left:auto;font-size:.75rem;color:var(--t3);text-align:right;line-height:1.5;">创建: ${formatDate(normalized.createdAt)}<br>更新: ${formatDate(normalized.updatedAt)}</div>`
      : '';
    return String(template || '')
      .replace('{{title}}', typeof window.escAttr === 'function' ? window.escAttr(normalized.title || '') : (normalized.title || ''))
      .replace('{{summary}}', typeof window.esc === 'function' ? window.esc(normalized.summary || '') : (normalized.summary || ''))
      .replace('{{tags}}', typeof window.escAttr === 'function' ? window.escAttr((normalized.tags || []).join(', ')) : (normalized.tags || []).join(', '))
      .replace('{{imgsVal}}', typeof window.escAttr === 'function' ? window.escAttr(imgsVal) : imgsVal)
      .replace('{{publishAt}}', typeof window.escAttr === 'function' ? window.escAttr(normalizeEditorPublishAt(normalized.publishAt)) : normalizeEditorPublishAt(normalized.publishAt))
      .replace('{{slug}}', typeof window.escAttr === 'function' ? window.escAttr(normalizeEditorSlug(normalized.slug || '')) : normalizeEditorSlug(normalized.slug || ''))
      .replace('{{metaDescription}}', typeof window.esc === 'function' ? window.esc(normalized.metaDescription || '') : (normalized.metaDescription || ''))
      .replace('{{seoKeywords}}', typeof window.escAttr === 'function' ? window.escAttr(normalizeEditorSeoKeywords(normalized.seoKeywords || '')) : normalizeEditorSeoKeywords(normalized.seoKeywords || ''))
      .replace('{{statusDraftSelected}}', normalizeEditorPublishStatus(normalized.status) === 'draft' ? 'selected' : '')
      .replace('{{statusScheduledSelected}}', normalizeEditorPublishStatus(normalized.status) === 'scheduled' ? 'selected' : '')
      .replace('{{statusPublishedSelected}}', normalizeEditorPublishStatus(normalized.status) === 'published' ? 'selected' : '')
      .replace('{{statusArchivedSelected}}', normalizeEditorPublishStatus(normalized.status) === 'archived' ? 'selected' : '')
      .replace('{{thumbs}}', thumbs)
      .replace('{{content}}', '')
      .replace('{{badges}}', badges)
      .replace('{{meta}}', meta);
  };

  window.setEditorSaveState = function setEditorSaveState(state = 'saved', text = '') {
    const el = document.getElementById('editorSaveState');
    if (!el) return;
    const fallbackText = {
      saved: '已保存',
      dirty: '未保存',
      saving: '保存中',
      draft: '新建草稿',
      error: '保存失败'
    };
    el.dataset.state = state;
    el.textContent = text || fallbackText[state] || '已保存';
  };

  window.sanitizeEditorPastedHtml = function sanitizeEditorPastedHtml(html) {
    const raw = String(html || '').trim();
    if (!raw) return '';
    const clean = typeof DOMPurify !== 'undefined'
      ? DOMPurify.sanitize(raw, {
        ALLOWED_TAGS: ['p', 'br', 'div', 'span', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'blockquote', 'pre', 'code', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'a', 'img', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr'],
        ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'target', 'rel', 'colspan', 'rowspan']
      })
      : raw;
    const container = document.createElement('div');
    container.innerHTML = clean;
    container.querySelectorAll('script, style, meta, link').forEach((node) => node.remove());
    container.querySelectorAll('*').forEach((node) => {
      Array.from(node.attributes).forEach((attr) => {
        const name = attr.name.toLowerCase();
        const value = attr.value || '';
        if (name === 'style' || name === 'id' || name === 'lang' || name.startsWith('on') || name.startsWith('data-') || name === 'dir') {
          node.removeAttribute(attr.name);
          return;
        }
        if (name === 'class') {
          const keep = value.split(/\s+/).filter((cls) => cls.startsWith('editor-'));
          if (keep.length) node.setAttribute('class', keep.join(' '));
          else node.removeAttribute('class');
          return;
        }
        if (name === 'href' && !String(value).trim()) {
          node.removeAttribute(attr.name);
        }
      });
      if (node.tagName === 'SPAN' && !node.attributes.length) unwrapEditorNode(node);
    });
    return window.processContentHtml?.(container.innerHTML) || container.innerHTML;
  };

  window.collectEditorValidationResult = function collectEditorValidationResult() {
    const edContent = document.getElementById('edContent');
    const edTitle = document.getElementById('edTitle');
    const edSummary = document.getElementById('edSummary');
    const edImgs = document.getElementById('edImgs');
    const container = document.createElement('div');
    const html = edContent?.innerHTML || '';
    container.innerHTML = html;
    const plain = typeof window.toPlainText === 'function' ? window.toPlainText(html) : '';
    const title = String(edTitle?.value || '').trim();
    const summary = String(edSummary?.value || '').trim();
    const imgs = (edImgs?.value || '').split(',').map((item) => item.trim()).filter(Boolean);
    const issues = [];
    const paragraphMetrics = Array.from(container.querySelectorAll('p, li, blockquote')).map((node) => getEditorParagraphMetrics(node.textContent || ''));
    const longParagraphCount = paragraphMetrics.filter((item) => item.length >= 140).length;
    const emptyLinkCount = Array.from(container.querySelectorAll('a')).filter((node) => !String(node.getAttribute('href') || '').trim()).length;
    const imageAltMissingCount = Array.from(container.querySelectorAll('img')).filter((node) => !String(node.getAttribute('alt') || '').trim()).length;
    if (!title) issues.push({ level: 'error', message: '标题未填写' });
    else if (title.length > 80) issues.push({ level: 'error', message: `标题过长，当前 ${title.length} 字，建议控制在 80 字以内` });
    else if (title.length < 6 || title.length > 60) issues.push({ level: 'warning', message: `标题字数为 ${title.length}，建议保持在 6-60 字` });
    if (!plain && !container.querySelector('img, table, pre, .editor-callout')) issues.push({ level: 'error', message: '正文为空' });
    if (!summary) issues.push({ level: 'warning', message: '摘要未填写' });
    if (!imgs.length) issues.push({ level: 'warning', message: '封面未设置' });
    if (emptyLinkCount) issues.push({ level: 'error', message: `存在 ${emptyLinkCount} 个空链接，请补全或取消链接` });
    if (imageAltMissingCount) issues.push({ level: 'warning', message: `存在 ${imageAltMissingCount} 张图片未填写 Alt 文本` });
    return {
      titleLength: title.length,
      summaryLength: summary.length,
      wordCount: plain.length,
      readMinutes: Math.max(1, Math.ceil(Math.max(plain.length, 1) / 380)),
      longParagraphCount,
      emptyLinkCount,
      imageAltMissingCount,
      issues,
      errors: issues.filter((item) => item.level === 'error'),
      warnings: issues.filter((item) => item.level === 'warning')
    };
  };

  window.renderEditorValidationSummary = function renderEditorValidationSummary() {
    const messages = getMessages();
    const result = window.collectEditorValidationResult?.();
    const list = document.getElementById('editorValidationList');
    const badge = document.getElementById('editorValidationBadge');
    if (!result) return;
    const count = result.issues.length;
    if (badge) {
      badge.textContent = count ? `${result.errors.length}/${result.warnings.length}` : '通过';
      badge.dataset.state = result.errors.length ? 'error' : (result.warnings.length ? 'warning' : 'ok');
    }
    if (list) {
      list.innerHTML = count
        ? result.issues.map((issue) => `<div class="editor-validation-item is-${issue.level}"><strong>${issue.level === 'error' ? messages.validationErrorPrefix : messages.validationWarningPrefix}</strong><span>${typeof window.esc === 'function' ? window.esc(issue.message) : issue.message}</span></div>`).join('')
        : `<div class="editor-validation-empty">${messages.validationEmpty}</div>`;
    }
  };

  window.canProceedEditorSave = function canProceedEditorSave() {
    const messages = getMessages();
    const result = window.collectEditorValidationResult?.();
    window.renderEditorValidationSummary?.();
    if (!result) return true;
    if (result.errors.length) {
      window.showToast?.(messages.saveBlockedToast);
      return false;
    }
    if (result.warnings.length) {
      return window.confirm(`${messages.saveWarningConfirm}\n\n${getEditorValidationSummaryText(result.warnings)}`);
    }
    return true;
  };

  window.getEditorLeaveReminderText = function getEditorLeaveReminderText() {
    const result = window.collectEditorValidationResult?.();
    if (!result) return '';
    const primary = result.errors.concat(result.warnings).slice(0, 3);
    return primary.length ? `当前还有待完善项：${primary.map((item) => item.message).join('；')}` : '';
  };

  window.updateEditorStats = function updateEditorStats() {
    const edContent = document.getElementById('edContent');
    const edImgs = document.getElementById('edImgs');
    const edTags = document.getElementById('edTags');
    if (!edContent || typeof window.toPlainText !== 'function') return;
    const html = edContent.innerHTML || '';
    const plain = window.toPlainText(html);
    const container = document.createElement('div');
    container.innerHTML = html;
    const blockCount = container.querySelectorAll('p, div, li, blockquote, h1, h2, h3, h4, h5, h6, pre').length;
    const contentImageCount = container.querySelectorAll('img').length;
    const galleryImageCount = (edImgs?.value || '').split(',').map((s) => s.trim()).filter(Boolean).length;
    const wordCountEl = document.getElementById('editorWordCount');
    const paragraphCountEl = document.getElementById('editorParagraphCount');
    const imageCountEl = document.getElementById('editorImageCount');
    const tagCountEl = document.getElementById('editorTagCount');
    const readTimeEl = document.getElementById('editorReadTime');
    const titleCountEl = document.getElementById('editorTitleCount');
    const summaryCountEl = document.getElementById('editorSummaryCount');
    const longParagraphEl = document.getElementById('editorLongParagraphCount');
    const validation = window.collectEditorValidationResult?.();
    const titleLength = String(document.getElementById('edTitle')?.value || '').trim().length;
    const summaryLength = String(document.getElementById('edSummary')?.value || '').trim().length;
    const paragraphMetrics = Array.from(container.querySelectorAll('p, li, blockquote')).map((node) => getEditorParagraphMetrics(node.textContent || ''));
    const longParagraphCount = paragraphMetrics.filter((item) => item.length >= 140).length;
    if (wordCountEl) wordCountEl.textContent = String(plain.length);
    if (paragraphCountEl) paragraphCountEl.textContent = String(blockCount || (plain ? 1 : 0));
    if (imageCountEl) imageCountEl.textContent = String(Math.max(contentImageCount, galleryImageCount));
    if (readTimeEl) readTimeEl.textContent = `${Math.max(1, Math.ceil(Math.max(plain.length, 1) / 380))} 分钟`;
    if (titleCountEl) titleCountEl.textContent = String(titleLength);
    if (summaryCountEl) summaryCountEl.textContent = String(summaryLength);
    if (longParagraphEl) longParagraphEl.textContent = String(longParagraphCount);
    if (tagCountEl && typeof window.countTags === 'function') {
      tagCountEl.textContent = String(window.countTags(edTags?.value || ''));
    }
    if (validation) window.renderEditorValidationSummary?.();
  };

  window.markEditorDirty = function markEditorDirty() {
    setSharedState('editorDirty', true);
    window.setEditorSaveState?.('dirty');
    window.updateEditorStats?.();
    window.saveEditorDraft?.();
  };

  window.syncEditorTags = function syncEditorTags(tags, { markDirty: shouldMarkDirty = false } = {}) {
    const edTags = document.getElementById('edTags');
    if (!edTags || typeof window.parseTagValues !== 'function') return;
    edTags.value = window.parseTagValues(Array.isArray(tags) ? tags.join(',') : tags).join(', ');
    window.renderEditorTagChips?.();
    window.updateEditorStats?.();
    if (shouldMarkDirty) window.markEditorDirty?.();
  };

  window.renderEditorTagChips = function renderEditorTagChips() {
    const edTags = document.getElementById('edTags');
    const chipWrap = document.getElementById('editorTagChips');
    if (!edTags || !chipWrap || typeof window.parseTagValues !== 'function' || typeof window.esc !== 'function' || typeof window.escAttr !== 'function') return;
    const tags = window.parseTagValues(edTags.value);
    if (!tags.length) {
      chipWrap.innerHTML = '<span class="news-cover-hint">暂无标签</span>';
      return;
    }
    chipWrap.innerHTML = tags.map((tag) => `
      <span class="news-tag-chip">
        <span>${window.esc(tag)}</span>
        <button type="button" aria-label="删除标签 ${window.escAttr(tag)}" data-remove-tag="${window.escAttr(tag)}">×</button>
      </span>
    `).join('');
  };

  window.addEditorTag = function addEditorTag(rawTag) {
    const value = String(rawTag || '').trim();
    if (!value) return;
    const edTags = document.getElementById('edTags');
    if (!edTags) return;
    window.syncEditorTags?.(`${edTags.value},${value}`, { markDirty: true });
    const tagInput = document.getElementById('edTagInput');
    if (tagInput) tagInput.value = '';
  };

  window.removeEditorTag = function removeEditorTag(tagValue) {
    const edTags = document.getElementById('edTags');
    if (!edTags || typeof window.parseTagValues !== 'function') return;
    const next = window.parseTagValues(edTags.value).filter((tag) => tag !== tagValue);
    window.syncEditorTags?.(next.join(', '), { markDirty: true });
  };

  window.insertEditorHtml = function insertEditorHtml(html, { focus = true } = {}) {
    if (focus) window.focusEditor?.();
    document.execCommand('insertHTML', false, html);
    window.markEditorDirty?.();
    window.refreshEditorOutline?.(true);
    window.refreshEditorCommandUi?.();
  };

  window.insertEditorChecklist = function insertEditorChecklist() {
    window.insertEditorHtml?.('<ul class="editor-checklist"><li data-checked="false">待办事项</li><li data-checked="false">待办事项</li></ul><p><br></p>');
  };

  window.toggleEditorChecklistItem = function toggleEditorChecklistItem(item) {
    if (!item) return;
    item.dataset.checked = item.dataset.checked === 'true' ? 'false' : 'true';
    window.markEditorDirty?.();
  };

  window.insertEditorCodeBlock = function insertEditorCodeBlock() {
    const rawLang = window.prompt('请输入代码语言，例如 js / ts / html / css', 'plaintext');
    if (rawLang === null) return;
    const lang = String(rawLang || 'plaintext').trim().toLowerCase().replace(/[^\w-]+/g, '') || 'plaintext';
    window.insertEditorHtml?.(`<pre class="editor-code-block" data-lang="${lang}" data-wrap="false"><code>在这里输入代码</code></pre><p><br></p>`);
  };

  window.insertEditorTable = function insertEditorTable() {
    const rowInput = window.prompt('请输入表格行数', '3');
    if (rowInput === null) return;
    const colInput = window.prompt('请输入表格列数', '3');
    if (colInput === null) return;
    const parsedRows = parseInt(String(rowInput).trim(), 10);
    const parsedCols = parseInt(String(colInput).trim(), 10);
    if (!Number.isFinite(parsedRows) || !Number.isFinite(parsedCols)) {
      window.showToast?.('请输入有效的表格行列数', 'error');
      return;
    }
    const rows = Math.min(Math.max(parsedRows, 2), 8);
    const cols = Math.min(Math.max(parsedCols, 2), 6);
    const useHeader = window.confirm('是否创建表头行？');
    const headerCells = Array.from({ length: cols }, (_, i) => `<th>表头${i + 1}</th>`).join('');
    const bodyRows = Array.from({ length: useHeader ? rows - 1 : rows }, () => `<tr>${Array.from({ length: cols }, () => '<td>内容</td>').join('')}</tr>`).join('');
    const thead = useHeader ? `<thead><tr>${headerCells}</tr></thead>` : '';
    window.insertEditorHtml?.(`<table>${thead}<tbody>${bodyRows}</tbody></table><p><br></p>`);
  };

  window.insertEditorCallout = function insertEditorCallout() {
    const typeMap = {
      info: '信息',
      note: '提示',
      success: '成功',
      warning: '警告',
      danger: '错误'
    };
    const rawType = window.prompt('请输入提示框类型：info / note / success / warning / danger', 'note');
    if (rawType === null) return;
    const type = typeMap[String(rawType || 'note').trim().toLowerCase()] ? String(rawType || 'note').trim().toLowerCase() : 'note';
    const title = window.prompt('请输入提示框标题', typeMap[type]) || typeMap[type];
    window.insertEditorHtml?.(`<div class="editor-callout" data-callout-type="${type}"><strong>${typeof window.esc === 'function' ? window.esc(title) : title}</strong><div>输入这段提示说明</div></div><p><br></p>`);
  };

  window.focusEditor = function focusEditor() {
    document.getElementById('edContent')?.focus();
  };

  window.applyEditorHeading = function applyEditorHeading(level) {
    const safeLevel = Math.min(Math.max(parseInt(level, 10) || 1, 1), 5);
    window.applyEditorCommand?.('formatBlock', `H${safeLevel}`);
  };

  window.applyEditorCommand = function applyEditorCommand(command, value = null) {
    window.focusEditor?.();
    document.execCommand(command, false, value);
    window.markEditorDirty?.();
    window.refreshEditorOutline?.(true);
    window.refreshEditorCommandUi?.();
  };

  function getEditorSelectionRange() {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null;
    const range = selection.getRangeAt(0);
    if (!window.isNodeInsideEditor?.(range.startContainer) || !window.isNodeInsideEditor?.(range.endContainer)) {
      return null;
    }
    return range;
  }

  function collectSelectedInlinePresetNodes(range) {
    const nodes = new Set();
    const editorRoot = document.getElementById('edContent');
    if (!range || !editorRoot) return nodes;
    const collectAncestors = (node) => {
      let current = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentNode;
      while (current && current !== editorRoot) {
        if (current.nodeType === Node.ELEMENT_NODE && current.classList?.contains('editor-inline-preset')) {
          nodes.add(current);
        }
        current = current.parentNode;
      }
    };
    collectAncestors(range.startContainer);
    collectAncestors(range.endContainer);
    const ancestor = range.commonAncestorContainer?.nodeType === Node.ELEMENT_NODE
      ? range.commonAncestorContainer
      : range.commonAncestorContainer?.parentNode;
    ancestor?.querySelectorAll?.('.editor-inline-preset').forEach((node) => {
      try {
        if (range.intersectsNode(node)) nodes.add(node);
      } catch (err) {}
    });
    return nodes;
  }

  window.clearEditorInlinePreset = function clearEditorInlinePreset(markDirty = true) {
    const range = getEditorSelectionRange();
    if (!range) return false;
    const selectedNodes = collectSelectedInlinePresetNodes(range);
    if (!selectedNodes.size) return false;
    selectedNodes.forEach((node) => unwrapEditorNode(node));
    if (markDirty) {
      window.markEditorDirty?.();
      window.refreshEditorOutline?.(true);
      window.refreshEditorCommandUi?.();
      window.updateEditorSelectionToolbar?.();
    }
    return true;
  };

  window.applyEditorInlinePreset = function applyEditorInlinePreset(preset = 'note') {
    const range = getEditorSelectionRange();
    if (!range) return;
    const safePreset = ['note', 'info', 'danger'].includes(String(preset)) ? String(preset) : 'note';
    const fragment = range.cloneContents();
    if (fragment.querySelector('p,div,blockquote,ul,ol,li,table,pre,h1,h2,h3,h4,h5,h6')) {
      window.showToast?.('请在单段文字内使用高亮');
      return;
    }
    window.clearEditorInlinePreset(false);
    const wrapper = document.createElement('span');
    wrapper.className = `editor-inline-preset editor-inline-preset-${safePreset}`;
    wrapper.appendChild(range.extractContents());
    range.insertNode(wrapper);
    const selection = window.getSelection();
    const nextRange = document.createRange();
    nextRange.selectNodeContents(wrapper);
    selection?.removeAllRanges();
    selection?.addRange(nextRange);
    window.markEditorDirty?.();
    window.refreshEditorOutline?.(true);
    window.refreshEditorCommandUi?.();
    window.updateEditorSelectionToolbar?.();
  };

  function normalizeEditorLinkUrl(url) {
    const raw = String(url || '').trim();
    if (!raw) return '';
    if (/^(?:https?:\/\/|mailto:|tel:|#|\/)/i.test(raw)) return raw;
    return `https://${raw}`;
  }

  function getEditorLinkPanelElements() {
    return {
      panel: document.getElementById('editorLinkPanel'),
      textInput: document.getElementById('editorLinkTextInput'),
      urlInput: document.getElementById('editorLinkUrlInput'),
      newTabInput: document.getElementById('editorLinkNewTabInput')
    };
  }

  function getCurrentLinkSelectionData() {
    const selection = window.getSelection();
    const range = selection && selection.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
    const activeAnchor = window.getEditorSelectionAnchorElement?.()?.closest?.('a') || null;
    const selectedText = selection && !selection.isCollapsed ? selection.toString().trim() : '';
    return {
      range,
      activeAnchor,
      selectedText,
      text: activeAnchor ? (activeAnchor.textContent || '').trim() : selectedText,
      url: activeAnchor ? (activeAnchor.getAttribute('href') || '') : '',
      openInNewTab: !!activeAnchor?.getAttribute('target')
    };
  }

  function restoreEditorLinkRange() {
    const storedRange = getSharedState('currentEditorLinkRange');
    if (!storedRange) return;
    const selection = window.getSelection();
    selection?.removeAllRanges();
    try {
      selection?.addRange(storedRange);
    } catch (err) {
      return;
    }
  }

  window.closeEditorLinkPanel = function closeEditorLinkPanel(shouldRestoreFocus = false) {
    const { panel } = getEditorLinkPanelElements();
    if (panel) {
      panel.classList.remove('show');
      panel.setAttribute('aria-hidden', 'true');
    }
    setSharedState('currentEditorLinkRange', null);
    setSharedState('currentEditorLinkAnchor', null);
    if (shouldRestoreFocus) window.focusEditor?.();
  };

  window.openEditorLinkPanel = function openEditorLinkPanel() {
    const { panel, textInput, urlInput, newTabInput } = getEditorLinkPanelElements();
    if (!panel || !textInput || !urlInput || !newTabInput) return;
    window.clearSelectedEditorBlock?.();
    window.clearSelectedEditorImage?.();
    const linkData = getCurrentLinkSelectionData();
    setSharedState('currentEditorLinkRange', linkData.range);
    setSharedState('currentEditorLinkAnchor', linkData.activeAnchor || null);
    textInput.value = linkData.text || '';
    urlInput.value = linkData.url || 'https://';
    newTabInput.checked = !!linkData.openInNewTab;
    const rect = linkData.activeAnchor?.getBoundingClientRect?.() || linkData.range?.getBoundingClientRect?.() || document.getElementById('edContent')?.getBoundingClientRect?.();
    panel.classList.add('show');
    panel.setAttribute('aria-hidden', 'false');
    if (rect) window.positionFloatingToolbar?.(panel, rect);
    setTimeout(() => {
      urlInput.focus();
      urlInput.select();
    }, 0);
  };

  window.insertEditorLink = function insertEditorLink() {
    window.openEditorLinkPanel?.();
  };

  window.submitEditorLinkPanel = function submitEditorLinkPanel() {
    const { textInput, urlInput, newTabInput } = getEditorLinkPanelElements();
    if (!textInput || !urlInput || !newTabInput) return;
    const rawUrl = String(urlInput.value || '').trim();
    const activeAnchor = getSharedState('currentEditorLinkAnchor');
    if (!rawUrl) {
      window.removeEditorLinkFromPanel?.();
      return;
    }
    const finalUrl = normalizeEditorLinkUrl(rawUrl);
    const linkText = String(textInput.value || '').trim() || finalUrl;
    const openInNewTab = !!newTabInput.checked;
    const escapedUrl = typeof window.escAttr === 'function' ? window.escAttr(finalUrl) : finalUrl;
    const escapedText = typeof window.esc === 'function' ? window.esc(linkText) : linkText;
    const targetAttr = openInNewTab ? ' target="_blank" rel="noopener noreferrer"' : '';
    restoreEditorLinkRange();
    if (activeAnchor?.isConnected) {
      activeAnchor.setAttribute('href', finalUrl);
      activeAnchor.textContent = linkText;
      if (openInNewTab) {
        activeAnchor.setAttribute('target', '_blank');
        activeAnchor.setAttribute('rel', 'noopener noreferrer');
      } else {
        activeAnchor.removeAttribute('target');
        activeAnchor.removeAttribute('rel');
      }
    } else if (window.getSelection()?.toString().trim()) {
      document.execCommand('createLink', false, finalUrl);
      const linkedAnchor = window.getEditorSelectionAnchorElement?.()?.closest?.('a');
      if (linkedAnchor) {
        linkedAnchor.textContent = linkText;
        if (openInNewTab) {
          linkedAnchor.setAttribute('target', '_blank');
          linkedAnchor.setAttribute('rel', 'noopener noreferrer');
        } else {
          linkedAnchor.removeAttribute('target');
          linkedAnchor.removeAttribute('rel');
        }
      }
    } else {
      window.insertEditorHtml?.(`<a href="${escapedUrl}"${targetAttr}>${escapedText}</a>`, { focus: false });
    }
    window.markEditorDirty?.();
    window.refreshEditorOutline?.(true);
    window.closeEditorLinkPanel?.(true);
    window.refreshEditorCommandUi?.();
  };

  window.removeEditorLinkFromPanel = function removeEditorLinkFromPanel() {
    const activeAnchor = getSharedState('currentEditorLinkAnchor');
    restoreEditorLinkRange();
    if (activeAnchor?.isConnected) {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(activeAnchor);
      selection?.removeAllRanges();
      selection?.addRange(range);
      document.execCommand('unlink', false);
      window.markEditorDirty?.();
      window.refreshEditorCommandUi?.();
    }
    window.closeEditorLinkPanel?.(true);
  };

  window.insertEditorDivider = function insertEditorDivider() {
    window.focusEditor?.();
    document.execCommand('insertHTML', false, '<hr>');
    window.markEditorDirty?.();
    window.refreshEditorOutline?.(true);
    window.refreshEditorCommandUi?.();
  };

  function buildEditorExportFilename(ext = 'md') {
    const title = String(document.getElementById('edTitle')?.value || '').trim();
    const base = normalizeEditorSlug(title) || `editor-${new Date().toISOString().slice(0, 10)}`;
    return `${base}.${ext}`;
  }

  function convertEditorChildrenToMarkdown(node) {
    return Array.from(node?.childNodes || []).map((child) => convertEditorNodeToMarkdown(child)).join('').trim();
  }

  function convertEditorNodeToMarkdown(node, depth = 0) {
    if (!node) return '';
    if (node.nodeType === Node.TEXT_NODE) return node.nodeValue || '';
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const tag = node.tagName.toLowerCase();
    if (tag === 'br') return '\n';
    if (tag === 'strong' || tag === 'b') return `**${convertEditorChildrenToMarkdown(node)}**`;
    if (tag === 'em' || tag === 'i') return `*${convertEditorChildrenToMarkdown(node)}*`;
    if (tag === 'code' && node.parentElement?.tagName?.toLowerCase() !== 'pre') return `\`${convertEditorChildrenToMarkdown(node)}\``;
    if (tag === 'a') return `[${convertEditorChildrenToMarkdown(node) || node.getAttribute('href') || ''}](${node.getAttribute('href') || ''})`;
    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4' || tag === 'h5') {
      return `${'#'.repeat(Number(tag.slice(1)) || 1)} ${convertEditorChildrenToMarkdown(node)}\n\n`;
    }
    if (tag === 'p') return `${convertEditorChildrenToMarkdown(node)}\n\n`;
    if (tag === 'blockquote') {
      return `${convertEditorChildrenToMarkdown(node).split('\n').filter(Boolean).map((line) => `> ${line}`).join('\n')}\n\n`;
    }
    if (tag === 'hr') return '---\n\n';
    if (tag === 'ul' || tag === 'ol') {
      const items = Array.from(node.children).map((item, index) => {
        const prefix = tag === 'ol' ? `${index + 1}. ` : '- ';
        const raw = convertEditorChildrenToMarkdown(item).replace(/\n{2,}/g, '\n').trim();
        return `${prefix}${raw}`;
      }).join('\n');
      return `${items}\n\n`;
    }
    if (tag === 'pre') {
      const lang = node.getAttribute('data-lang') || 'plaintext';
      const code = node.textContent || '';
      return `\`\`\`${lang}\n${code}\n\`\`\`\n\n`;
    }
    if (tag === 'figure') {
      const img = node.querySelector('img');
      const caption = node.querySelector('figcaption')?.textContent?.trim() || '';
      if (!img) return `${convertEditorChildrenToMarkdown(node)}\n\n`;
      const src = img.getAttribute('data-raw-src') || img.getAttribute('src') || '';
      const alt = img.getAttribute('alt') || '';
      return `![${alt}](${src})${caption ? `\n*${caption}*` : ''}\n\n`;
    }
    if (tag === 'table') {
      const rows = Array.from(node.querySelectorAll('tr')).map((row) => Array.from(row.children).map((cell) => (cell.textContent || '').trim()));
      if (!rows.length) return '';
      const header = rows[0];
      const divider = header.map(() => '---');
      const body = rows.slice(1);
      const tableLines = [
        `| ${header.join(' | ')} |`,
        `| ${divider.join(' | ')} |`,
        ...body.map((cells) => `| ${cells.join(' | ')} |`)
      ];
      return `${tableLines.join('\n')}\n\n`;
    }
    if (node.classList.contains('editor-callout')) {
      const title = node.querySelector('strong')?.textContent?.trim() || '提示';
      const text = Array.from(node.childNodes)
        .filter((child) => child !== node.querySelector('strong'))
        .map((child) => convertEditorNodeToMarkdown(child, depth + 1))
        .join('')
        .replace(/\n{2,}/g, '\n')
        .trim();
      return `> **${title}**${text ? `\n> ${text.replace(/\n/g, '\n> ')}` : ''}\n\n`;
    }
    return Array.from(node.childNodes || []).map((child) => convertEditorNodeToMarkdown(child, depth + 1)).join('');
  }

  function convertEditorHtmlToMarkdown(html) {
    const container = document.createElement('div');
    container.innerHTML = typeof window.processContentHtml === 'function' ? window.processContentHtml(html || '') : (html || '');
    return Array.from(container.childNodes).map((node) => convertEditorNodeToMarkdown(node)).join('').replace(/\n{3,}/g, '\n\n').trim();
  }

  function applyImportedEditorPayload(payload, { importedContentHtml = '', sourceLabel = '文件' } = {}) {
    const data = payload && typeof payload === 'object'
      ? payload
      : {};
    const edTitle = document.getElementById('edTitle');
    const edSummary = document.getElementById('edSummary');
    const edImgs = document.getElementById('edImgs');
    const edStatus = document.getElementById('edStatus');
    const edPublishAt = document.getElementById('edPublishAt');
    const edSlug = document.getElementById('edSlug');
    const edMetaDescription = document.getElementById('edMetaDescription');
    const edSeoKeywords = document.getElementById('edSeoKeywords');
    const edContent = document.getElementById('edContent');
    if (edTitle && typeof data.title === 'string') edTitle.value = data.title;
    if (edSummary && typeof data.summary === 'string') edSummary.value = data.summary;
    if (edImgs) {
      if (Array.isArray(data.imgs)) edImgs.value = data.imgs.join(', ');
      else if (typeof data.imgs === 'string') edImgs.value = data.imgs;
    }
    if (typeof window.syncEditorTags === 'function') {
      if (Array.isArray(data.tags)) window.syncEditorTags(data.tags.join(', '));
      else if (typeof data.tags === 'string') window.syncEditorTags(data.tags);
    }
    if (edStatus && typeof data.status === 'string') edStatus.value = normalizeEditorPublishStatus(data.status);
    if (edPublishAt && typeof data.publishAt === 'string') edPublishAt.value = normalizeEditorPublishAt(data.publishAt);
    if (edSlug && typeof data.slug === 'string') edSlug.value = normalizeEditorSlug(data.slug);
    if (edMetaDescription && typeof data.metaDescription === 'string') edMetaDescription.value = data.metaDescription;
    if (edSeoKeywords && typeof data.seoKeywords === 'string') edSeoKeywords.value = normalizeEditorSeoKeywords(data.seoKeywords);
    if (Array.isArray(data.badges)) {
      document.querySelectorAll('.badge-cb').forEach((cb) => {
        cb.checked = data.badges.includes(cb.value);
      });
    }
    if (edContent) {
      let nextHtml = importedContentHtml;
      if (!nextHtml && typeof data.content === 'string') {
        nextHtml = /<\/?[a-z][\s\S]*>/i.test(data.content)
          ? (window.sanitizeEditorPastedHtml?.(data.content) || data.content)
          : buildEditorMarkdownHtml(data.content);
      }
      edContent.innerHTML = typeof window.processContentHtml === 'function' ? window.processContentHtml(nextHtml || '') : (nextHtml || '');
    }
    const currentItem = getCurrentEditorItem();
    if (currentItem) {
      if (typeof data.status === 'string') currentItem.status = normalizeEditorPublishStatus(data.status);
      if (typeof data.publishAt === 'string') currentItem.publishAt = normalizeEditorPublishAt(data.publishAt);
      if (typeof data.slug === 'string') currentItem.slug = normalizeEditorSlug(data.slug);
      if (typeof data.metaDescription === 'string') currentItem.metaDescription = data.metaDescription;
      if (typeof data.seoKeywords === 'string') currentItem.seoKeywords = normalizeEditorSeoKeywords(data.seoKeywords);
    }
    window.refreshThumbs?.();

    window.renderEditorPreview?.();
    window.updateEditorStats?.();
    window.refreshEditorOutline?.(true);
    window.markEditorDirty?.();
    window.showToast?.(`${getMessages().importSuccessToast}：${sourceLabel}`);
  }

  window.triggerEditorImport = function triggerEditorImport() {
    const input = document.getElementById('editorImportFileInput');
    if (!input) return;
    input.value = '';
    input.click();
  };

  window.handleEditorImportFile = async function handleEditorImportFile(input) {
    const file = input?.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const lower = String(file.name || '').toLowerCase();
      if (lower.endsWith('.json')) {
        const parsed = JSON.parse(text);
        const candidate = Array.isArray(parsed) ? parsed[0] : (Array.isArray(parsed?.notes) ? parsed.notes[0] : parsed);
        applyImportedEditorPayload(candidate || {}, { sourceLabel: file.name || 'JSON' });
      } else if (lower.endsWith('.html') || lower.endsWith('.htm')) {
        const parser = new DOMParser();
        const doc = parser.parseFromString(text, 'text/html');
        applyImportedEditorPayload({
          title: doc.querySelector('title')?.textContent?.trim() || doc.querySelector('h1')?.textContent?.trim() || '',
          content: doc.body?.innerHTML || text
        }, {
          importedContentHtml: window.sanitizeEditorPastedHtml?.(doc.body?.innerHTML || text) || text,
          sourceLabel: file.name || 'HTML'
        });
      } else if (lower.endsWith('.txt')) {
        applyImportedEditorPayload({
          content: text
        }, {
          importedContentHtml: buildEditorPlainTextHtml(text),
          sourceLabel: file.name || 'TXT'
        });
      } else {
        applyImportedEditorPayload({
          content: text
        }, {
          importedContentHtml: buildEditorMarkdownHtml(text),
          sourceLabel: file.name || 'Markdown'
        });
      }
    } catch (err) {
      console.error('导入编辑器文件失败:', err);
      window.showToast?.(`导入失败：${err.message || err}`, 'error');
    } finally {
      if (input) input.value = '';
    }
  };

  window.exportEditorContent = function exportEditorContent(format = 'markdown') {
    const messages = getMessages();
    const payload = window.buildEditorDraftPayload?.();
    if (!payload) return;
    const edContent = document.getElementById('edContent');
    const html = edContent?.innerHTML || '';
    if (format === 'html') {
      const htmlDoc = [
        '<!DOCTYPE html>',
        '<html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">',
        `<title>${escapeEditorInlineHtml(payload.title || '未命名内容')}</title></head><body>`,
        payload.title ? `<h1>${escapeEditorInlineHtml(payload.title)}</h1>` : '',
        payload.summary ? `<p>${escapeEditorInlineHtml(payload.summary)}</p>` : '',
        typeof window.processContentHtml === 'function' ? window.processContentHtml(html) : html,
        '</body></html>'
      ].join('');
      downloadEditorBlob(buildEditorExportFilename('html'), 'text/html;charset=utf-8', htmlDoc);
    } else if (format === 'json') {
      const jsonPayload = {
        ...payload,
        imgs: String(payload.imgs || '').split(',').map((item) => item.trim()).filter(Boolean),
        tags: typeof window.parseTagValues === 'function' ? window.parseTagValues(payload.tags || '') : payload.tags,
        content: typeof window.processContentHtml === 'function' ? window.processContentHtml(html) : html
      };
      downloadEditorBlob(buildEditorExportFilename('json'), 'application/json;charset=utf-8', JSON.stringify(jsonPayload, null, 2));
    } else {
      const blocks = [];
      if (payload.title) blocks.push(`# ${payload.title}`);
      if (payload.summary) blocks.push(`> ${payload.summary}`);
      const markdown = [blocks.join('\n\n'), convertEditorHtmlToMarkdown(html)].filter(Boolean).join('\n\n').trim();
      downloadEditorBlob(buildEditorExportFilename('md'), 'text/markdown;charset=utf-8', markdown);
    }
    window.showToast?.(messages.exportSuccessToast, 'success');
  };

  window.setEditorAiState = function setEditorAiState(state = 'idle', text = '', resultText = null) {
    const status = document.getElementById('editorAiStatus');
    const result = document.getElementById('editorAiResult');
    if (status) {
      status.dataset.state = state;
      status.textContent = text || (state === 'loading' ? '生成中' : state === 'done' ? '完成' : state === 'error' ? '失败' : '待命');
    }
    if (resultText != null && result) result.textContent = String(resultText || '');
  };

  window.requestEditorAiAssistance = async function requestEditorAiAssistance(action = 'polish') {
    const messages = getMessages();
    const payload = window.buildEditorDraftPayload?.();
    if (!payload) return;
    const prompt = String(document.getElementById('editorAiPrompt')?.value || '').trim();
    const contentText = typeof window.toPlainText === 'function' ? window.toPlainText(payload.content || '') : (payload.content || '');
    window.setEditorAiState?.('loading', '生成中', 'AI 正在分析当前内容...');
    try {
      const res = await fetch('/api/ai-writing', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('auth_token') || ''}`
        },
        body: JSON.stringify({
          action,
          prompt,
          title: payload.title || '',
          summary: payload.summary || '',
          content: contentText,
          html: payload.content || '',
          keywords: payload.seoKeywords || '',
          status: payload.status || 'draft'
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 404) {
        throw new Error(messages.aiWritingRouteMissing);
      }
      if (res.status === 400 && /配置/i.test(data?.message || '')) {
        throw new Error(messages.aiWritingMissingConfig);
      }
      if (!res.ok) throw new Error(data?.message || messages.aiWritingFailed);
      const resultText = String(data?.result || '').trim();
      if (!resultText) throw new Error(messages.aiWritingEmpty);
      setSharedState('currentEditorAiResultText', resultText);
      setSharedState('currentEditorAiResultAction', action);
      window.setEditorAiState?.('done', '完成', resultText);
    } catch (err) {
      console.error('AI 写作失败:', err);
      window.setEditorAiState?.('error', '失败', err.message || messages.aiWritingFailed);
    }
  };

  window.applyEditorAiResult = function applyEditorAiResult(target = 'content-append') {
    const resultText = String(getSharedState('currentEditorAiResultText', '') || '').trim();
    if (!resultText) {
      window.showToast?.(getMessages().aiWritingEmpty, 'warning');
      return;
    }
    const titleInput = document.getElementById('edTitle');
    const summaryInput = document.getElementById('edSummary');
    const keywordsInput = document.getElementById('edSeoKeywords');
    if (target === 'title' && titleInput) {
      titleInput.value = resultText.split('\n').map((line) => line.trim()).filter(Boolean)[0] || resultText;
      window.markEditorDirty?.();
      window.handleEditorKeyup?.();
    } else if (target === 'summary' && summaryInput) {
      summaryInput.value = resultText.replace(/\n+/g, ' ').trim();
      window.markEditorDirty?.();
      window.handleEditorKeyup?.();
    } else if (target === 'keywords' && keywordsInput) {
      keywordsInput.value = normalizeEditorSeoKeywords(resultText.replace(/\n+/g, ', '));
      window.markEditorDirty?.();
    } else {
      const html = buildEditorMarkdownHtml(resultText) || buildEditorPlainTextHtml(resultText);
      window.insertEditorHtml?.(html);
    }
    window.renderEditorPreview?.();
    window.showToast?.(getMessages().aiWritingApplied, 'success');
  };

  function getEditorSlashActions() {
    return [
      { key: 'h1', label: '一级标题', desc: '将当前块转换为 H1 标题', keywords: 'h1 标题 一级', run: () => window.applyEditorHeading?.(1) },
      { key: 'h2', label: '二级标题', desc: '将当前块转换为 H2 标题', keywords: 'h2 标题 二级', run: () => window.applyEditorHeading?.(2) },
      { key: 'h3', label: '三级标题', desc: '将当前块转换为 H3 标题', keywords: 'h3 标题 三级', run: () => window.applyEditorHeading?.(3) },
      { key: 'quote', label: '引用', desc: '插入引用块', keywords: 'quote 引用 blockquote', run: () => window.applyEditorCommand?.('formatBlock', 'blockquote') },
      { key: 'checklist', label: '待办清单', desc: '插入可勾选 checklist', keywords: 'todo checklist 清单', run: () => window.insertEditorChecklist?.() },
      { key: 'divider', label: '分隔线', desc: '插入横向分隔线', keywords: 'divider hr 分隔线', run: () => window.insertEditorDivider?.() },
      { key: 'code', label: '代码块', desc: '插入带语言标识的代码块', keywords: 'code 代码 pre', run: () => window.insertEditorCodeBlock?.() },
      { key: 'table', label: '表格', desc: '插入多列表格', keywords: 'table 表格', run: () => window.insertEditorTable?.() },
      { key: 'callout', label: '提示块', desc: '插入信息提示卡片', keywords: 'callout 提示 note', run: () => window.insertEditorCallout?.() },
      { key: 'ai', label: 'AI 续写', desc: '调用 AI 生成后续正文', keywords: 'ai 续写 写作', run: () => window.requestEditorAiAssistance?.('continue') }
    ];
  }

  function clearEditorSlashTriggerBlock() {
    const block = window.getEditorSelectionBlock?.();
    if (!block || !block.closest?.('#edContent')) return;
    if (block.matches('li')) {
      block.innerHTML = '<br>';
      focusEditableNode(block);
      return;
    }
    const paragraph = createEditorParagraph();
    block.replaceWith(paragraph);
    focusEditableNode(paragraph);
  }

  window.closeEditorSlashMenu = function closeEditorSlashMenu() {
    const menu = document.getElementById('editorSlashMenu');
    if (!menu) return;
    menu.classList.remove('show');
    menu.setAttribute('aria-hidden', 'true');
    menu.innerHTML = '';
    setSharedState('currentEditorSlashItems', []);
    setSharedState('currentEditorSlashIndex', 0);
  };

  window.renderEditorSlashMenu = function renderEditorSlashMenu(query = '') {
    const menu = document.getElementById('editorSlashMenu');
    if (!menu || typeof window.esc !== 'function' || typeof window.escAttr !== 'function') return;
    const keyword = String(query || '').trim().toLowerCase();
    const items = getEditorSlashActions().filter((item) => {
      if (!keyword) return true;
      return [item.label, item.desc, item.keywords].some((field) => String(field || '').toLowerCase().includes(keyword));
    });
    setSharedState('currentEditorSlashItems', items);
    const currentIndex = Math.max(0, Math.min(Number(getSharedState('currentEditorSlashIndex', 0)) || 0, Math.max(items.length - 1, 0)));
    setSharedState('currentEditorSlashIndex', currentIndex);
    if (!items.length) {
      menu.innerHTML = '<div class="editor-slash-empty">没有匹配项，继续输入或按 `Esc` 关闭。</div>';
      return;
    }
    menu.innerHTML = items.map((item, index) => `
      <button type="button" class="editor-slash-item${index === currentIndex ? ' is-active' : ''}" data-slash-index="${index}">
        <strong>${window.esc(item.label)}</strong>
        <span>${window.esc(item.desc)}</span>
      </button>
    `).join('');
  };

  window.openEditorSlashMenu = function openEditorSlashMenu(query = '', rect = null) {
    const menu = document.getElementById('editorSlashMenu');
    if (!menu) return;
    window.renderEditorSlashMenu?.(query);
    menu.classList.add('show');
    menu.setAttribute('aria-hidden', 'false');
    const fallbackRect = rect || window.getEditorSelectionRange?.()?.getBoundingClientRect?.() || document.getElementById('edContent')?.getBoundingClientRect?.();
    if (fallbackRect) window.positionFloatingToolbar?.(menu, fallbackRect);
  };

  window.maybeToggleEditorSlashMenu = function maybeToggleEditorSlashMenu() {
    if (!window.isEditorShortcutContext?.()) {
      window.closeEditorSlashMenu?.();
      return false;
    }
    const selection = window.getSelection();
    const block = window.getEditorSelectionBlock?.();
    if (!selection || selection.rangeCount === 0 || !selection.isCollapsed || !block || !block.closest?.('#edContent')) {
      window.closeEditorSlashMenu?.();
      return false;
    }
    const rawText = String(block.textContent || '').replace(/\u200B/g, '').trim();
    if (!rawText.startsWith('/')) {
      window.closeEditorSlashMenu?.();
      return false;
    }
    const query = rawText.slice(1).trim();
    const rect = selection.getRangeAt(0).getBoundingClientRect();
    window.openEditorSlashMenu?.(query, rect);
    return true;
  };

  window.runEditorSlashAction = function runEditorSlashAction(index = 0) {
    const items = getSharedState('currentEditorSlashItems', []);
    const item = items[index];
    if (!item?.run) return;
    clearEditorSlashTriggerBlock();
    window.closeEditorSlashMenu?.();
    item.run();
  };

  window.handleEditorSlashMenuKeydown = function handleEditorSlashMenuKeydown(e) {
    const menu = document.getElementById('editorSlashMenu');
    if (!menu?.classList.contains('show')) return false;
    const items = getSharedState('currentEditorSlashItems', []);
    if (e.key === 'Escape') {
      e.preventDefault();
      window.closeEditorSlashMenu?.();
      return true;
    }
    if (!items.length) return false;
    let currentIndex = Number(getSharedState('currentEditorSlashIndex', 0)) || 0;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      currentIndex = (currentIndex + 1) % items.length;
      setSharedState('currentEditorSlashIndex', currentIndex);
      window.renderEditorSlashMenu?.(String(window.getEditorSelectionBlock?.()?.textContent || '').trim().slice(1));
      return true;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      currentIndex = (currentIndex - 1 + items.length) % items.length;
      setSharedState('currentEditorSlashIndex', currentIndex);
      window.renderEditorSlashMenu?.(String(window.getEditorSelectionBlock?.()?.textContent || '').trim().slice(1));
      return true;
    }
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      window.runEditorSlashAction?.(currentIndex);
      return true;
    }
    return false;
  };

  function shouldUsePreviewSurface() {
    if (getSharedState('editorReadonlyMode', false)) return true;
    return normalizeEditorViewMode(getSharedState('editorViewMode', 'edit')) === 'preview';
  }

  function getEditorPreviewRoot() {
    return document.getElementById('editorPreviewContent');
  }

  function getEditorEditRoot() {
    return document.getElementById('edContent');
  }

  function getEditorHeadingElements(root) {
    if (!root) return [];
    return Array.from(root.querySelectorAll('h1, h2, h3, h4, h5'));
  }

  function syncPreviewHeadingAnchors(sourceRoot, targetRoot) {
    const sourceHeadings = getEditorHeadingElements(sourceRoot);
    const targetHeadings = getEditorHeadingElements(targetRoot);
    targetHeadings.forEach((heading, index) => {
      const sourceHeading = sourceHeadings[index];
      const outlineId = sourceHeading?.dataset?.outlineId || sourceHeading?.id || `editor-outline-${index + 1}`;
      heading.dataset.outlineId = outlineId;
      heading.id = outlineId;
    });
    return targetHeadings;
  }

  function resolveEditorOutlineRoot() {
    const previewRoot = getEditorPreviewRoot();
    const editRoot = getEditorEditRoot();
    if (shouldUsePreviewSurface()) {
      const previewHeadings = getEditorHeadingElements(previewRoot);
      if (previewHeadings.length) return previewRoot;
      const editHeadings = getEditorHeadingElements(editRoot);
      if (editHeadings.length) {
        if (previewRoot && typeof window.renderEditorPreview === 'function') {
          window.renderEditorPreview();
          if (getEditorHeadingElements(previewRoot).length) return previewRoot;
        }
        return editRoot;
      }
      return previewRoot || editRoot;
    }
    return editRoot || previewRoot;
  }

  window.getEditorOutlineRoot = function getEditorOutlineRoot() {
    return resolveEditorOutlineRoot();
  };

  window.getEditorScrollContainer = function getEditorScrollContainer() {
    if (shouldUsePreviewSurface()) {
      const previewPane = document.getElementById('editorPreviewPane');
      const workbench = document.querySelector('#modalContent .news-editor-workbench');
      if (previewPane) return previewPane;
      if (workbench) return workbench;
    }
    const primaryRoot = window.getEditorOutlineRoot?.();
    if (!primaryRoot) return null;
    let current = primaryRoot.parentElement;
    while (current && current !== document.body) {
      const style = window.getComputedStyle(current);
      const canScroll = /(auto|scroll|overlay)/.test(style.overflowY || '') && current.scrollHeight > current.clientHeight + 1;
      if (canScroll) return current;
      current = current.parentElement;
    }
    return document.scrollingElement || document.documentElement;
  };

  window.getScrollTopForTarget = function getScrollTopForTarget(target, container) {
    if (!target || !container) return 0;
    const targetRect = target.getBoundingClientRect();
    if (container === document.body || container === document.documentElement || container === document.scrollingElement) {
      return (window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0) + targetRect.top;
    }
    const containerRect = container.getBoundingClientRect();
    return container.scrollTop + (targetRect.top - containerRect.top);
  };

  window.getEditorOutlineHeadings = function getEditorOutlineHeadings() {
    const outlineRoot = window.getEditorOutlineRoot?.();
    if (!outlineRoot) return [];
    if (shouldUsePreviewSurface()) {
      const previewRoot = getEditorPreviewRoot();
      const editRoot = getEditorEditRoot();
      if (previewRoot && editRoot && outlineRoot === previewRoot) {
        syncPreviewHeadingAnchors(editRoot, previewRoot);
      }
    }
    const scrollContainer = window.getEditorScrollContainer?.();
    let outlineIndex = 0;
    return getEditorHeadingElements(outlineRoot).map((heading) => {
      outlineIndex += 1;
      const outlineId = heading.dataset.outlineId || `editor-outline-${outlineIndex}`;
      heading.dataset.outlineId = outlineId;
      if (!heading.id) heading.id = outlineId;
      return {
        id: outlineId,
        level: parseInt(heading.tagName.replace('H', ''), 10) || 1,
        text: heading.textContent.trim() || `未命名标题 ${outlineIndex}`,
        top: Math.max(window.getScrollTopForTarget?.(heading, scrollContainer) || 0, 0)
      };
    });
  };

  window.updateActiveEditorOutline = function updateActiveEditorOutline() {
    const scrollContainer = window.getEditorScrollContainer?.();
    const outlineList = document.getElementById('editorOutlineList');
    if (!scrollContainer || !outlineList) return;
    const headings = window.getEditorOutlineHeadings?.() || [];
    const outlineItems = outlineList.querySelectorAll('[data-outline-id]');
    if (!headings.length || !outlineItems.length) {
      window.updateEditorReadingProgress?.();
      return;
    }
    const currentTop = (scrollContainer.scrollTop || 0) + 48;
    let activeId = headings[0].id;
    headings.forEach((heading) => {
      if (heading.top <= currentTop) activeId = heading.id;
    });
    outlineItems.forEach((item) => {
      item.classList.toggle('active', item.dataset.outlineId === activeId);
    });
    window.updateEditorReadingProgress?.(headings, activeId);
  };

  window.refreshEditorOutline = function refreshEditorOutline(syncActive = false, preventLoop = false) {
    const outlineList = document.getElementById('editorOutlineList');
    if (!outlineList || typeof window.esc !== 'function' || typeof window.escAttr !== 'function') return;
    let headings = window.getEditorOutlineHeadings?.() || [];
    if (!headings.length && shouldUsePreviewSurface() && typeof window.renderEditorPreview === 'function' && !preventLoop) {
      window.renderEditorPreview(true); // pass true to prevent loop
      headings = window.getEditorOutlineHeadings?.() || [];
    }
    if (!headings.length) {
      outlineList.innerHTML = '<div class="news-cover-hint">正文里插入 H1 - H5 后，这里会自动生成目录。</div>';
      return;
    }
    outlineList.innerHTML = headings
      .filter((heading) => !getSharedState('editorOutlineCollapsed', false) || heading.level <= 2)
      .map((heading) => `
        <button type="button" class="news-outline-item level-${heading.level}" data-outline-id="${window.escAttr(heading.id)}">
          <span>${window.esc(heading.text)}</span>
        </button>
      `).join('');
    if (syncActive) window.updateActiveEditorOutline?.();
  };

  window.updateEditorReadingProgress = function updateEditorReadingProgress(headingsArg, activeIdArg) {
    const progressValueEl = document.getElementById('editorReadProgressValue');
    const progressBarEl = document.getElementById('editorReadProgressBar');
    const progressSectionEl = document.getElementById('editorReadProgressSection');
    if (!progressValueEl && !progressBarEl && !progressSectionEl) return;
    const scrollContainer = window.getEditorScrollContainer?.();
    const headings = Array.isArray(headingsArg) ? headingsArg : (window.getEditorOutlineHeadings?.() || []);
    const maxScroll = scrollContainer ? Math.max((scrollContainer.scrollHeight || 0) - (scrollContainer.clientHeight || 0), 0) : 0;
    const scrollTop = scrollContainer ? Math.max(0, Number(scrollContainer.scrollTop || 0)) : 0;
    const percent = maxScroll > 0 ? Math.max(0, Math.min(100, Math.round((scrollTop / maxScroll) * 100))) : (headings.length ? 100 : 0);
    let activeId = activeIdArg || (headings[0]?.id || '');
    if (!activeId && headings.length) activeId = headings[0].id;
    let activeHeading = headings.find((heading) => heading.id === activeId) || headings[0] || null;
    if (!activeHeading && headings.length) {
      const currentTop = scrollTop + 48;
      headings.forEach((heading) => {
        if (heading.top <= currentTop) activeHeading = heading;
      });
    }
    if (progressValueEl) progressValueEl.textContent = `${percent}%`;
    if (progressBarEl) progressBarEl.style.width = `${percent}%`;
    if (progressSectionEl) {
      progressSectionEl.textContent = activeHeading?.text || (percent >= 100 ? '阅读完成' : '开始阅读');
      progressSectionEl.title = activeHeading?.text || progressSectionEl.textContent;
    }
  };

  window.scrollToEditorOutline = function scrollToEditorOutline(outlineId) {
    const outlineRoot = window.getEditorOutlineRoot?.();
    const scrollContainer = window.getEditorScrollContainer?.();
    if (!outlineRoot || !scrollContainer || !outlineId) return;
    const safeOutlineId = String(outlineId).replace(/["\\]/g, '\\$&');
    const target = outlineRoot.querySelector(`[data-outline-id="${safeOutlineId}"]`) || outlineRoot.querySelector(`#${safeOutlineId}`);
    if (!target) return;
    const targetTop = window.getScrollTopForTarget?.(target, scrollContainer) || 0;
    scrollContainer.scrollTo({ top: Math.max(targetTop - 24, 0), behavior: 'smooth' });
    requestAnimationFrame(() => window.updateActiveEditorOutline?.());
  };

  function normalizeEditorViewMode(mode) {
    return ['edit', 'preview', 'split'].includes(mode) ? mode : 'edit';
  }

  window.setEditorReadonlyMode = function setEditorReadonlyMode(enabled = false, options = {}) {
    const readonly = !!enabled;
    const preferredMode = readonly
      ? 'preview'
      : normalizeEditorViewMode(options.viewMode || getSharedState('editorViewMode', 'edit'));
    setSharedState('editorReadonlyMode', readonly);
    setSharedState('editorViewMode', preferredMode);

    const titleInput = document.getElementById('edTitle');
    const summaryInput = document.getElementById('edSummary');
    const content = document.getElementById('edContent');
    if (titleInput) titleInput.readOnly = readonly;
    if (summaryInput) summaryInput.readOnly = readonly;
    if (content) {
      content.setAttribute('contenteditable', readonly ? 'false' : 'true');
      content.setAttribute('aria-readonly', readonly ? 'true' : 'false');
    }

    window.applyEditorPresentationState?.();
    window.renderEditorPreview?.();
    window.updateEditorStats?.();
    window.refreshEditorOutline?.(true);
    window.updateEditorReadingProgress?.();
  };

  window.renderEditorPreview = function renderEditorPreview(preventLoop = false) {
    const preview = getEditorPreviewRoot();
    const edContent = getEditorEditRoot();
    if (!preview || !edContent) return;
    const html = typeof window.processContentHtml === 'function'
      ? window.processContentHtml(edContent.innerHTML || '')
      : (edContent.innerHTML || '');
    preview.innerHTML = html || '<p>这里会显示实时预览</p>';
    syncPreviewHeadingAnchors(edContent, preview);
    if (shouldUsePreviewSurface() && !preventLoop) {
      requestAnimationFrame(() => {
        window.refreshEditorOutline?.(true, true);
        window.updateEditorReadingProgress?.();
      });
    }
  };

  window.setEditorViewMode = function setEditorViewMode(mode = 'edit') {
    const normalizedMode = normalizeEditorViewMode(mode);
    setSharedState('editorViewMode', normalizedMode);
    if (normalizedMode === 'preview') {
      setSharedState('editorFocusMode', true);
    }
    window.applyEditorPresentationState?.();
    window.renderEditorPreview?.();
    requestAnimationFrame(() => {
      window.renderEditorPreview?.();
      window.refreshEditorOutline?.(true);
      window.updateEditorReadingProgress?.();
    });
  };

  window.applyEditorPresentationState = function applyEditorPresentationState() {
    const shell = document.querySelector('#modalContent .news-editor-shell');
    const modalBox = document.getElementById('moBox');
    const focusBtn = document.getElementById('toggleEditorFocusBtn');
    const headBtn = document.getElementById('toggleEditorHeadBtn');
    const outlineBtn = document.getElementById('toggleEditorOutlineBtn');
    const copyBtn = document.getElementById('editorCopyPreviewBtn');
    const editorReadonlyMode = !!getSharedState('editorReadonlyMode', false);
    const viewMode = editorReadonlyMode
      ? 'preview'
      : normalizeEditorViewMode(getSharedState('editorViewMode', 'edit'));
    const editorHeadCollapsed = !!getSharedState('editorHeadCollapsed', true);
    const editorFocusMode = !!getSharedState('editorFocusMode', false);
    const editorOutlineCollapsed = !!getSharedState('editorOutlineCollapsed', false);
    if (shell) {
      shell.classList.toggle('is-head-collapsed', editorHeadCollapsed);
      shell.classList.toggle('is-view-preview', viewMode === 'preview');
      shell.classList.toggle('is-view-split', viewMode === 'split');
      shell.classList.toggle('is-readonly-preview', editorReadonlyMode);
    }
    if (modalBox) modalBox.classList.toggle('editor-focus-mode', editorFocusMode);
    if (focusBtn) {
      focusBtn.textContent = editorFocusMode ? '退出专注' : '专注';
      focusBtn.setAttribute('aria-pressed', editorFocusMode ? 'true' : 'false');
    }
    if (headBtn) {
      headBtn.textContent = editorHeadCollapsed ? '展开' : '收起';
      headBtn.setAttribute('aria-pressed', editorHeadCollapsed ? 'true' : 'false');
    }
    if (outlineBtn) {
      outlineBtn.textContent = editorOutlineCollapsed ? '展开子级' : '折叠子级';
      outlineBtn.setAttribute('aria-pressed', editorOutlineCollapsed ? 'true' : 'false');
    }
    if (copyBtn) {
      copyBtn.style.display = (viewMode === 'preview') ? 'flex' : 'none';
    }
    ['edit', 'preview', 'split'].forEach((item) => {
      const button = document.querySelector(`.editor-view-btn[data-view-mode="${item}"]`);
      if (!button) return;
      if (editorReadonlyMode && item !== 'preview') {
        button.style.display = 'none';
      } else {
        button.style.display = '';
      }
      const active = item === viewMode;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  };

  window.toggleEditorFocusMode = function toggleEditorFocusMode(forceValue) {
    const nextValue = typeof forceValue === 'boolean' ? forceValue : !getSharedState('editorFocusMode', false);
    setSharedState('editorFocusMode', nextValue);
    window.applyEditorPresentationState?.();
    setTimeout(() => {
      const selectedImage = getSharedState('currentSelectedEditorImage');
      if (selectedImage) window.selectEditorImage?.(selectedImage);
      else window.refreshEditorCommandUi?.();
    }, 0);
  };

  window.toggleEditorHeadCompact = function toggleEditorHeadCompact(forceValue) {
    const nextValue = typeof forceValue === 'boolean' ? forceValue : !getSharedState('editorHeadCollapsed', true);
    setSharedState('editorHeadCollapsed', nextValue);
    window.applyEditorPresentationState?.();
  };

  window.toggleEditorOutlineCollapse = function toggleEditorOutlineCollapse(forceValue) {
    const nextValue = typeof forceValue === 'boolean' ? forceValue : !getSharedState('editorOutlineCollapsed', false);
    setSharedState('editorOutlineCollapsed', nextValue);
    window.applyEditorPresentationState?.();
    window.refreshEditorOutline?.(true);
  };

  window.isEditorModalOpen = function isEditorModalOpen() {
    return getModalOpenState();
  };

  window.isNodeInsideEditor = function isNodeInsideEditor(node) {
    if (!node) return false;
    if (node.nodeType === Node.TEXT_NODE) return !!node.parentElement?.closest('#edContent');
    return !!node.parentElement?.closest?.('#edContent') || !!node.closest?.('#edContent');
  };

  window.isEditorShortcutContext = function isEditorShortcutContext() {
    const active = document.activeElement;
    if (active && typeof active.closest === 'function' && active.closest('#edContent')) return true;
    try {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return false;
      const range = selection.getRangeAt(0);
      return window.isNodeInsideEditor?.(range.startContainer) || window.isNodeInsideEditor?.(range.endContainer);
    } catch (err) {
      return false;
    }
  };

  function normalizeEditorElement(node) {
    if (!node) return null;
    return node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
  }

  window.getEditorSelectionRange = function getEditorSelectionRange() {
    try {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return null;
      const range = selection.getRangeAt(0);
      if (window.isNodeInsideEditor?.(range.startContainer) || window.isNodeInsideEditor?.(range.endContainer)) {
        return range;
      }
      return null;
    } catch (err) {
      return null;
    }
  };

  window.getEditorSelectionAnchorElement = function getEditorSelectionAnchorElement() {
    const range = window.getEditorSelectionRange?.();
    const selection = window.getSelection?.();
    const candidate = normalizeEditorElement(range?.startContainer || selection?.anchorNode || document.activeElement);
    if (candidate && window.isNodeInsideEditor?.(candidate)) return candidate;
    const active = normalizeEditorElement(document.activeElement);
    return active && window.isNodeInsideEditor?.(active) ? active : null;
  };

  window.getEditorSelectionBlock = function getEditorSelectionBlock() {
    const anchor = window.getEditorSelectionAnchorElement?.();
    if (!anchor) return null;
    return anchor.closest?.('h1, h2, h3, h4, h5, p, blockquote, li, div, pre, td, th') || null;
  };

  window.getEditorCurrentTextAlign = function getEditorCurrentTextAlign() {
    let current = window.getEditorSelectionBlock?.();
    while (current && current.id !== 'edContent') {
      const inlineAlign = String(current.style?.textAlign || '').toLowerCase();
      if (inlineAlign === 'left' || inlineAlign === 'center' || inlineAlign === 'right' || inlineAlign === 'justify') {
        return inlineAlign;
      }
      const computedAlign = String(window.getComputedStyle(current).textAlign || '').toLowerCase();
      if (computedAlign === 'left' || computedAlign === 'center' || computedAlign === 'right' || computedAlign === 'justify') {
        return computedAlign;
      }
      current = current.parentElement?.closest?.('#edContent *') || null;
    }
    return 'left';
  };

  window.updateEditorToolbarState = function updateEditorToolbarState() {
    const buttons = document.querySelectorAll('.news-editor-topbar .rt-btn[data-editor-command], .news-editor-topbar .rt-btn[data-editor-heading], .news-editor-topbar .rt-btn[data-editor-align], .news-editor-topbar .rt-btn[data-editor-checklist]');
    if (!buttons.length) return;
    const anchor = window.getEditorSelectionAnchorElement?.();
    const block = window.getEditorSelectionBlock?.();
    const blockTag = String(block?.tagName || '').toLowerCase();
    const textAlign = window.getEditorCurrentTextAlign?.();
    const checklistItem = anchor?.closest?.('.editor-checklist li[data-checked]');
    buttons.forEach((button) => {
      let active = false;
      const command = button.dataset.editorCommand;
      const heading = button.dataset.editorHeading;
      const align = button.dataset.editorAlign;
      const isChecklist = button.dataset.editorChecklist === 'true';
      if (heading) {
        active = !!block && blockTag === `h${heading}`;
      } else if (align) {
        active = !!anchor && textAlign === align;
      } else if (isChecklist) {
        active = !!checklistItem;
      } else if (command === 'formatBlock') {
        active = !!block && blockTag === 'blockquote';
      } else if (command && anchor) {
        try {
          active = !!document.queryCommandState(command);
        } catch (err) {
          active = false;
        }
      }
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  };

  window.refreshEditorCommandUi = function refreshEditorCommandUi() {
    setTimeout(() => {
      window.updateEditorSelectionToolbar?.();
      window.updateEditorToolbarState?.();
    }, 0);
  };

  window.positionFloatingToolbar = function positionFloatingToolbar(toolbar, rect) {
    if (!toolbar || !rect) return;
    const toolbarWidth = toolbar.offsetWidth || 240;
    const toolbarHeight = toolbar.offsetHeight || 44;
    const margin = 12;
    let left = rect.left + (rect.width / 2) - (toolbarWidth / 2);
    let top = rect.top - toolbarHeight - margin;
    left = Math.max(12, Math.min(left, window.innerWidth - toolbarWidth - 12));
    if (top < 12) top = rect.bottom + margin;
    toolbar.style.left = `${left}px`;
    toolbar.style.top = `${top}px`;
  };

  window.hideEditorSelectionToolbar = function hideEditorSelectionToolbar() {
    const toolbar = document.getElementById('editorSelectionToolbar');
    if (!toolbar) return;
    toolbar.classList.remove('show');
    toolbar.setAttribute('aria-hidden', 'true');
  };

  window.hideEditorImageToolbar = function hideEditorImageToolbar() {
    const toolbar = document.getElementById('editorImageToolbar');
    if (!toolbar) return;
    toolbar.classList.remove('show');
    toolbar.setAttribute('aria-hidden', 'true');
  };

  function getEditorBlockHighlightTarget(block) {
    if (!block) return null;
    if (block.type === 'table') return block.table || block.element?.closest?.('table') || null;
    return block.element || null;
  }

  function clearEditorTableHighlight(table) {
    const scope = table || document;
    scope.querySelectorAll?.('.editor-table-cell-selected, .editor-table-row-active, .editor-table-col-active').forEach((node) => {
      node.classList.remove('editor-table-cell-selected', 'editor-table-row-active', 'editor-table-col-active');
    });
  }

  function resolveEditorBlockSelectionFromNode(node) {
    const element = normalizeEditorElement(node);
    if (!element || !window.isNodeInsideEditor?.(element)) return null;
    const codeBlock = element.closest?.('pre.editor-code-block, pre[data-lang]');
    if (codeBlock) return { type: 'code', element: codeBlock };
    const callout = element.closest?.('.editor-callout');
    if (callout) return { type: 'callout', element: callout };
    const tableCell = element.closest?.('td, th');
    if (tableCell) {
      const table = tableCell.closest('table');
      if (table) return { type: 'table', element: tableCell, table };
    }
    return null;
  }

  window.hideEditorBlockToolbars = function hideEditorBlockToolbars() {
    ['editorCodeToolbar', 'editorTableToolbar', 'editorCalloutToolbar'].forEach((id) => {
      const toolbar = document.getElementById(id);
      if (!toolbar) return;
      toolbar.classList.remove('show');
      toolbar.setAttribute('aria-hidden', 'true');
    });
  };

  window.clearSelectedEditorBlock = function clearSelectedEditorBlock() {
    const currentSelectedEditorBlock = getSharedState('currentSelectedEditorBlock');
    const highlightTarget = getEditorBlockHighlightTarget(currentSelectedEditorBlock);
    if (highlightTarget) highlightTarget.classList.remove('editor-block-selected');
    if (currentSelectedEditorBlock?.table) clearEditorTableHighlight(currentSelectedEditorBlock.table);
    setSharedState('currentSelectedEditorBlock', null);
    window.hideEditorBlockToolbars?.();
  };

  window.getSelectedEditorBlock = function getSelectedEditorBlock(type = '') {
    const currentSelectedEditorBlock = getSharedState('currentSelectedEditorBlock');
    if (currentSelectedEditorBlock?.element?.isConnected && (!type || currentSelectedEditorBlock.type === type)) {
      return currentSelectedEditorBlock;
    }
    const fallback = resolveEditorBlockSelectionFromNode(window.getSelection?.()?.anchorNode || document.activeElement);
    if (fallback && (!type || fallback.type === type)) return fallback;
    return null;
  };

  function showEditorBlockToolbar(toolbarId, rect) {
    const toolbar = document.getElementById(toolbarId);
    if (!toolbar || !rect) return;
    toolbar.classList.add('show');
    toolbar.setAttribute('aria-hidden', 'false');
    window.positionFloatingToolbar?.(toolbar, rect);
  }

  function focusEditableNode(node) {
    if (!node) return;
    const range = document.createRange();
    range.selectNodeContents(node);
    range.collapse(true);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    if (typeof node.focus === 'function') node.focus();
  }

  function focusEditableNodeEnd(node) {
    if (!node) return;
    const range = document.createRange();
    range.selectNodeContents(node);
    range.collapse(false);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    if (typeof node.focus === 'function') node.focus();
  }

  window.selectEditorBlock = function selectEditorBlock(block) {
    if (!block?.element) return;
    window.clearSelectedEditorImage?.();
    window.hideEditorSelectionToolbar?.();
    const currentSelectedEditorBlock = getSharedState('currentSelectedEditorBlock');
    const currentTarget = getEditorBlockHighlightTarget(currentSelectedEditorBlock);
    if (currentTarget) currentTarget.classList.remove('editor-block-selected');
    const nextTarget = getEditorBlockHighlightTarget(block);
    if (nextTarget) nextTarget.classList.add('editor-block-selected');
    setSharedState('currentSelectedEditorBlock', block);
    window.hideEditorBlockToolbars?.();
    if (block.type === 'code') {
      const copyBtn = document.getElementById('copyEditorCodeBtn');
      if (copyBtn) copyBtn.textContent = '复制代码';
      const langBtn = document.getElementById('setEditorCodeLanguageBtn');
      if (langBtn) langBtn.textContent = `语言: ${block.element.getAttribute('data-lang') || 'plaintext'}`;
      const wrapBtn = document.getElementById('toggleEditorCodeWrapBtn');
      if (wrapBtn) {
        const isWrapped = String(block.element.getAttribute('data-wrap') || 'false') === 'true';
        wrapBtn.textContent = isWrapped ? '取消换行' : '自动换行';
      }
      showEditorBlockToolbar('editorCodeToolbar', block.element.getBoundingClientRect());
      return;
    }
    if (block.type === 'table') {
      clearEditorTableHighlight(block.table);
      block.element.classList.add('editor-table-cell-selected');
      const row = block.element.closest('tr');
      row?.classList.add('editor-table-row-active');
      const cellIndex = Array.from(row?.children || []).indexOf(block.element);
      if (cellIndex >= 0) {
        block.table.querySelectorAll('tr').forEach((tableRow) => {
          const cell = tableRow.children[cellIndex];
          if (cell) cell.classList.add('editor-table-col-active');
        });
      }
      showEditorBlockToolbar('editorTableToolbar', (block.element || block.table).getBoundingClientRect());
      return;
    }
    if (block.type === 'callout') {
      showEditorBlockToolbar('editorCalloutToolbar', block.element.getBoundingClientRect());
    }
  };

  window.refreshEditorBlockSelection = function refreshEditorBlockSelection() {
    if (!window.isEditorModalOpen?.()) {
      window.clearSelectedEditorBlock?.();
      return;
    }
    const block = resolveEditorBlockSelectionFromNode(window.getSelection?.()?.anchorNode || document.activeElement);
    if (block) {
      window.selectEditorBlock?.(block);
      return;
    }
    window.clearSelectedEditorBlock?.();
  };

  window.copySelectedEditorCodeBlock = async function copySelectedEditorCodeBlock() {
    const block = window.getSelectedEditorBlock?.('code');
    const code = block?.element?.querySelector('code');
    const text = (code?.textContent || block?.element?.textContent || '').trim();
    if (!text) return;
    const copyBtn = document.getElementById('copyEditorCodeBtn');
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
      else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        textarea.remove();
      }
      if (copyBtn) {
        copyBtn.textContent = '已复制';
        window.setTimeout(() => {
          if (copyBtn.isConnected) copyBtn.textContent = '复制代码';
        }, 1600);
      }
      window.showToast?.('代码已复制');
    } catch (err) {
      window.showToast?.('复制代码失败', 'error');
    }
  };

  window.setSelectedEditorCodeLanguage = function setSelectedEditorCodeLanguage() {
    const block = window.getSelectedEditorBlock?.('code');
    if (!block?.element) return;
    const currentLang = block.element.getAttribute('data-lang') || 'plaintext';
    const rawLang = window.prompt('请输入代码语言，例如 js / ts / html / css', currentLang);
    if (rawLang === null) return;
    const lang = String(rawLang || currentLang).trim().toLowerCase().replace(/[^\w-]+/g, '') || 'plaintext';
    block.element.setAttribute('data-lang', lang);
    window.markEditorDirty?.();
    window.selectEditorBlock?.({ ...block, element: block.element });
  };

  window.toggleSelectedEditorCodeWrap = function toggleSelectedEditorCodeWrap() {
    const block = window.getSelectedEditorBlock?.('code');
    if (!block?.element) return;
    const nextWrapped = String(block.element.getAttribute('data-wrap') || 'false') !== 'true';
    block.element.setAttribute('data-wrap', nextWrapped ? 'true' : 'false');
    window.markEditorDirty?.();
    window.selectEditorBlock?.({ ...block, element: block.element });
  };

  function buildEditorTableCell(tagName = 'td', text = '内容') {
    const cell = document.createElement(tagName);
    cell.textContent = text;
    return cell;
  }

  function getSelectedEditorTableContext() {
    const block = window.getSelectedEditorBlock?.('table');
    if (!block?.element) return null;
    const row = block.element.closest('tr');
    const table = block.table || block.element.closest('table');
    if (!row || !table) return null;
    return { block, row, table, cell: block.element, cellIndex: Array.from(row.children).indexOf(block.element) };
  }

  window.insertEditorTableRow = function insertEditorTableRow(position = 'below') {
    const context = getSelectedEditorTableContext();
    if (!context) return;
    const newRow = document.createElement('tr');
    Array.from(context.row.children).forEach((cell) => {
      newRow.appendChild(buildEditorTableCell(cell.tagName.toLowerCase(), cell.tagName.toLowerCase() === 'th' ? '表头' : '内容'));
    });
    if (position === 'above') context.row.before(newRow);
    else context.row.after(newRow);
    window.markEditorDirty?.();
    focusEditableNode(newRow.firstElementChild);
    window.selectEditorBlock?.({ type: 'table', element: newRow.firstElementChild, table: context.table });
  };

  window.insertEditorTableColumn = function insertEditorTableColumn(position = 'right') {
    const context = getSelectedEditorTableContext();
    if (!context) return;
    Array.from(context.table.querySelectorAll('tr')).forEach((row) => {
      const refCell = row.children[context.cellIndex] || row.lastElementChild;
      const tagName = refCell?.tagName?.toLowerCase() === 'th' ? 'th' : 'td';
      const newCell = buildEditorTableCell(tagName, tagName === 'th' ? '表头' : '内容');
      if (!refCell) {
        row.appendChild(newCell);
      } else if (position === 'left') {
        refCell.before(newCell);
      } else {
        refCell.after(newCell);
      }
    });
    const newIndex = position === 'left' ? context.cellIndex : context.cellIndex + 1;
    const targetRow = context.row;
    const nextCell = targetRow.children[newIndex] || targetRow.lastElementChild;
    window.markEditorDirty?.();
    focusEditableNode(nextCell);
    window.selectEditorBlock?.({ type: 'table', element: nextCell, table: context.table });
  };

  window.deleteEditorTableRow = function deleteEditorTableRow() {
    const context = getSelectedEditorTableContext();
    if (!context) return;
    const rows = Array.from(context.table.querySelectorAll('tr'));
    if (rows.length <= 1) {
      const paragraph = document.createElement('p');
      paragraph.innerHTML = '<br>';
      context.table.after(paragraph);
      context.table.remove();
      window.clearSelectedEditorBlock?.();
      focusEditableNode(paragraph);
      window.markEditorDirty?.();
      return;
    }
    const rowIndex = rows.indexOf(context.row);
    context.row.remove();
    const remainingRows = Array.from(context.table.querySelectorAll('tr'));
    const targetRow = remainingRows[Math.min(rowIndex, remainingRows.length - 1)];
    const targetCell = targetRow?.children[Math.min(context.cellIndex, targetRow.children.length - 1)];
    window.markEditorDirty?.();
    if (targetCell) {
      focusEditableNode(targetCell);
      window.selectEditorBlock?.({ type: 'table', element: targetCell, table: context.table });
    }
  };

  window.deleteEditorTableColumn = function deleteEditorTableColumn() {
    const context = getSelectedEditorTableContext();
    if (!context) return;
    const maxCols = Math.max(...Array.from(context.table.querySelectorAll('tr')).map((row) => row.children.length));
    if (maxCols <= 1) {
      window.deleteEditorTableRow?.();
      return;
    }
    Array.from(context.table.querySelectorAll('tr')).forEach((row) => {
      const cell = row.children[context.cellIndex];
      if (cell) cell.remove();
    });
    const targetRow = context.row.isConnected ? context.row : context.table.querySelector('tr');
    const targetCell = targetRow?.children[Math.max(0, Math.min(context.cellIndex, targetRow.children.length - 1))];
    window.markEditorDirty?.();
    if (targetCell) {
      focusEditableNode(targetCell);
      window.selectEditorBlock?.({ type: 'table', element: targetCell, table: context.table });
    }
  };

  window.toggleEditorTableHeaderRow = function toggleEditorTableHeaderRow() {
    const context = getSelectedEditorTableContext();
    if (!context) return;
    const shouldUseHeader = Array.from(context.row.children).some((cell) => cell.tagName.toLowerCase() !== 'th');
    Array.from(context.row.children).forEach((cell) => {
      const replacement = document.createElement(shouldUseHeader ? 'th' : 'td');
      replacement.innerHTML = cell.innerHTML;
      cell.replaceWith(replacement);
    });
    const targetCell = context.row.children[Math.min(context.cellIndex, context.row.children.length - 1)];
    window.markEditorDirty?.();
    if (targetCell) {
      focusEditableNode(targetCell);
      window.selectEditorBlock?.({ type: 'table', element: targetCell, table: context.table });
    }
  };

  window.setSelectedEditorTableAlign = function setSelectedEditorTableAlign(align = 'left') {
    const context = getSelectedEditorTableContext();
    if (!context?.cell) return;
    context.cell.style.textAlign = ['left', 'center', 'right'].includes(align) ? align : 'left';
    window.markEditorDirty?.();
    window.selectEditorBlock?.({ type: 'table', element: context.cell, table: context.table });
  };

  window.setSelectedEditorCalloutType = function setSelectedEditorCalloutType(type = 'note') {
    const block = window.getSelectedEditorBlock?.('callout');
    if (!block?.element) return;
    block.element.setAttribute('data-callout-type', type);
    const titleNode = block.element.querySelector('strong');
    const titleMap = {
      info: '信息',
      note: '提示',
      success: '成功',
      warning: '警告',
      danger: '错误'
    };
    if (titleNode && (!titleNode.textContent || /^(信息|提示|成功|警告|错误)$/.test(titleNode.textContent.trim()))) {
      titleNode.textContent = titleMap[type] || '提示';
    }
    window.markEditorDirty?.();
    window.selectEditorBlock?.({ ...block, element: block.element });
  };

  window.updateEditorSelectionToolbar = function updateEditorSelectionToolbar() {
    const toolbar = document.getElementById('editorSelectionToolbar');
    if (!toolbar || !window.isEditorModalOpen?.() || getSharedState('currentSelectedEditorImage') || getSharedState('currentSelectedEditorBlock')) {
      window.hideEditorSelectionToolbar?.();
      window.updateEditorToolbarState?.();
      return;
    }
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed || !selection.toString().trim()) {
      window.hideEditorSelectionToolbar?.();
      window.updateEditorToolbarState?.();
      return;
    }
    const range = selection.getRangeAt(0);
    if (!window.isNodeInsideEditor?.(range.startContainer) || !window.isNodeInsideEditor?.(range.endContainer)) {
      window.hideEditorSelectionToolbar?.();
      window.updateEditorToolbarState?.();
      return;
    }
    const rect = range.getBoundingClientRect();
    if (!rect || (!rect.width && !rect.height)) {
      window.hideEditorSelectionToolbar?.();
      window.updateEditorToolbarState?.();
      return;
    }
    toolbar.classList.add('show');
    toolbar.setAttribute('aria-hidden', 'false');
    window.positionFloatingToolbar?.(toolbar, rect);
    window.updateEditorToolbarState?.();
  };

  window.clearSelectedEditorImage = function clearSelectedEditorImage() {
    const currentSelectedEditorImage = getSharedState('currentSelectedEditorImage');
    if (currentSelectedEditorImage) {
      currentSelectedEditorImage.classList.remove('editor-image-selected');
      getEditorImageFigure(currentSelectedEditorImage)?.classList.remove('editor-image-selected');
    }
    setSharedState('currentSelectedEditorImage', null);
    window.hideEditorImageToolbar?.();
  };

  window.selectEditorImage = function selectEditorImage(img) {
    if (!img || !img.closest('#edContent')) return;
    window.clearSelectedEditorBlock?.();
    window.clearSelectedEditorImage?.();
    window.hideEditorSelectionToolbar?.();
    const figure = getEditorImageFigure(img);
    setSharedState('currentSelectedEditorImage', img);
    img.classList.add('editor-image-selected');
    figure?.classList.add('editor-image-selected');
    const toolbar = document.getElementById('editorImageToolbar');
    if (!toolbar) return;
    toolbar.classList.add('show');
    toolbar.setAttribute('aria-hidden', 'false');
    window.positionFloatingToolbar?.(toolbar, (figure || img).getBoundingClientRect());
  };

  window.setSelectedEditorImageMode = function setSelectedEditorImageMode(mode) {
    const currentSelectedEditorImage = getSharedState('currentSelectedEditorImage');
    if (!currentSelectedEditorImage) return;
    const normalizedMode = normalizeEditorImageMode(`editor-image-${mode}`);
    const figure = ensureEditorImageFigure(currentSelectedEditorImage);
    if (!figure) return;
    figure.classList.remove('editor-image-inline', 'editor-image-center', 'editor-image-wide');
    figure.classList.add(normalizedMode);
    figure.dataset.imageMode = normalizedMode;
    currentSelectedEditorImage.classList.remove('editor-image-inline', 'editor-image-center', 'editor-image-wide');
    window.markEditorDirty?.();
    window.selectEditorImage?.(currentSelectedEditorImage);
  };

  window.setSelectedEditorImageRatio = function setSelectedEditorImageRatio(ratio = 'original') {
    const currentSelectedEditorImage = getSharedState('currentSelectedEditorImage');
    if (!currentSelectedEditorImage) return;
    const figure = ensureEditorImageFigure(currentSelectedEditorImage);
    if (!figure) return;
    figure.dataset.imageRatio = normalizeEditorImageRatio(ratio);
    window.markEditorDirty?.();
    window.selectEditorImage?.(currentSelectedEditorImage);
  };

  window.setSelectedEditorGalleryLayout = function setSelectedEditorGalleryLayout(layout = 'grid') {
    const currentSelectedEditorImage = getSharedState('currentSelectedEditorImage');
    if (!currentSelectedEditorImage) return;
    const gallery = getEditorImageGallery(currentSelectedEditorImage);
    if (!gallery) {
      window.showToast?.('请先选中图集中的图片');
      return;
    }
    gallery.dataset.galleryLayout = normalizeEditorGalleryLayout(layout);
    window.markEditorDirty?.();
    window.selectEditorImage?.(currentSelectedEditorImage);
  };

  window.editSelectedEditorImageCaption = function editSelectedEditorImageCaption() {
    const currentSelectedEditorImage = getSharedState('currentSelectedEditorImage');
    if (!currentSelectedEditorImage) return;
    const captionNode = getEditorImageCaptionNode(currentSelectedEditorImage);
    const currentCaption = String(captionNode?.textContent || '').trim();
    const nextCaption = window.prompt('请输入图片说明（caption）', currentCaption);
    if (nextCaption === null) return;
    setEditorImageCaption(currentSelectedEditorImage, nextCaption);
    window.markEditorDirty?.();
    window.selectEditorImage?.(currentSelectedEditorImage);
  };

  window.editSelectedEditorImageAlt = function editSelectedEditorImageAlt() {
    const currentSelectedEditorImage = getSharedState('currentSelectedEditorImage');
    if (!currentSelectedEditorImage) return;
    const currentAlt = currentSelectedEditorImage.getAttribute('alt') || '';
    const nextAlt = window.prompt('请输入图片 Alt 文本', currentAlt);
    if (nextAlt === null) return;
    currentSelectedEditorImage.setAttribute('alt', String(nextAlt || '').trim());
    window.markEditorDirty?.();
    window.selectEditorImage?.(currentSelectedEditorImage);
  };

  window.setSelectedEditorImageAsCover = function setSelectedEditorImageAsCover() {
    const currentSelectedEditorImage = getSharedState('currentSelectedEditorImage');
    if (!currentSelectedEditorImage) return;
    const rawSrc = (currentSelectedEditorImage.getAttribute('data-raw-src') || currentSelectedEditorImage.getAttribute('src') || '').replace(/\?token=[^&]+/g, '');
    if (!rawSrc) return;
    const edImgs = document.getElementById('edImgs');
    if (!edImgs) return;
    const imgs = edImgs.value.split(',').map((s) => s.trim()).filter(Boolean).filter((src) => src !== rawSrc);
    imgs.unshift(rawSrc);
    edImgs.value = imgs.join(', ');
    window.refreshThumbs?.();
    window.markEditorDirty?.();
    window.showToast?.('已设为封面图');
  };

  window.previewSelectedEditorImage = function previewSelectedEditorImage() {
    const currentSelectedEditorImage = getSharedState('currentSelectedEditorImage');
    if (!currentSelectedEditorImage) return;
    const rawSrc = (currentSelectedEditorImage.getAttribute('data-raw-src') || currentSelectedEditorImage.getAttribute('src') || '')
      .replace(/\?token=[^&]+/g, '')
      .replace(/^(?:\.\/)?img_thumb\//, 'img/');
    window.openViewer?.([rawSrc], 0);
  };

  window.removeSelectedEditorImage = function removeSelectedEditorImage() {
    const messages = getMessages();
    const currentSelectedEditorImage = getSharedState('currentSelectedEditorImage');
    if (!currentSelectedEditorImage) return;
    const image = currentSelectedEditorImage;
    const figure = getEditorImageFigure(image);
    const gallery = getEditorImageGallery(image);
    const confirmText = gallery ? messages.deleteGalleryImageConfirm : messages.deleteImageConfirm;
    if (!window.confirm(confirmText)) return;
    const target = figure || image;
    const parentGrid = target.parentElement?.matches?.('.editor-image-grid') ? target.parentElement : null;
    const next = target.nextSibling;
    const prev = target.previousSibling;
    target.remove();
    if (next && next.nodeName === 'BR') next.remove();
    else if (prev && prev.nodeName === 'BR') prev.remove();
    if (parentGrid && !parentGrid.children.length) parentGrid.remove();
    window.clearSelectedEditorImage?.();
    window.markEditorDirty?.();
    window.updateEditorStats?.();
  };

  window.removeSelectedEditorBlock = function removeSelectedEditorBlock() {
    const messages = getMessages();
    const block = getSharedState('currentSelectedEditorBlock') || window.getSelectedEditorBlock?.();
    if (!block?.element) return false;
    const target = getEditorBlockHighlightTarget(block);
    if (!target) return false;
    if (block.type === 'code' && !window.confirm(messages.deleteCodeBlockConfirm)) return true;
    if (block.type === 'table' && !window.confirm(messages.deleteTableBlockConfirm)) return true;
    target.remove();
    window.clearSelectedEditorBlock?.();
    window.markEditorDirty?.();
    window.updateEditorStats?.();
    return true;
  };

  function getChecklistItemPlainText(item) {
    if (!item) return '';
    const clone = item.cloneNode(true);
    clone.querySelectorAll('ul, ol').forEach((list) => list.remove());
    return (clone.textContent || '').replace(/\u200B/g, '').replace(/\u00a0/g, ' ').trim();
  }

  function cleanupChecklistTree(list) {
    let current = list;
    while (current && current.matches?.('ul.editor-checklist')) {
      if (current.children.length) break;
      const parentLi = current.closest('li');
      const next = parentLi ? parentLi.closest('ul.editor-checklist') : null;
      current.remove();
      current = next;
    }
  }

  function createEditorParagraph() {
    const paragraph = document.createElement('p');
    paragraph.innerHTML = '<br>';
    return paragraph;
  }

  function focusChecklistItem(item) {
    if (!item) return;
    if (!item.innerHTML.trim()) item.innerHTML = '<br>';
    focusEditableNode(item);
  }

  window.indentEditorChecklistItem = function indentEditorChecklistItem(item) {
    if (!item) return false;
    const prevItem = item.previousElementSibling;
    if (!prevItem) return false;
    let nestedList = Array.from(prevItem.children).find((child) => child.matches?.('ul.editor-checklist'));
    if (!nestedList) {
      nestedList = document.createElement('ul');
      nestedList.className = 'editor-checklist';
      prevItem.appendChild(nestedList);
    }
    nestedList.appendChild(item);
    focusChecklistItem(item);
    window.markEditorDirty?.();
    return true;
  };

  window.outdentEditorChecklistItem = function outdentEditorChecklistItem(item) {
    if (!item) return false;
    const parentList = item.parentElement;
    const parentLi = parentList?.closest?.('li');
    const grandList = parentLi?.parentElement;
    if (!parentLi || !grandList) return false;
    parentLi.after(item);
    cleanupChecklistTree(parentList);
    focusChecklistItem(item);
    window.markEditorDirty?.();
    return true;
  };

  function exitChecklistItem(item) {
    if (!item) return false;
    const parentList = item.parentElement;
    if (window.outdentEditorChecklistItem?.(item)) {
      if (!getChecklistItemPlainText(item)) {
        const paragraph = createEditorParagraph();
        item.replaceWith(paragraph);
        focusEditableNode(paragraph);
      }
      return true;
    }
    const paragraph = createEditorParagraph();
    parentList.after(paragraph);
    item.remove();
    cleanupChecklistTree(parentList);
    focusEditableNode(paragraph);
    window.markEditorDirty?.();
    return true;
  }

  window.handleEditorChecklistKeydown = function handleEditorChecklistKeydown(e) {
    const targetItem = normalizeEditorElement(window.getSelection?.()?.anchorNode || e.target)?.closest?.('.editor-checklist li[data-checked]');
    if (!targetItem || !targetItem.closest('#edContent')) return false;
    if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) window.outdentEditorChecklistItem?.(targetItem);
      else window.indentEditorChecklistItem?.(targetItem);
      window.refreshEditorCommandUi?.();
      return true;
    }
    if (e.key === 'Backspace' && !e.shiftKey) {
      const selection = window.getSelection();
      if (selection && selection.isCollapsed && !getChecklistItemPlainText(targetItem)) {
        e.preventDefault();
        exitChecklistItem(targetItem);
        window.refreshEditorCommandUi?.();
        return true;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!getChecklistItemPlainText(targetItem)) {
        exitChecklistItem(targetItem);
      } else {
        const newItem = document.createElement('li');
        newItem.dataset.checked = 'false';
        newItem.innerHTML = '<br>';
        targetItem.after(newItem);
        focusChecklistItem(newItem);
        window.markEditorDirty?.();
      }
      window.refreshEditorCommandUi?.();
      return true;
    }
    return false;
  };

  function replaceEditorBlock(block, nextNodes, focusTarget = null) {
    if (!block || !nextNodes?.length) return false;
    block.replaceWith(...nextNodes);
    window.markEditorDirty?.();
    window.refreshEditorOutline?.(true);
    if (focusTarget) focusEditableNode(focusTarget);
    window.refreshEditorCommandUi?.();
    return true;
  }

  function getCurrentEditorShortcutBlock() {
    const block = window.getEditorSelectionBlock?.();
    if (!block || !block.closest?.('#edContent')) return null;
    const tag = block.tagName.toLowerCase();
    if (!['p', 'div', 'blockquote', 'li'].includes(tag)) return null;
    return block;
  }

  function getShortcutBlockText(block) {
    return String(block?.textContent || '').replace(/\u00a0/g, ' ').replace(/\u200B/g, '');
  }

  function buildEmptyHeading(level) {
    const heading = document.createElement(`h${level}`);
    heading.innerHTML = '<br>';
    return heading;
  }

  function buildEmptyChecklist() {
    const list = document.createElement('ul');
    list.className = 'editor-checklist';
    const item = document.createElement('li');
    item.dataset.checked = 'false';
    item.innerHTML = '<br>';
    list.appendChild(item);
    return { list, item };
  }

  function buildSimpleList(tagName) {
    const list = document.createElement(tagName);
    const item = document.createElement('li');
    item.innerHTML = '<br>';
    list.appendChild(item);
    return { list, item };
  }

  window.tryApplyEditorMarkdownShortcut = function tryApplyEditorMarkdownShortcut(triggerKey) {
    const block = getCurrentEditorShortcutBlock();
    if (!block) return false;
    const text = getShortcutBlockText(block);
    if (triggerKey === 'space') {
      const headingMatch = text.match(/^(#{1,5})\s$/);
      if (headingMatch) {
        const heading = buildEmptyHeading(headingMatch[1].length);
        return replaceEditorBlock(block, [heading], heading);
      }
      if (/^>\s$/.test(text)) {
        const quote = document.createElement('blockquote');
        quote.innerHTML = '<br>';
        return replaceEditorBlock(block, [quote], quote);
      }
      if (/^-\s$/.test(text)) {
        const { list, item } = buildSimpleList('ul');
        return replaceEditorBlock(block, [list], item);
      }
      if (/^1\.\s$/.test(text)) {
        const { list, item } = buildSimpleList('ol');
        return replaceEditorBlock(block, [list], item);
      }
      if (/^\[(?:\s)?\]\s$/.test(text)) {
        const { list, item } = buildEmptyChecklist();
        return replaceEditorBlock(block, [list], item);
      }
    }
    if (triggerKey === 'enter') {
      if (/^(?:```|~~~)$/.test(text.trim())) {
        const code = document.createElement('pre');
        code.className = 'editor-code-block';
        code.setAttribute('data-lang', 'plaintext');
        code.setAttribute('data-wrap', 'false');
        code.innerHTML = '<code>在这里输入代码</code>';
        const paragraph = createEditorParagraph();
        return replaceEditorBlock(block, [code, paragraph], code.querySelector('code'));
      }
      if (/^(?:---|\*\*\*)$/.test(text.trim())) {
        const divider = document.createElement('hr');
        const paragraph = createEditorParagraph();
        return replaceEditorBlock(block, [divider, paragraph], paragraph);
      }
    }
    return false;
  };

  window.handleEditorKeydown = function handleEditorKeydown(e) {
    if (!window.isEditorModalOpen?.()) return;
    if (window.handleEditorSlashMenuKeydown?.(e)) return;
    if (window.handleEditorChecklistKeydown?.(e)) return;
    if (e.key === 'Enter' && window.tryApplyEditorMarkdownShortcut?.('enter')) {
      e.preventDefault();
      return;
    }
  };

  window.handleEditorPaste = function handleEditorPaste(e) {
    if (!window.isEditorModalOpen?.()) return;
    const clipboard = e.clipboardData;
    if (!clipboard) return;
    const html = clipboard.getData('text/html');
    const text = clipboard.getData('text/plain');
    const nextHtml = html
      ? window.sanitizeEditorPastedHtml?.(html)
      : buildEditorPlainTextHtml(text);
    if (!nextHtml) return;
    e.preventDefault();
    window.insertEditorHtml?.(nextHtml);
    if (html) window.showToast?.(getMessages().pasteSanitizedToast);
  };

  window.handleEditorKeyup = function handleEditorKeyup(e) {
    if (e?.key === ' ' && window.tryApplyEditorMarkdownShortcut?.('space')) return;
    if (e && (e.key === ' ' || e.key === 'Enter')) {
      const selection = window.getSelection();
      const edContent = document.getElementById('edContent');
      if (selection && selection.rangeCount && edContent) {
        const range = selection.getRangeAt(0);
        const preCaretRange = range.cloneRange();
        preCaretRange.selectNodeContents(edContent);
        preCaretRange.setEnd(range.endContainer, range.endOffset);
        const caretOffset = preCaretRange.toString().length;
        if (typeof window.autoLinkText === 'function' && window.autoLinkText(edContent)) {
          const charIndex = { count: 0 };
          const newRange = document.createRange();
          newRange.setStart(edContent, 0);
          newRange.collapse(true);
          function setCursor(node, state, targetOffset, targetRange) {
            if (node.nodeType === Node.TEXT_NODE) {
              const nextCount = state.count + node.length;
              if (targetOffset <= nextCount) {
                targetRange.setStart(node, targetOffset - state.count);
                targetRange.collapse(true);
                return true;
              }
              state.count = nextCount;
            } else {
              for (let i = 0; i < node.childNodes.length; i += 1) {
                if (setCursor(node.childNodes[i], state, targetOffset, targetRange)) return true;
              }
            }
            return false;
          }
          setCursor(edContent, charIndex, caretOffset, newRange);
          selection.removeAllRanges();
          selection.addRange(newRange);
        }
      }
    }
    const edContent = document.getElementById('edContent');
    const summaryInput = document.getElementById('edSummary');
    if (!edContent || !summaryInput || typeof window.toPlainText !== 'function') return;
    if (summaryInput.value.trim()) return;
    const autoSummary = window.toPlainText(edContent.innerHTML).slice(0, 60);
    summaryInput.placeholder = autoSummary
      ? `例如：${autoSummary}${autoSummary.length >= 60 ? '...' : ''}`
      : '用 1 句话概括这条笔记';
    window.renderEditorPreview?.();
    window.maybeToggleEditorSlashMenu?.();
    window.refreshEditorBlockSelection?.();
  };

  window.handleEditorInput = function handleEditorInput() {
    window.markEditorDirty?.();
    window.refreshEditorOutline?.(true);
    window.renderEditorPreview?.();
    window.handleEditorKeyup?.();
    window.refreshEditorBlockSelection?.();
  };

  window.initializeEditorWorkspace = function initializeEditorWorkspace(isNew = false) {
    ['edTitle', 'edSummary', 'edImgs'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', () => {
        window.markEditorDirty?.();
        window.handleEditorKeyup?.();
      });
    });
    window.renderEditorTagChips?.();
    window.toggleEditorOutlineCollapse?.(false);
    const tagInput = document.getElementById('edTagInput');
    if (tagInput) {
      tagInput.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ',') return;
        e.preventDefault();
        window.addEditorTag?.(tagInput.value);
      });
      tagInput.addEventListener('blur', () => {
        if (tagInput.value.trim()) window.addEditorTag?.(tagInput.value);
      });
    }
    const focusXInput = document.getElementById('edCoverFocusX');
    const focusYInput = document.getElementById('edCoverFocusY');
    if (focusXInput) {
      focusXInput.addEventListener('input', () => {
        window.setEditorCoverFocus?.('x', focusXInput.value);
      });
    }
    if (focusYInput) {
      focusYInput.addEventListener('input', () => {
        window.setEditorCoverFocus?.('y', focusYInput.value);
      });
    }
    const edContent = document.getElementById('edContent');
    if (edContent) {
      edContent.addEventListener('input', window.handleEditorInput);
      edContent.addEventListener('keyup', window.handleEditorKeyup);
      edContent.addEventListener('keydown', window.handleEditorKeydown);
      edContent.addEventListener('paste', window.handleEditorPaste);
      edContent.addEventListener('scroll', window.updateActiveEditorOutline);
    }
    const previewPane = document.getElementById('editorPreviewPane');
    const previewContent = document.getElementById('editorPreviewContent');
    const workbench = document.querySelector('#modalContent .news-editor-workbench');
    [previewPane, previewContent, workbench].filter(Boolean).forEach((node) => {
      node.addEventListener('scroll', window.updateActiveEditorOutline, { passive: true });
    });
    document.querySelectorAll('.editor-floating-toolbar').forEach((toolbar) => {
      toolbar.addEventListener('mousedown', (e) => e.preventDefault());
    });
    setSharedState('editorDirty', false);
    window.closeEditorLinkPanel?.();
    window.clearSelectedEditorBlock?.();
    window.clearSelectedEditorImage?.();
    window.hideEditorSelectionToolbar?.();
    window.closeEditorSlashMenu?.();
    window.setEditorAiState?.('idle', '待命', 'AI 结果会显示在这里，可按需写回标题、摘要或正文。');
    window.setEditorReadonlyMode?.(false, { viewMode: 'edit' });
    window.applyEditorPresentationState?.();
    window.setEditorSaveState?.(isNew ? 'draft' : 'saved');

    window.renderEditorPreview?.();
    window.updateEditorStats?.();
    window.refreshEditorOutline?.(true);
    window.handleEditorKeyup?.();
    window.refreshEditorCommandUi?.();
  };

  window.getEditorDraftStorageKey = function getEditorDraftStorageKey(note = getCurrentEditorItem()) {
    const suffix = note?.isNew ? 'new' : (note?.id || 'new');
    return `${getEditorDraftPrefix()}${suffix}`;
  };

  window.getEditorHistoryStorageKey = function getEditorHistoryStorageKey(note = getCurrentEditorItem()) {
    const suffix = note?.id || 'new';
    return `${getEditorHistoryPrefix()}${suffix}`;
  };

  window.buildEditorDraftPayload = function buildEditorDraftPayload() {
    const note = getCurrentEditorItem();
    const edContent = document.getElementById('edContent');
    if (!note || !edContent) return null;
    return {
      id: note.id || '',
      isNew: !!note.isNew,
      timestamp: Date.now(),
      title: document.getElementById('edTitle')?.value || '',
      summary: document.getElementById('edSummary')?.value || '',
      imgs: document.getElementById('edImgs')?.value || '',
      tags: document.getElementById('edTags')?.value || '',
      badges: Array.from(document.querySelectorAll('.badge-cb:checked')).map((cb) => cb.value),
      status: normalizeEditorPublishStatus(document.getElementById('edStatus')?.value || note.status || 'draft'),
      publishAt: normalizeEditorPublishAt(document.getElementById('edPublishAt')?.value || note.publishAt || ''),
      slug: normalizeEditorSlug(document.getElementById('edSlug')?.value || note.slug || ''),
      metaDescription: document.getElementById('edMetaDescription')?.value || note.metaDescription || '',
      seoKeywords: normalizeEditorSeoKeywords(document.getElementById('edSeoKeywords')?.value || note.seoKeywords || ''),
      content: edContent.innerHTML || ''
    };
  };

  window.loadEditorHistory = function loadEditorHistory(note = getCurrentEditorItem()) {
    const messages = getMessages();
    if (!note?.id) return [];
    try {
      const raw = localStorage.getItem(window.getEditorHistoryStorageKey(note));
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((item) => item && typeof item === 'object') : [];
    } catch (err) {
      console.error(messages.historyReadError, err);
      return [];
    }
  };

  window.saveEditorHistoryEntry = function saveEditorHistoryEntry(note, snapshot, { source = '手动保存' } = {}) {
    const messages = getMessages();
    const resolvedNote = note || getCurrentEditorItem();
    if (!resolvedNote?.id || !snapshot) return;
    const generateId = getSharedRuntimeConfig().generateId || getGlobalFn('genId') || (() => String(Date.now()));
    const entry = {
      id: generateId(),
      timestamp: Date.now(),
      source,
      title: snapshot.title || '',
      summary: snapshot.summary || '',
      imgs: snapshot.imgs || '',
      tags: snapshot.tags || '',
      content: snapshot.content || '',
      badges: Array.isArray(snapshot.badges) ? snapshot.badges.slice() : [],
      status: normalizeEditorPublishStatus(snapshot.status || 'draft'),
      publishAt: normalizeEditorPublishAt(snapshot.publishAt || ''),
      slug: normalizeEditorSlug(snapshot.slug || ''),
      metaDescription: snapshot.metaDescription || '',
      seoKeywords: normalizeEditorSeoKeywords(snapshot.seoKeywords || '')
    };
    try {
      const history = window.loadEditorHistory(resolvedNote);
      history.unshift(entry);
      localStorage.setItem(window.getEditorHistoryStorageKey(resolvedNote), JSON.stringify(history.slice(0, getEditorHistoryLimit())));
    } catch (err) {
      console.error(messages.historySaveError, err);
    }
  };

  window.saveEditorDraft = function saveEditorDraft({ immediate = false } = {}) {
    const messages = getMessages();
    const note = getCurrentEditorItem();
    if (!note || !getSharedState('editorDirty', false)) return;
    const payload = window.buildEditorDraftPayload?.();
    if (!payload) return;
    const persist = () => {
      try {
        localStorage.setItem(window.getEditorDraftStorageKey(note), JSON.stringify(payload));
      } catch (err) {
        console.error(messages.draftSaveError, err);
      }
    };
    const timer = getSharedState('editorDraftTimer', null);
    if (timer) clearTimeout(timer);
    setSharedState('editorDraftTimer', null);
    if (immediate) persist();
    else setSharedState('editorDraftTimer', window.setTimeout(persist, 700));
  };

  window.clearEditorDraft = function clearEditorDraft(note = getCurrentEditorItem()) {
    const messages = getMessages();
    const timer = getSharedState('editorDraftTimer', null);
    if (timer) clearTimeout(timer);
    setSharedState('editorDraftTimer', null);
    if (!note) return;
    try {
      localStorage.removeItem(window.getEditorDraftStorageKey(note));
      if (!note.isNew && note.id) {
        localStorage.removeItem(`${getEditorDraftPrefix()}new`);
      }
    } catch (err) {
      console.error(messages.draftClearError, err);
    }
  };

  window.loadEditorDraft = function loadEditorDraft(note = getCurrentEditorItem()) {
    const messages = getMessages();
    if (!note) return null;
    try {
      const raw = localStorage.getItem(window.getEditorDraftStorageKey(note));
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (err) {
      console.error(messages.draftLoadError, err);
      return null;
    }
  };

  window.applyEditorDraft = function applyEditorDraft(draft) {
    const messages = getMessages();
    if (!draft) return;
    const edTitle = document.getElementById('edTitle');
    const edSummary = document.getElementById('edSummary');
    const edImgs = document.getElementById('edImgs');
    const edContent = document.getElementById('edContent');
    if (edTitle) edTitle.value = draft.title || '';
    if (edSummary) edSummary.value = draft.summary || '';
    if (edImgs) {
      edImgs.value = draft.imgs || '';
      window.refreshThumbs?.();
    }
    window.syncEditorTags?.(draft.tags || '');
    document.querySelectorAll('.badge-cb').forEach((cb) => {
      cb.checked = Array.isArray(draft.badges) && draft.badges.includes(cb.value);
    });
    const statusInput = document.getElementById('edStatus');
    const publishAtInput = document.getElementById('edPublishAt');
    const slugInput = document.getElementById('edSlug');
    const metaDescriptionInput = document.getElementById('edMetaDescription');
    const seoKeywordsInput = document.getElementById('edSeoKeywords');
    if (statusInput) statusInput.value = normalizeEditorPublishStatus(draft.status || 'draft');
    if (publishAtInput) publishAtInput.value = normalizeEditorPublishAt(draft.publishAt || '');
    if (slugInput) slugInput.value = normalizeEditorSlug(draft.slug || '');
    if (metaDescriptionInput) metaDescriptionInput.value = draft.metaDescription || '';
    if (seoKeywordsInput) seoKeywordsInput.value = normalizeEditorSeoKeywords(draft.seoKeywords || '');
    const currentItem = getCurrentEditorItem();
    if (currentItem) {
      currentItem.status = normalizeEditorPublishStatus(draft.status || currentItem.status || 'draft');
      currentItem.publishAt = normalizeEditorPublishAt(draft.publishAt || currentItem.publishAt || '');
      currentItem.slug = normalizeEditorSlug(draft.slug || currentItem.slug || '');
      currentItem.metaDescription = draft.metaDescription || currentItem.metaDescription || '';
      currentItem.seoKeywords = normalizeEditorSeoKeywords(draft.seoKeywords || currentItem.seoKeywords || '');
    }
    if (edContent) edContent.innerHTML = typeof window.processContentHtml === 'function' ? window.processContentHtml(draft.content || '') : (draft.content || '');
    setSharedState('editorDirty', true);
    window.setEditorSaveState?.('dirty', messages.restoreDraftState);
    window.renderEditorPreview?.();
    window.updateEditorStats?.();
    window.refreshEditorOutline?.(true);
    window.handleEditorKeyup?.();
    window.showToast?.(messages.restoreDraftToast);
  };

  window.maybeRestoreEditorDraft = function maybeRestoreEditorDraft(note = getCurrentEditorItem()) {
    const messages = getMessages();
    const draft = window.loadEditorDraft(note);
    if (!draft) return;
    const baseUpdatedAt = Number(note?.updatedAt || 0);
    if (!note?.isNew && Number(draft.timestamp || 0) <= baseUpdatedAt) return;
    if (!window.confirm(messages.restoreDraftConfirm)) return;
    window.applyEditorDraft?.(draft);
  };

  window.openEditorHistoryModal = function openEditorHistoryModal() {
    const messages = getMessages();
    const note = getCurrentEditorItem();
    if (!note || !note.id) {
      window.showToast?.(messages.openHistoryNoItem);
      return;
    }
    if (note.isNew) {
      window.showToast?.(messages.openHistoryForNew);
      return;
    }
    window.renderEditorHistoryList?.();
    document.getElementById('moHistory')?.classList.add('open');
  };

  window.closeEditorHistoryModal = function closeEditorHistoryModal() {
    const moHistory = document.getElementById('moHistory');
    if (moHistory && moHistory.classList.contains('open')) {
      moHistory.classList.add('closing');
      moHistory.classList.remove('open');
      setTimeout(() => { moHistory.classList.remove('closing'); }, 300);
    } else if (moHistory) {
      moHistory.classList.remove('open');
    }
  };

  window.renderEditorHistoryList = function renderEditorHistoryList() {
    const messages = getMessages();
    const list = document.getElementById('editorHistoryList');
    const note = getCurrentEditorItem();
    if (!list) return;
    const history = window.loadEditorHistory(note);
    if (!history.length) {
      list.innerHTML = `<div class="news-history-empty">${messages.historyEmpty}</div>`;
      return;
    }
    const formatDate = getSharedRuntimeConfig().formatDate || getGlobalFn('fmtDate') || ((value) => String(value));
    list.innerHTML = history.map((entry, index) => {
      const preview = typeof window.toPlainText === 'function' ? window.toPlainText(entry.summary || entry.content || '').slice(0, 120) : '';
      const source = entry.source || messages.historySourceDefault;
      return `
        <div class="news-history-item">
          <div class="news-history-main">
            <div class="news-history-head">
              <div class="news-history-time">${formatDate(entry.timestamp)}</div>
              <span class="news-history-source">${window.esc ? window.esc(source) : source}</span>
            </div>
            <div class="news-history-title">${window.esc ? window.esc(entry.title || messages.historyUntitled) : (entry.title || messages.historyUntitled)}</div>
            <div class="news-history-preview">${window.esc ? window.esc(preview || messages.historyNoSummary) : (preview || messages.historyNoSummary)}</div>
          </div>
          <div class="news-history-actions">
            <button type="button" class="copy-btn news-copy-btn" onclick="previewEditorHistory(${index})">预览</button>
            <button type="button" class="save-btn" onclick="restoreEditorHistory(${index})">恢复此版</button>
          </div>
        </div>
      `;
    }).join('');
  };

  window.previewEditorHistory = function previewEditorHistory(index) {
    const messages = getMessages();
    const note = getCurrentEditorItem();
    const entry = window.loadEditorHistory(note)[index];
    if (!entry) {
      window.showToast?.(messages.historyMissing);
      return;
    }
    const parts = [
      `标题：${entry.title || '无标题'}`,
      entry.summary ? `摘要：${entry.summary}` : '',
      typeof window.toPlainText === 'function' ? window.toPlainText(entry.content || '').slice(0, 300) : ''
    ].filter(Boolean);
    window.showConfirm?.(messages.historyPreviewTitle, parts.join('\n\n'));
  };

  window.restoreEditorHistory = function restoreEditorHistory(index) {
    const messages = getMessages();
    const note = getCurrentEditorItem();
    const entry = window.loadEditorHistory(note)[index];
    if (!entry) {
      window.showToast?.(messages.historyMissing);
      return;
    }
    const ensureDomReady = getSharedRuntimeConfig().ensureDomReady;
    window.showConfirm?.(messages.restoreHistoryTitle, messages.restoreHistoryConfirm, () => {
      if (typeof ensureDomReady === 'function' && !ensureDomReady(messages.restoreHistoryTitle)) return;
      document.getElementById('edTitle').value = entry.title || '';
      document.getElementById('edSummary').value = entry.summary || '';
      const edImgs = document.getElementById('edImgs');
      if (edImgs) {
        edImgs.value = entry.imgs || '';
        window.refreshThumbs?.();
      }
      window.syncEditorTags?.(entry.tags || '');
      document.querySelectorAll('.badge-cb').forEach((cb) => {
        cb.checked = Array.isArray(entry.badges) && entry.badges.includes(cb.value);
      });
      const statusInput = document.getElementById('edStatus');
      const publishAtInput = document.getElementById('edPublishAt');
      const slugInput = document.getElementById('edSlug');
      const metaDescriptionInput = document.getElementById('edMetaDescription');
      const seoKeywordsInput = document.getElementById('edSeoKeywords');
      if (statusInput) statusInput.value = normalizeEditorPublishStatus(entry.status || 'draft');
      if (publishAtInput) publishAtInput.value = normalizeEditorPublishAt(entry.publishAt || '');
      if (slugInput) slugInput.value = normalizeEditorSlug(entry.slug || '');
      if (metaDescriptionInput) metaDescriptionInput.value = entry.metaDescription || '';
      if (seoKeywordsInput) seoKeywordsInput.value = normalizeEditorSeoKeywords(entry.seoKeywords || '');
      if (note) {
        note.status = normalizeEditorPublishStatus(entry.status || note.status || 'draft');
        note.publishAt = normalizeEditorPublishAt(entry.publishAt || note.publishAt || '');
        note.slug = normalizeEditorSlug(entry.slug || note.slug || '');
        note.metaDescription = entry.metaDescription || note.metaDescription || '';
        note.seoKeywords = normalizeEditorSeoKeywords(entry.seoKeywords || note.seoKeywords || '');
      }
      const edContent = document.getElementById('edContent');
      if (edContent) edContent.innerHTML = typeof window.processContentHtml === 'function' ? window.processContentHtml(entry.content || '') : (entry.content || '');
      setSharedState('editorDirty', true);
      window.setEditorSaveState?.('dirty', messages.restoreHistoryState);
      window.renderEditorPreview?.();
      window.updateEditorStats?.();
      window.refreshEditorOutline?.(true);
      window.handleEditorKeyup?.();
      window.closeEditorHistoryModal?.();
      window.showToast?.(messages.restoreHistoryToast);
    });
  };

  window.bindSharedEditorRuntimeOnce = function bindSharedEditorRuntimeOnce(options = {}) {
    if (window.__sharedEditorRuntimeBound) return;
    window.__sharedEditorRuntimeBound = true;
    const onBadgeDelete = typeof options.onBadgeDelete === 'function' ? options.onBadgeDelete : getGlobalFn('deleteBadge');
    const onUploadImages = typeof options.onUploadImages === 'function' ? options.onUploadImages : getGlobalFn('uploadContentImages');
    const onSave = typeof options.onSave === 'function' ? options.onSave : getGlobalFn('saveNote');
    const onBeforeClick = typeof options.onBeforeClick === 'function' ? options.onBeforeClick : null;
    const onContextMenu = typeof options.onContextMenu === 'function' ? options.onContextMenu : null;
    const onError = typeof options.onError === 'function' ? options.onError : null;

    document.addEventListener('click', (e) => {
      if (onBeforeClick && onBeforeClick(e) === true) return;
      if (e.target.closest('.editor-floating-toolbar')) return;
      if (e.target.closest('.editor-link-panel')) return;
      const removeTagButton = e.target.closest('[data-remove-tag]');
      if (removeTagButton) {
        window.removeEditorTag?.(removeTagButton.dataset.removeTag || '');
        return;
      }
      const slashButton = e.target.closest('[data-slash-index]');
      if (slashButton) {
        window.runEditorSlashAction?.(parseInt(slashButton.dataset.slashIndex || '0', 10) || 0);
        return;
      }
      const badgeDeleteButton = e.target.closest('[data-badge-delete]');
      if (badgeDeleteButton && onBadgeDelete) {
        onBadgeDelete(badgeDeleteButton.dataset.badgeDelete || '');
        return;
      }
      const outlineButton = e.target.closest('[data-outline-id]');
      if (outlineButton && outlineButton.closest('#editorOutlineList')) {
        window.scrollToEditorOutline?.(outlineButton.dataset.outlineId || '');
        return;
      }
      const edContent = document.getElementById('edContent');
      if (!edContent || !edContent.contains(e.target)) {
        window.closeEditorLinkPanel?.();
        window.closeEditorSlashMenu?.();
        window.clearSelectedEditorBlock?.();
        window.clearSelectedEditorImage?.();
        window.hideEditorSelectionToolbar?.();
        return;
      }
      const checklistItem = e.target.closest('.editor-checklist li[data-checked]');
      if (checklistItem && checklistItem.closest('#edContent')) {
        const rect = checklistItem.getBoundingClientRect();
        if ((e.clientX - rect.left) <= 28) {
          window.toggleEditorChecklistItem?.(checklistItem);
          return;
        }
      }
      if (e.target.tagName === 'A') {
        window.open(e.target.href, '_blank', 'noopener,noreferrer');
        return;
      }
      const blockSelection = resolveEditorBlockSelectionFromNode(e.target);
      if (blockSelection) {
        window.selectEditorBlock?.(blockSelection);
        return;
      }
      if (e.target.tagName === 'IMG') {
        window.selectEditorImage?.(e.target);
        return;
      }
      window.clearSelectedEditorBlock?.();
      window.clearSelectedEditorImage?.();
    });

    if (onContextMenu) {
      document.addEventListener('contextmenu', (e) => {
        onContextMenu(e);
      }, true);
    }

    if (onError) {
      document.addEventListener('error', (e) => {
        onError(e);
      }, true);
    }

    document.addEventListener('change', (e) => {
      const target = e.target;
      if (!(target instanceof HTMLInputElement)) return;
      if (!target.classList.contains('badge-cb')) return;
      if (!getModalOpenState()) return;
      window.markEditorDirty?.();
      window.updateEditorStats?.();
    });



    function clearEditorThumbDragState() {
      document.querySelectorAll('.thumb-item.is-dragging, .thumb-item.is-drag-over').forEach((node) => {
        node.classList.remove('is-dragging', 'is-drag-over');
      });
    }

    document.addEventListener('dragstart', (e) => {
      const thumbItem = e.target?.closest?.('.thumb-item[data-thumb-index]');
      if (!thumbItem || !getModalOpenState()) return;
      const index = parseInt(thumbItem.dataset.thumbIndex || '', 10);
      if (!Number.isInteger(index)) return;
      setSharedState('currentEditorThumbDragIndex', index);
      thumbItem.classList.add('is-dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(index));
      }
    });

    document.addEventListener('dragover', (e) => {
      const thumbItem = e.target?.closest?.('.thumb-item[data-thumb-index]');
      if (!thumbItem || !getModalOpenState()) return;
      e.preventDefault();
      document.querySelectorAll('.thumb-item.is-drag-over').forEach((node) => {
        if (node !== thumbItem) node.classList.remove('is-drag-over');
      });
      thumbItem.classList.add('is-drag-over');
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    });

    document.addEventListener('drop', (e) => {
      const thumbItem = e.target?.closest?.('.thumb-item[data-thumb-index]');
      if (thumbItem && getModalOpenState()) {
        e.preventDefault();
        const fromIndex = Number(getSharedState('currentEditorThumbDragIndex', -1));
        const toIndex = parseInt(thumbItem.dataset.thumbIndex || '', 10);
        clearEditorThumbDragState();
        setSharedState('currentEditorThumbDragIndex', null);
        window.reorderEditorThumbs?.(fromIndex, toIndex);
        return;
      }
      const ed = e.target.closest('#edContent');
      if (!ed || !onUploadImages) return;
      e.preventDefault();
      const files = Array.from(e.dataTransfer.files || []).filter((file) => file.type.startsWith('image/'));
      if (!files.length) return;
      onUploadImages(files);
    });

    document.addEventListener('dragend', () => {
      clearEditorThumbDragState();
      setSharedState('currentEditorThumbDragIndex', null);
    });

    document.addEventListener('keydown', (e) => {
      if (e.target?.id === 'editorLinkTextInput' || e.target?.id === 'editorLinkUrlInput') {
        if (e.key === 'Enter') {
          e.preventDefault();
          window.submitEditorLinkPanel?.();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          window.closeEditorLinkPanel?.(true);
        }
      }
    }, true);

    document.addEventListener('selectionchange', () => {
      window.refreshEditorBlockSelection?.();
      window.updateEditorSelectionToolbar?.();
      window.updateEditorToolbarState?.();
      window.maybeToggleEditorSlashMenu?.();
    });

    document.addEventListener('dragover', (e) => {
      if (e.target.closest('#edContent')) e.preventDefault();
    });

    document.addEventListener('keydown', (e) => {
      if (!getModalOpenState()) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && !['INPUT', 'TEXTAREA'].includes(e.target?.tagName || '')) {
        const hasBlock = !!getSharedState('currentSelectedEditorBlock');
        const hasImage = !!getSharedState('currentSelectedEditorImage');
        if (hasBlock || hasImage) {
          e.preventDefault();
          if (hasImage) window.removeSelectedEditorImage?.();
          else window.removeSelectedEditorBlock?.();
          return;
        }
      }
      if (window.isEditorShortcutContext?.()) {
        window.handleEditorKeydown?.(e);
        if (e.defaultPrevented) return;
      }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && /^[1-5]$/.test(e.key) && window.isEditorShortcutContext?.()) {
        e.preventDefault();
        window.applyEditorHeading?.(Number(e.key));
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && onSave) {
        e.preventDefault();
        onSave();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
        e.preventDefault();
        window.toggleEditorFocusMode?.();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        window.toggleEditorHeadCompact?.();
      }
    });

    window.addEventListener('beforeunload', (e) => {
      if (!getModalOpenState()) return;
      const dirty = !!getSharedState('editorDirty', false);
      const reminder = window.getEditorLeaveReminderText?.();
      if (!dirty && !reminder) return;
      e.preventDefault();
      e.returnValue = reminder || '当前内容尚未保存，确定要离开吗？';
      return e.returnValue;
    });

    window.addEventListener('resize', () => {
      window.hideEditorSelectionToolbar?.();
      const selectedImage = getSharedState('currentSelectedEditorImage');
      if (selectedImage) window.selectEditorImage?.(selectedImage);
    });

    window.addEventListener('scroll', () => {
      window.hideEditorSelectionToolbar?.();
      const selectedImage = getSharedState('currentSelectedEditorImage');
      if (selectedImage) window.selectEditorImage?.(selectedImage);
    }, true);
  };

  window.copyEditorPreviewContent = async function copyEditorPreviewContent() {
    const preview = document.getElementById('editorPreviewContent');
    const title = document.getElementById('edTitle')?.value || '';
    if (!preview) return;
    let textToCopy = preview.innerText || preview.textContent || '';
    if (title) {
      textToCopy = title + '\n\n' + textToCopy;
    }
    try {
      await navigator.clipboard.writeText(textToCopy);
      window.showToast?.('内容已复制到剪贴板');
    } catch (err) {
      window.showToast?.('复制失败', 'error');
    }
  };
}());
