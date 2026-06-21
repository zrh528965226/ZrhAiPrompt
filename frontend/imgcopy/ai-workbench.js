/* ImgCopy AI workbench (analyze + draw). Moved verbatim from ImgCopy.html inline <script>. Keep loaded last (before utils.js / nav-auth.js). */

// 页面加载时自动获取数据
loadImgCopyItems();

function isDefaultAnalyzeModel(model) {
    const key = String(model?.key || model?.id || '').trim().toLowerCase();
    const name = String(model?.name || '').trim().toLowerCase();
    return key === 'gpt-5.4' || name === 'gpt-5.4';
}

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// Quick Prompts Logic
let MODEL_REGISTRY = [
  { key:"gpt-5.5", name:"GPT-5.5", provider:"ai6800" },
  { key:"gpt-5.5-xhigh", name:"GPT-5.5 深度推理", provider:"ai6800" },
  { key:"gpt-5.4", name:"GPT-5.4", provider:"ai6800" },
  { key:"deepseek-v4-pro", name:"DeepSeek V4 Pro", provider:"ai6800" },
  { key:"deepseek-v4-flash", name:"DeepSeek V4 Flash", provider:"ai6800" },
  { key:"grok-4.2", name:"Grok 4.2", provider:"ai6800" },
  { key:"claude-opus-4-7", name:"Claude Opus 4.7", provider:"ai6800" },
  { key:"claude-sonnet-4-6", name:"Claude Sonnet 4.6", provider:"ai6800" },
  { key:"claude-haiku-4-5-20251001", name:"Claude 4.5", provider:"ai6800" },
  { key:"gemini-3.1-pro-preview", name:"Gemini 3.1 Pro", provider:"ai6800" },
  { key:"gemini-3.1-flash-lite-preview", name:"Gemini 3.1 Flash", provider:"ai6800" },
  { key:"doubao-seed-2-0-pro-260215", name:"豆包 Seed 2.0 Pro", provider:"ai6800" },
  { key:"doubao-seed-1-8-251228", name:"豆包 Seed 1.8", provider:"ai6800" },
  { key:"deepseek", name:"DeepSeek 通用模型", provider:"deepseek" }
];

function getAiCopywritingOutputEl() {
    return document.getElementById('aiCopywritingOutput');
}

function setAiCopywritingState(text, color = 'var(--t3)') {
    const el = getAiCopywritingOutputEl();
    if (!el) return;
    el.textContent = text;
    el.style.color = color;
}

function getAiCopywritingText() {
    const el = getAiCopywritingOutputEl();
    const text = (el?.textContent || '').trim();
    if (
        !text ||
        text === '等待解析结果后自动生成...' ||
        text === '正在根据解析结果生成小红书文案...' ||
        text === '暂无可用的解析结果，无法生成文案' ||
        text === '未生成到有效文案，请重试' ||
        text.startsWith('文案生成失败：')
    ) {
        return '';
    }
    return text;
}

function copyAiCopywriting() {
    const text = getAiCopywritingText();
    if (!text) {
        showToast('当前暂无可复制文案', 'warning');
        return;
    }
    navigator.clipboard.writeText(text).then(() => showToast('已复制文案', 'success'));
}

const XHS_COPY_STYLE_GUIDE = {
    '种草': '风格定位：真诚种草分享，像朋友安利好物，多用第一人称体验和具体细节，结尾轻轻引导行动。',
    '测评': '风格定位：客观测评向，先讲优点再点出注意事项，用对比、数据和使用感受增强可信度，保持中立专业。',
    '教程': '风格定位：实用教程向，用清晰的步骤或要点，让读者照着就能上手。',
    '情绪': '风格定位：情绪共鸣向，营造画面感与氛围感，用富有感染力的语言引发共情，弱化推销感。',
    '卖货': '风格定位：直接带货向，突出卖点、稀缺感与利益点，制造下单冲动，但不要使用绝对化或违规营销词。'
};

function buildXhsCopyPrompt(analyzeResult, opts = {}) {
    const style = String(opts.style || '').trim();
    const wordCount = parseInt(opts.wordCount, 10) || 150;
    const styleLine = XHS_COPY_STYLE_GUIDE[style] || '';
    return [
        '请基于以下图片解析结果，输出一段适合小红书发布的爆款文案。',
        styleLine,
        '要求：',
        '1. 使用中文。',
        `2. 正文总长度控制在 ${wordCount} 字左右。`,
        '3. 第一行先给一个吸睛标题，可适当带 emoji。',
        `4. 正文根据字数写成${wordCount <= 80 ? '1 到 2' : (wordCount >= 300 ? '3 到 4' : '2 到 3')}个自然段，阅读感强，适合直接发布。`,
        '5. 不要编造过度夸张内容，不要使用营销违规词与绝对化用语。',
        '6. 最后一行单独输出 3 到 5 个相关话题标签，格式如 #穿搭 #氛围感。',
        '7. 标题不要带井号，正文不要重复标题。',
        '8. 只输出最终文案，不要解释。',
        '',
        '[解析结果]',
        String(analyzeResult || '').trim()
    ].filter(Boolean).join('\n');
}

function buildXhsTitlesPrompt(analyzeResult, opts = {}) {
    const style = String(opts.style || '').trim();
    const count = Math.min(Math.max(parseInt(opts.count, 10) || 5, 3), 8);
    const styleLine = XHS_COPY_STYLE_GUIDE[style] || '';
    return [
        `请基于以下图片解析结果，输出 ${count} 个适合小红书的爆款标题候选。`,
        styleLine,
        '要求：',
        '1. 使用中文，每个标题不超过 22 个字，要吸睛、有点击欲。',
        '2. 可适当使用 emoji，但不要带井号话题标签。',
        '3. 每行一个标题，不要编号，不要解释，不要多余符号。',
        '',
        '[解析结果]',
        String(analyzeResult || '').trim()
    ].filter(Boolean).join('\n');
}

function getAiProviderConfig(provider) {
    if (provider === 'ai6800') {
        return {
            apiKey: globalAiConfig.ai6800Key,
            baseUrl: globalAiConfig.ai6800BaseUrl || 'https://api.lk888.ai'
        };
    }
    if (provider === 'deepseek') {
        return {
            apiKey: globalAiConfig.deepseekKey,
            baseUrl: 'https://api.deepseek.com/v1/chat/completions'
        };
    }
    if (provider === 'minimax') {
        const region = normalizeMinimaxRegion(globalAiConfig.minimax?.region || globalAiConfig.minimaxRegion || 'cn');
        return {
            apiKey: globalAiConfig.minimax?.key || globalAiConfig.minimaxKey || '',
            baseUrl: region === 'intl' ? 'https://api.minimax.chat/v1/text/chatcompletion_v2' : 'https://api.minimaxi.com/v1/text/chatcompletion_v2'
        };
    }
    return { apiKey: '', baseUrl: '' };
}

// AI6800 各模型对应的接口路径。
function getAi6800Endpoint(modelKey) {
    const endpoints = {
        'claude-haiku-4-5-20251001': '/v1/messages',
        'claude-opus-4-7': '/v1/messages',
        'claude-sonnet-4-6': '/v1/messages',
        'gemini-3.1-pro-preview': '/v1beta/models/gemini-3.1-pro-preview:generateContent',
        'gemini-3.1-flash-lite-preview': '/v1beta/models/gemini-3.1-flash-lite-preview:generateContent'
    };
    return endpoints[modelKey] || '/v1/chat/completions';
}

// 从不同提供方的响应体中统一提取文本内容。
function extractModelContent(data) {
    if (data.choices?.[0]?.message?.content) return data.choices[0].message.content;
    if (data.reply) return data.reply;
    if (data.output_text) return data.output_text;
    if (data.content && Array.isArray(data.content)) return data.content.map(b => b.text || '').join('');
    if (data.candidates?.[0]?.content?.parts) return data.candidates[0].content.parts.map(p => p.text || '').join('');
    if (data.base_resp?.status_msg) return data.base_resp.status_msg;
    return JSON.stringify(data, null, 2);
}

async function requestModelTextCompletion(modelKey, provider, textPrompt) {
    const { apiKey, baseUrl } = getAiProviderConfig(provider);
    if (!apiKey) {
        throw new Error(`未配置 ${provider} 的 API Key`);
    }

    let url = baseUrl;
    let body = {};
    if (provider === 'ai6800') {
        const endpoint = getAi6800Endpoint(modelKey);
        url = baseUrl + endpoint;

        if (endpoint === '/v1/chat/completions') {
            body = { model: modelKey, messages: [{ role: 'user', content: textPrompt }] };
        } else if (endpoint === '/v1/messages') {
            body = { model: modelKey, max_tokens: 2048, messages: [{ role: 'user', content: [{ type: 'text', text: textPrompt }] }] };
        } else if (endpoint.includes('gemini')) {
            body = { contents: [{ parts: [{ text: textPrompt }] }] };
        }
    } else if (provider === 'deepseek') {
        body = { model: modelKey, messages: [{ role: 'user', content: textPrompt }] };
    } else if (provider === 'minimax') {
        const groupId = globalAiConfig.minimaxGroupId || globalAiConfig.minimax?.group || '';
        body = {
            model: modelKey,
            messages: [{ role: 'user', content: textPrompt }],
            max_completion_tokens: 2048,
            temperature: 0.7
        };
        if (groupId) body.group_id = groupId;
    } else {
        throw new Error(`不支持的提供方：${provider}`);
    }

    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
        body: JSON.stringify(body)
    });

    const text = await res.text();
    if (!res.ok) {
        throw new Error(`HTTP ${res.status}\n${text}`);
    }
    const data = JSON.parse(text);
    return extractModelContent(data);
}

