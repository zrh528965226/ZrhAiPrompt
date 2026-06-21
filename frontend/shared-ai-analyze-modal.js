(function initSharedAiAnalyzeModal() {
  const DEFAULT_RESULT_PLACEHOLDER = '配置模型与提示词后开始解析';
  const DEFAULT_COPYWRITING_PLACEHOLDER = '解析完成后自动生成小红书文案';
  const DEFAULT_HISTORY_PLACEHOLDER = '暂无该图片的生成记录';

  // 统一的单色线性图标（替代 emoji，提升精致度）
  const ICON = {
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    sparkles: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3z"/><path d="M19 14l.8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8L19 14z"/></svg>',
    stop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
    paperclip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a5 5 0 0 1-7.07-7.07l9.19-9.19a3.5 3.5 0 0 1 4.95 4.95l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>'
  };

  const AI_STUDIO_STYLE_ID = 'aiStudioStyles';
  const AI_STUDIO_STYLES = `
#moAiAnalyze.open{display:flex}
.ai-studio{--as-bd:#ECECEF;--as-bd2:#F2F3F5;--as-muted:#8A8F98;--as-ink:#16181D;--as-sub:#565B65;--as-accent:#F59E0B;--as-accent-weak:rgba(245,158,11,.10);--as-accent-ink:#B45309;background:#fff;border-radius:20px;width:min(1640px,97vw);height:90vh;max-width:none;padding:0;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 70px rgba(16,18,29,.22)}
.ai-studio *{box-sizing:border-box}
.ai-studio .as-head{display:flex;align-items:center;gap:14px;padding:15px 20px;border-bottom:1px solid var(--as-bd2);flex-shrink:0}
.ai-studio .as-head-thumb{width:44px;height:44px;border-radius:12px;object-fit:cover;background:#F3F4F6;border:1px solid var(--as-bd)}
.ai-studio .as-head-tt{display:flex;flex-direction:column;gap:1px;min-width:0}
.ai-studio .as-head-tt h2{margin:0;font-size:16px;font-weight:700;letter-spacing:-.01em;color:var(--as-ink)}
.ai-studio .as-head-tt p{margin:0;font-size:12px;color:var(--as-muted)}
.ai-studio .as-spacer{flex:1}
.ai-studio .as-x{width:34px;height:34px;border-radius:10px;border:1px solid var(--as-bd);background:#fff;color:var(--as-sub);display:flex;align-items:center;justify-content:center;cursor:pointer;transition:.16s;padding:0}
.ai-studio .as-x svg{width:17px;height:17px}
.ai-studio .as-x:hover{background:#F6F7F8;color:var(--as-ink)}
.ai-studio .as-body{flex:1;display:flex;min-height:0}
.ai-studio .as-col{display:flex;flex-direction:column;min-width:0;overflow-y:auto;padding:14px 20px;gap:0}
.ai-studio .as-col.left{flex:1.18;border-right:1px solid var(--as-bd2)}
.ai-studio .as-col.right{flex:1}
.ai-studio .as-col::-webkit-scrollbar{width:8px}
.ai-studio .as-col::-webkit-scrollbar-thumb{background:#E6E7EA;border-radius:8px}
.ai-studio .as-col::-webkit-scrollbar-thumb:hover{background:#D7D9DD}
.ai-studio .as-sec{display:flex;flex-direction:column;gap:9px}
.ai-studio .as-sec+.as-sec{margin-top:14px;padding-top:14px;border-top:1px solid var(--as-bd2)}
.ai-studio .as-label{font-size:11px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--as-muted)}
.ai-studio .as-row{display:flex;align-items:center;justify-content:space-between;gap:10px}
.ai-studio .as-ghost{border:none;background:none;color:var(--as-sub);font-size:12px;font-weight:600;cursor:pointer;padding:4px 7px;border-radius:8px;transition:.16s}
.ai-studio .as-ghost:hover{background:#F4F5F6;color:var(--as-ink)}
.ai-studio .as-search{position:relative;display:flex;align-items:center}
.ai-studio .as-search svg{position:absolute;left:11px;width:14px;height:14px;color:var(--as-muted);pointer-events:none}
.ai-studio .as-search input{width:100%;height:36px;border:1px solid var(--as-bd);border-radius:10px;padding:0 10px 0 32px;font-size:13px;outline:none;background:#fff;font-family:inherit;color:var(--as-ink)}
.ai-studio .as-search input:focus{border-color:var(--as-accent)}
.ai-studio .as-chipwrap{display:flex;flex-direction:column;gap:9px;max-height:184px;overflow-y:auto;padding:2px 2px 2px 0;transition:max-height .18s}
.ai-studio .as-chipwrap.is-compact{max-height:74px;overflow:hidden}
.ai-studio .as-chipgroup{display:flex;flex-direction:column;gap:7px}
.ai-studio .as-chipgroup>span{font-size:10px;font-weight:700;letter-spacing:.06em;color:#AAAEB6;text-transform:uppercase}
.ai-studio .as-chips{display:flex;flex-wrap:wrap;gap:7px}
.ai-studio .as-chip{display:inline-flex;align-items:center;gap:7px;height:31px;padding:0 12px;border-radius:999px;border:1px solid var(--as-bd);background:#fff;color:var(--as-sub);font-size:12.5px;font-weight:600;cursor:pointer;transition:.15s;user-select:none}
.ai-studio .as-chip:hover{border-color:#D6D8DD;background:#FAFAFB}
.ai-studio .as-chip .dot{width:6px;height:6px;border-radius:999px;background:#CBCED4;transition:.15s}
.ai-studio .as-chip.selected{background:var(--as-accent-weak);border-color:rgba(245,158,11,.42);color:var(--as-accent-ink)}
.ai-studio .as-chip.selected .dot{background:var(--as-accent)}
.ai-studio .as-ta{width:100%;border:1px solid var(--as-bd);border-radius:12px;background:#fff;padding:10px 12px;font-size:13px;line-height:1.55;color:var(--as-ink);outline:none;resize:vertical;font-family:inherit;transition:.15s}
.ai-studio .as-ta:focus{border-color:var(--as-accent)}
.ai-studio .as-ta.is-compact{min-height:58px!important;max-height:78px}
.ai-studio .as-ta.is-expanded{min-height:170px!important;max-height:none}
.ai-studio #quickPromptsContainer{display:flex;flex-wrap:nowrap;gap:6px;min-height:32px;overflow-x:auto;padding-bottom:2px}
.ai-studio #quickPromptsContainer::-webkit-scrollbar{height:5px}
.ai-studio #quickPromptsContainer::-webkit-scrollbar-thumb{background:#E6E7EA;border-radius:999px}
.ai-studio .as-meta{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.ai-studio .as-chk{display:inline-flex;align-items:center;gap:7px;font-size:12.5px;color:var(--as-sub);cursor:pointer;user-select:none}
.ai-studio .as-chk input{width:15px;height:15px;accent-color:var(--as-accent);cursor:pointer}
.ai-studio .as-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:42px;border-radius:12px;border:none;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;transition:.15s;white-space:nowrap}
.ai-studio .as-btn svg{width:16px;height:16px;flex-shrink:0}
.ai-studio .as-btn-primary{background:var(--as-accent);color:#fff;box-shadow:0 6px 16px rgba(245,158,11,.26)}
.ai-studio .as-btn-primary:hover{background:#E58E08}
.ai-studio .as-btn-primary:disabled{opacity:.6;cursor:not-allowed;box-shadow:none}
.ai-studio .as-btn-soft{background:#F3F4F6;color:var(--as-sub)}
.ai-studio .as-btn-soft:hover{background:#EAEBED;color:var(--as-ink)}
.ai-studio .as-btn-sm{height:30px;border-radius:9px;font-size:12px;padding:0 11px;gap:6px;font-weight:600}
.ai-studio .as-btn-sm svg{width:14px;height:14px}
.ai-studio .as-runrow{display:flex;gap:10px;align-items:stretch}
.ai-studio .as-runrow .as-btn-primary{flex:1}
.ai-studio .as-compact-grid{display:grid;grid-template-columns:minmax(220px,2fr) repeat(3,minmax(92px,1fr));gap:8px;align-items:end}
.ai-studio .as-collapsible:not(.is-expanded) .as-section-body{display:none}
.ai-studio .as-collapsible.is-expanded .as-section-summary{display:none}
.ai-studio .as-section-summary{border:1px solid var(--as-bd);border-radius:10px;padding:8px 10px;background:#FCFCFD;color:var(--as-muted);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ai-studio .draw-prompt-item.is-compact .draw-prompt-input{height:54px!important}
.ai-studio .draw-prompt-item:not(.is-compact) .draw-prompt-input{height:150px!important}
.ai-studio .as-result{display:flex;flex-direction:column;gap:11px}
.ai-studio .as-rcard{border:1px solid var(--as-bd);border-radius:14px;padding:12px 14px;background:#fff}
.ai-studio .as-rcard-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px}
.ai-studio .as-badge{display:inline-flex;align-items:center;gap:6px;height:23px;padding:0 10px;border-radius:999px;background:var(--as-accent-weak);color:var(--as-accent-ink);font-size:11.5px;font-weight:700}
.ai-studio .as-rcard-acts{display:flex;gap:6px;align-items:center}
.ai-studio .as-rcard-body{font-size:12.5px;line-height:1.65;color:var(--as-ink);white-space:pre-wrap;word-break:break-word;max-height:230px;overflow-y:auto}
.ai-studio .as-link{border:1px solid rgba(245,158,11,.4);background:#fff;color:var(--as-accent-ink);height:26px;border-radius:8px;padding:0 9px;font-size:11.5px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:5px;transition:.15s}
.ai-studio .as-link svg{width:13px;height:13px}
.ai-studio .as-link:hover{background:var(--as-accent);color:#fff;border-color:var(--as-accent)}
.ai-studio .as-link:disabled{opacity:.45;cursor:not-allowed}
.ai-studio .as-copy{border:1px solid var(--as-bd);border-radius:14px;background:#fff;padding:12px 14px}
.ai-studio .as-copy-body{font-size:12.5px;line-height:1.7;color:var(--as-ink);white-space:pre-wrap;word-break:break-word;min-height:96px;max-height:240px;overflow-y:auto;outline:none}
.ai-studio .as-copy-body[contenteditable]:focus{outline:none}
.ai-studio .as-copytools{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px}
.ai-studio .as-seg{display:inline-flex;background:#F3F4F6;border-radius:9px;padding:3px;gap:2px}
.ai-studio .as-seg-btn{border:none;background:none;font-size:12px;font-weight:600;color:var(--as-sub);padding:5px 10px;border-radius:7px;cursor:pointer;transition:.14s;font-family:inherit;white-space:nowrap}
.ai-studio .as-seg-btn:hover{color:var(--as-ink)}
.ai-studio .as-seg-btn.selected{background:#fff;color:var(--as-accent-ink);box-shadow:0 1px 3px rgba(16,18,29,.1)}
.ai-studio .as-title-cands{display:flex;flex-direction:column;gap:5px;margin-bottom:8px}
.ai-studio .as-title-cand{text-align:left;border:1px solid var(--as-bd);background:#fff;border-radius:9px;padding:8px 11px;font-size:12.5px;font-weight:600;color:var(--as-ink);cursor:pointer;transition:.14s;font-family:inherit}
.ai-studio .as-title-cand:hover{border-color:var(--as-accent);background:var(--as-accent-weak)}
.ai-studio .as-tags{display:flex;flex-wrap:wrap;gap:6px;min-height:18px}
.ai-studio .as-tag{display:inline-flex;align-items:center;height:26px;padding:0 11px;border-radius:999px;background:var(--as-accent-weak);color:var(--as-accent-ink);font-size:12px;font-weight:600;cursor:pointer;border:1px solid rgba(245,158,11,.25);transition:.14s}
.ai-studio .as-tag:hover{background:var(--as-accent);color:#fff;border-color:var(--as-accent)}
.ai-studio #aiInlineHistory{display:flex;flex-direction:column;gap:8px;min-height:100px}
.ai-studio .as-empty{display:flex;align-items:center;justify-content:center;text-align:center;color:var(--as-muted);font-size:12.5px;line-height:1.7;padding:22px 16px;border:1px dashed var(--as-bd);border-radius:14px;background:#FCFCFD}
.ai-studio .as-sublabel{display:block;font-size:11px;color:var(--as-muted);margin-bottom:5px;font-weight:600}
.ai-studio .as-select{width:100%;height:38px;border:1px solid var(--as-bd);border-radius:10px;background:#fff;padding:0 10px;font-size:13px;color:var(--as-ink);outline:none;font-family:inherit;transition:.15s}
.ai-studio .as-select:focus{border-color:var(--as-accent)}
.ai-studio .as-ratios{display:flex;flex-wrap:wrap;gap:6px}
.ai-studio .as-ratio{height:30px;padding:0 12px;border:1px solid var(--as-bd);background:#fff;border-radius:8px;font-size:12px;font-weight:600;color:var(--as-sub);cursor:pointer;transition:.14s;font-family:inherit}
.ai-studio .as-ratio:hover{border-color:#D6D8DD;background:#FAFAFB}
.ai-studio .as-ratio.selected{background:var(--as-accent-weak);border-color:rgba(245,158,11,.42);color:var(--as-accent-ink)}
.ai-studio .as-switch{display:flex;align-items:center;justify-content:space-between;gap:12px;border:1px solid var(--as-bd);border-radius:12px;padding:10px 13px;cursor:pointer;background:#fff;transition:.15s}
.ai-studio .as-switch:hover{border-color:#D6D8DD}
.ai-studio .as-switch-tt{display:flex;flex-direction:column;gap:2px;min-width:0}
.ai-studio .as-switch-tt strong{font-size:13px;font-weight:700;color:var(--as-ink)}
.ai-studio .as-switch-tt span{font-size:11.5px;color:var(--as-muted)}
.ai-studio .as-switch input{position:absolute;opacity:0;width:0;height:0}
.ai-studio .as-switch-track{flex-shrink:0;width:42px;height:24px;border-radius:999px;background:#E2E4E8;position:relative;transition:.18s}
.ai-studio .as-switch-dot{position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:999px;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2);transition:.18s}
.ai-studio .as-switch input:checked ~ .as-switch-track{background:var(--as-accent)}
.ai-studio .as-switch input:checked ~ .as-switch-track .as-switch-dot{transform:translateX(18px)}
.ai-studio .as-filelist{display:flex;flex-direction:column;gap:6px}
.ai-studio .as-fileitem{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;background:#F7F8F9;border:1px solid var(--as-bd2);border-radius:9px;padding:7px 10px}
.ai-studio .as-fileitem b{font-weight:600;color:var(--as-ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ai-studio .as-fileitem button{border:none;background:none;color:#dc2626;cursor:pointer;font-size:12px;flex-shrink:0}
.ai-studio{border-radius:22px;box-shadow:0 30px 80px rgba(16,18,29,.24)}
.ai-studio .as-head{background:linear-gradient(180deg,#FFFFFF,#FBFBFC)}
.ai-studio .as-head-thumb{box-shadow:0 0 0 3px rgba(245,158,11,.08),0 4px 12px rgba(16,18,29,.08)}
.ai-studio .as-chip:active{transform:translateY(1px)}
.ai-studio .as-chip.selected .dot{box-shadow:0 0 0 3px rgba(245,158,11,.18)}
.ai-studio .as-btn-primary{transition:transform .15s,background .15s,box-shadow .15s}
.ai-studio .as-btn-primary:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 10px 22px rgba(245,158,11,.32)}
.ai-studio .as-btn-primary:active:not(:disabled){transform:translateY(0)}
.ai-studio .as-rcard{transition:border-color .15s,box-shadow .15s}
.ai-studio .as-rcard:hover{border-color:#E2E3E6;box-shadow:0 6px 18px rgba(16,18,29,.05)}
.ai-studio .as-link{transition:.15s}
.ai-studio #quickPromptsContainer>div{background:#F7F8F9!important;border:1px solid var(--as-bd)!important;border-radius:999px!important;padding:5px 11px!important;font-size:12px!important;color:var(--as-sub)!important;transition:.15s!important;white-space:nowrap!important}
.ai-studio #quickPromptsContainer>div:hover{background:#fff!important;border-color:#D6D8DD!important;color:var(--as-ink)!important}
.ai-studio .as-empty{background:linear-gradient(180deg,#FCFCFD,#FAFAFB)}
@media (max-width:1040px){.ai-studio{height:94vh}.ai-studio .as-body{flex-direction:column}.ai-studio .as-col.left{border-right:none;border-bottom:1px solid var(--as-bd2)}.ai-studio .as-compact-grid{grid-template-columns:1fr 1fr}}
`;

  function injectAiStudioStyles() {
    if (document.getElementById(AI_STUDIO_STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = AI_STUDIO_STYLE_ID;
    style.textContent = AI_STUDIO_STYLES;
    document.head.appendChild(style);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function buildModalHtml(rightPanelHtml) {
    return `
<div class="mo" id="moAiAnalyze">
  <div class="md-box ai-studio">
    <div class="as-head">
      <img id="aiTargetImage" class="as-head-thumb" alt="源图">
      <div class="as-head-tt">
        <h2>AI 解析工作台</h2>
        <p>解析这张图 · 生成文案 · 继续生图</p>
      </div>
      <div class="as-spacer"></div>
      <button class="as-x" id="aiAnalyzeCloseBtn" type="button" title="关闭" aria-label="关闭">${ICON.close}</button>
    </div>

    <div class="as-body">
      <div class="as-col left">
        <div class="as-sec">
          <div class="as-row">
            <span class="as-label">解析模型</span>
            <div style="display:flex;gap:2px;">
              <button class="as-ghost" id="aiToggleModelsBtn" type="button" data-ai-toggle data-target="aiModelChips" data-class="is-compact" data-invert="true" data-open-text="展开" data-close-text="收起">展开</button>
              <button class="as-ghost" id="aiSelectAllModelsBtn" type="button">全选</button>
              <button class="as-ghost" id="aiClearAllModelsBtn" type="button">清空</button>
            </div>
          </div>
          <div class="as-chipwrap is-compact" id="aiModelChips"></div>
        </div>

        <div class="as-sec">
          <div class="as-row">
            <span class="as-label">提示词</span>
            <button class="as-ghost" id="aiTogglePromptBtn" type="button" data-ai-toggle data-target="aiPrompt" data-class="is-expanded" data-open-text="展开" data-close-text="收起">展开</button>
          </div>
          <textarea id="aiPrompt" class="as-ta is-compact" placeholder="想让模型怎么解析这张图？留空将使用默认描述指令"></textarea>
          <div class="as-row">
            <span style="font-size:12px;color:var(--as-sub);font-weight:600;">快捷提示词</span>
            <button class="as-ghost" id="aiManagePromptsBtn" type="button">管理</button>
          </div>
          <div id="quickPromptsContainer"></div>
          <div class="as-meta">
            <button class="as-btn as-btn-soft as-btn-sm" id="aiUploadAttachmentBtn" type="button">${ICON.paperclip}<span>附件</span><span style="opacity:.6;">(<span id="aiFileCount">0</span>)</span></button>
            <input type="file" id="aiAttachment" style="display:none" accept=".txt,.md,.json,.html,.xml,.js,.ts,.css,.yaml,.yml,.docx,.pdf,.xlsx,.xls,.csv,.png,.jpg,.jpeg,.webp,.gif,.bmp" multiple>
            <label class="as-chk"><input type="checkbox" id="keepAiResultsToggle">保留上次结果</label>
          </div>
          <div id="aiFileList" class="as-filelist" style="display:none;"></div>
          <div class="as-runrow">
            <button class="as-btn as-btn-primary" id="aiSubmitBtn" type="button">${ICON.sparkles}<span id="aiSubmitLabel">开始解析</span></button>
            <button class="as-btn as-btn-soft" id="aiStopBtn" type="button" style="display:none;flex:0 0 96px;">${ICON.stop}<span>中止</span></button>
          </div>
        </div>

        <div class="as-sec">
          <span class="as-label">解析结果</span>
          <div class="as-result" id="aiResultGrid">
            <div class="as-empty">${escapeHtml(DEFAULT_RESULT_PLACEHOLDER)}</div>
          </div>
          <div class="as-row" style="margin-top:4px;">
            <span class="as-label">小红书文案</span>
            <div style="display:flex;gap:1px;">
              <button class="as-ghost" id="aiCopyTitleBtn" type="button">标题</button>
              <button class="as-ghost" id="aiCopyBodyBtn" type="button">正文</button>
              <button class="as-ghost" id="aiCopyTagsBtn" type="button">标签</button>
              <button class="as-ghost" id="aiCopyCopywritingBtn" type="button">全部</button>
            </div>
          </div>
          <div class="as-copytools">
            <div class="as-seg" id="aiCopyStyle">
              <button class="as-seg-btn selected" data-style="种草" type="button">种草</button>
              <button class="as-seg-btn" data-style="测评" type="button">测评</button>
              <button class="as-seg-btn" data-style="教程" type="button">教程</button>
              <button class="as-seg-btn" data-style="情绪" type="button">情绪</button>
              <button class="as-seg-btn" data-style="卖货" type="button">卖货</button>
            </div>
            <div class="as-seg" id="aiCopyLen">
              <button class="as-seg-btn" data-len="80" type="button">80字</button>
              <button class="as-seg-btn selected" data-len="150" type="button">150字</button>
              <button class="as-seg-btn" data-len="300" type="button">300字</button>
            </div>
            <button class="as-btn as-btn-soft as-btn-sm" id="aiRegenCopyBtn" type="button">${ICON.refresh}<span>重新生成</span></button>
            <button class="as-btn as-btn-soft as-btn-sm" id="aiRetitleBtn" type="button">换标题</button>
          </div>
          <div id="aiTitleCandidates" class="as-title-cands" style="display:none;"></div>
          <div class="as-copy">
            <div id="aiCopywritingOutput" class="as-copy-body" contenteditable="true" spellcheck="false" style="color:var(--as-muted);">${escapeHtml(DEFAULT_COPYWRITING_PLACEHOLDER)}</div>
          </div>
          <div id="aiCopyTags" class="as-tags" style="margin-top:8px;"></div>
        </div>

        <div class="as-sec">
          <div class="as-row">
            <span class="as-label">生成记录</span>
            <button class="as-ghost" id="aiRefreshHistoryBtn" type="button">刷新</button>
          </div>
          <div id="aiInlineHistory">
            <div class="as-empty">${escapeHtml(DEFAULT_HISTORY_PLACEHOLDER)}</div>
          </div>
        </div>
      </div>

      <div class="as-col right">
        ${rightPanelHtml || ''}
      </div>
    </div>
  </div>
</div>`;
  }

  window.createSharedAiAnalyzeModal = function createSharedAiAnalyzeModal(options) {
    const config = options || {};
    const state = {
      parsedFiles: [],
      controllers: [],
      currentHistoryIds: [],
      lastAnalyze: null,
      initialized: false
    };

    function getEl(id) {
      return document.getElementById(id);
    }

    function syncHistoryIds() {
      if (typeof config.onHistoryIdsChange === 'function') {
        config.onHistoryIdsChange(state.currentHistoryIds.slice());
      }
    }

    function showToast(message, type) {
      if (typeof config.showToast === 'function') {
        config.showToast(message, type);
      }
    }

    function getModels() {
      return Array.isArray(config.getModels?.()) ? config.getModels() : [];
    }

    function getResultGrid() {
      return getEl('aiResultGrid');
    }

    function getCopywritingOutputEl() {
      return getEl('aiCopywritingOutput');
    }

    function setCopywritingState(text, color) {
      const el = getCopywritingOutputEl();
      if (!el) return;
      el.textContent = text;
      el.style.color = color || 'var(--t3)';
    }

    function getCopywritingText() {
      const text = String(getCopywritingOutputEl()?.textContent || '').trim();
      if (
        !text ||
        text === DEFAULT_COPYWRITING_PLACEHOLDER ||
        text === '正在根据解析结果生成小红书文案...' ||
        text === '暂无可用的解析结果，无法生成文案' ||
        text === '未生成到有效文案，请重试' ||
        text.startsWith('文案生成失败：')
      ) {
        return '';
      }
      return text;
    }

    function copyCopywriting() {
      const text = getCopywritingText();
      if (!text) {
        showToast('当前暂无可复制文案', 'warning');
        return;
      }
      navigator.clipboard.writeText(text).then(() => showToast('已复制全部文案', 'success'));
    }

    // ── 文案增强：风格 / 字数 / 分段 / 标签 / 换标题 ──
    function getSegValue(groupId, attr, fallback) {
      const btn = getEl(groupId)?.querySelector('.as-seg-btn.selected');
      return btn ? (btn.getAttribute(attr) || fallback) : fallback;
    }

    function getCopyStyle() { return getSegValue('aiCopyStyle', 'data-style', '种草'); }
    function getCopyLen() { return parseInt(getSegValue('aiCopyLen', 'data-len', '150'), 10) || 150; }

    function parseCopyParts(full) {
      const text = String(full || '').replace(/\r/g, '').trim();
      if (!text) return { title: '', body: '', tags: [] };
      const tags = Array.from(new Set((text.match(/#[^#\s]+/g) || []).map((t) => t.trim())));
      const noTags = text.replace(/#[^#\s]+/g, '').replace(/\n{3,}/g, '\n\n').trim();
      const lines = noTags.split('\n').map((l) => l.trim()).filter(Boolean);
      const title = lines[0] || '';
      const body = lines.slice(1).join('\n').trim();
      return { title, body, tags };
    }

    function refreshCopyTags() {
      const container = getEl('aiCopyTags');
      if (!container) return;
      const { tags } = parseCopyParts(getCopywritingText());
      container.innerHTML = '';
      tags.forEach((tag) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'as-tag';
        chip.textContent = tag;
        chip.title = '点击复制该话题';
        chip.addEventListener('click', () => {
          navigator.clipboard.writeText(tag).then(() => showToast(`已复制 ${tag}`, 'success'));
        });
        container.appendChild(chip);
      });
    }

    function copyCopySection(which) {
      const parts = parseCopyParts(getCopywritingText());
      const map = { title: parts.title, body: parts.body, tags: parts.tags.join(' ') };
      const text = String(map[which] || '').trim();
      const labelMap = { title: '标题', body: '正文', tags: '标签' };
      if (!text) {
        showToast(`当前暂无可复制${labelMap[which] || '内容'}`, 'warning');
        return;
      }
      navigator.clipboard.writeText(text).then(() => showToast(`已复制${labelMap[which] || ''}`, 'success'));
    }

    function getLastAnalyzeForCopy() {
      if (state.lastAnalyze && state.lastAnalyze.content) return state.lastAnalyze;
      showToast('请先完成一次解析，再生成文案', 'warning');
      return null;
    }

    async function regenerateCopy() {
      const src = getLastAnalyzeForCopy();
      if (!src) return;
      if (typeof config.generateCopywriting !== 'function') return;
      const btn = getEl('aiRegenCopyBtn');
      if (btn) btn.disabled = true;
      setCopywritingState('正在生成文案…', 'var(--as-muted)');
      try {
        const copywriting = await config.generateCopywriting({
          model: src.model,
          modelKey: src.modelKey,
          content: src.content,
          style: getCopyStyle(),
          wordCount: getCopyLen()
        });
        applyCopywriting(copywriting);
      } catch (err) {
        console.error('重新生成文案失败', err);
        setCopywritingState(`文案生成失败：${err.message}`, '#dc2626');
      } finally {
        if (btn) btn.disabled = false;
      }
    }

    function applyCopywriting(copywriting) {
      if (!copywriting) {
        setCopywritingState('未生成到有效文案，请重试', 'var(--as-muted)');
        return null;
      }
      const copyMeta = typeof config.parseCopywriting === 'function'
        ? config.parseCopywriting(copywriting)
        : { title: '', content: String(copywriting || '').trim(), display: String(copywriting || '').trim() };
      const displayText = copyMeta.display || copywriting;
      setCopywritingState(displayText, 'var(--as-ink)');
      refreshCopyTags();
      return copyMeta;
    }

    async function retitleCopy() {
      const src = getLastAnalyzeForCopy();
      if (!src) return;
      if (typeof config.generateTitles !== 'function') {
        showToast('当前页面未启用标题候选', 'warning');
        return;
      }
      const btn = getEl('aiRetitleBtn');
      const cands = getEl('aiTitleCandidates');
      if (btn) { btn.disabled = true; btn.textContent = '生成中…'; }
      try {
        const titles = await config.generateTitles({
          model: src.model,
          modelKey: src.modelKey,
          content: src.content,
          style: getCopyStyle(),
          count: 5
        });
        const list = Array.isArray(titles) ? titles.filter(Boolean) : [];
        if (!list.length) {
          showToast('未生成到候选标题', 'warning');
          return;
        }
        if (cands) {
          cands.innerHTML = '';
          list.forEach((title) => {
            const item = document.createElement('button');
            item.type = 'button';
            item.className = 'as-title-cand';
            item.textContent = title;
            item.addEventListener('click', () => {
              applyTitle(title);
              cands.style.display = 'none';
            });
            cands.appendChild(item);
          });
          cands.style.display = 'flex';
        }
      } catch (err) {
        console.error('生成候选标题失败', err);
        showToast(`生成候选标题失败：${err.message}`, 'error');
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = '换标题'; }
      }
    }

    function applyTitle(newTitle) {
      const full = getCopywritingText();
      const parts = parseCopyParts(full);
      const tagLine = parts.tags.join(' ');
      const rebuilt = [String(newTitle || '').trim(), parts.body, tagLine].filter(Boolean).join('\n\n');
      setCopywritingState(rebuilt, 'var(--as-ink)');
      refreshCopyTags();
      showToast('已替换标题', 'success');
    }

    function renderPlaceholderResult(text) {
      const resultGrid = getResultGrid();
      if (!resultGrid) return;
      resultGrid.innerHTML = `<div class="as-empty">${escapeHtml(text)}</div>`;
    }

    function renderInlineHistoryPlaceholder() {
      const container = getEl('aiInlineHistory');
      if (!container) return;
      container.innerHTML = `<div class="as-empty">${escapeHtml(DEFAULT_HISTORY_PLACEHOLDER)}</div>`;
    }

    function updateKeepResultsToggle() {
      const checkbox = getEl('keepAiResultsToggle');
      if (checkbox) checkbox.checked = !!config.isKeepResultsEnabled?.();
    }

    function handleCompactToggle(button) {
      const target = getEl(button.dataset.target);
      if (!target) return;
      const cls = button.dataset.class || 'is-expanded';
      const invert = button.dataset.invert === 'true';
      target.classList.toggle(cls);
      const isOpen = invert ? !target.classList.contains(cls) : target.classList.contains(cls);
      button.textContent = isOpen ? (button.dataset.closeText || '收起') : (button.dataset.openText || '展开');
    }

    function initModels() {
      const wrap = getEl('aiModelChips');
      if (!wrap) return;
      wrap.innerHTML = '';

      const groups = { gpt: [], claude: [], other: [] };
      getModels().forEach((model) => {
        const k = String(model.key || '').toLowerCase();
        if (k.includes('gpt') || k.includes('grok')) groups.gpt.push(model);
        else if (k.includes('claude')) groups.claude.push(model);
        else groups.other.push(model);
      });

      [['GPT / Grok', groups.gpt], ['Claude', groups.claude], ['其他模型', groups.other]].forEach(([label, list]) => {
        if (!list.length) return;
        const group = document.createElement('div');
        group.className = 'as-chipgroup';
        const title = document.createElement('span');
        title.textContent = label;
        group.appendChild(title);
        const chips = document.createElement('div');
        chips.className = 'as-chips';
        list.forEach((model) => {
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'as-chip' + (model.checked ? ' selected' : '');
          chip.dataset.modelKey = model.key;
          chip.dataset.name = model.name;
          chip.innerHTML = `<span class="dot"></span><span>${escapeHtml(model.name)}</span>`;
          chip.addEventListener('click', () => chip.classList.toggle('selected'));
          chips.appendChild(chip);
        });
        group.appendChild(chips);
        wrap.appendChild(group);
      });
    }

    function getSelectedModelKeys() {
      const wrap = getEl('aiModelChips');
      return Array.from(wrap?.querySelectorAll('.as-chip.selected') || []).map((c) => c.dataset.modelKey);
    }

    function toggleAllModels(checked) {
      const wrap = getEl('aiModelChips');
      if (!wrap) return;
      wrap.querySelectorAll('.as-chip').forEach((chip) => {
        chip.classList.toggle('selected', !!checked);
      });
    }

    async function parseAttachmentFile(file) {
      const lower = String(file.name || '').toLowerCase();
      let text = '';
      let kind = '未知';

      if (/\.(txt|md|json|html|xml|js|ts|css|yaml|yml|csv)$/i.test(lower)) {
        kind = '文本';
        text = await file.text();
      } else if (/\.(docx)$/i.test(lower)) {
        kind = '文档';
        const arr = await file.arrayBuffer();
        const res = await mammoth.extractRawText({ arrayBuffer: arr });
        text = res.value || '';
      } else if (/\.(pdf)$/i.test(lower)) {
        kind = '文档';
        const arr = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arr }).promise;
        for (let i = 1; i <= pdf.numPages; i += 1) {
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();
          text += `\n--- 第 ${i} 页 ---\n${content.items.map((item) => item.str).join(' ')}\n`;
        }
      } else if (/\.(xlsx|xls)$/i.test(lower)) {
        kind = '表格';
        const arr = await file.arrayBuffer();
        const wb = XLSX.read(arr, { type: 'array' });
        wb.SheetNames.forEach((name) => {
          const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: false });
          text += `\n--- 表: ${name} ---\n${rows.map((row) => row.map((v) => String(v ?? '')).join(' | ')).join('\n')}\n`;
        });
      } else if (/\.(png|jpg|jpeg|webp|gif|bmp)$/i.test(lower)) {
        kind = '图片';
        text = `[图片附件: ${file.name}, 目前暂不支持图片内容识别，请根据标题理解]`;
      } else {
        text = `[不支持的文件格式: ${file.name}]`;
      }

      return { name: file.name, text: String(text || '').trim(), kind };
    }

    function renderFileList() {
      const container = getEl('aiFileList');
      const countSpan = getEl('aiFileCount');
      if (countSpan) countSpan.textContent = String(state.parsedFiles.length);
      if (!container) return;

      if (!state.parsedFiles.length) {
        container.style.display = 'none';
        container.innerHTML = '';
        return;
      }

      container.style.display = 'flex';
      container.innerHTML = state.parsedFiles.map((file, index) => `
        <div class="as-fileitem">
          <b>${escapeHtml(file.name)} · ${escapeHtml(file.kind)}</b>
          <button type="button" data-remove-ai-file="${index}">移除</button>
        </div>
      `).join('');

      container.querySelectorAll('[data-remove-ai-file]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const index = Number(btn.getAttribute('data-remove-ai-file'));
          state.parsedFiles.splice(index, 1);
          renderFileList();
        });
      });
    }

    async function handleAttachmentChange(event) {
      const files = Array.from(event.target.files || []);
      if (!files.length) return;

      showToast(`正在解析 ${files.length} 个文件...`);
      for (const file of files) {
        try {
          state.parsedFiles.push(await parseAttachmentFile(file));
        } catch (err) {
          console.error(err);
          state.parsedFiles.push({ name: file.name, text: `[解析失败: ${err.message}]`, kind: '未知' });
        }
      }

      event.target.value = '';
      renderFileList();
      showToast('解析完成');
    }

    function resetState() {
      const keepResults = !!config.isKeepResultsEnabled?.();
      const imgElement = getEl('aiTargetImage');
      if (imgElement) {
        imgElement.removeAttribute('src');
        delete imgElement.dataset.url;
        delete imgElement.dataset.base64;
        delete imgElement.dataset.sourceKey;
      }
      const promptInput = getEl('aiPrompt');
      if (promptInput) promptInput.value = '';
      state.parsedFiles = [];
      state.currentHistoryIds = [];
      syncHistoryIds();
      renderFileList();
      if (typeof config.onReset === 'function') config.onReset();
      if (!keepResults) {
        renderPlaceholderResult(DEFAULT_RESULT_PLACEHOLDER);
        state.lastAnalyze = null;
        setCopywritingState(DEFAULT_COPYWRITING_PLACEHOLDER);
        const tags = getEl('aiCopyTags');
        if (tags) tags.innerHTML = '';
        const cands = getEl('aiTitleCandidates');
        if (cands) { cands.style.display = 'none'; cands.innerHTML = ''; }
      }
      renderInlineHistoryPlaceholder();
    }

    function setSubmitLabel(text) {
      const label = getEl('aiSubmitLabel');
      if (label) label.textContent = text;
    }

    function stop(silent) {
      state.controllers.forEach((controller) => controller.abort());
      state.controllers = [];
      const stopBtn = getEl('aiStopBtn');
      const submitBtn = getEl('aiSubmitBtn');
      if (stopBtn) stopBtn.style.display = 'none';
      if (submitBtn) submitBtn.disabled = false;
      setSubmitLabel('开始解析');
      if (!silent) showToast('已下发中止指令');
    }

    function close() {
      stop(true);
      resetState();
      getEl('moAiAnalyze')?.classList.remove('open');
      if (typeof config.onClose === 'function') {
        config.onClose();
      }
    }

    function buildTextContext(prompt) {
      let textContext = '';
      if (state.parsedFiles.length) {
        textContext += '=== 以下是附件内容 ===\n';
        state.parsedFiles.forEach((file) => {
          textContext += `\n【附件：${file.name}】\n${file.text}\n`;
        });
        textContext += '======================\n\n';
      }
      textContext += `[用户提示词]\n${prompt}`;
      return textContext;
    }

    async function runAnalyze() {
      const modelKeys = getSelectedModelKeys();
      if (!modelKeys.length) {
        showToast('请至少选择一个大模型', 'warning');
        return;
      }

      const models = getModels();
      const promptInput = getEl('aiPrompt');
      const imgElement = getEl('aiTargetImage');
      const targetImgUrl = imgElement?.dataset.url || '';
      const targetImgKey = imgElement?.dataset.sourceKey || targetImgUrl;
      const targetImgBase64 = imgElement?.dataset.base64 || '';
      let prompt = String(promptInput?.value || '').trim();
      if (!prompt) prompt = config.defaultPrompt || '请描述这张图片。';

      const resultGrid = getResultGrid();
      if (!resultGrid) return;
      resultGrid.innerHTML = '';
      setCopywritingState('正在根据解析结果生成小红书文案...');

      const PENDING = '等待执行…';
      const REQUESTING = '正在等待模型响应…';
      const resultBoxes = {};
      modelKeys.forEach((modelKey) => {
        const model = models.find((item) => item.key === modelKey) || { key: modelKey, name: modelKey };
        const box = document.createElement('div');
        box.className = 'as-rcard';

        const header = document.createElement('div');
        header.className = 'as-rcard-head';

        const badge = document.createElement('span');
        badge.className = 'as-badge';
        badge.textContent = model.name;

        const acts = document.createElement('div');
        acts.className = 'as-rcard-acts';

        const useBtn = document.createElement('button');
        useBtn.type = 'button';
        useBtn.className = 'as-link';
        useBtn.innerHTML = `<span>用此生图</span>${ICON.arrow}`;
        useBtn.disabled = true;

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'as-ghost';
        copyBtn.textContent = '复制';

        const content = document.createElement('div');
        content.className = 'as-rcard-body';
        content.textContent = PENDING;
        content.style.color = 'var(--as-muted)';

        copyBtn.addEventListener('click', () => {
          const text = String(content.textContent || '').trim();
          if (!text || text === PENDING || text === REQUESTING) {
            showToast('当前暂无可复制结果');
            return;
          }
          navigator.clipboard.writeText(text).then(() => showToast(`已复制 ${model.name} 结果`));
        });

        acts.appendChild(useBtn);
        acts.appendChild(copyBtn);
        header.appendChild(badge);
        header.appendChild(acts);
        box.appendChild(header);
        box.appendChild(content);
        resultGrid.appendChild(box);
        resultBoxes[modelKey] = { model, content, useBtn };
      });

      const submitBtn = getEl('aiSubmitBtn');
      const stopBtn = getEl('aiStopBtn');
      if (submitBtn) submitBtn.disabled = true;
      setSubmitLabel('解析中…');
      if (stopBtn) stopBtn.style.display = 'inline-flex';

      state.controllers = [];
      state.currentHistoryIds = [];
      syncHistoryIds();

      const textContext = buildTextContext(prompt);
      const promises = modelKeys.map(async (modelKey) => {
        const box = resultBoxes[modelKey];
        const model = box.model;
        const controller = new AbortController();
        state.controllers.push(controller);
        box.content.textContent = REQUESTING;

        try {
          const content = await config.analyzeWithModel({
            model,
            modelKey,
            prompt,
            textContext,
            targetImgUrl,
            targetImgKey,
            targetImgBase64,
            signal: controller.signal
          });

          box.content.textContent = content;
          box.content.style.color = 'var(--as-ink)';

          let cleanPrompt = String(content || '');
          if (cleanPrompt.includes('[思考过程]')) {
            cleanPrompt = cleanPrompt.split('\n\n').slice(1).join('\n\n').trim();
          }

          if (box.useBtn) {
            box.useBtn.disabled = false;
            box.useBtn.addEventListener('click', () => {
              config.onUseResultForDraw?.({ model, modelKey, content, cleanPrompt });
            });
          }

          config.onAnalyzeSuccess?.({
            model,
            modelKey,
            prompt,
            targetImgUrl,
            targetImgKey,
            content,
            cleanPrompt
          });

          if (typeof config.buildHistoryRecord === 'function' && typeof config.saveHistoryRecord === 'function') {
            const historyId = typeof config.generateHistoryId === 'function'
              ? config.generateHistoryId()
              : `${Date.now()}_${Math.random().toString(36).slice(2)}`;
            const record = config.buildHistoryRecord({
              historyId,
              model,
              modelKey,
              prompt,
              targetImgUrl,
              targetImgKey,
              content,
              cleanPrompt
            });
            if (record) {
              config.saveHistoryRecord(record);
              state.currentHistoryIds.push(historyId);
              syncHistoryIds();
            }
            return { modelKey, model, content, cleanPrompt, historyId };
          }

          return { modelKey, model, content, cleanPrompt, historyId: '' };
        } catch (err) {
          if (err.name === 'AbortError') {
            box.content.textContent = '已取消生成。';
            box.content.style.color = 'var(--as-muted)';
          } else {
            box.content.textContent = `生成失败：\n${err.message}`;
            box.content.style.color = '#dc2626';
          }
          return null;
        }
      });

      try {
        const settledResults = await Promise.allSettled(promises);
        const firstSuccess = settledResults
          .filter((item) => item.status === 'fulfilled' && item.value && item.value.content)
          .map((item) => item.value)[0];

        if (firstSuccess?.content) {
          state.lastAnalyze = { model: firstSuccess.model, modelKey: firstSuccess.modelKey, content: firstSuccess.content };
        }

        if (firstSuccess?.content && typeof config.generateCopywriting === 'function') {
          try {
            const copywriting = await config.generateCopywriting({
              model: firstSuccess.model,
              modelKey: firstSuccess.modelKey,
              content: firstSuccess.content,
              style: getCopyStyle(),
              wordCount: getCopyLen()
            });
            const copyMeta = applyCopywriting(copywriting);
            if (copyMeta && typeof config.updateHistoryRecord === 'function') {
              const displayText = copyMeta.display || copywriting;
              state.currentHistoryIds.forEach((historyId) => {
                config.updateHistoryRecord(historyId, {
                  copyTitle: copyMeta.title || '',
                  copywriting: copyMeta.content || '',
                  copywritingFull: copyMeta.display || displayText
                });
              });
            }
          } catch (copyErr) {
            console.error('生成小红书文案失败', copyErr);
            setCopywritingState(`文案生成失败：${copyErr.message}`, '#dc2626');
          }
        } else {
          setCopywritingState('暂无可用的解析结果，无法生成文案');
        }
      } finally {
        if (submitBtn) submitBtn.disabled = false;
        setSubmitLabel('开始解析');
        if (stopBtn) stopBtn.style.display = 'none';
        state.controllers = [];
      }
    }

    async function open(payload) {
      stop(true);
      resetState();
      updateKeepResultsToggle();

      const imgElement = getEl('aiTargetImage');
      const resultGrid = getResultGrid();
      const quickPromptBox = getEl('quickPromptsContainer');
      const keepResults = !!config.isKeepResultsEnabled?.();
      if (!imgElement) return;

      imgElement.src = payload.imageUrl || '';
      imgElement.dataset.url = payload.imageUrl || '';
      imgElement.dataset.sourceKey = payload.sourceKey || payload.imageUrl || '';
      delete imgElement.dataset.base64;

      if (!keepResults || !resultGrid?.children.length) {
        renderPlaceholderResult('正在读取本地图片信息，请稍候...');
      }
      if (quickPromptBox) {
        quickPromptBox.innerHTML = `
          <div style="width: 100%; display: flex; align-items: center; justify-content: center; min-height: 72px; border: 1px dashed var(--bd); border-radius: 8px; color: var(--t3); font-size: 12px; background: rgba(248,250,252,0.7);">
            正在加载快捷提示词...
          </div>
        `;
      }

      getEl('moAiAnalyze')?.classList.add('open');
      initModels();
      config.onRefreshHistory?.();
      await config.onLoadQuickPrompts?.();

      try {
        const base64 = await config.readImageAsBase64?.(imgElement);
        if (base64) {
          imgElement.dataset.base64 = base64;
          if (!keepResults || !resultGrid?.children.length) {
            renderPlaceholderResult('本地图片读取成功，等待分析...');
          }
        }
      } catch (err) {
        console.error('无法读取图片转为Base64:', err);
        delete imgElement.dataset.base64;
        if (!keepResults || !resultGrid?.children.length) {
          renderPlaceholderResult('⚠️ 警告：无法读取该图片的本地内容，可能由于跨域或网络错误。系统将降级使用URL发送。');
        }
      }
    }

    function bindEvents() {
      if (state.initialized) return;
      state.initialized = true;

      const root = getEl('moAiAnalyze');
      root?.addEventListener('click', (event) => {
        if (event.target === root) close();
        const toggleButton = event.target.closest('[data-ai-toggle]');
        if (toggleButton && root.contains(toggleButton)) {
          handleCompactToggle(toggleButton);
        }
      });

      getEl('aiAnalyzeCloseBtn')?.addEventListener('click', close);
      getEl('aiSelectAllModelsBtn')?.addEventListener('click', () => toggleAllModels(true));
      getEl('aiClearAllModelsBtn')?.addEventListener('click', () => toggleAllModels(false));
      getEl('aiManagePromptsBtn')?.addEventListener('click', () => config.onManagePrompts?.());
      getEl('aiUploadAttachmentBtn')?.addEventListener('click', () => getEl('aiAttachment')?.click());
      getEl('aiAttachment')?.addEventListener('change', handleAttachmentChange);
      getEl('keepAiResultsToggle')?.addEventListener('change', (event) => {
        config.onKeepResultsChange?.(!!event.target.checked);
      });
      getEl('aiSubmitBtn')?.addEventListener('click', runAnalyze);
      getEl('aiStopBtn')?.addEventListener('click', () => stop(false));
      getEl('aiCopyCopywritingBtn')?.addEventListener('click', copyCopywriting);
      getEl('aiRefreshHistoryBtn')?.addEventListener('click', () => config.onRefreshHistory?.());

      // 文案增强：分段复制 / 风格·字数分段控件 / 重新生成 / 换标题
      getEl('aiCopyTitleBtn')?.addEventListener('click', () => copyCopySection('title'));
      getEl('aiCopyBodyBtn')?.addEventListener('click', () => copyCopySection('body'));
      getEl('aiCopyTagsBtn')?.addEventListener('click', () => copyCopySection('tags'));
      getEl('aiRegenCopyBtn')?.addEventListener('click', regenerateCopy);
      getEl('aiRetitleBtn')?.addEventListener('click', retitleCopy);
      ['aiCopyStyle', 'aiCopyLen'].forEach((groupId) => {
        getEl(groupId)?.addEventListener('click', (event) => {
          const btn = event.target.closest('.as-seg-btn');
          if (!btn) return;
          getEl(groupId).querySelectorAll('.as-seg-btn').forEach((b) => b.classList.toggle('selected', b === btn));
        });
      });
    }

    function ensureDom() {
      injectAiStudioStyles();
      if (!getEl('moAiAnalyze')) {
        document.body.insertAdjacentHTML('beforeend', buildModalHtml(config.rightPanelHtml || ''));
        window.syncConditionalPageEntrances?.(getEl('moAiAnalyze'));
      }
      bindEvents();
      updateKeepResultsToggle();
      renderFileList();
    }

    ensureDom();

    return {
      open,
      close,
      stop,
      reset: resetState,
      runAnalyze,
      refreshModels: initModels,
      toggleAllModels,
      setCopywritingState,
      getCopywritingText,
      copyCopywriting,
      renderFileList,
      isOpen: function isOpen() {
        return !!getEl('moAiAnalyze')?.classList.contains('open');
      }
    };
  };
})();