async function generateAiCopywritingFromAnalyze(modelKey, analyzeResult, opts = {}) {
    const modelDef = MODEL_REGISTRY.find(m => m.key === modelKey);
    if (!modelDef) throw new Error('未找到对应的解析模型');
    const rawText = await requestModelTextCompletion(modelKey, modelDef.provider, buildXhsCopyPrompt(analyzeResult, opts));
    return String(rawText || '').trim();
}

async function generateAiTitlesFromAnalyze(modelKey, analyzeResult, opts = {}) {
    const modelDef = MODEL_REGISTRY.find(m => m.key === modelKey);
    if (!modelDef) throw new Error('未找到对应的解析模型');
    const rawText = await requestModelTextCompletion(modelKey, modelDef.provider, buildXhsTitlesPrompt(analyzeResult, opts));
    return String(rawText || '')
        .split('\n')
        .map(line => line.replace(/^\s*(\d+[.銆?]\s*|[-*路]\s*)/, '').replace(/#[^#\s]+/g, '').trim())
        .filter(Boolean)
        .slice(0, parseInt(opts.count, 10) || 5);
}

function normalizeMinimaxRegion(regionValue) {
    const value = String(regionValue || '').toLowerCase();
    if (value.includes('minimax.chat') || value.includes('minimax.io') || value === 'intl') return 'intl';
    return 'cn';
}

function getAliImageSize(sizePreset = '1:1') {
    const sizeMap = {
        '1:1': '1024*1024',
        '16:9': '1600*900',
        '9:16': '900*1600',
        '4:3': '1440*1080',
        '3:4': '1080*1440',
        '3:2': '1536*1024',
        '2:3': '1024*1536',
        '21:9': '1680*720'
    };
    return sizeMap[sizePreset] || '1024*1024';
}

async function deleteImg(index) {
    showConfirm('删除图片', '确定要删除这张图片吗？', async () => {
        const item = items[index];
        const token = localStorage.getItem('auth_token') || '';
        
        try {
            if (item.id) {
                const dbRes = await fetch(`/api/imgcopy/items/${item.id}`, {
                    method: 'DELETE',
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (!dbRes.ok && dbRes.status !== 404) {
                    throw new Error('删除数据库记录失败');
                }
            }
            
            const res = await fetch('/api/delete-image', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ url: item.url })
            });
            
            if (!res.ok && res.status !== 404) {
                throw new Error('删除服务器图片失败');
            }

            clearImgCopyPageCache();
            items.splice(index, 1);
            renderImages();
            showToast('图片已删除', 'success');
        } catch (e) {
            console.error('Error deleting image:', e);
            showToast('删除失败，请重试', 'error');
        }
    });
}

// Initialization
document.addEventListener('DOMContentLoaded', async () => {
    initAiResultRetentionToggle();
    syncGalleryViewButtons();
    syncGalleryScopeButtons();
    ensureImgCopyAutoLoadObserver();
    cleanupStaleHomePushKeys();
    updateHeroStats();
    renderImages();
    loadHistoryFromServer();
    await loadAiConfig();
    await loadGlobalModels();
    await loadQuickPrompts();
});

window.addEventListener('resize', handleImgCopyResize);

// Context Menu Logic
function showContextMenu(e, index) {
  e.preventDefault();
  e.stopPropagation();
  currentTargetIndex = index;
  const menu = document.getElementById('contextMenu');
  syncImgCopyContextMenu();
  menu.style.display = 'block';
  
  let x = e.clientX;
  let y = e.clientY;
  
  if (x + menu.offsetWidth > window.innerWidth) x = window.innerWidth - menu.offsetWidth - 10;
  if (y + menu.offsetHeight > window.innerHeight) y = window.innerHeight - menu.offsetHeight - 10;
  
  menu.style.left = x + 'px';
  menu.style.top = y + 'px';
}

// 通过卡片上的“⋯”按钮触发菜单（触屏 / 移动端无右键时使用）
function showContextMenuAt(e, index) {
  currentTargetIndex = index;
  const menu = document.getElementById('contextMenu');
  syncImgCopyContextMenu();
  menu.style.display = 'block';
  const trigger = e.currentTarget || e.target;
  const rect = trigger.getBoundingClientRect();
  let x = rect.right - menu.offsetWidth;
  let y = rect.bottom + 6;
  if (x < 8) x = 8;
  if (x + menu.offsetWidth > window.innerWidth) x = window.innerWidth - menu.offsetWidth - 10;
  if (y + menu.offsetHeight > window.innerHeight) y = rect.top - menu.offsetHeight - 6;
  if (y < 8) y = 8;
  menu.style.left = x + 'px';
  menu.style.top = y + 'px';
}

// 选择模式下：点击卡片切换选中，拦截原有的看图 / 打开操作
(function bindSelectionClickInterceptor() {
  const grid = document.getElementById('gridContainer');
  if (!grid) return;
  grid.addEventListener('click', (e) => {
    if (!selectionMode) return;
    const card = e.target.closest('.img-card');
    if (!card) return;
    e.preventDefault();
    e.stopPropagation();
    const index = parseInt(card.dataset.index, 10);
    if (!Number.isNaN(index)) toggleItemSelection(index, card);
  }, true);
})();

document.addEventListener('click', (e) => {
  if (!e.target.closest('.context-menu')) {
    document.getElementById('contextMenu').style.display = 'none';
  }
  if (!e.target.closest('#galleryFilterMulti')) {
    document.getElementById('galleryFilterMulti')?.classList.remove('open');
  }
});

document.getElementById('closeHomePushModalBtn').addEventListener('click', closeHomePushDialog);

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    document.getElementById('contextMenu').style.display = 'none';
    if (document.getElementById('homePushModal')?.style.display === 'flex') {
      closeHomePushDialog();
    }
    if (document.getElementById('imgPreviewModal')?.classList.contains('open')) {
      closeImgCopyImagePreview();
    }
  }
  if (document.getElementById('imgPreviewModal')?.classList.contains('open')) {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      showPrevImgCopyPreview();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      showNextImgCopyPreview();
    }
  }
});

window.pushImgCopyItemToHome = async function pushImgCopyItemToHome(index, options = {}) {
  const item = items[index];
  if (!item) return false;
  const prompt = item.card_text || item.card_username || '';
  try {
    const copiedImgUrl = await saveImageToServer(item.url, prompt, 0, { folder: 'index' });
    if (!copiedImgUrl || copiedImgUrl === item.url) {
      throw new Error('图片复制到首页目录失败');
    }
    await pushCopiedImageToHomeDirect(
      { imageUrl: copiedImgUrl, prompt, title: getHomePushTitle(prompt) },
      { silent: !!options.silent, continueFlow: options.continueFlow !== false }
    );
    markItemAsPushedHome(item);
    if (!options.deferRender) renderImages();
    return true;
  } catch (e) {
    console.error('Push to home failed', e);
    if (!options.silent) showToast(`推送到首页失败：${e?.message || '图片复制失败'}`, 'error');
    return false;
  }
};

window.pushImgCopyItemToHome = async function pushImgCopyItemToHome(index, options = {}) {
  const item = items[index];
  if (!item) return false;
  const prompt = item.card_text || item.card_username || '';
  const startedAt = Date.now();
  let copiedImgUrl = '';
  const pushTitle = getHomePushTitle(prompt);
  try {
    copiedImgUrl = await saveImageToServer(item.url, prompt, 0, { folder: 'index' });
    if (!copiedImgUrl || copiedImgUrl === item.url) {
      throw new Error('图片复制到首页目录失败');
    }
    const card = await pushCopiedImageToHomeDirect(
      { imageUrl: copiedImgUrl, prompt, title: pushTitle },
      { silent: !!options.silent, continueFlow: options.continueFlow !== false }
    );
    await window.persistHomePushLog({
      time: startedAt,
      sourceItemId: item.id || '',
      sourceUrl: item.url || '',
      copiedUrl: copiedImgUrl,
      homeCardIndex: card && card.index,
      title: pushTitle,
      prompt,
      status: 'success',
      mode: options.bulk ? 'bulk' : 'card'
    });
    markItemAsPushedHome(item);
    if (!options.deferRender) renderImages();
    return true;
  } catch (e) {
    console.error('Push to home failed', e);
    await window.persistHomePushLog({
      time: startedAt,
      sourceItemId: item.id || '',
      sourceUrl: item.url || '',
      copiedUrl: copiedImgUrl,
      title: pushTitle,
      prompt,
      status: 'failed',
      reason: window.getHomePushFailureReason(e, { copyUnchanged: !copiedImgUrl || copiedImgUrl === item.url }),
      mode: options.bulk ? 'bulk' : 'card'
    });
    if (!options.silent) showToast('推送到首页失败：' + ((e && e.message) || '图片复制失败'), 'error');
    return false;
  }
};

window.openImgCopyItemHomePushDialog = async function openImgCopyItemHomePushDialog(index) {
  const item = items[index];
  if (!item) return false;
  const groupUrls = typeof window.getImgCopyGroupUrls === 'function' ? window.getImgCopyGroupUrls(item) : [];
  const sourceUrls = groupUrls.length ? groupUrls : [item.url];
  const prompt = item.card_text || item.card_username || '';
  const copywriting = groupUrls.length ? '' : [item.card_text_2, item.card_text_3].filter(Boolean).join('\n\n');
  const pushTitle = item.card_username || getHomePushTitle(prompt || copywriting);
  const startedAt = Date.now();
  let copiedImgUrl = '';
  let copiedImgUrls = [];
  try {
    showToast('正在准备首页推送弹窗...', 'info');
    copiedImgUrls = await Promise.all(sourceUrls.map((url, sourceIndex) => saveImageToServer(url, prompt, sourceIndex, { folder: 'index' })));
    copiedImgUrl = copiedImgUrls[0] || '';
    if (!copiedImgUrls.length || copiedImgUrls.some((url, sourceIndex) => !url || url === sourceUrls[sourceIndex])) {
      throw new Error('图片复制到首页目录失败');
    }
    window.pendingImgCopyHomePush = {
      itemIndex: index,
      item,
      startedAt,
      sourceUrl: item.url || '',
      copiedUrl: copiedImgUrls.join('\n'),
      title: pushTitle,
      prompt,
      mode: 'card_dialog'
    };
    const targetUrl = buildHomePushTargetUrl({
      imageUrl: copiedImgUrl,
      imageUrls: copiedImgUrls,
      prompt,
      title: pushTitle,
      tags: getHomePushTagList(item.ai_model, item.ai_size),
      copywriting
    });
    openHomePushDialog(targetUrl);
    return true;
  } catch (e) {
    console.error('Open home push dialog failed', e);
    await window.persistHomePushLog({
      time: startedAt,
      sourceItemId: item.id || '',
      sourceUrl: item.url || '',
      copiedUrl: copiedImgUrl,
      title: pushTitle,
      prompt,
      status: 'failed',
      reason: window.getHomePushFailureReason(e, { copyUnchanged: !copiedImgUrl || copiedImgUrl === item.url }),
      mode: 'card_dialog'
    });
    showToast('打开首页推送弹窗失败：' + ((e && e.message) || '图片复制失败'), 'error');
    return false;
  }
};

document.getElementById('cmPushHome').addEventListener('click', async () => {
  if (currentTargetIndex === -1) return;
  document.getElementById('contextMenu').style.display = 'none';
  await window.openImgCopyItemHomePushDialog(currentTargetIndex);
});

document.getElementById('cmCopy').addEventListener('click', () => {
  if (currentTargetIndex !== -1) copyUrl(items[currentTargetIndex].url);
  document.getElementById('contextMenu').style.display = 'none';
});

document.getElementById('cmOpenOriginal').addEventListener('click', () => {
  if (currentTargetIndex !== -1) {
    const item = items[currentTargetIndex];
    safeOpenUrl(appendTokenIfNeeded(item?.url || ''));
  }
  document.getElementById('contextMenu').style.display = 'none';
});

document.getElementById('cmEdit').addEventListener('click', () => {
  if (currentTargetIndex !== -1) openEditModal(currentTargetIndex);
  document.getElementById('contextMenu').style.display = 'none';
});

const markAnalyzedMenuItem = document.getElementById('cmMarkAnalyzed');
if (markAnalyzedMenuItem) {
  markAnalyzedMenuItem.addEventListener('click', () => {
    if (currentTargetIndex !== -1) toggleImgCopyAnalyzedBadge(currentTargetIndex);
    document.getElementById('contextMenu').style.display = 'none';
  });
}

document.getElementById('cmTogglePublic').addEventListener('click', async () => {
  if (currentTargetIndex === -1) return;
  const item = items[currentTargetIndex];
  document.getElementById('contextMenu').style.display = 'none';
  if (!item?.isOwner && currentGalleryScope !== 'my') {
    showToast('只能修改自己图片的公开状态', 'error');
    return;
  }
  const targetScope = item?.scope === 'public' ? 'private' : 'public';
  try {
    await updateImgCopyItemScope(item, targetScope);
    await loadImgCopyItems();
    showToast(targetScope === 'public' ? '已发布到公共图库' : '已从公共图库撤回', 'success');
  } catch (err) {
    console.error(err);
    showToast(err?.message || '更新公开状态失败', 'error');
  }
});

function openEditModal(index) {
  currentTargetIndex = index;
  const item = items[index];
  document.getElementById('editCardUsername').value = item.card_username || '';
  document.getElementById('editCardLink').value = item.card_link || '';
  document.getElementById('editCardText').value = item.card_text || '';
  document.getElementById('editCardText2').value = item.card_text_2 || '';
  document.getElementById('editCardText3').value = item.card_text_3 || '';
  document.getElementById('moEditCard').style.display = 'flex';
}

function closeEditModal() {
  document.getElementById('moEditCard').style.display = 'none';
}

async function updateImgCopyCardFields(index, fields, options = {}) {
  const item = items[index];
  if (!item || !item.id) {
      showToast(options.errorText || '\u672a\u627e\u5230\u5f53\u524d\u56fe\u7247', 'error');
      return false;
  }
  if (!item.isOwner && currentGalleryScope !== 'my') {
      showToast('\u53ea\u80fd\u7f16\u8f91\u81ea\u5df1\u7684\u56fe\u7247', 'error');
      return false;
  }

  const payload = Object.assign({
      card_username: item.card_username || '',
      card_link: item.card_link || '',
      card_text: item.card_text || '',
      card_text_2: item.card_text_2 || '',
      card_text_3: item.card_text_3 || ''
  }, fields || {});

  const token = localStorage.getItem('auth_token') || '';
  try {
      const res = await fetch(`/api/imgcopy/items/${item.id}`, {
          method: 'PUT',
          headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!data.success) {
          showToast((options.errorText || '\u4fdd\u5b58\u5931\u8d25') + ': ' + (data.message || ''), 'error');
          return false;
      }

      item.card_username = payload.card_username;
      item.card_link = payload.card_link;
      item.card_text = payload.card_text;
      item.card_text_2 = payload.card_text_2;
      item.card_text_3 = payload.card_text_3;
      if (typeof clearImgCopyPageCache === 'function') clearImgCopyPageCache();
      renderImages();
      showToast(options.successText || '\u4fdd\u5b58\u6210\u529f', 'success');
      return true;
  } catch (err) {
      console.error(err);
      showToast(options.errorText || '\u4fdd\u5b58\u5f02\u5e38', 'error');
      return false;
  }
}

async function pasteClipboardToCardText(index) {
  if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
      showToast('\u5f53\u524d\u6d4f\u89c8\u5668\u4e0d\u652f\u6301\u8bfb\u53d6\u526a\u8d34\u677f', 'error');
      return;
  }

  let text = '';
  try {
      text = (await navigator.clipboard.readText()).trim();
  } catch (err) {
      console.error(err);
      showToast('\u8bfb\u53d6\u526a\u8d34\u677f\u5931\u8d25\uff0c\u8bf7\u5141\u8bb8\u9875\u9762\u8bbf\u95ee\u526a\u8d34\u677f', 'error');
      return;
  }

  if (!text) {
      showToast('\u526a\u8d34\u677f\u5185\u5bb9\u4e3a\u7a7a', 'error');
      return;
  }

  await updateImgCopyCardFields(index, { card_text: text }, {
      successText: '\u5df2\u5199\u5165\u6587\u68481',
      errorText: '\u5199\u5165\u6587\u68481\u5931\u8d25'
  });
}

async function saveCardEdit() {
  if (currentTargetIndex === -1) {
      showToast('未找到当前编辑项，请重新打开弹窗后再试', 'error');
      return;
  }
  const item = items[currentTargetIndex];
  const card_username = document.getElementById('editCardUsername').value.trim();
  const card_link = document.getElementById('editCardLink').value.trim();
  const card_text = document.getElementById('editCardText').value.trim();
  const card_text_2 = document.getElementById('editCardText2').value.trim();
  const card_text_3 = document.getElementById('editCardText3').value.trim();
  
  const token = localStorage.getItem('auth_token') || '';
  try {
      const res = await fetch(`/api/imgcopy/items/${item.id}`, {
          method: 'PUT',
          headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ card_username, card_link, card_text, card_text_2, card_text_3 })
      });
      const data = await res.json();
      if (data.success) {
          item.card_username = card_username;
          item.card_link = card_link;
          item.card_text = card_text;
          item.card_text_2 = card_text_2;
          item.card_text_3 = card_text_3;
          renderImages();
          closeEditModal();
          showToast('保存成功', 'success');
      } else {
          showToast('保存失败: ' + data.message, 'error');
      }
  } catch (err) {
      console.error(err);
      showToast('保存异常', 'error');
  }
}

document.getElementById('cmDelete').addEventListener('click', () => {
  if (currentTargetIndex !== -1) deleteImg(currentTargetIndex);
  document.getElementById('contextMenu').style.display = 'none';
});

document.getElementById('cmAiAnalyze').addEventListener('click', () => {
  if (currentTargetIndex !== -1) openAiModal(currentTargetIndex);
  document.getElementById('contextMenu').style.display = 'none';
});

// AI Analyze Logic
async function loadAiConfig() {
  try {
    const token = localStorage.getItem('auth_token') || '';
    const res = await fetch('/api/settings/ai_config', { headers: { 'Authorization': `Bearer ${token}` } });
    if (res.ok) {
      let data = await res.json();
      if (data) {
          if (data.value && typeof data.value === 'string') {
              try { globalAiConfig = JSON.parse(data.value); } catch(e) {}
          } else {
              globalAiConfig = data;
          }
      } else {
          // fallback to localStorage if api is empty
          const stored = localStorage.getItem('zrh_ai_config');
          if (stored) globalAiConfig = JSON.parse(stored);
      }
    }
  } catch (e) {
    console.warn('Failed to load AI config from server, trying localStorage', e);
    const stored = localStorage.getItem('zrh_ai_config');
    if (stored) {
        try {
            globalAiConfig = JSON.parse(stored);
        } catch (err) {}
    }
  }
}

const FALLBACK_TEXT_MODELS = [
    { id: 'deepseek-chat', name: 'DeepSeek Chat', provider: 'deepseek', type: 'text' },
    { id: 'MiniMax-Text-01', name: 'MiniMax Text', provider: 'minimax', type: 'text' },
    { id: 'doubao-seed-2-0-pro-260215', name: '豆包 Seed 2.0 Pro', provider: 'ai6800', type: 'text' },
    { id: 'gpt-5.5', name: 'GPT-5.5', provider: 'ai6800', type: 'text' },
    { id: 'claude-opus-4-7', name: 'Claude Opus 4.7', provider: 'ai6800', type: 'text' },
    { id: 'gemini-3.1-pro-preview', name: 'Gemini 3.1 Pro', provider: 'ai6800', type: 'text' }
];

async function loadGlobalModels() {
    try {
        const token = localStorage.getItem('auth_token') || '';
        const resText = await fetch('/api/settings/global_text_models', { headers: { 'Authorization': `Bearer ${token}` } });
        
        if (resText.ok) {
            const txtData = await resText.json();
            
            if (txtData && Array.isArray(txtData) && txtData.length > 0) {
                const hasDefaultModel = txtData.some(m => isDefaultAnalyzeModel(m));
                MODEL_REGISTRY = txtData.map((m, idx) => ({
                    key: m.id,
                    name: m.name,
                    provider: m.provider,
                    desc: m.provider + ' 提供',
                    checked: hasDefaultModel ? isDefaultAnalyzeModel(m) : idx === 0
                }));
                initAiModels();
                return;
            }
        }
    } catch(e) {
        console.error('Failed to load global text models, using fallback', e);
    }

    const hasDefaultModel = FALLBACK_TEXT_MODELS.some(m => isDefaultAnalyzeModel(m));
    MODEL_REGISTRY = FALLBACK_TEXT_MODELS.map((m, idx) => ({
        key: m.id,
        name: m.name,
        provider: m.provider,
        desc: m.provider + ' 提供',
        checked: hasDefaultModel ? isDefaultAnalyzeModel(m) : idx === 0
    }));
    initAiModels();
}

async function getBase64FromImage(imgElement) {
    await waitForImageReady(imgElement);

    try {
        return canvasToCompressedDataURL(
            imgElement,
            imgElement.naturalWidth || imgElement.width,
            imgElement.naturalHeight || imgElement.height,
            ANALYZE_IMAGE_LIMITS
        );
    } catch (directError) {
        console.warn('直接读取页面图片失败，尝试回退到 fetch 读取', directError);
    }

    const res = await fetch(imgElement.src);
    if (!res.ok) {
        throw new Error(`图片读取失败: ${res.status}`);
    }
    const blob = await res.blob();
    return compressBlobToDataURL(blob, ANALYZE_IMAGE_LIMITS);
}

function resetDrawPromptList() {
  const container = document.getElementById('drawPromptsContainer');
  if (!container) return;
  container.innerHTML = '';
  addDrawPrompt();
}

function clearDrawPrompts() {
  resetDrawPromptList();
  showToast('已清空生图口令');
}

const IMG_COPY_AI_MODAL_RIGHT_PANEL_HTML = `
  <div class="as-sec">
    <div class="as-row">
      <span class="as-label">生图设置</span>
      <button class="as-ghost" data-access-page="ImgAll.html" onclick="safeOpenUrl('ImgAll.html')" type="button">前往完整版</button>
    </div>
    <div class="as-compact-grid">
      <div>
        <label class="as-sublabel">模型</label>
        <select id="drawModel" class="as-select">
          <optgroup label="GPT / Grok">
            <option value="gpt-image-2">GPT Image 2 - OpenAI 最新</option>
            <option value="grok-4.2-image">Grok 4.2 Image - xAI</option>
          </optgroup>
          <optgroup label="可灵 Kling">
            <option value="kling-v3-omni">可灵 V3-Omni - 多图融合 4K</option>
            <option value="kling-image-o1">可灵 O1 - 旗舰级全能</option>
            <option value="kling-v3">可灵 V3 - 文生图 / 图生图</option>
          </optgroup>
          <optgroup label="Midjourney">
            <option value="mj_imagine">Midjourney - 艺术级美感</option>
          </optgroup>
          <optgroup label="VIDU">
            <option value="vidu-image-2">VIDU Image 2 - 多图参考 4K</option>
          </optgroup>
          <optgroup label="阿里云">
            <option value="qwen-image">千问 Image Max - 文字渲染</option>
            <option value="wan2.6-image">万相 2.6 - 风格迁移</option>
          </optgroup>
          <optgroup label="Gemini 图片">
            <option value="gemini-3-pro-image-preview">Nano Banana Pro - 超高清</option>
            <option value="gemini-3.1-flash-image-preview">Nano Banana 2 - 极速</option>
          </optgroup>
        </select>
      </div>
      <div id="drawDynParams" style="display:contents;"></div>
      <div>
        <label class="as-sublabel">数量</label>
        <input type="number" id="drawNumImages" class="as-select" min="1" max="4" value="1">
      </div>
    </div>
    <div class="as-collapsible" id="drawNegativeBlock">
      <div class="as-row">
        <label class="as-sublabel" style="margin:0;">负面提示词</label>
        <button class="as-ghost" type="button" data-ai-toggle data-target="drawNegativeBlock" data-class="is-expanded" data-open-text="展开" data-close-text="收起">展开</button>
      </div>
      <div class="as-section-summary">未填写时自动忽略；可用于排除模糊、低质量、文字水印等元素</div>
      <div class="as-section-body">
        <textarea id="drawNegativePrompt" class="as-ta is-compact" placeholder="如：模糊、低质量、多余的手指、文字水印"></textarea>
      </div>
    </div>
    <label class="as-switch" title="将当前解析的原图作为参考图传入，目前对 GPT Image 等支持图生图的模型生效">
      <span class="as-switch-tt"><strong>以原图为参考</strong><span>仿图推荐开启，支持图生图的模型生效</span></span>
      <input type="checkbox" id="drawUseRefImage">
      <span class="as-switch-track"><span class="as-switch-dot"></span></span>
    </label>
    <div class="as-runrow" style="margin-top:2px;">
      <button class="as-btn as-btn-primary" id="drawGenBtn" onclick="runAiDraw()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg><span>生成</span></button>
      <label class="as-chk" style="flex:0 0 auto;"><input type="checkbox" id="drawSilentMode">静默(后台)</label>
    </div>
  </div>

  <div class="as-sec" style="flex:1; min-height:220px; display:flex; flex-direction:column;">
    <div class="as-row">
      <span class="as-label">生图口令</span>
      <div style="display:flex; gap:2px;">
        <button class="as-ghost" type="button" onclick="clearDrawPrompts()">清空</button>
        <button class="as-ghost" type="button" onclick="addDrawPrompt()">添加口令</button>
      </div>
    </div>
    <div id="drawPromptsContainer" style="display:flex; flex-direction:column; gap:10px; overflow-y:auto; flex:1;"></div>
  </div>
`;

async function analyzeImageWithModel({ model, modelKey, textContext, targetImgUrl, targetImgBase64, signal }) {
  const provider = model.provider;
  let apiKey = '';
  let baseUrl = '';

  if (provider === 'ai6800') {
    apiKey = globalAiConfig.ai6800Key;
    baseUrl = globalAiConfig.ai6800BaseUrl || 'https://api.lk888.ai';
  } else if (provider === 'deepseek') {
    apiKey = globalAiConfig.deepseekKey;
    baseUrl = 'https://api.deepseek.com/v1/chat/completions';
  } else if (provider === 'minimax') {
    apiKey = globalAiConfig.minimax?.key || globalAiConfig.minimaxKey || '';
    const region = normalizeMinimaxRegion(globalAiConfig.minimax?.region || globalAiConfig.minimaxRegion || 'cn');
    baseUrl = region === 'intl' ? 'https://api.minimax.chat/v1/text/chatcompletion_v2' : 'https://api.minimaxi.com/v1/text/chatcompletion_v2';
  }

  if (!apiKey) {
    throw new Error(`未配置 ${provider} 的 API Key`);
  }

  let url = baseUrl;
  let body = {};

  if (provider === 'ai6800') {
    const endpoint = getAi6800Endpoint(modelKey);
    url = baseUrl + endpoint;

    if (endpoint === '/v1/chat/completions') {
      const contentArr = [];
      if (targetImgBase64) {
        contentArr.push({ type: 'image_url', image_url: { url: targetImgBase64 } });
      } else {
        contentArr.push({ type: 'text', text: `[目标图片URL] ${targetImgUrl}\n` });
      }
      contentArr.push({ type: 'text', text: textContext });
      body = { model: modelKey, messages: [{ role: 'user', content: contentArr }] };
    } else if (endpoint === '/v1/messages') {
      const contentArr = [];
      if (targetImgBase64) {
        const mimeType = targetImgBase64.match(/data:(.*?);base64,/)[1];
        const b64Data = targetImgBase64.split(',')[1];
        contentArr.push({ type: 'image', source: { type: 'base64', media_type: mimeType, data: b64Data } });
      } else {
        contentArr.push({ type: 'text', text: `[目标图片URL] ${targetImgUrl}\n` });
      }
      contentArr.push({ type: 'text', text: textContext });
      body = { model: modelKey, max_tokens: 4096, messages: [{ role: 'user', content: contentArr }] };
    } else if (endpoint.includes('gemini')) {
      const parts = [];
      if (targetImgBase64) {
        const mimeType = targetImgBase64.match(/data:(.*?);base64,/)[1];
        const b64Data = targetImgBase64.split(',')[1];
        parts.push({ inline_data: { mime_type: mimeType, data: b64Data } });
      } else {
        parts.push({ text: `[目标图片URL] ${targetImgUrl}\n` });
      }
      parts.push({ text: textContext });
      body = { contents: [{ parts }] };
    }
  } else if (provider === 'deepseek') {
    body = { model: modelKey, messages: [{ role: 'user', content: `[目标图片URL] ${targetImgUrl}\n\n${textContext}` }] };
  } else if (provider === 'minimax') {
    const groupId = globalAiConfig.minimaxGroupId || globalAiConfig.minimax?.group || '';
    body = {
      model: modelKey,
      messages: [{ role: 'user', content: `[目标图片URL] ${targetImgUrl}\n\n${textContext}` }],
      max_completion_tokens: 4096,
      temperature: 0.7
    };
    if (groupId) body.group_id = groupId;
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
    body: JSON.stringify(body),
    signal
  });

  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}\n${text}`);

  const data = JSON.parse(text);
  let content = extractModelContent(data);

  if (data.choices?.[0]?.message?.reasoning_content) {
    content = `[思考过程]\n${data.choices[0].message.reasoning_content}\n\n${content}`;
  }

  return content;
}

function buildImgCopyAnalyzeHistoryRecord({ historyId, model, prompt, targetImgUrl, targetImgKey, content }) {
  return {
    id: historyId,
    time: Date.now(),
    sourceImage: targetImgUrl,
    sourceImageKey: targetImgKey,
    analyzeModel: model.name,
    analyzePrompt: prompt,
    analyzeResult: content,
    copyTitle: '',
    copywriting: '',
    copywritingFull: '',
    drawModel: '-',
    drawSize: '-',
    drawPrompt: '-',
    drawResult: '-'
  };
}

const imgCopyAiAnalyzeModal = window.createSharedAiAnalyzeModal({
  rightPanelHtml: IMG_COPY_AI_MODAL_RIGHT_PANEL_HTML,
  getModels: () => MODEL_REGISTRY,
  showToast,
  defaultPrompt: '请描述这张图片。',
  onManagePrompts: () => openPromptManageModal(),
  onLoadQuickPrompts: () => loadQuickPrompts(),
  onRefreshHistory: () => renderAiInlineHistory(),
  onClose: () => {
    if (typeof window.handleImgCopyTaskFlowContinue === 'function') {
      window.handleImgCopyTaskFlowContinue('ai_closed');
    }
  },
  onKeepResultsChange: (checked) => handleKeepAiResultsChange(checked),
  isKeepResultsEnabled: () => isKeepAiResultsEnabled(),
  readImageAsBase64: (imgElement) => getBase64FromImage(imgElement),
  analyzeWithModel: analyzeImageWithModel,
  generateCopywriting: ({ modelKey, content, style, wordCount }) => generateAiCopywritingFromAnalyze(modelKey, content, { style, wordCount }),
  generateTitles: ({ modelKey, content, style, count }) => generateAiTitlesFromAnalyze(modelKey, content, { style, count }),
  parseCopywriting: (rawText) => {
    const parsed = parseXhsCopyData(rawText);
    return {
      title: parsed.title,
      content: parsed.content,
      display: buildFullXhsCopyText(parsed.title, parsed.content, rawText)
    };
  },
  generateHistoryId: () => generateId(),
  buildHistoryRecord: buildImgCopyAnalyzeHistoryRecord,
  saveHistoryRecord: (record) => saveToHistory(record),
  updateHistoryRecord: (historyId, updates) => updateHistory(historyId, updates),
  onAnalyzeSuccess: ({ cleanPrompt }) => addDrawPrompt(cleanPrompt),
  onUseResultForDraw: ({ cleanPrompt }) => {
    const text = String(cleanPrompt || '').trim();
    if (!text) { showToast('该结果暂时无可用口令', 'warning'); return; }
    const inputs = Array.from(document.querySelectorAll('.draw-prompt-input'));
    const empty = inputs.find(el => !el.value.trim());
    if (empty) {
      empty.value = text;
      empty.focus();
    } else {
      addDrawPrompt(text);
    }
    const container = document.getElementById('drawPromptsContainer');
    if (container) container.scrollTop = container.scrollHeight;
    showToast('已带入生图口令', 'success');
  },
  onReset: () => {
    const silentMode = document.getElementById('drawSilentMode');
    if (silentMode) silentMode.checked = false;
    const refToggle = document.getElementById('drawUseRefImage');
    if (refToggle) refToggle.checked = false;
    cancelActiveForegroundDraws();
    resetDrawPromptList();
  },
  onHistoryIdsChange: (ids) => {
    currentModalHistoryIds = ids.slice();
  }
});

function initAiModels() {
  imgCopyAiAnalyzeModal.refreshModels();
}

function toggleAllAiModels(checked) {
  imgCopyAiAnalyzeModal.toggleAllModels(checked);
}

function resetAiModalState() {
  imgCopyAiAnalyzeModal.reset();
}

async function openAiModal(index) {
  const item = items[index];
  if (!item) return;
  const token = localStorage.getItem('auth_token') || '';
  const urlWithToken = appendTokenIfNeeded(item.url, token);
  const sourceKey = item.id ? `item:${item.id}` : `url:${item.url}`;
  await imgCopyAiAnalyzeModal.open({ imageUrl: urlWithToken, sourceKey });
}

function stopAiAnalyze(silent = false) {
  imgCopyAiAnalyzeModal.stop(silent);
}

function closeAiModal() {
  imgCopyAiAnalyzeModal.close();
}

function renderAiFileList() {
  imgCopyAiAnalyzeModal.renderFileList();
}

function runAiAnalyze() {
  return imgCopyAiAnalyzeModal.runAnalyze();
}

// 鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲
//  ImgAll Right Panel Logic
// 鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲

const DRAW_MODELS = {
  'gpt-image-2': {
    params: [
      { id:'size', label:'尺寸', options: [
        {v:'auto',t:'auto (推荐)'},{v:'1024x1024',t:'1024x1024'},{v:'1024x1536',t:'1024x1536 竖版'},{v:'1536x1024',t:'1536x1024 横版'},
        {v:'2048x2048',t:'2048x2048'},{v:'2048x3072',t:'2048x3072'},{v:'3072x2048',t:'3072x2048'},
        {v:'960x1280',t:'960x1280'},{v:'1280x960',t:'1280x960'},{v:'1088x1920',t:'1088x1920'},{v:'1920x1088',t:'1920x1088'},
        {v:'1440x2560',t:'1440x2560'},{v:'2560x1440',t:'2560x1440'},{v:'2160x3840',t:'2160x3840'},{v:'3840x2160',t:'3840x2160'}
      ], default:'1024x1536' },
      { id:'quality', label:'质量', options: [{v:'auto',t:'auto'},{v:'high',t:'high'},{v:'medium',t:'medium'},{v:'low',t:'low'}], default:'high' }
    ],
    buildBody(prompt, params, refB64) {
      const body = { model:'gpt-image-2', prompt, n:1, background:'opaque', size:params.size, quality:params.quality };
      if (refB64) body.images = [refB64];
      return body;
    },
    parseCreate(data) {
      if (data.data?.[0]?.url) return { url: data.data[0].url };
      if (data.task_id) return { taskId: data.task_id };
      return {};
    }
  },
  'grok-4.2-image': {
    params: [
      { id:'size', label:'尺寸', options: [
        {v:'1024x1024',t:'1024x1024'},{v:'1920x1080',t:'1920x1080'},{v:'1080x1920',t:'1080x1920'},
        {v:'2048x2048',t:'2048x2048'},{v:'2560x1440',t:'2560x1440'},{v:'1440x2560',t:'1440x2560'},
        {v:'1280x720',t:'1280x720'},{v:'720x1280',t:'720x1280'},{v:'1600x900',t:'1600x900'},{v:'900x1600',t:'900x1600'}
      ], default:'1024x1024' }
    ],
    buildBody(prompt, params) {
      return { model:'grok-4.2-image', n:1, prompt, response_format:'url', size:params.size };
    },
    parseCreate(data) {
      if (data.data?.[0]?.url) return { url: data.data[0].url };
      if (data.task_id) return { taskId: data.task_id };
      return {};
    }
  },
  'kling-v3-omni': {
    params: [
      { id:'aspect_ratio', label:'比例', options: [{v:'1:1',t:'1:1'},{v:'16:9',t:'16:9'},{v:'9:16',t:'9:16'},{v:'4:3',t:'4:3'},{v:'3:4',t:'3:4'},{v:'3:2',t:'3:2'},{v:'2:3',t:'2:3'},{v:'21:9',t:'21:9'}], default:'3:4' },
      { id:'resolution', label:'分辨率', options: [{v:'1k',t:'1K'},{v:'2k',t:'2K'},{v:'4k',t:'4K'}], default:'2k' }
    ],
    buildBody(prompt, params) {
      const body = { model:'kling-v3-omni', model_name:'kling-v3-omni', n:1, prompt, aspect_ratio:params.aspect_ratio, resolution:params.resolution };
      if (params.negativePrompt) body.negative_prompt = params.negativePrompt;
      return body;
    },
    parseCreate(data) {
      const tid = data.data?.task_id || data.task_id;
      return tid ? { taskId: tid } : {};
    }
  },
  'kling-image-o1': {
    params: [
      { id:'aspect_ratio', label:'比例', options: [{v:'1:1',t:'1:1'},{v:'16:9',t:'16:9'},{v:'9:16',t:'9:16'},{v:'4:3',t:'4:3'},{v:'3:4',t:'3:4'},{v:'3:2',t:'3:2'},{v:'2:3',t:'2:3'},{v:'21:9',t:'21:9'}], default:'16:9' },
      { id:'resolution', label:'分辨率', options: [{v:'1k',t:'1K'},{v:'2k',t:'2K'}], default:'2k' }
    ],
    buildBody(prompt, params) {
      return { model:'kling-image-o1', model_name:'kling-image-o1', n:1, prompt, aspect_ratio:params.aspect_ratio, resolution:params.resolution, negative_prompt:params.negativePrompt || '模糊，低质量' };
    },
    parseCreate(data) {
      const tid = data.data?.task_id || data.task_id;
      return tid ? { taskId: tid } : {};
    }
  },
  'kling-v3': {
    params: [
      { id:'aspect_ratio', label:'比例', options: [{v:'1:1',t:'1:1'},{v:'16:9',t:'16:9'},{v:'9:16',t:'9:16'},{v:'4:3',t:'4:3'},{v:'3:4',t:'3:4'},{v:'3:2',t:'3:2'},{v:'2:3',t:'2:3'},{v:'21:9',t:'21:9'}], default:'16:9' },
      { id:'resolution', label:'分辨率', options: [{v:'1k',t:'1K'},{v:'2k',t:'2K'}], default:'2k' }
    ],
    buildBody(prompt, params) {
      return { model:'kling-v3', model_name:'kling-v3', n:1, prompt, aspect_ratio:params.aspect_ratio, resolution:params.resolution, negative_prompt:params.negativePrompt || '模糊' };
    },
    parseCreate(data) {
      const tid = data.data?.task_id || data.task_id;
      return tid ? { taskId: tid } : {};
    }
  },
  'mj_imagine': {
    params: [
      { id:'botType', label:'模式', options: [{v:'MID_JOURNEY',t:'Midjourney'},{v:'NIJI_JOURNEY',t:'Niji (二次元)'}], default:'MID_JOURNEY' },
      { id:'aspectRatio', label:'比例', options: [{v:'1:1',t:'1:1'},{v:'16:9',t:'16:9'},{v:'9:16',t:'9:16'},{v:'4:3',t:'4:3'},{v:'3:4',t:'3:4'},{v:'3:2',t:'3:2'},{v:'2:3',t:'2:3'},{v:'4:5',t:'4:5'},{v:'5:4',t:'5:4'},{v:'21:9',t:'21:9'}], default:'16:9' },
      { id:'quality', label:'质量', options: [{v:'1',t:'标准(1)'},{v:'2',t:'高质(2)'},{v:'0.5',t:'快速(0.5)'}], default:'1' },
      { id:'stylize', label:'风格化', options: [{v:'100',t:'100(默认)'},{v:'0',t:'0(写实)'},{v:'250',t:'250'},{v:'500',t:'500'},{v:'750',t:'750'},{v:'1000',t:'1000(极致)'}], default:'100' }
    ],
    buildBody(prompt, params) {
      let fullPrompt = prompt;
      if (params.aspectRatio && params.aspectRatio !== '1:1') fullPrompt += ` --ar ${params.aspectRatio}`;
      if (params.quality && params.quality !== '1') fullPrompt += ` --q ${params.quality}`;
      if (params.stylize && params.stylize !== '100') fullPrompt += ` --s ${params.stylize}`;
      return { model:'mj_imagine', prompt: fullPrompt, base64Array:[], state:'', botType: params.botType };
    },
    parseCreate(data) {
      if (data.result) return { taskId: data.result };
      if (data.task_id) return { taskId: data.task_id };
      return {};
    }
  },
  'vidu-image-2': {
    params: [
      { id:'aspect_ratio', label:'比例', options: [{v:'1:1',t:'1:1'},{v:'16:9',t:'16:9'},{v:'9:16',t:'9:16'},{v:'4:3',t:'4:3'},{v:'3:4',t:'3:4'},{v:'3:2',t:'3:2'},{v:'2:3',t:'2:3'},{v:'5:4',t:'5:4'},{v:'4:5',t:'4:5'},{v:'7:3',t:'7:3'}], default:'16:9' },
      { id:'resolution', label:'分辨率', options: [{v:'1K',t:'1K'},{v:'2K',t:'2K'},{v:'3K',t:'3K'}], default:'2K' },
      { id:'quality', label:'质量', options: [{v:'low',t:'低'},{v:'medium',t:'中'},{v:'high',t:'高'}], default:'high' }
    ],
    buildBody(prompt, params) {
      return { model:'vidu-image-2', prompt, params:{ aspect_ratio:params.aspect_ratio, resolution:params.resolution, quality:params.quality }};
    },
    parseCreate(data) {
      const tid = data.data?.task_id || data.task_id;
      return tid ? { taskId: tid } : {};
    }
  },
  'qwen-image': {
    params: [
      { id:'size', label:'比例', options: [{v:'1:1',t:'1:1'},{v:'16:9',t:'16:9'},{v:'9:16',t:'9:16'},{v:'4:3',t:'4:3'},{v:'3:4',t:'3:4'},{v:'3:2',t:'3:2'},{v:'2:3',t:'2:3'},{v:'21:9',t:'21:9'}], default:'1:1' },
      { id:'prompt_extend', label:'提示词优化', options: [{v:'true',t:'开启'},{v:'false',t:'关闭'}], default:'true' }
    ],
    buildBody(prompt, params) {
      return { model:'qwen-image', input:{prompt}, parameters:{ n:1, prompt_extend:params.prompt_extend==='true', size:getAliImageSize(params.size), watermark:false }};
    },
    parseCreate(data) {
      const tid = data.output?.task_id || data.task_id;
      return tid ? { taskId: tid } : {};
    }
  },
  'wan2.6-image': {
    params: [
      { id:'size', label:'比例', options: [{v:'1:1',t:'1:1'},{v:'16:9',t:'16:9'},{v:'9:16',t:'9:16'},{v:'4:3',t:'4:3'},{v:'3:4',t:'3:4'},{v:'3:2',t:'3:2'},{v:'2:3',t:'2:3'},{v:'21:9',t:'21:9'}], default:'1:1' },
      { id:'prompt_extend', label:'提示词优化', options: [{v:'true',t:'开启'},{v:'false',t:'关闭'}], default:'true' }
    ],
    buildBody(prompt, params) {
      return { model:'wan2.6-image', input:{prompt}, parameters:{ n:1, prompt_extend:params.prompt_extend==='true', size:getAliImageSize(params.size), watermark:false }};
    },
    parseCreate(data) {
      const tid = data.output?.task_id || data.task_id;
      return tid ? { taskId: tid } : {};
    }
  },
  'gemini-3-pro-image-preview': {
    params: [
      { id:'aspectRatio', label:'比例', options: [{v:'1:1',t:'1:1'},{v:'16:9',t:'16:9'},{v:'9:16',t:'9:16'},{v:'4:3',t:'4:3'},{v:'3:4',t:'3:4'},{v:'3:2',t:'3:2'},{v:'2:3',t:'2:3'},{v:'4:5',t:'4:5'},{v:'5:4',t:'5:4'},{v:'21:9',t:'21:9'}], default:'16:9' },
      { id:'imageSize', label:'分辨率', options: [{v:'1K',t:'1K'},{v:'2K',t:'2K'},{v:'4K',t:'4K'}], default:'2K' }
    ],
    buildBody(prompt, params) {
      return { model:'gemini-3-pro-image-preview', prompt, params: { aspectRatio:params.aspectRatio, imageSize:params.imageSize } };
    },
    parseCreate(data) {
      if (data.candidates?.[0]?.content?.parts) {
        for (const p of data.candidates[0].content.parts) {
          if (p.inlineData?.data) return { base64: p.inlineData.data, mime: p.inlineData.mimeType || 'image/png' };
        }
      }
      if (data.task_id) return { taskId: data.task_id };
      const tid = data.data?.task_id;
      if (tid) return { taskId: tid };
      return {};
    }
  },
  'gemini-3.1-flash-image-preview': {
    params: [
      { id:'aspectRatio', label:'比例', options: [
        {v:'1:1',t:'1:1'},{v:'16:9',t:'16:9'},{v:'9:16',t:'9:16'},{v:'4:3',t:'4:3'},{v:'3:4',t:'3:4'},{v:'3:2',t:'3:2'},{v:'2:3',t:'2:3'},
        {v:'4:5',t:'4:5'},{v:'5:4',t:'5:4'},{v:'21:9',t:'21:9'},{v:'1:4',t:'1:4'},{v:'4:1',t:'4:1'},{v:'1:8',t:'1:8'},{v:'8:1',t:'8:1'}
      ], default:'16:9' },
      { id:'imageSize', label:'分辨率', options: [{v:'0.5K',t:'0.5K 预览'},{v:'1K',t:'1K'},{v:'2K',t:'2K'},{v:'4K',t:'4K'}], default:'2K' }
    ],
    buildBody(prompt, params) {
      return { model:'gemini-3.1-flash-image-preview', prompt, params: { aspectRatio:params.aspectRatio, imageSize:params.imageSize } };
    },
    parseCreate(data) {
      if (data.candidates?.[0]?.content?.parts) {
        for (const p of data.candidates[0].content.parts) {
          if (p.inlineData?.data) return { base64: p.inlineData.data, mime: p.inlineData.mimeType || 'image/png' };
        }
      }
      if (data.task_id) return { taskId: data.task_id };
      const tid = data.data?.task_id;
      if (tid) return { taskId: tid };
      return {};
    }
  }
};

function renderDrawParams() {
  const modelId = document.getElementById('drawModel').value;
  const m = DRAW_MODELS[modelId];
  const c = document.getElementById('drawDynParams');
  c.innerHTML = '';
  if (!m || !m.params) return;

  m.params.forEach(p => {
    const isRatio = p.options.length > 0 && p.options.every(o => /^\d+:\d+$/.test(o.v));
    const d = document.createElement('div');
    if (isRatio) {
      // 比例参数使用按钮组展示，保留隐藏 input 兼容原有读取方式。
      d.style.flex = '1 1 100%';
      d.innerHTML = `<label class="as-sublabel">${p.label}</label>
                     <input type="hidden" id="dp_${p.id}" value="${p.default}">
                     <div class="as-ratios" data-target="dp_${p.id}">
                       ${p.options.map(o => `<button type="button" class="as-ratio${o.v===p.default?' selected':''}" data-val="${o.v}">${o.t}</button>`).join('')}
                     </div>`;
    } else {
      d.style.flex = '0 0 120px';
      d.innerHTML = `<label class="as-sublabel">${p.label}</label>
                     <select id="dp_${p.id}" class="as-select">
                       ${p.options.map(o => `<option value="${o.v}"${o.v===p.default?' selected':''}>${o.t}</option>`).join('')}
                     </select>`;
    }
    c.appendChild(d);
  });

  c.querySelectorAll('.as-ratios').forEach(group => {
    group.addEventListener('click', (e) => {
      const btn = e.target.closest('.as-ratio');
      if (!btn) return;
      group.querySelectorAll('.as-ratio').forEach(b => b.classList.toggle('selected', b === btn));
      const input = document.getElementById(group.dataset.target);
      if (input) input.value = btn.dataset.val;
    });
  });
}
document.getElementById('drawModel').addEventListener('change', renderDrawParams);
renderDrawParams();

function addDrawPrompt(initialText = '') {
  const container = document.getElementById('drawPromptsContainer');
  const div = document.createElement('div');
  div.className = 'draw-prompt-item is-compact';
  div.style.cssText = 'position:relative; display: flex; flex-direction: column; gap: 8px; border: 1px solid var(--bd); padding: 8px; padding-right: 28px; border-radius: 8px; background: #fff;';
  div.innerHTML = `
    <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
      <span style="font-size:12px; color:var(--t3); font-weight:700;">口令</span>
      <button type="button" class="as-ghost" style="padding:2px 6px;" data-ai-toggle data-target="drawPromptItem_${Date.now()}_${container.children.length}" data-class="is-compact" data-invert="true" data-open-text="展开" data-close-text="收起">展开</button>
    </div>
    <textarea class="draw-prompt-input ef" placeholder="描述你想要生成的画面..." style="width: 100%; height: 54px; font-size: 13px; resize:vertical; border: none; padding: 0; outline: none;"></textarea>
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
      <span style="font-size:12px; color:var(--t3);">生图完成后可直接推送首页</span>
      <button type="button" class="btn-secondary push-home-btn" style="font-size:12px; padding:4px 10px; border-color: var(--or); color: var(--or); font-weight: 600; opacity: 0.55; cursor: not-allowed;" onclick="pushGeneratedResultToHome(this)" disabled>推送到首页</button>
    </div>
    <button style="position:absolute; top:4px; right:4px; background:#fff; color:#ef4444; border:1px solid #ef4444; border-radius:50%; width:20px; height:20px; cursor:pointer; display:flex; align-items:center; justify-content:center; font-size:12px; box-shadow:0 2px 4px rgba(0,0,0,0.1); z-index:10;" onclick="removeDrawPromptItem(this)">×</button>
  `;
  div.id = div.querySelector('[data-ai-toggle]').dataset.target;
  
  // Set initial text value after innerHTML to properly handle newlines and special characters
  const textarea = div.querySelector('.draw-prompt-input');
  textarea.value = initialText;
  container.appendChild(div);
  syncPromptPushButtonState(div);
  // Auto-scroll to the bottom
  container.scrollTop = container.scrollHeight;
}

function removeDrawPromptItem(button) {
  const container = document.getElementById('drawPromptsContainer');
  const promptItem = button?.closest('.draw-prompt-item');
  if (!container || !promptItem) return;
  const index = Array.from(container.children).indexOf(promptItem);
  if (index >= 0) {
    currentModalHistoryIds.splice(index, 1);
  }
  promptItem.remove();
  if (container.children.length === 0) {
    addDrawPrompt();
  }
}

function ensureInlineResultContainer(promptItem) {
  if (!promptItem) return null;
  let resDiv = promptItem.querySelector('.inline-result');
  if (!resDiv) {
    resDiv = document.createElement('div');
    resDiv.className = 'inline-result';
    resDiv.style.cssText = 'margin-top: 8px; padding: 8px; border-top: 1px dashed var(--bd); font-size: 12px;';
    promptItem.appendChild(resDiv);
  }
  return resDiv;
}

function buildInlineDrawImagesHtml(urls) {
  const previewUrls = (urls || []).map(url => appendTokenIfNeeded(url)).filter(Boolean);
  if (!previewUrls.length) return '<span style="color: var(--t3);">暂无可展示图片</span>';
  return `<div style="display:flex; flex-wrap:wrap; gap:8px;">${previewUrls.map(url => `
      <img src="${escapeHtml(url)}" data-preview-url="${escapeHtml(url)}" style="max-width: 100%; width: 140px; height: 140px; object-fit: cover; border-radius: 8px; cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,0.1);" onclick="safeOpenUrl(this.dataset.previewUrl)">
  `).join('')}</div>`;
}

async function persistGeneratedDrawUrls(finalUrls, modelId, sizeParamVal, key) {
  const displayUrls = [];
  const syncedUrls = [];
  const token = localStorage.getItem('auth_token') || '';

  for (let i = 0; i < finalUrls.length; i++) {
    const originalUrl = finalUrls[i];
    let displayUrl = originalUrl;
    try {
      const filename = `${modelId}_${Date.now()}_${i + 1}.png`;
      const isBase64 = originalUrl.startsWith('data:');
      const saveBody = { filename, folder: 'ImgCopy' };
      if (isBase64) {
        saveBody.base64 = originalUrl;
      } else {
        saveBody.imageUrl = originalUrl;
        saveBody.fetchHeaders = { 'Authorization': `Bearer ${key}` };
      }

      const saveRes = await fetch('/api/save-ai-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(saveBody)
      });
      const saveData = await saveRes.json();
      if (saveData.success && saveData.path) {
        displayUrl = saveData.path;
        syncedUrls.push(saveData.path);
      } else {
        console.warn('后端返回保存失败:', saveData);
      }
    } catch (e) {
      console.warn('保存到本地失败，继续使用原始链接', e);
    }
    displayUrls.push(displayUrl);
  }

  if (syncedUrls.length > 0) {
    try {
      const saveScope = getCreateGalleryItemScope();
      const syncRes = await fetch('/api/imgcopy/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ urls: syncedUrls, ai_model: modelId, ai_size: sizeParamVal, scope: saveScope })
      });
      if (syncRes.ok) {
        const syncData = await syncRes.json();
        clearImgCopyPageCache();
        items = mergeItemsUnique(syncData.items, items);
        renderImages();
        showToast(saveScope === 'public' ? '生成结果已保存到公共图库' : '生成结果已保存到我的图库', 'success');
      }
    } catch (e) {
      console.warn('同步图片到当前页面失败', e);
    }
  }

  return {
    storedUrls: syncedUrls,
    previewUrls: displayUrls.map(url => appendTokenIfNeeded(url))
  };
}

// 前台（非静默）生图任务的可取消句柄：弹窗关闭时中止，静默任务不受影响继续后台运行
const activeDrawAbortControllers = new Set();
const activeDrawPollTimers = new Set();
const REF_IMAGE_SUPPORTED_MODELS = new Set(['gpt-image-2']);

function cancelActiveForegroundDraws() {
  activeDrawAbortControllers.forEach(c => { try { c.abort(); } catch (e) {} });
  activeDrawAbortControllers.clear();
  activeDrawPollTimers.forEach(t => clearInterval(t));
  activeDrawPollTimers.clear();
}

function runAiDraw() {
  const modelId = document.getElementById('drawModel').value;
  const numImages = parseInt(document.getElementById('drawNumImages').value, 10) || 1;
  const isSilent = document.getElementById('drawSilentMode').checked;
  const useRefImage = !!document.getElementById('drawUseRefImage')?.checked;
  const promptInputs = Array.from(document.querySelectorAll('.draw-prompt-input')).map(input => input.value.trim()).filter(v => v);
  
  if (promptInputs.length === 0) {
    showToast("请输入至少一个口令", 'warning');
    return;
  }
  
  const m = DRAW_MODELS[modelId];
  const dynamicParams = {};
  let sizeParamVal = '-';
  if (m && m.params) {
    m.params.forEach(p => {
      const el = document.getElementById('dp_' + p.id);
      if (el) {
          dynamicParams[p.id] = el.value;
          if (p.id === 'size' || p.id === 'aspectRatio' || p.id === 'aspect_ratio') {
              sizeParamVal = el.value;
          }
      }
    });
  }

  // 负面提示词仅对支持 negative_prompt 的模型生效，其他模型自动忽略。
  const negEl = document.getElementById('drawNegativePrompt');
  const negText = negEl ? negEl.value.trim() : '';
  if (negText) dynamicParams.negativePrompt = negText;

  // Update history and create inline result containers
  const rightContainer = document.getElementById('drawPromptsContainer');
  const selectedModelLabel = document.getElementById('drawModel').options[document.getElementById('drawModel').selectedIndex].text.split(' - ')[0].trim();
  const targetImgUrl = document.getElementById('aiTargetImage').dataset.url || '';
  const targetImgKey = document.getElementById('aiTargetImage').dataset.sourceKey || targetImgUrl;
  const promptItems = promptInputs.map((_, index) => rightContainer.children[index] || null);
  const drawRunHistoryIds = [];
  
  // 如果当前没有历史记录 ID，则为直接输入口令的任务生成新的记录。
  promptInputs.forEach((prompt, index) => {
      let hId = currentModalHistoryIds[index];
      drawRunHistoryIds[index] = hId;
      
      if (!hId) {
          hId = generateId();
          drawRunHistoryIds[index] = hId;
          
          const historyRecord = {
              id: hId,
              time: Date.now(),
              sourceImage: targetImgUrl,
              sourceImageKey: targetImgKey,
              analyzeModel: "-",
              analyzePrompt: "-",
              analyzeResult: "-",
              drawModel: selectedModelLabel,
              drawSize: sizeParamVal,
              drawPrompt: prompt,
              drawResult: "生成中..."
          };
          saveToHistory(historyRecord);
      } else {
          updateHistory(hId, {
              drawModel: selectedModelLabel,
              drawSize: sizeParamVal,
              drawPrompt: prompt,
              drawResult: "生成中..."
          });
      }
      
      const promptItem = promptItems[index];
      if (promptItem) {
          syncPromptPushButtonState(promptItem, hId);
      }
      const resDiv = ensureInlineResultContainer(promptItem);
      if (resDiv) {
          if (isSilent) {
              resDiv.style.color = 'var(--t3)';
              resDiv.style.fontWeight = 'normal';
              resDiv.innerHTML = `<span>后台生成中，结果会自动同步到主列表和记录</span>`;
          } else {
              resDiv.style.color = 'var(--or)';
              resDiv.style.fontWeight = 'bold';
              resDiv.innerHTML = `<span>正在请求后端生成，请稍候...</span>`;
          }
      }
  });
  currentModalHistoryIds = drawRunHistoryIds.slice();
  
  // Disable button
  const btn = document.getElementById('drawGenBtn');
  btn.disabled = true;
  btn.textContent = isSilent ? '提交中...' : '生成中...';

  // --- Inline Generation Logic ---
  const mDef = DRAW_MODELS[modelId];
  let provider = 'aiDrawing';
  if (modelId === 'gpt-image-2' || modelId === 'grok-4.2-image' || modelId === 'mj_imagine') {
      provider = 'gpt2';
  } else if (modelId.startsWith('kling') || modelId.startsWith('vidu')) {
      provider = 'aiDrawing';
  } else if (modelId.startsWith('qwen') || modelId.startsWith('wan')) {
      provider = 'aiDrawing'; // Assuming ali models are also under aiDrawing proxy
  }
  
  // Try to load from the structure saved by admin.html first
  let key = globalAiConfig[provider]?.key;
  let baseUrl = globalAiConfig[provider]?.url;
  
  // Fallback to structure saved by users.html (which is flat: ai6800Key, ai6800BaseUrl, etc)
  if (!key) {
      if (provider === 'gpt2' || provider === 'aiDrawing') {
          key = globalAiConfig.ai6800Key || '';
          baseUrl = globalAiConfig.ai6800BaseUrl || 'http://localhost:9800';
      }
  }
  
  baseUrl = (baseUrl || 'http://localhost:9800').replace(/\/+$/, '');
  const endpoint = `${baseUrl}/v1/media/generate`;
  
  if (!key) {
      showToast(`未配置全局绘图 (${provider}) API Key`, "error");
      btn.disabled = false;
      btn.textContent = '发送请求';
      return;
  }
  
  (async () => {
      // 以原图为参考时，读取当前目标图的 base64 数据。
      let refB64 = null;
      if (useRefImage) {
          if (!REF_IMAGE_SUPPORTED_MODELS.has(modelId)) {
              showToast('当前模型暂不支持参考图，将按文生图生成', 'warning');
          } else {
              try {
                  refB64 = await getBase64FromImage(document.getElementById('aiTargetImage'));
              } catch (e) {
                  console.warn('读取参考图失败', e);
                  showToast('读取参考图失败，将按文生图生成', 'warning');
              }
          }
      }

      const promises = promptInputs.map(async (prompt, index) => {
          const historyId = drawRunHistoryIds[index];
          const promptItem = promptItems[index];
          const body = mDef.buildBody ? mDef.buildBody(prompt, dynamicParams, refB64) : {};
          if (!mDef.buildBody) {
             // Fallback minimal build
             body.model = modelId;
             body.prompt = prompt;
             body.n = numImages;
             Object.assign(body, dynamicParams);
          }

          // Inject n dynamically if not already injected
          if (body.n !== undefined) body.n = parseInt(numImages, 10);
          else if (body.parameters && body.parameters.n !== undefined) body.parameters.n = parseInt(numImages, 10);

          const controller = new AbortController();
          if (!isSilent) activeDrawAbortControllers.add(controller);
          try {
              const res = await fetch(endpoint, {
                  method: 'POST',
                  headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
                  body: JSON.stringify(body),
                  signal: controller.signal
              });
              const data = await res.json();
              if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(data)}`);
              
              const parsed = mDef.parseCreate ? mDef.parseCreate(data) : {};
              if (!parsed.url && !parsed.base64 && !parsed.taskId) {
                  const tid = data.task_id || data.data?.task_id || data.result || data.output?.task_id;
                  if (tid) parsed.taskId = tid;
              }
              
              let finalUrls = [];
              if (parsed.url) {
                  finalUrls = [parsed.url];
              } else if (parsed.base64) {
                  finalUrls = [`data:${parsed.mime || 'image/png'};base64,${parsed.base64}`];
              } else if (parsed.taskId) {
                  // Poll Task
                  finalUrls = await pollDrawTask(parsed.taskId, key, baseUrl, !isSilent);
              } else {
                  throw new Error(`未返回图片结果或任务 ID`);
              }
              
              if (finalUrls && finalUrls.length > 0) {
                  const persisted = await persistGeneratedDrawUrls(finalUrls, modelId, sizeParamVal, key);
                  const historyDrawUrls = persisted.storedUrls.length > 0 ? persisted.storedUrls : finalUrls;
                  
                  // Update History
                  if (historyId) {
                      updateHistory(historyId, { drawResult: historyDrawUrls.length === 1 ? historyDrawUrls[0] : historyDrawUrls });
                  }
                  
                  // Update Inline UI
                  if (promptItem) {
                      syncPromptPushButtonState(promptItem, historyId);
                      const resDiv = ensureInlineResultContainer(promptItem);
                      if (resDiv) {
                          if (isSilent) {
                              resDiv.style.color = 'var(--t3)';
                              resDiv.style.fontWeight = 'normal';
                              resDiv.innerHTML = `<span>后台已完成，共 ${historyDrawUrls.length} 张，已同步到主列表和记录</span>`;
                          } else {
                              resDiv.style.color = 'var(--t1)';
                              resDiv.style.fontWeight = 'normal';
                              resDiv.innerHTML = buildInlineDrawImagesHtml(persisted.previewUrls);
                          }
                      }
                  }
                  return historyDrawUrls;
              }
              return null;
          } catch (err) {
              // 用户主动关闭弹窗触发的中止，静默忽略，不标记为失败。
              if (err && err.name === 'AbortError') return null;
              // Handle Error
              if (historyId) {
                  updateHistory(historyId, { drawResult: '生成失败' });
              }
              if (promptItem) {
                  syncPromptPushButtonState(promptItem, historyId);
                  const resDiv = ensureInlineResultContainer(promptItem);
                  if (resDiv) {
                      resDiv.style.color = 'var(--red)';
                      resDiv.style.fontWeight = 'normal';
                      resDiv.innerHTML = `<span>${isSilent ? '后台' : ''}生成失败: ${escapeHtml(err.message)}</span>`;
                  }
              }
              return null;
          } finally {
              if (!isSilent) activeDrawAbortControllers.delete(controller);
          }
      });

      if (isSilent) {
          btn.disabled = false;
          btn.textContent = '发送请求';
          showToast(`已提交 ${promptInputs.length} 条后台生图任务，可继续操作`, 'success');
      }
      
      await Promise.allSettled(promises);
      
      if (!isSilent) {
          btn.disabled = false;
          btn.textContent = '发送请求';
          showToast('绘图任务已全部完成', 'success');
      } else {
          showToast('后台绘图任务已完成', 'success');
      }
      
  })();
}

function pollDrawTask(taskId, key, baseUrl, track = false) {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const finish = (fn, arg) => {
      clearInterval(t);
      if (track) activeDrawPollTimers.delete(t);
      fn(arg);
    };
    const t = setInterval(async () => {
      attempts++;
      if (attempts > 120) { return finish(reject, new Error('轮询超时')); }
      try {
        const res = await fetch(`${baseUrl}/v1/media/status?task_id=${taskId}`, {
          headers: { 'Authorization': `Bearer ${key}` }
        });
        const data = await res.json();

        if (data.is_final === true || data.status === 'success' || data.status === 'succeeded' || data.state === 'success' || data.state === 'succeeded') {
          let urls = [];
          if (data.result_url) urls = [data.result_url];
          else if (data.data && data.data[0] && data.data[0].url) urls = data.data.map(i => i.url);
          else if (data.url) urls = [data.url];
          else if (data.images && data.images[0] && data.images[0].url) urls = data.images.map(img => img.url);

          if (urls.length > 0) finish(resolve, urls);
          else finish(reject, new Error(data.error || data.status || '生成失败'));
        } else if (data.state === 'failed' || data.status === 'failed') {
          finish(reject, new Error(data.error || '任务失败'));
        }
      } catch(e) {
         // ignore fetch errors during polling
      }
    }, 3000);
    if (track) activeDrawPollTimers.add(t);
  });
}

// Check if we need to initialize one empty prompt
if (document.getElementById('drawPromptsContainer').children.length === 0) {
    addDrawPrompt();
}

function logout() {

    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    localStorage.removeItem('auth_role');
    localStorage.removeItem('auth_permissions');
    window.location.href = 'login.html';
}
