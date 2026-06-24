function showToast(msg, type='success') {
  let toast = document.getElementById('globalToast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'globalToast';
    document.body.appendChild(toast);
  }
  toast.className = `toast ${type}`;
  toast.innerHTML = type === 'success' ? `✅ ${msg}` : `❌ ${msg}`;
  void toast.offsetWidth;
  toast.classList.add('show');
  if (toast.hideTimeout) clearTimeout(toast.hideTimeout);
  toast.hideTimeout = setTimeout(() => { toast.classList.remove('show'); }, 2500);
}

function logout() {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    localStorage.removeItem('auth_role');
    localStorage.removeItem('auth_permissions');
    window.location.href = '../login.html';
}

const DEFAULT_CARD_TYPES={character:{label:'人物',icon:'👤',color:'#E8B4B8',border:'#D4868C',category:'默认分类'},scene:{label:'场景',icon:'🏞️',color:'#B4C8E8',border:'#7FA3D4',category:'默认分类'},plot:{label:'情节',icon:'⚡',color:'#E8D4B4',border:'#D4B47F',category:'默认分类'},dialogue:{label:'对话',icon:'💬',color:'#B8E8B4',border:'#7FD47A',category:'默认分类'},setting:{label:'设定',icon:'🌍',color:'#D4B4E8',border:'#B07FD4',category:'默认分类'}};
const DEFAULT_RELATIONS=[{value:'related',label:'关联',color:'#bbbbbb'},{value:'lover',label:'恋人',color:'#FF6B9D'},{value:'enemy',label:'敌对',color:'#FF4757'},{value:'mentor',label:'师徒',color:'#45AAF2'},{value:'family',label:'亲属',color:'#FF8A5C'},{value:'friend',label:'友人',color:'#2ED573'},{value:'belongs',label:'归属',color:'#A55EEA'}];
let CARD_TYPES={};
let RELATIONS=[];
const DEFAULT_AI_STYLES=[{value:'expand',label:'展开细节',prompt:'请展开并丰富以下内容的细节描写'},{value:'tense',label:'更紧张',prompt:'请将以下内容改写得更加紧张刺激'},{value:'humor',label:'更幽默',prompt:'请将以下内容改写得更加幽默风趣'},{value:'poetic',label:'更诗意',prompt:'请将以下内容改写得更加优美有诗意'},{value:'concise',label:'精简',prompt:'请精简以下内容，保留核心信息'},{value:'firstperson',label:'第一人称',prompt:'请将以下内容改写为第一人称视角'}];
let AI_STYLES=[];

let boards=[];
let currentBoardId=null;

let cards=[],connections=[],selected=[];
let scale=1,offsetX=0,offsetY=0;
let connectMode=false,connectFrom=null;
let dragging=null,dragStartX=0,dragStartY=0;
let panning=false,panStartX=0,panStartY=0,panOX=0,panOY=0;
let editingCardId=null,aiStyleValue='expand',currentTab='novel';
let rightClickSourceCard=null;
let editingChildInfo=null;

const $=s=>document.querySelector(s);const $$=s=>document.querySelectorAll(s);
const uid=()=>Math.random().toString(36).slice(2,10);
const escHtml=s=>{const d=document.createElement('div');d.textContent=s||'';return d.innerHTML;};
// Minimal, XSS-safe Markdown → HTML (escape first, then apply a small subset).
function renderMD(src){
  if(!src) return '';
  let s=escHtml(src);
  s=s.replace(/`([^`\n]+)`/g,'<code>$1</code>');
  s=s.replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>');
  s=s.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g,'$1<em>$2</em>');
  const lines=s.split('\n'); let html='', inList=false;
  for(const line of lines){
    const h=line.match(/^(#{1,3})\s+(.*)$/);
    const li=line.match(/^\s*-\s+(.*)$/);
    if(li){ if(!inList){html+='<ul class="md-ul">';inList=true;} html+=`<li>${li[1]}</li>`; continue; }
    if(inList){ html+='</ul>'; inList=false; }
    if(h){ html+=`<div class="md-h md-h${h[1].length}">${h[2]}</div>`; continue; }
    html += line.trim() ? `<div>${line}</div>` : '<div class="md-sp"></div>';
  }
  if(inList) html+='</ul>';
  return html;
}

async function loadConfig() {
  let c={
    deepseek:{key:'',url:'https://api.deepseek.com',model:'deepseek-chat'},
    minimax:{key:'',group:'2036015227660673311',model:'MiniMax-M2.7',region:'https://api.minimaxi.com/v1/text/chatcompletion_v2'},
    selectedModel:'deepseek',
    cardTypes:JSON.parse(JSON.stringify(DEFAULT_CARD_TYPES)),
    cardCategories:['默认分类'],
    relations:JSON.parse(JSON.stringify(DEFAULT_RELATIONS)),
    aiStyles:JSON.parse(JSON.stringify(DEFAULT_AI_STYLES)),
    accountFlows: []
  };
  try {
    const res = await fetch('/api/settings/nw_cfg3', {
      headers: { 'Authorization': 'Bearer ' + localStorage.getItem('auth_token') }
    });
    if (res.ok) {
      const p = await res.json();
      if (p) {
        if(p.deepseek) c.deepseek = {...c.deepseek, ...p.deepseek};
        if(p.minimax) c.minimax = {...c.minimax, ...p.minimax};
        if(p.selectedModel) c.selectedModel = p.selectedModel;
        if(p.cardTypes && Object.keys(p.cardTypes).length > 0) c.cardTypes = p.cardTypes;
        if(p.cardCategories && p.cardCategories.length > 0) c.cardCategories = p.cardCategories;
        if(p.relations && p.relations.length > 0) c.relations = p.relations;
        if(p.aiStyles && p.aiStyles.length > 0) c.aiStyles = p.aiStyles;
        if(p.accountFlows) c.accountFlows = p.accountFlows;
      }
    }
  } catch(e) {
    console.error('Failed to load config from server:', e);
  }
  
  try {
    const aiRes = await fetch('/api/settings/ai_config', {
      headers: { 'Authorization': 'Bearer ' + localStorage.getItem('auth_token') }
    });
    if (aiRes.ok) c.ai_config = await aiRes.json() || {};
  } catch(e) {
    c.ai_config = {};
  }
  
  return c;
}

async function saveConfig(c) {
  try {
    await fetch('/api/settings/nw_cfg3', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + localStorage.getItem('auth_token')
      },
      body: JSON.stringify(c)
    });
  } catch(e) {
    console.error('Failed to save config to server:', e);
  }
}

let config = {
  deepseek:{key:'',url:'https://api.deepseek.com',model:'deepseek-chat'},
  minimax:{key:'',group:'2036015227660673311',model:'MiniMax-M2.7',region:'https://api.minimaxi.com/v1/text/chatcompletion_v2'},
  selectedModel:'deepseek',
  cardTypes:JSON.parse(JSON.stringify(DEFAULT_CARD_TYPES)),
  cardCategories:['默认分类'],
  relations:JSON.parse(JSON.stringify(DEFAULT_RELATIONS)),
  aiStyles:JSON.parse(JSON.stringify(DEFAULT_AI_STYLES)),
  accountFlows: []
};

// Will update these after config is loaded
CARD_TYPES=config.cardTypes;
RELATIONS=config.relations;
AI_STYLES=config.aiStyles;

function centerBoard() {
  if (cards.length === 0) { offsetX = 0; offsetY = 0; scale = 1; return; }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let validCards = 0;
  cards.forEach(c => {
    if (typeof c.x === 'number' && typeof c.y === 'number' && !isNaN(c.x) && !isNaN(c.y)) {
      validCards++;
      if (c.x < minX) minX = c.x; if (c.y < minY) minY = c.y; if (c.x > maxX) maxX = c.x; if (c.y > maxY) maxY = c.y;
    }
  });
  if (validCards === 0) { offsetX = 0; offsetY = 0; scale = 1; return; }
  maxX += 300; maxY += 200;
  const boardArea = document.getElementById('boardArea');
  const rect = boardArea ? boardArea.getBoundingClientRect() : null;
  const boardWidth = (rect && rect.width > 0) ? rect.width : window.innerWidth - 200;
  const boardHeight = (rect && rect.height > 0) ? rect.height : window.innerHeight - 100;
  const contentWidth = Math.max(maxX - minX, 100);
  const contentHeight = Math.max(maxY - minY, 100);
  const scaleX = boardWidth / (contentWidth + 100);
  const scaleY = boardHeight / (contentHeight + 100);
  scale = Math.min(1, Math.max(0.3, Math.min(scaleX, scaleY)));
  const scaledWidth = contentWidth * scale;
  const scaledHeight = contentHeight * scale;
  offsetX = (boardWidth - scaledWidth) / 2 - (minX * scale);
  offsetY = (boardHeight - scaledHeight) / 2 - (minY * scale);
}

function switchBoard(id) {
  const currentBoard = boards.find(b => b.id === currentBoardId);
  if (currentBoard) { currentBoard.cards = cards; currentBoard.connections = connections; }
  currentBoardId = id;
  const newBoard = boards.find(b => b.id === id);
  cards = newBoard.cards || [];
  connections = newBoard.connections || [];
  selected = [];
  centerBoard();
  renderBoards();
  render();
  requestSave();
}

function deleteBoard(id) {
  const idsToDelete = new Set([id]);
  let added = true;
  while (added) {
    added = false;
    boards.forEach(b => { if (b.parentId && idsToDelete.has(b.parentId) && !idsToDelete.has(b.id)) { idsToDelete.add(b.id); added = true; } });
  }
  if (boards.length === idsToDelete.size) { showToast('无法删除！必须保留至少一个白板。', 'error'); return; }
  if (confirm('确定要删除这个白板及其所有子白板吗？')) {
    boards = boards.filter(b => !idsToDelete.has(b.id));
    if (idsToDelete.has(currentBoardId)) {
      currentBoardId = boards[0].id;
      const newBoard = boards.find(b => b.id === currentBoardId);
      cards = newBoard.cards || [];
      connections = newBoard.connections || [];
      selected = [];
      offsetX = 0; offsetY = 0; scale = 1;
    }
    renderBoards(); render(); requestSave();
  }
}

function render(){
  try {
    requestSave();
    if(currentTab!=='novel')return;
    const inner=$('#boardInner'); if(!inner) return;
    if (isNaN(offsetX) || !isFinite(offsetX)) offsetX = 0;
    if (isNaN(offsetY) || !isFinite(offsetY)) offsetY = 0;
    if (isNaN(scale) || !isFinite(scale) || scale <= 0) scale = 1;
    inner.style.transform=`translate(${offsetX}px,${offsetY}px) scale(${scale})`;
    const board=$('#board');
    if(board) {
      board.style.backgroundImage='radial-gradient(circle,var(--dot) 1px,transparent 1px)';
      board.style.backgroundSize=`${24*scale}px ${24*scale}px`;
      board.style.backgroundPosition=`${offsetX}px ${offsetY}px`;
    }
    const zoomLabel = $('#zoomLabel'); if(zoomLabel) zoomLabel.textContent=Math.round(scale*100)+'%';
    updateWordStat();
    const emptyState = $('#emptyState'); if(emptyState) emptyState.style.display=cards.length===0?'':'none';
    inner.querySelectorAll('.card').forEach(el=>el.remove());
    cards.forEach(card=>{
      if(hiddenTypes.has(card.type))return;
      const t=CARD_TYPES[card.type]||{label:'未知',icon:'❓',color:'#cccccc',border:'#999999'};
      const el=document.createElement('div');
      el.className='card'+(selected.includes(card.id)?' selected':'');
      el.dataset.id=card.id;el.style.left=card.x+'px';el.style.top=card.y+'px';
      el.style.borderWidth=(Math.min(20,Math.max(1,parseInt(t.borderWidth)||1)))+'px';
      if(!selected.includes(card.id))el.style.borderColor=t.border;
      let chHTML='';
      if(card.children&&card.children.length>0){
        if(card.expanded){
          chHTML=`<div class="card-children" style="border-top:1px solid ${t.border}33">${card.children.map((ch,ci)=>`<div class="card-child" data-card-id="${card.id}" data-child-idx="${ci}" style="border-left:3px solid ${t.border}"><div class="child-actions"><button class="child-action-btn child-copy-btn" data-card-id="${card.id}" data-child-idx="${ci}" title="复制">📋</button><button class="child-action-btn child-edit-btn" data-card-id="${card.id}" data-child-idx="${ci}" title="编辑">✎</button><button class="child-action-btn child-del-btn" data-card-id="${card.id}" data-child-idx="${ci}" title="删除">✕</button></div><div class="child-style">${escHtml(ch.style||'AI 生成')}</div><div class="child-content md">${renderMD(ch.content)}</div></div>`).join('')}</div>`;
        }
      }
      let trHTML='';
      if(card.traits&&Array.isArray(card.traits)&&card.traits.length){trHTML=`<div class="traits">${card.traits.map(tr=>`<span class="trait-tag" style="background:${t.color}33;color:${t.color}">${escHtml(tr)}</span>`).join('')}</div>`;}
      const hasChildren=card.children&&card.children.length>0;
      const expandBtn=hasChildren?`<button class="toggle-expand" data-id="${card.id}" title="${card.expanded?'收起':'展开'}">${card.expanded?'▾':'▸ '+card.children.length}</button>`:'';
      el.innerHTML=`<div class="card-header" style="background:linear-gradient(135deg,${t.color}22,${t.border}18);border-bottom:1px solid ${t.border}44"><span class="icon">${t.icon}</span><span class="type-label" style="color:${t.color}">${t.label}</span><span class="spacer"></span>${expandBtn}<button class="copy-card-btn" data-id="${card.id}" title="复制">📋</button><button class="edit-btn" data-id="${card.id}">✎</button><button class="del-btn" data-id="${card.id}">✕</button></div><div class="card-body"><div class="name">${escHtml(card.name)}</div>${card.description?`<div class="desc md">${renderMD(card.description)}</div>`:''}${trHTML}</div>${chHTML}`;
      inner.appendChild(el);
    });
    renderConnections();
    const btnAI=$('#btnAI');
    if(btnAI) {
      if(selected.length>0){btnAI.classList.remove('disabled');btnAI.textContent=`✨ AI 改写 (${selected.length})`;}
      else{btnAI.classList.add('disabled');btnAI.textContent='✨ AI 改写';}
    }
    const relSelect = $('#relSelect'); if(relSelect) relSelect.style.display=connectMode?'':'none';
    const btnConnect = $('#btnConnect'); if(btnConnect) btnConnect.classList.toggle('active',connectMode);
    const btnBoxSelect = $('#btnBoxSelect'); if(btnBoxSelect) btnBoxSelect.classList.toggle('active',boxSelectMode);
    const connectHint = $('#connectHint');
    if(connectHint) {
      if(connectMode){connectHint.style.display='';connectHint.textContent=connectFrom?'🔗 点击目标卡片完成连线':'🔗 点击第一张卡片开始连线';}
      else{connectHint.style.display='none';}
    }
  } catch(e) { console.error('Error in render:', e); }
}

function renderConnections(){
  const svg=$('#connSvg');svg.querySelectorAll('.conn-g').forEach(el=>el.remove());
  connections.forEach(conn=>{
    const from=cards.find(c=>c.id===conn.from),to=cards.find(c=>c.id===conn.to);
    if(!from||!to)return;
    if(hiddenTypes.has(from.type)||hiddenTypes.has(to.type))return;
    const x1=from.x+140,y1=from.y+40,x2=to.x+140,y2=to.y+40;
    const mx=(x1+x2)/2,my=(y1+y2)/2;
    const rel=RELATIONS.find(r=>r.value===conn.relation)||RELATIONS[0];
    const g=document.createElementNS('http://www.w3.org/2000/svg','g');g.classList.add('conn-g');
    const path=document.createElementNS('http://www.w3.org/2000/svg','path');
    path.setAttribute('d',`M${x1},${y1} Q${mx},${y1} ${mx},${my} T${x2},${y2}`);
    path.setAttribute('fill','none');path.setAttribute('stroke',rel.color);
    path.setAttribute('stroke-width','3');path.setAttribute('stroke-linecap','round');
    path.setAttribute('filter','url(#glow)');
    if(conn.relation==='enemy')path.setAttribute('stroke-dasharray','8,5');
    path.setAttribute('marker-end','url(#arrow)');path.classList.add('conn-path');
    path.style.pointerEvents='stroke';
    const showMenu = (e)=>{ e.stopPropagation(); showConnEditMenu(e.clientX, e.clientY, conn.id); };
    path.addEventListener('click', showMenu);
    g.appendChild(path);
    const lw=rel.label.length*14+16;
    const bg=document.createElementNS('http://www.w3.org/2000/svg','rect');
    bg.setAttribute('x',mx-lw/2);bg.setAttribute('y',my-22);bg.setAttribute('width',lw);bg.setAttribute('height',22);
    bg.setAttribute('rx',11);bg.style.fill='var(--card)';bg.setAttribute('fill-opacity','0.92');bg.setAttribute('stroke',rel.color);bg.setAttribute('stroke-width','1');
    bg.style.pointerEvents='all';bg.style.cursor='pointer';
    bg.addEventListener('click', showMenu);
    g.appendChild(bg);
    const text=document.createElementNS('http://www.w3.org/2000/svg','text');
    text.setAttribute('x',mx);text.setAttribute('y',my-8);text.setAttribute('text-anchor','middle');
    text.setAttribute('fill',rel.color);text.setAttribute('font-size','12');text.setAttribute('font-weight','600');
    text.setAttribute('font-family',"-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Noto Sans SC', sans-serif");text.textContent=rel.label;
    text.style.pointerEvents='all';text.style.cursor='pointer';
    text.addEventListener('click', showMenu);
    g.appendChild(text);svg.appendChild(g);
  });
}

/* ---------- Lightweight viewport / drag updates (avoid full DOM rebuild) ---------- */
function applyViewport(){
  const inner=$('#boardInner'); if(!inner) return;
  if (isNaN(offsetX) || !isFinite(offsetX)) offsetX = 0;
  if (isNaN(offsetY) || !isFinite(offsetY)) offsetY = 0;
  if (isNaN(scale) || !isFinite(scale) || scale <= 0) scale = 1;
  inner.style.transform=`translate(${offsetX}px,${offsetY}px) scale(${scale})`;
  const board=$('#board');
  if(board){
    board.style.backgroundImage='radial-gradient(circle,var(--dot) 1px,transparent 1px)';
    board.style.backgroundSize=`${24*scale}px ${24*scale}px`;
    board.style.backgroundPosition=`${offsetX}px ${offsetY}px`;
  }
  const zoomLabel=$('#zoomLabel'); if(zoomLabel) zoomLabel.textContent=Math.round(scale*100)+'%';
}
let _viewportRaf=0;
function scheduleViewport(){
  if(_viewportRaf) return;
  _viewportRaf=requestAnimationFrame(()=>{ _viewportRaf=0; applyViewport(); });
}
// Update only the dragged cards' positions + their connections, no card DOM rebuild.
function applyDragPositions(){
  const inner=$('#boardInner'); if(!inner) return;
  selected.forEach(sid=>{
    const c=cards.find(x=>x.id===sid); if(!c) return;
    const el=inner.querySelector(`.card[data-id="${CSS.escape(sid)}"]`);
    if(el){ el.style.left=c.x+'px'; el.style.top=c.y+'px'; }
  });
  renderConnections();
}
let _dragRaf=0;
function scheduleDrag(){
  if(_dragRaf) return;
  _dragRaf=requestAnimationFrame(()=>{ _dragRaf=0; applyDragPositions(); });
}

const board=$('#board');
board.addEventListener('mousedown',e=>{
  if(e.target.closest('.child-copy-btn')){
    const btn=e.target.closest('.child-copy-btn');
    const card=cards.find(c=>c.id===btn.dataset.cardId);
    if(card&&card.children){
      const content = card.children[parseInt(btn.dataset.childIdx)].content;
      navigator.clipboard.writeText(content);
      const oldTitle = btn.title; btn.title = "已复制"; btn.innerHTML = "✓";
      setTimeout(() => { btn.title = oldTitle; btn.innerHTML = "📋"; }, 1500);
    }
    return;
  }
  if(e.target.closest('.child-edit-btn')){
    const btn=e.target.closest('.child-edit-btn');
    openChildEdit(btn.dataset.cardId,parseInt(btn.dataset.childIdx));return;
  }
  if(e.target.closest('.child-del-btn')){
    const btn=e.target.closest('.child-del-btn');
    const card=cards.find(c=>c.id===btn.dataset.cardId);
    if(card&&card.children){card.children.splice(parseInt(btn.dataset.childIdx),1);render();}return;
  }
  if(e.target.closest('.copy-card-btn')){
    const id=e.target.closest('.copy-card-btn').dataset.id;
    const card=cards.find(c=>c.id===id);
    if(card){
      const newCard = JSON.parse(JSON.stringify(card)); newCard.id = uid(); newCard.x += 40; newCard.y += 40;
      cards.push(newCard); render(); showToast('卡片复制成功', 'success');
    }
    return;
  }
  const cardEl=e.target.closest('.card');
  if(e.target.closest('.del-btn')){
    const id=e.target.closest('.del-btn').dataset.id;
    cards=cards.filter(c=>c.id!==id); connections=connections.filter(cn=>cn.from!==id&&cn.to!==id); selected=selected.filter(s=>s!==id);
    render(); showToast('删除卡片成功！', 'success'); return;
  }
  if(e.target.closest('.edit-btn')){openEdit(e.target.closest('.edit-btn').dataset.id);return;}
  if(e.target.closest('.toggle-expand')){const id=e.target.closest('.toggle-expand').dataset.id;const card=cards.find(c=>c.id===id);if(card)card.expanded=!card.expanded;render();return;}
  if(cardEl){
    const id=cardEl.dataset.id;
    if(connectMode){if(!connectFrom){connectFrom=id;}else if(connectFrom!==id){connections.push({id:uid(),from:connectFrom,to:id,relation:$('#relSelect').value});connectFrom=null;connectMode=false;}render();return;}
    if(e.ctrlKey||e.metaKey){ if(selected.includes(id)) selected=selected.filter(s=>s!==id); else selected.push(id); } else { if(!selected.includes(id)) selected.push(id); }
    dragging=id; initialCardPositions={};
    selected.forEach(sid=>{ const c=cards.find(x=>x.id===sid); if(c) initialCardPositions[sid]={x:c.x, y:c.y}; });
    dragStartX=e.clientX/scale; dragStartY=e.clientY/scale; document.body.style.userSelect='none';
    if($('#aiPanel').style.display!=='none') updateAIPanel();
    render();return;
  }
  if(boxSelectMode) {
    boxSelecting = true; boxStartX = e.clientX; boxStartY = e.clientY;
    const sbox = $('#selectionBox'); sbox.style.display = 'block'; sbox.style.left = boxStartX + 'px'; sbox.style.top = boxStartY + 'px'; sbox.style.width = '0px'; sbox.style.height = '0px';
    if(!e.ctrlKey&&!e.metaKey){selected=[];} if($('#aiPanel').style.display!=='none') updateAIPanel(); render(); return;
  }
  panning=true;panStartX=e.clientX;panStartY=e.clientY;panOX=offsetX;panOY=offsetY;board.classList.add('panning');
  if(!e.ctrlKey&&!e.metaKey){selected=[];if($('#aiPanel').style.display!=='none') updateAIPanel();render();}
});

document.addEventListener('mousemove',e=>{
  if(dragging){
    const dx = e.clientX/scale - dragStartX; const dy = e.clientY/scale - dragStartY;
    selected.forEach(sid=>{ const c=cards.find(x=>x.id===sid); const initPos=initialCardPositions[sid]; if(c && initPos){ c.x = initPos.x + dx; c.y = initPos.y + dy; } });
    scheduleDrag();
  }
  if(panning){offsetX=panOX+(e.clientX-panStartX);offsetY=panOY+(e.clientY-panStartY);scheduleViewport();}
  if(boxSelecting){
    const x = Math.min(e.clientX, boxStartX); const y = Math.min(e.clientY, boxStartY); const w = Math.abs(e.clientX - boxStartX); const h = Math.abs(e.clientY - boxStartY);
    const sbox = $('#selectionBox'); sbox.style.left = x + 'px'; sbox.style.top = y + 'px'; sbox.style.width = w + 'px'; sbox.style.height = h + 'px';
  }
});

// Close any open floating panels (AI workbench / timeline / export).
function closeSidePanels(){
  let closed=false;
  ['aiPanel','timelinePanel','exportPanel'].forEach(id=>{ const el=$('#'+id); if(el && el.style.display!=='none'){ el.style.display='none'; closed=true; } });
  return closed;
}
document.addEventListener('mouseup',e=>{
  if(boxSelecting) {
    const x = Math.min(e.clientX, boxStartX); const y = Math.min(e.clientY, boxStartY); const w = Math.abs(e.clientX - boxStartX); const h = Math.abs(e.clientY - boxStartY);
    $('#selectionBox').style.display = 'none';
    $('#boardInner').querySelectorAll('.card').forEach(cardEl=>{
      const rect = cardEl.getBoundingClientRect(); const cardX = rect.left; const cardY = rect.top; const cardW = rect.width; const cardH = rect.height;
      if(cardX < x+w && cardX+cardW > x && cardY < y+h && cardY+cardH > y) { const cid = cardEl.dataset.id; if(!selected.includes(cid)) selected.push(cid); }
    });
    if($('#aiPanel').style.display!=='none') updateAIPanel(); render();
  }
  const wasDragging = dragging;
  const wasPanning = panning;
  // A click (press+release) on empty canvas without dragging closes open panels.
  if(wasPanning && Math.abs(e.clientX-panStartX)<5 && Math.abs(e.clientY-panStartY)<5){ closeSidePanels(); }
  dragging=null;panning=false;boxSelecting=false;board.classList.remove('panning');document.body.style.userSelect='';
  if(wasDragging){ render(); } // single full render to persist final positions + record history
});

board.addEventListener('wheel',e=>{e.preventDefault();scale=Math.min(2,Math.max(0.3,scale-e.deltaY*0.001));scheduleViewport();},{passive:false});

board.addEventListener('contextmenu',e=>{
  e.preventDefault();
  const cardEl=e.target.closest('.card');
  if(cardEl){ rightClickSourceCard=cardEl.dataset.id; } else { rightClickSourceCard=null; }
  showCtxMenu(e.clientX,e.clientY);
});

function showCtxMenu(x,y){
  const menu=$('#ctxMenu');menu.style.left=x+'px';menu.style.top=y+'px';menu.style.display='';
  const cats = config.cardCategories || ['默认分类'];
  let html = `<div class="ctx-title">${rightClickSourceCard?'➕ 添加并连接卡片':'➕ 添加卡片'}</div>`;
  cats.forEach(cat => {
    const typesInCat = Object.entries(CARD_TYPES).filter(([k,t]) => (t.category || '默认分类') === cat);
    if (typesInCat.length === 0) return;
    html += `<div class="ctx-item"><button class="ctx-cat"><span class="ctx-cat-label">📁 ${escHtml(cat)}</span><span class="ctx-chevron">›</span></button><div class="ctx-sub-menu">${typesInCat.map(([k,t]) => `<button class="ctx-add-card-btn" data-type="${k}"><span class="ctx-card-icon">${t.icon}</span><span class="ctx-card-label">${t.label}卡片</span><span class="dot" style="background:${t.color}"></span></button>`).join('')}</div></div>`;
  });
  menu.innerHTML = html;
  menu.querySelectorAll('.ctx-add-card-btn').forEach(btn=>{btn.addEventListener('click',()=>{
    const rect = $('#boardArea').getBoundingClientRect(); const relX = x - rect.left; const relY = y - rect.top;
    const newCard=addCard(btn.dataset.type,(relX-offsetX)/scale,(relY-offsetY)/scale);
    if(rightClickSourceCard&&newCard){ connections.push({id:uid(),from:rightClickSourceCard,to:newCard.id,relation:'related'}); render(); }
    rightClickSourceCard=null; hideCtxMenu(); showToast('添加卡片成功！', 'success');
  });});
  $('#ctxOverlay').style.display='';
}

function hideCtxMenu(){$('#ctxMenu').style.display='none';$('#ctxOverlay').style.display='none';}
$('#ctxOverlay').addEventListener('click',()=>{hideCtxMenu();hideConnEditMenu();rightClickSourceCard=null;});

let currentEditConnId=null;
let boxSelectMode=false, boxSelecting=false, boxStartX=0, boxStartY=0, initialCardPositions={};
let hiddenTypes=new Set();
function isCardVisible(card){ return card && !hiddenTypes.has(card.type); }

function showConnEditMenu(x,y,connId){
  currentEditConnId=connId; const menu=$('#connEditMenu'); menu.style.left=x+'px'; menu.style.top=y+'px'; menu.style.display='';
  const cur=(connections.find(c=>c.id===connId)||{}).relation;
  let html=`<div class="ctx-title">修改关系</div>`;
  html+=`<div class="conn-rel-grid">`+RELATIONS.map(r=>`<button data-val="${r.value}" class="conn-rel-btn${r.value===cur?' active':''}"><span class="dot" style="background:${r.color}"></span>${escHtml(r.label)}</button>`).join('')+`</div>`;
  html+=`<div class="conn-del-wrap"><button id="btnConnDel" class="conn-del-btn">🗑 解除关系</button></div>`;
  menu.innerHTML=html;
  menu.querySelectorAll('button[data-val]').forEach(btn=>{ btn.addEventListener('click',()=>{ const conn=connections.find(c=>c.id===currentEditConnId); if(conn){conn.relation=btn.dataset.val;render();} hideConnEditMenu(); }); });
  menu.querySelector('#btnConnDel').addEventListener('click',()=>{ connections=connections.filter(c=>c.id!==currentEditConnId); render(); hideConnEditMenu(); });
  $('#ctxOverlay').style.display='';
}
function hideConnEditMenu(){$('#connEditMenu').style.display='none';$('#ctxOverlay').style.display='none';currentEditConnId=null;}

function addCard(type,x,y){
  try {
    const safeX = (typeof x === 'number' && isFinite(x)) ? x : 300; const safeY = (typeof y === 'number' && isFinite(y)) ? y : 200;
    const cardTypeObj = CARD_TYPES[type] || {label:'卡片'};
    const card={ id:uid(), type, name:`新${cardTypeObj.label}`, description:'', x:safeX, y:safeY, children:[], expanded:true, traits:type==='character'?[]:undefined };
    cards.push(card); render(); openEdit(card.id); return card;
  } catch(e) { console.error('Error in addCard:', e); return null; }
}

$('#btnAdd').addEventListener('click',()=>{rightClickSourceCard=null;showCtxMenu(window.innerWidth/2,window.innerHeight/2);});
$('#btnConnect').addEventListener('click',()=>{connectMode=!connectMode;connectFrom=null;render();});
$('#btnBoxSelect').addEventListener('click',()=>{boxSelectMode=!boxSelectMode;render();});
$('#btnAI').addEventListener('click',async()=>{if(selected.length===0)return;togglePanel('aiPanel');await updateAIPanel();});
$('#btnTimeline').addEventListener('click',()=>{togglePanel('timelinePanel');renderTimeline();});
$('#btnExport').addEventListener('click',()=>{togglePanel('exportPanel');renderExport();});

function togglePanel(id){['aiPanel','timelinePanel','exportPanel'].forEach(p=>{if(p===id)$('#'+p).style.display=$('#'+p).style.display==='none'?'':'none';else $('#'+p).style.display='none';});}
$('#tlClose').addEventListener('click',()=>$('#timelinePanel').style.display='none');
$('#exportClose').addEventListener('click',()=>$('#exportPanel').style.display='none');
$('#aiClose').addEventListener('click',()=>$('#aiPanel').style.display='none');

let aiDrag=false, aiStartX=0, aiStartY=0, aiInitX=0, aiInitY=0;
$('#aiHeader').addEventListener('mousedown',e=>{
  if(e.target.closest('button')||e.target.closest('select'))return;
  aiDrag=true; aiStartX=e.clientX; aiStartY=e.clientY;
  const rect=$('#aiPanel').getBoundingClientRect(); aiInitX=rect.left; aiInitY=rect.top;
  document.body.style.userSelect='none';
});
document.addEventListener('mousemove',e=>{
  if(aiDrag){ const dx=e.clientX-aiStartX, dy=e.clientY-aiStartY; $('#aiPanel').style.left=(aiInitX+dx)+'px'; $('#aiPanel').style.top=(aiInitY+dy)+'px'; $('#aiPanel').style.right='auto'; }
});
document.addEventListener('mouseup',()=>{ if(aiDrag){aiDrag=false; document.body.style.userSelect='';} });

$('#zoomIn').addEventListener('click',()=>{scale=Math.min(2,scale+0.15);applyViewport();});
$('#zoomOut').addEventListener('click',()=>{scale=Math.max(0.3,scale-0.15);applyViewport();});

let editDraft = null;

// Inner HTML of a card for the live preview (no action buttons / drag).
function cardPreviewHTML(card){
  const t=CARD_TYPES[card.type]||{label:'未知',icon:'❓',color:'#cccccc',border:'#999999'};
  let chHTML='';
  if(card.children&&card.children.length){
    chHTML=`<div class="card-children" style="border-top:1px solid ${t.border}33">${card.children.map(ch=>`<div class="card-child"><div class="child-style">${escHtml(ch.style||'AI 生成')}</div><div class="child-content md">${renderMD(ch.content)}</div></div>`).join('')}</div>`;
  }
  let trHTML='';
  if(card.traits&&card.traits.length){ trHTML=`<div class="traits">${card.traits.map(tr=>`<span class="trait-tag" style="background:${t.color}33;color:${t.color}">${escHtml(tr)}</span>`).join('')}</div>`; }
  return `<div class="card-header" style="background:linear-gradient(135deg,${t.color}22,${t.border}18);border-bottom:1px solid ${t.border}44"><span class="icon">${t.icon}</span><span class="type-label" style="color:${t.color}">${t.label}</span></div><div class="card-body"><div class="name">${escHtml(card.name||'未命名')}</div>${card.description?`<div class="desc md">${renderMD(card.description)}</div>`:''}${trHTML}</div>${chHTML}`;
}
function allTraitsAcrossBoard(){
  const s=new Set();
  (boards||[]).forEach(b=>(b.cards||[]).forEach(c=>(c.traits||[]).forEach(t=>s.add(t))));
  cards.forEach(c=>(c.traits||[]).forEach(t=>s.add(t)));
  return [...s].filter(Boolean);
}
function editCategoryOf(type){ return (CARD_TYPES[type]||{}).category || '默认分类'; }
function populateEditTypeSelects(){
  const cats = (config.cardCategories && config.cardCategories.length) ? config.cardCategories : ['默认分类'];
  const curCat = editCategoryOf(editDraft.type);
  const catSel=$('#editCategory');
  if(!cats.includes(curCat)) cats.unshift(curCat);
  catSel.innerHTML = cats.map(c=>`<option value="${escHtml(c)}"${c===curCat?' selected':''}>${escHtml(c)}</option>`).join('');
  fillTypeOptions(catSel.value || curCat);
}
function fillTypeOptions(cat){
  const typeSel=$('#editType');
  const entries=Object.entries(CARD_TYPES).filter(([k,t])=>(t.category||'默认分类')===cat);
  const list = entries.length ? entries : Object.entries(CARD_TYPES);
  if(!list.some(([k])=>k===editDraft.type) && list[0]) editDraft.type=list[0][0];
  typeSel.innerHTML = list.map(([k,t])=>`<option value="${k}"${k===editDraft.type?' selected':''}>${t.icon} ${escHtml(t.label)}</option>`).join('');
}
function renderEditTraitChips(){
  const wrap=$('#editTraitChips');
  wrap.innerHTML=(editDraft.traits||[]).map((tr,i)=>`<span class="chip">${escHtml(tr)}<button type="button" class="chip-x" data-i="${i}" title="移除">✕</button></span>`).join('');
  wrap.querySelectorAll('.chip-x').forEach(b=>b.addEventListener('click',()=>{ editDraft.traits.splice(parseInt(b.dataset.i),1); renderEditTraitChips(); refreshEditPreview(); }));
}
function addEditTrait(val){
  val=(val||'').trim(); if(!val) return;
  if(!Array.isArray(editDraft.traits)) editDraft.traits=[];
  if(!editDraft.traits.includes(val)) editDraft.traits.push(val);
  renderEditTraitChips(); refreshEditPreview();
}
function renderEditChildren(){
  const box=$('#editChildren'); const list=editDraft.children||[];
  const cc=$('#editChildCount'); if(cc) cc.textContent=`${list.length} 段`;
  if(!list.length){ box.innerHTML=`<div class="child-empty">暂无内容片段 · 点击「➕ 添加片段」创建</div>`; return; }
  const styleOpts=(AI_STYLES||[]).map(s=>`<option value="${escHtml(s.label)}">`).join('');
  box.innerHTML=list.map((ch,i)=>`<div class="child-row" data-i="${i}"><div class="child-row-head"><span class="child-grip" title="顺序">⠿</span><input class="child-style-in" data-i="${i}" value="${escHtml(ch.style||'')}" placeholder="风格标签" list="wbStyleSuggest" autocomplete="off"><span style="flex:1"></span><button type="button" class="child-up" data-i="${i}" title="上移">↑</button><button type="button" class="child-down" data-i="${i}" title="下移">↓</button><button type="button" class="child-del" data-i="${i}" title="删除">✕</button></div><textarea class="child-content-in" data-i="${i}" rows="2" placeholder="正文内容，支持 **Markdown**">${escHtml(ch.content||'')}</textarea></div>`).join('')+`<datalist id="wbStyleSuggest">${styleOpts}</datalist>`;
  box.querySelectorAll('.child-style-in').forEach(inp=>inp.addEventListener('input',()=>{ editDraft.children[+inp.dataset.i].style=inp.value; refreshEditPreview(); }));
  box.querySelectorAll('.child-content-in').forEach(ta=>ta.addEventListener('input',()=>{ editDraft.children[+ta.dataset.i].content=ta.value; refreshEditPreview(); }));
  box.querySelectorAll('.child-del').forEach(b=>b.addEventListener('click',()=>{ editDraft.children.splice(+b.dataset.i,1); renderEditChildren(); refreshEditPreview(); }));
  box.querySelectorAll('.child-up').forEach(b=>b.addEventListener('click',()=>{ const i=+b.dataset.i; if(i>0){ const a=editDraft.children; [a[i-1],a[i]]=[a[i],a[i-1]]; renderEditChildren(); refreshEditPreview(); } }));
  box.querySelectorAll('.child-down').forEach(b=>b.addEventListener('click',()=>{ const i=+b.dataset.i; const a=editDraft.children; if(i<a.length-1){ [a[i+1],a[i]]=[a[i],a[i+1]]; renderEditChildren(); refreshEditPreview(); } }));
}
function refreshEditPreview(){
  const stage=$('#editPreviewStage'); if(!stage||!editDraft) return;
  const t=CARD_TYPES[editDraft.type]||{border:'#999999',icon:'❓'};
  const bw=Math.min(20,Math.max(1,parseInt(t.borderWidth)||1));
  stage.innerHTML=`<div class="card preview-card" style="border-color:${t.border};border-width:${bw}px">${cardPreviewHTML(editDraft)}</div>`;
  const icon=$('#editTypeIcon'); if(icon) icon.textContent=t.icon;
  const dc=$('#editDescCount'); if(dc) dc.textContent=`${(editDraft.description||'').length} 字`;
}
// Insert Markdown into a textarea around the current selection.
function applyMd(ta, kind){
  if(!ta) return;
  const s=ta.selectionStart, e=ta.selectionEnd, val=ta.value, sel=val.slice(s,e);
  const wrap=(pre,post,ph)=>{ const inner=sel||ph; ta.value=val.slice(0,s)+pre+inner+post+val.slice(e); ta.dispatchEvent(new Event('input')); ta.focus(); const a=s+pre.length; ta.selectionStart=a; ta.selectionEnd=a+inner.length; };
  const linePrefix=(pre)=>{ const ls=val.lastIndexOf('\n',s-1)+1; ta.value=val.slice(0,ls)+pre+val.slice(ls); ta.dispatchEvent(new Event('input')); ta.focus(); ta.selectionStart=ta.selectionEnd=s+pre.length; };
  if(kind==='bold') wrap('**','**','加粗');
  else if(kind==='italic') wrap('*','*','斜体');
  else if(kind==='code') wrap('`','`','代码');
  else if(kind==='h') linePrefix('## ');
  else if(kind==='ul') linePrefix('- ');
}
function openEdit(id){
  editingCardId=id; const card=cards.find(c=>c.id===id); if(!card) return;
  editDraft=JSON.parse(JSON.stringify({ type:card.type, name:card.name||'', description:card.description||'', traits:Array.isArray(card.traits)?card.traits.slice():[], children:Array.isArray(card.children)?card.children.map(c=>({style:c.style||'',content:c.content||''})):[] }));
  populateEditTypeSelects();
  $('#editName').value=editDraft.name;
  $('#editDesc').value=editDraft.description;
  $('#editTraitInput').value='';
  $('#wbTraitSuggest').innerHTML=allTraitsAcrossBoard().map(t=>`<option value="${escHtml(t)}">`).join('');
  renderEditTraitChips();
  renderEditChildren();
  refreshEditPreview();
  $('#editModal').style.display='';
  setTimeout(()=>{ const n=$('#editName'); if(n){ n.focus(); n.select(); } },50);
  // Pull the latest card types from the server in case they were edited in 管理,
  // then refresh the type/category selects while the modal stays open.
  refreshConfig().then(()=>{
    if(editingCardId===id && $('#editModal').style.display!=='none' && editDraft){
      populateEditTypeSelects(); refreshEditPreview();
    }
  });
}
(function wireEditModal(){
  const name=$('#editName'); if(name) name.addEventListener('input',()=>{ if(editDraft){ editDraft.name=name.value; refreshEditPreview(); } });
  const desc=$('#editDesc'); if(desc) desc.addEventListener('input',()=>{ if(editDraft){ editDraft.description=desc.value; refreshEditPreview(); } });
  const cat=$('#editCategory'); if(cat) cat.addEventListener('change',()=>{ fillTypeOptions(cat.value); refreshEditPreview(); });
  const type=$('#editType'); if(type) type.addEventListener('change',()=>{ if(editDraft){ editDraft.type=type.value; refreshEditPreview(); } });
  const ti=$('#editTraitInput');
  if(ti) ti.addEventListener('keydown',(e)=>{
    if(e.key==='Enter'||e.key===','||e.key==='，'){ e.preventDefault(); addEditTrait(ti.value); ti.value=''; }
    else if(e.key==='Backspace' && !ti.value && editDraft && (editDraft.traits||[]).length){ editDraft.traits.pop(); renderEditTraitChips(); refreshEditPreview(); }
  });
  const addChild=$('#editAddChild'); if(addChild) addChild.addEventListener('click',()=>{ if(!editDraft) return; if(!editDraft.children) editDraft.children=[]; editDraft.children.push({style:'',content:''}); renderEditChildren(); refreshEditPreview(); const rows=$('#editChildren').querySelectorAll('.child-content-in'); const last=rows[rows.length-1]; if(last) last.focus(); });
  const tb=$('#editDescToolbar'); if(tb) tb.querySelectorAll('button[data-md]').forEach(b=>b.addEventListener('click',()=>applyMd($('#editDesc'), b.dataset.md)));
  const del=$('#editDeleteCard'); if(del) del.addEventListener('click',()=>{
    if(!editingCardId) return;
    if(!confirm('确定删除这张卡片吗？（可在画布用 Ctrl+Z 撤销）')) return;
    cards=cards.filter(c=>c.id!==editingCardId); connections=connections.filter(cn=>cn.from!==editingCardId&&cn.to!==editingCardId); selected=selected.filter(s=>s!==editingCardId);
    $('#editModal').style.display='none'; editingCardId=null; editDraft=null; render(); showToast('已删除卡片');
  });
  const modal=$('#editModal'); if(modal) modal.addEventListener('keydown',(e)=>{ if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){ e.preventDefault(); $('#editSave').click(); } });
})();
$('#editCancel').addEventListener('click',()=>{$('#editModal').style.display='none';editingCardId=null;editDraft=null;});
// Generic modal dismissal: header ✕ and backdrop click
document.querySelectorAll('.modal-x[data-close]').forEach(b=>b.addEventListener('click',()=>{
  const ov=document.getElementById(b.dataset.close); if(ov) ov.style.display='none';
  editingCardId=null; editingChildInfo=null; editDraft=null;
}));
document.querySelectorAll('.modal-overlay').forEach(ov=>ov.addEventListener('mousedown',(e)=>{
  if(e.target===ov){ ov.style.display='none'; editingCardId=null; editingChildInfo=null; editDraft=null; }
}));
$('#editSave').addEventListener('click',()=>{
  if(!editingCardId||!editDraft) return;
  const card=cards.find(c=>c.id===editingCardId);
  if(card){
    card.type=editDraft.type;
    card.name=(editDraft.name||'').trim() || card.name || ('新'+((CARD_TYPES[editDraft.type]||{label:'卡片'}).label));
    card.description=editDraft.description||'';
    card.traits=(editDraft.traits||[]).slice();
    card.children=(editDraft.children||[]).filter(ch=>((ch.content||'').trim()||(ch.style||'').trim())).map(ch=>({style:ch.style||'',content:ch.content||''}));
    if(card.children.length) card.expanded=true;
  }
  $('#editModal').style.display='none'; editingCardId=null; editDraft=null;
  render(); requestSave(); showToast('卡片保存成功！','success');
});

function openChildEdit(cardId,childIdx){
  const card=cards.find(c=>c.id===cardId); if(!card||!card.children||!card.children[childIdx])return;
  editingChildInfo={cardId,childIdx}; const child=card.children[childIdx];
  $('#childEditStyle').value=child.style||''; $('#childEditContent').value=child.content||''; $('#childEditModal').style.display='';
  setTimeout(()=>$('#childEditContent').focus(),50);
}
$('#childEditCancel').addEventListener('click',()=>{$('#childEditModal').style.display='none';editingChildInfo=null;});
$('#childEditSave').addEventListener('click',()=>{
  if(!editingChildInfo)return; const card=cards.find(c=>c.id===editingChildInfo.cardId);
  if(card&&card.children&&card.children[editingChildInfo.childIdx]){ card.children[editingChildInfo.childIdx].style=$('#childEditStyle').value; card.children[editingChildInfo.childIdx].content=$('#childEditContent').value; render(); showToast('内容保存成功！', 'success'); }
  $('#childEditModal').style.display='none'; editingChildInfo=null;
});
$('#childEditDelete').addEventListener('click',()=>{
  if(!editingChildInfo)return; const card=cards.find(c=>c.id===editingChildInfo.cardId);
  if(card&&card.children){ card.children.splice(editingChildInfo.childIdx,1); render(); showToast('内容删除成功！', 'success'); }
  $('#childEditModal').style.display='none'; editingChildInfo=null;
});

function buildAIStyles(){const c=$('#aiStyles');c.innerHTML=AI_STYLES.map(s=>`<button class="ai-style-btn${s.value===aiStyleValue?' active':''}" data-value="${s.value}">${s.label}</button>`).join('');c.querySelectorAll('button').forEach(b=>{b.addEventListener('click',()=>{aiStyleValue=b.dataset.value;buildAIStyles();});});}
buildAIStyles();

const FALLBACK_TEXT_MODELS = [
  { id: 'deepseek-chat', name: 'DeepSeek Chat', provider: 'deepseek', type: 'text' },
  { id: 'MiniMax-Text-01', name: 'MiniMax Text', provider: 'minimax', type: 'text' },
  { id: 'doubao-seed-2-0-pro-260215', name: '豆包 Seed 2.0 Pro', provider: 'ai6800', type: 'text' },
  { id: 'gpt-5.5', name: 'GPT-5.5', provider: 'ai6800', type: 'text' },
  { id: 'claude-opus-4-7', name: 'Claude Opus 4.7', provider: 'ai6800', type: 'text' },
  { id: 'gemini-3.1-pro-preview', name: 'Gemini 3.1 Pro', provider: 'ai6800', type: 'text' }
];
let MODEL_REGISTRY = [];
let modelRegistryLoading = null;

function mapTextModelsToRegistry(models = []) {
  return models
    .filter((m) => m && (m.type === 'text' || !m.type) && m.id && m.name && m.provider)
    .map((m) => ({
      key: String(m.id),
      name: String(m.name),
      provider: String(m.provider),
      desc: `${String(m.provider)} 提供`,
      checked: true
    }));
}

async function loadModelRegistry(force = false) {
  if (!force && MODEL_REGISTRY.length > 0) return MODEL_REGISTRY;
  if (!force && modelRegistryLoading) return modelRegistryLoading;

  modelRegistryLoading = (async () => {
    try {
      const token = localStorage.getItem('auth_token') || '';
      const res = await fetch('/api/settings/global_text_models', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        const mapped = mapTextModelsToRegistry(Array.isArray(data) ? data : []);
        if (mapped.length > 0) {
          MODEL_REGISTRY = mapped;
          return MODEL_REGISTRY;
        }
      }
    } catch (e) {
      console.error('Failed to load global text models for whiteboard, using fallback', e);
    }

    MODEL_REGISTRY = mapTextModelsToRegistry(FALLBACK_TEXT_MODELS);
    return MODEL_REGISTRY;
  })();

  try {
    return await modelRegistryLoading;
  } finally {
    modelRegistryLoading = null;
  }
}

async function buildModelSelect(){
  const sel=$('#aiModelSelect'); sel.innerHTML='';
  await loadModelRegistry();
  const aiCfg = config.ai_config || {};
  const hasDeepseek = !!(aiCfg.deepseekKey || config.deepseek.key);
  const hasMinimax = !!(aiCfg.minimaxKey || config.minimax.key);
  const hasAi6800 = !!(aiCfg.ai6800Key || aiCfg.gpt2?.key);

  MODEL_REGISTRY.forEach(m => {
    let hasKey = false;
    if (m.provider === 'deepseek') hasKey = hasDeepseek;
    else if (m.provider === 'minimax') hasKey = hasMinimax;
    else if (m.provider === 'ai6800') hasKey = hasAi6800;
    
    if (hasKey) {
      const o=document.createElement('option');
      o.value=m.key;
      o.textContent=m.name;
      o.dataset.provider=m.provider;
      sel.appendChild(o);
    }
  });

  if(!sel.options.length){ const o=document.createElement('option');o.value='none';o.textContent='⚠ 请先在 AllApi 中配置文本模型 / API Key';sel.appendChild(o); }
  if(config.selectedModel&&sel.querySelector(`option[value="${config.selectedModel}"]`)){ sel.value=config.selectedModel; }
  sel.onchange=()=>{config.selectedModel=sel.value;saveConfig(config);};
}

async function updateAIPanel(){
  await buildModelSelect();
  const ctx=$('#aiContext');ctx.innerHTML=''; const selCards=cards.filter(c=>selected.includes(c.id)); const otherCards=selCards.filter(c=>c.type!=='character');
  const { charSel, linkedChars } = gatherAIContext();
  const charCards=[...charSel, ...linkedChars];
  if(charCards.length>0){
    const div=document.createElement('div');div.className='ai-ctx-block';
    div.innerHTML=`<div class="ai-ctx-label">👤 人物设定（自动注入）</div><div class="ai-ctx-content">${charCards.map(c=>{const tag=linkedChars.includes(c)?' <span style="opacity:.7">[关联]</span>':'';return `<b>${escHtml(c.name)}</b>${tag}：${escHtml(c.description||'暂无描述')}${c.traits?.length?' · '+c.traits.join('、'):''}`;}).join('<br>')}</div>`;
    ctx.appendChild(div);
  }
  if(otherCards.length>0){
    const div=document.createElement('div');div.className='ai-ctx-block';
    const t2=otherCards.map(c=>{const tp=CARD_TYPES[c.type]||{label:'未知'};return `<b>[${tp.label}] ${escHtml(c.name)}</b>：${escHtml(c.description||'暂无描述')}`;}).join('<br>');
    div.innerHTML=`<div class="ai-ctx-label">📋 内容上下文（自动注入）</div><div class="ai-ctx-content">${t2}</div>`;
    ctx.appendChild(div);
  }
  if(selCards.length===0){ ctx.innerHTML='<div class="ai-ctx-block" style="color:#666;text-align:center">请勾选卡片后打开 AI 面板</div>'; }
  $('#aiSelectedInfo').textContent=`已选 ${selected.length} 张`;
}

let aiMaxTokens = 2000;
let aiAbortCtrl = null;

// Parse an OpenAI-style SSE stream (also handles MiniMax v2 which shares the format).
async function readOpenAIStream(resp, onDelta){
  if(!resp.ok){ let t=''; try{ t=await resp.text(); }catch(e){} throw new Error('HTTP '+resp.status+(t?(': '+t.slice(0,300)):'')); }
  if(!resp.body || !resp.body.getReader){ // streaming unavailable: fall back to one-shot json
    const d=await resp.json();
    if(d.error) throw new Error(d.error.message||JSON.stringify(d.error));
    if(d.base_resp && d.base_resp.status_code!==0) throw new Error(d.base_resp.status_msg||'请求失败');
    const txt=d.choices?.[0]?.message?.content||d.reply||'';
    if(onDelta && txt) onDelta(txt, txt);
    return txt||'生成失败';
  }
  const reader=resp.body.getReader(); const dec=new TextDecoder('utf-8');
  let buf='', full='';
  while(true){
    const {done,value}=await reader.read(); if(done) break;
    buf+=dec.decode(value,{stream:true});
    let nl;
    while((nl=buf.indexOf('\n'))>=0){
      const line=buf.slice(0,nl).trim(); buf=buf.slice(nl+1);
      if(!line.startsWith('data:')) continue;
      const p=line.slice(5).trim();
      if(p==='[DONE]'){ buf=''; break; }
      try{
        const j=JSON.parse(p);
        if(j.base_resp && j.base_resp.status_code) throw new Error(j.base_resp.status_msg||'请求失败');
        const delta=j.choices?.[0]?.delta?.content ?? j.choices?.[0]?.message?.content ?? '';
        if(delta){ full+=delta; if(onDelta) onDelta(delta, full); }
      }catch(e){ if(!(e instanceof SyntaxError)) throw e; /* ignore partial JSON */ }
    }
  }
  // Fallback: provider ignored `stream` and returned a single JSON blob.
  if(!full && buf.trim()){
    try{
      const d=JSON.parse(buf.trim());
      if(d.error) throw new Error(d.error.message||JSON.stringify(d.error));
      if(d.base_resp && d.base_resp.status_code!==0) throw new Error(d.base_resp.status_msg||'请求失败');
      const txt=d.choices?.[0]?.message?.content||d.reply||'';
      if(txt){ if(onDelta) onDelta(txt, txt); return txt; }
    }catch(e){ if(!(e instanceof SyntaxError)) throw e; }
  }
  return full||'生成失败';
}

async function callAI(sys,usr,onDelta){
  const modelKey=$('#aiModelSelect').value;
  if(modelKey==='none') throw new Error('请先在 AllApi 中配置文本模型和 API Key');
  const selOption = $('#aiModelSelect').options[$('#aiModelSelect').selectedIndex];
  const providerKey = selOption.dataset.provider;
  const aiCfg = config.ai_config || {};
  const maxTok = aiMaxTokens || 2000;
  const stream = !!onDelta;
  aiAbortCtrl = new AbortController();
  const signal = aiAbortCtrl.signal;

  if(providerKey === 'deepseek') {
    const key = aiCfg.deepseekKey || config.deepseek.key;
    const baseUrl = config.deepseek.url.replace(/\/+$/,'')+'/chat/completions';
    const r=await fetch(baseUrl,{method:'POST',signal,headers:{'Content-Type':'application/json','Authorization':'Bearer '+key},
      body:JSON.stringify({model:modelKey,messages:[{role:'system',content:sys},{role:'user',content:usr}],max_tokens:maxTok,temperature:0.8,stream})});
    if(stream) return await readOpenAIStream(r,onDelta);
    const d=await r.json();if(d.error)throw new Error(d.error.message||JSON.stringify(d.error));
    return d.choices?.[0]?.message?.content||'生成失败';
  }
  else if(providerKey === 'minimax') {
    const key = aiCfg.minimaxKey || config.minimax.key;
    const regionVal = aiCfg.minimaxRegion;
    let url = config.minimax.region; // default to old whiteboard config
    if (regionVal === "cn") url = "https://api.minimaxi.com/v1/text/chatcompletion_v2";
    else if (regionVal === "intl") url = "https://api.minimax.io/v1/text/chatcompletion_v2";

    url += '?GroupId='+(aiCfg.minimaxGroupId||config.minimax.group);
    const r=await fetch(url,{method:'POST',signal,headers:{'Content-Type':'application/json','Authorization':'Bearer '+key},
      body:JSON.stringify({model:modelKey,messages:[{role:'system',content:sys},{role:'user',content:usr}],tokens_to_generate:maxTok,temperature:0.8,stream})});
    if(stream) return await readOpenAIStream(r,onDelta);
    const d=await r.json();if(d.base_resp&&d.base_resp.status_code!==0)throw new Error(d.base_resp.status_msg||'请求失败');
    return d.reply||d.choices?.[0]?.message?.content||'生成失败';
  }
  else if(providerKey === 'ai6800') {
    const key = aiCfg.ai6800Key || aiCfg.gpt2?.key;
    const baseUrl = aiCfg.ai6800BaseUrl || aiCfg.gpt2?.url || "https://api.lk888.ai";
    const ALL_MODELS = {
      'doubao-seed-2-0-pro-260215': { protocol: 'openai', endpoint: '/v1/chat/completions' },
      'doubao-seed-1-8-251228': { protocol: 'openai', endpoint: '/v1/chat/completions' },
      'deepseek-v4-pro': { protocol: 'openai', endpoint: '/v1/chat/completions' },
      'deepseek-v4-flash': { protocol: 'openai', endpoint: '/v1/chat/completions' },
      'grok-4.2': { protocol: 'openai', endpoint: '/v1/chat/completions' },
      'gpt-5.5': { protocol: 'openai', endpoint: '/v1/chat/completions' },
      'gpt-5.5-xhigh': { protocol: 'openai', endpoint: '/v1/chat/completions' },
      'gpt-5.4': { protocol: 'openai', endpoint: '/v1/chat/completions' },
      'claude-haiku-4-5-20251001': { protocol: 'anthropic', endpoint: '/v1/messages' },
      'claude-opus-4-7': { protocol: 'anthropic', endpoint: '/v1/messages' },
      'claude-opus-4-6': { protocol: 'anthropic', endpoint: '/v1/messages' },
      'claude-sonnet-4-6': { protocol: 'anthropic', endpoint: '/v1/messages' },
      'gemini-3.1-pro-preview': { protocol: 'gemini', endpoint: '/v1beta/models/gemini-3.1-pro-preview:generateContent' },
      'gemini-3.1-flash-lite-preview': { protocol: 'gemini', endpoint: '/v1beta/models/gemini-3.1-flash-lite-preview:generateContent' }
    };
    const m = ALL_MODELS[modelKey];
    if (!m) throw new Error(`未知的模型: ${modelKey}`);
    
    let url = baseUrl + m.endpoint;
    let headers = { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' };
    let body = {};

    if (m.protocol === 'openai') {
      body = { model: modelKey, messages: [{role:'system',content:sys},{role:'user',content:usr}], max_tokens: maxTok, temperature: 0.8, stream };
    } else if (m.protocol === 'anthropic') {
      body = { model: modelKey, max_tokens: maxTok, messages: [{role:'user',content:usr}], temperature: 0.8, system: sys };
    } else if (m.protocol === 'gemini') {
      body = { contents: [{ parts: [{ text: `System: ${sys}` }, { text: usr }] }] };
    }

    // OpenAI-protocol models support SSE streaming; anthropic/gemini fall back to one-shot.
    if (m.protocol === 'openai' && stream) {
      const r = await fetch(url, { method: 'POST', signal, headers, body: JSON.stringify(body) });
      return await readOpenAIStream(r, onDelta);
    }
    const r = await fetch(url, { method: 'POST', signal, headers, body: JSON.stringify(body) });
    const d = await r.json();

    if (m.protocol === 'openai') {
      if (d.error) throw new Error(d.error.message || JSON.stringify(d.error));
      const t = d.choices?.[0]?.message?.content || '生成失败';
      if (onDelta && t) onDelta(t, t);
      return t;
    } else if (m.protocol === 'anthropic') {
      if (d.error) throw new Error(d.error.message || JSON.stringify(d.error));
      const t = d.content?.[0]?.text || '生成失败';
      if (onDelta && t) onDelta(t, t);
      return t;
    } else if (m.protocol === 'gemini') {
      if (d.error) throw new Error(d.error.message || JSON.stringify(d.error));
      const t = d.candidates?.[0]?.content?.parts?.[0]?.text || '生成失败';
      if (onDelta && t) onDelta(t, t);
      return t;
    }
  }
  throw new Error('未知的 API Provider');
}

let aiGenerating=false;
function setAISubmitState(generating){
  aiGenerating=generating;
  const btn=$('#aiSubmit'); if(!btn) return;
  btn.textContent = generating ? '■ 停止生成' : '改写';
  btn.classList.toggle('generating', generating);
  btn.style.cursor='pointer'; btn.disabled=false;
}

// init / wire the max-tokens (篇幅) selector
(function(){ const el=$('#aiMaxTokens'); if(el){ aiMaxTokens=parseInt(el.value)||2000; el.addEventListener('change',()=>{ aiMaxTokens=parseInt(el.value)||2000; }); } })();

// Collect selected cards + auto-pull characters linked to them by a connection.
function gatherAIContext(){
  const selSet=new Set(selected);
  const selCards=cards.filter(c=>selSet.has(c.id));
  const charSel=selCards.filter(c=>c.type==='character');
  const otherCards=selCards.filter(c=>c.type!=='character');
  const linkedChars=[]; const seen=new Set(charSel.map(c=>c.id));
  connections.forEach(cn=>{
    const a=selSet.has(cn.from), b=selSet.has(cn.to);
    if(a===b) return;
    const otherId=a?cn.to:cn.from;
    if(seen.has(otherId)) return;
    const oc=cards.find(c=>c.id===otherId);
    if(oc && oc.type==='character'){ seen.add(otherId); linkedChars.push(oc); }
  });
  return { charSel, linkedChars, otherCards };
}

function buildRewritePrompt(){
  const { charSel, linkedChars, otherCards } = gatherAIContext();
  let sys='你是一位专业的小说写作助手。请根据提供的人物设定和内容上下文来生成高质量的小说文案。';
  const allChars=[...charSel, ...linkedChars];
  if(allChars.length>0){
    sys+='\n\n【人物设定】\n'+allChars.map(c=>{const tag=linkedChars.includes(c)?'（关联角色）':'';return `角色「${c.name}」${tag}：${c.description||'暂无描述'}${c.traits?.length?`，特征：${c.traits.join('、')}`:''}`;}).join('\n');
  }
  let usr='';
  if(otherCards.length>0){ usr+='【内容上下文】\n'+otherCards.map(c=>{const tp=CARD_TYPES[c.type]||{label:'未知'};return `[${tp.label}] ${c.name}：${c.description||'暂无描述'}`;}).join('\n')+'\n\n'; }
  const style=AI_STYLES.find(s=>s.value===aiStyleValue)||{prompt:'请改写以下内容',label:'改写'};
  const userInput=$('#aiInput').value.trim();
  usr+=style.prompt+'。'; if(userInput) usr+='\n\n补充要求：'+userInput;
  return { sys, usr, styleLabel: style.label };
}

$('#aiSubmit').addEventListener('click',()=>{
  if(aiGenerating){ if(aiAbortCtrl) aiAbortCtrl.abort(); return; }
  if(selected.length===0) return;
  const modelKey=$('#aiModelSelect').value;
  if(modelKey==='none'){ showAIResult({content:'❌ 请先在 AllApi 中配置文本模型和 API Key', style:'配置缺失'}); return; }
  const { sys, usr, styleLabel } = buildRewritePrompt();
  streamResult(sys, usr, styleLabel, selected.slice());
});

function createResultShell(style){
  const c=$('#aiResults');
  const div=document.createElement('div'); div.className='ai-result';
  div.innerHTML=`<div class="result-header"><span class="result-style">${escHtml(style)}</span><span style="flex:1"></span><span class="result-actions"></span></div><div class="result-content"></div>`;
  c.prepend(div);
  return div;
}

// Stream a generation into a live result card, then wire its action buttons.
async function streamResult(sys, usr, style, targetSel){
  const div=createResultShell(style);
  const contentEl=div.querySelector('.result-content');
  contentEl.classList.add('streaming'); contentEl.textContent='';
  setAISubmitState(true);
  let full='', failed=false;
  try{
    full=await callAI(sys, usr, (delta, f)=>{ full=f; contentEl.textContent=f; div.scrollIntoView({block:'nearest'}); });
    contentEl.textContent=full;
  }catch(err){
    if(err && err.name==='AbortError'){ contentEl.textContent=full+(full?'\n\n':'')+'［已停止生成］'; }
    else { contentEl.textContent='请求失败：'+(err.message||err); failed=true; }
  }
  contentEl.classList.remove('streaming');
  setAISubmitState(false);
  aiAbortCtrl=null;
  finalizeResultActions(div, contentEl.textContent, style, sys, usr, targetSel, failed);
}

function finalizeResultActions(div, content, style, sys, usr, targetSel, failed){
  const actions=div.querySelector('.result-actions'); if(!actions) return;
  actions.innerHTML='';
  if(sys){
    const regenBtn=document.createElement('button'); regenBtn.className='result-btn'; regenBtn.textContent='↻ 重新生成';
    regenBtn.addEventListener('click',()=>{ if(aiGenerating) return; streamResult(sys, usr, style, targetSel); });
    actions.appendChild(regenBtn);
  }
  if(!failed){
    const copyBtn=document.createElement('button'); copyBtn.className='result-btn'; copyBtn.textContent='复制';
    copyBtn.addEventListener('click',()=>{ navigator.clipboard.writeText(content).then(()=>{ copyBtn.textContent='已复制 ✓'; setTimeout(()=>copyBtn.textContent='复制',1500); }); });
    actions.appendChild(copyBtn);
    const applyBtn=document.createElement('button'); applyBtn.className='result-apply'; applyBtn.textContent='应用到卡片 ↓';
    applyBtn.addEventListener('click',()=>applyResultToCards(content, style, targetSel));
    actions.appendChild(applyBtn);
  }
}

function applyResultToCards(content, style, targetSel){
  const sel=(targetSel && targetSel.length) ? targetSel.filter(id=>cards.some(c=>c.id===id)) : selected;
  if(sel.length>1){
    const validSelected=sel.map(id=>cards.find(c=>c.id===id)).filter(Boolean); if(!validSelected.length) return;
    let minX=Infinity,maxX=-Infinity,maxY=-Infinity;
    validSelected.forEach(c=>{ minX=Math.min(minX,c.x); maxX=Math.max(maxX,c.x); maxY=Math.max(maxY,c.y); });
    const newCard={ id:'card_'+uid(), type:'plot', name:'AI 综合生成', description:'', children:[{content,style}], expanded:true, x:minX+(maxX-minX)/2, y:maxY+250 };
    cards.push(newCard);
    validSelected.forEach(c=>{ connections.push({ id:'conn_'+uid(), from:c.id, to:newCard.id, relation:RELATIONS.length>0?RELATIONS[0].value:'related' }); });
    selected=[newCard.id]; render(); requestSave();
  } else {
    const targets=sel.filter(id=>{const c=cards.find(card=>card.id===id);return c&&c.type!=='character';});
    const tid=targets.length>0?targets[0]:sel[0]; if(!tid) return;
    const card=cards.find(c=>c.id===tid);
    if(card){ if(!card.children)card.children=[]; card.children.push({content,style}); card.expanded=true; render(); requestSave(); }
  }
  showToast('已应用到卡片');
}

// Static (non-streaming) result card, used for config/error messages.
function showAIResult(result){
  const div=createResultShell(result.style);
  div.querySelector('.result-content').textContent=result.content;
  const failed = result.style==='错误' || result.style==='配置缺失';
  finalizeResultActions(div, result.content, result.style, result.sys||'', result.usr||'', null, failed);
}

function timelineCards(){
  const arr=cards.filter(c=>['plot','dialogue','scene'].includes(c.type));
  arr.sort((a,b)=>{
    const ao=(typeof a.tlOrder==='number')?a.tlOrder:Infinity;
    const bo=(typeof b.tlOrder==='number')?b.tlOrder:Infinity;
    if(ao!==bo) return ao-bo;
    return cards.indexOf(a)-cards.indexOf(b);
  });
  return arr;
}
function renderTimeline(){
  const body=$('#tlBody'),pCards=timelineCards(),chCards=cards.filter(c=>c.type==='character');
  if(!pCards.length){body.innerHTML='<div style="color:#666;text-align:center;margin-top:60px">暂无情节/场景/对话卡片</div>';return;}
  body.innerHTML=`<div class="tl-hint">↕ 拖动卡片可调整时间线顺序</div>`+pCards.map((card,i)=>{
    const t=CARD_TYPES[card.type]||{label:'未知'};
    const rChars=connections.filter(cn=>cn.from===card.id||cn.to===card.id).map(cn=>{const oid=cn.from===card.id?cn.to:cn.from;return chCards.find(c=>c.id===oid);}).filter(Boolean);
    const chHTML=rChars.length?`<div class="tl-chars">${rChars.map(ch=>`<span class="tl-char-tag">👤 ${escHtml(ch.name)}</span>`).join('')}</div>`:'';
    const cdHTML=(card.children&&card.children.length)?`<div style="margin-top:8px;padding-left:10px;border-left:2px solid var(--border)">${card.children.map(ch=>`<div style="font-size:12px;color:var(--text-secondary);margin-bottom:4px;line-height:1.6">${escHtml(ch.content)}</div>`).join('')}</div>`:'';
    return `<div class="tl-item" draggable="true" data-id="${card.id}"><div class="tl-left"><div class="tl-grip" title="拖动排序">⠿</div><div class="tl-dot" style="background:${t.color}">${t.icon}</div>${i<pCards.length-1?'<div class="tl-line"></div>':''}</div><div class="tl-right"><div class="tl-name">${escHtml(card.name)}</div>${card.description?`<div class="tl-desc">${escHtml(card.description)}</div>`:''}${chHTML}${cdHTML}</div></div>`;
  }).join('');
  wireTimelineDnD();
}
let tlDragId=null;
function wireTimelineDnD(){
  const body=$('#tlBody'); if(!body) return;
  body.querySelectorAll('.tl-item').forEach(item=>{
    item.addEventListener('dragstart',e=>{ tlDragId=item.dataset.id; e.dataTransfer.effectAllowed='move'; setTimeout(()=>item.classList.add('tl-dragging'),0); });
    item.addEventListener('dragend',()=>{ tlDragId=null; item.classList.remove('tl-dragging'); body.querySelectorAll('.tl-item').forEach(i=>i.classList.remove('tl-drop-before','tl-drop-after')); });
    item.addEventListener('dragover',e=>{ e.preventDefault(); if(!tlDragId||tlDragId===item.dataset.id) return; const r=item.getBoundingClientRect(); const after=(e.clientY-r.top)>r.height/2; item.classList.toggle('tl-drop-after',after); item.classList.toggle('tl-drop-before',!after); });
    item.addEventListener('dragleave',()=>{ item.classList.remove('tl-drop-before','tl-drop-after'); });
    item.addEventListener('drop',e=>{ e.preventDefault(); const targetId=item.dataset.id; if(!tlDragId||tlDragId===targetId) return; const r=item.getBoundingClientRect(); const after=(e.clientY-r.top)>r.height/2; reorderTimeline(tlDragId,targetId,after); });
  });
}
function reorderTimeline(dragId, targetId, after){
  const arr=timelineCards();
  const from=arr.findIndex(c=>c.id===dragId); if(from<0) return;
  const moved=arr.splice(from,1)[0];
  let ti=arr.findIndex(c=>c.id===targetId); if(ti<0) ti=arr.length-1;
  if(after) ti+=1;
  arr.splice(ti,0,moved);
  arr.forEach((c,i)=>{ c.tlOrder=i*10; });
  requestSave(); renderTimeline();
}

let exportFormat='text';
function buildExportText(){
  const chars=cards.filter(c=>c.type==='character'),others=cards.filter(c=>c.type!=='character');
  let t='═══ 小说素材导出 ═══\n\n';
  if(chars.length){t+='【人物设定】\n';chars.forEach(c=>{t+=`\n◆ ${c.name}\n`;if(c.description)t+=`  ${c.description}\n`;if(c.traits?.length)t+=`  特征: ${c.traits.join('、')}\n`;if(c.children?.length)c.children.forEach(ch=>{t+=`  [${ch.style||'AI'}] ${ch.content}\n`;});});}
  if(others.length){t+='\n【内容卡片】\n';others.forEach(c=>{const tp=CARD_TYPES[c.type]||{label:'未知'};t+=`\n◆ [${tp.label}] ${c.name}\n`;if(c.description)t+=`  ${c.description}\n`;if(c.children?.length)c.children.forEach(ch=>{t+=`  [${ch.style||'AI'}] ${ch.content}\n`;});});}
  if(connections.length){t+='\n【关系网络】\n';connections.forEach(cn=>{const from=cards.find(c=>c.id===cn.from),to=cards.find(c=>c.id===cn.to),rel=RELATIONS.find(r=>r.value===cn.relation);if(from&&to)t+=`  ${from.name} —[${rel?.label||'关联'}]→ ${to.name}\n`;});}
  return t;
}
function buildExportMarkdown(){
  const chars=cards.filter(c=>c.type==='character'),others=cards.filter(c=>c.type!=='character');
  let m='# 小说素材导出\n\n';
  if(chars.length){ m+='## 人物设定\n\n'; chars.forEach(c=>{ m+=`### ${c.name}\n\n`; if(c.description)m+=c.description+'\n\n'; if(c.traits?.length)m+=`**特征：** ${c.traits.join('、')}\n\n`; if(c.children?.length)c.children.forEach(ch=>{ m+=`> **[${ch.style||'AI'}]** ${ch.content}\n\n`; }); }); }
  if(others.length){ m+='## 内容卡片\n\n'; others.forEach(c=>{ const tp=CARD_TYPES[c.type]||{label:'未知'}; m+=`### [${tp.label}] ${c.name}\n\n`; if(c.description)m+=c.description+'\n\n'; if(c.children?.length)c.children.forEach(ch=>{ m+=`> **[${ch.style||'AI'}]** ${ch.content}\n\n`; }); }); }
  if(connections.length){ m+='## 关系网络\n\n'; connections.forEach(cn=>{ const from=cards.find(c=>c.id===cn.from),to=cards.find(c=>c.id===cn.to),rel=RELATIONS.find(r=>r.value===cn.relation); if(from&&to)m+=`- **${from.name}** —（${rel?.label||'关联'}）→ **${to.name}**\n`; }); m+='\n'; }
  return m;
}
function renderExport(){
  $('#exportPre').textContent = exportFormat==='md' ? buildExportMarkdown() : buildExportText();
  updateExportStats();
}
$('#exportCopy').addEventListener('click',()=>{ navigator.clipboard.writeText($('#exportPre').textContent); const b=$('#exportCopy'); b.textContent='已复制 ✓'; showToast('导出内容已复制到剪贴板！', 'success'); setTimeout(()=>b.textContent='复制全文',1500); });

async function switchTab(tab){
  currentTab=tab; $$('.nav-tab').forEach(t=>t.classList.toggle('active',t.dataset.tab===tab));
  const isNovel=tab==='novel';
  $('#board').style.display=isNovel?'flex':'none'; $('#toolbar').style.display=isNovel?'flex':'none'; $('#zoomControls').style.display=isNovel?'':'none';
  const container = $('#page-container'); const frame = $('#tabFrame');
  if(isNovel){
    container.style.top = '134px';
    container.style.display='none'; frame.src = 'about:blank';
    config = await loadConfig(); CARD_TYPES=config.cardTypes; RELATIONS=config.relations; AI_STYLES=config.aiStyles; buildAIStyles();
    if (boards.length > 0 && currentBoardId) { const currentBoard = boards.find(b => b.id === currentBoardId) || boards[0]; cards = currentBoard.cards || []; connections = currentBoard.connections || []; }
    setTimeout(() => { centerBoard(); renderBoards(); render(); }, 10);
  } else {
    container.style.top = '72px';
    container.style.display='block';
    const urls = { 'admin': 'admin.html', 'pageB': 'pageB.html' };
    if(urls[tab]) frame.src = urls[tab];
  }
  $('#aiPanel').style.display='none'; $('#timelinePanel').style.display='none'; $('#exportPanel').style.display='none';
  const gp=$('#graphPanel'); if(gp) gp.style.display='none';
  const fm=$('#filterMenu'); if(fm) fm.style.display='none';
  const tm=$('#templateMenu'); if(tm) tm.style.display='none';
}
$$('.nav-tab').forEach(t=>t.addEventListener('click',()=>switchTab(t.dataset.tab)));

// Re-read card types / categories / relations / AI styles from the server (nw_cfg3)
// so changes made in the 管理 page sync into the whiteboard without a full reload.
async function refreshConfig(){
  try{
    const c = await loadConfig();
    config = c;
    CARD_TYPES = config.cardTypes; RELATIONS = config.relations; AI_STYLES = config.aiStyles;
    if(typeof buildAIStyles==='function') buildAIStyles();
  }catch(e){ console.warn('refreshConfig failed', e); }
}
// The embedded 管理 iframe posts this after saving its config.
window.addEventListener('message', (e)=>{
  if(e && e.data && e.data.type==='wb-config-updated'){
    refreshConfig().then(()=>{ if(currentTab==='novel') render(); });
  }
});

let saveTimeout=null, isDataLoaded=false;
function requestSave(){
  if(!isDataLoaded)return;
  const currentBoard = boards.find(b => b.id === currentBoardId);
  if (currentBoard) { currentBoard.cards = cards; currentBoard.connections = connections; }
  recordHistory();
  setSaveStatus('saving');
  clearTimeout(saveTimeout);
  saveTimeout=setTimeout(()=>{ fetch('/api/whiteboard',{ method:'POST', headers:{ 'Content-Type':'application/json', 'Authorization':'Bearer ' + localStorage.getItem('auth_token') }, body:JSON.stringify({boards, currentBoardId}) }).then(()=>setSaveStatus('saved')).catch(e=>{console.error('Save failed:',e); setSaveStatus('error');}); }, 100);
}

window.addEventListener('beforeunload', () => { if (isDataLoaded && boards.length > 0) { const currentBoard = boards.find(b => b.id === currentBoardId); if (currentBoard) { currentBoard.cards = cards; currentBoard.connections = connections; } const dataStr = JSON.stringify({boards, currentBoardId}); const token = localStorage.getItem('auth_token') || ''; navigator.sendBeacon(`/api/whiteboard?token=${token}`, new Blob([dataStr], {type: 'application/json'})); } });

$('#btnToggleSidebar').addEventListener('click', () => { document.querySelector('.board-sidebar').classList.toggle('collapsed'); });

function renderBoards() {
  const container = $('#boardTabs'); const collapsedState = new Set(); document.querySelectorAll('.board-toggle.collapsed').forEach(el => { collapsedState.add(el.getAttribute('data-id')); });
  function buildTree(parentId, level) {
    const children = boards.filter(b => (b.parentId || null) === parentId); if (children.length === 0) return '';
    return children.map(b => {
      const hasChildren = boards.some(child => child.parentId === b.id); const isCollapsed = collapsedState.has(b.id); const isActive = b.id === currentBoardId; const isMain = b.parentId === null;
      const hasContent = (b.cards && b.cards.length > 0) || (b.connections && b.connections.length > 0);
      let activeClass = ''; if (isActive) { activeClass = isMain ? 'active-main' : 'active-sub'; }
      return `<div class="board-item-wrapper" style="margin-left: ${level === 0 ? 0 : 16}px"><div class="board-tab ${activeClass} ${hasContent?'has-content':''}" data-id="${b.id}" draggable="true"><span class="board-drag-handle">⋮⋮</span>${hasChildren?`<span class="board-toggle ${isCollapsed?'collapsed':''}" data-id="${b.id}">▼</span>`:'<span class="board-toggle" style="visibility:hidden">▼</span>'}<span class="board-name" contenteditable="${isActive?'true':'false'}">${escHtml(b.name)}</span><span class="board-add-sub" data-id="${b.id}">⨁</span>${boards.length>1?`<span class="board-delete">×</span>`:''}</div><div class="board-children-container" id="children-${b.id}" style="display: ${isCollapsed?'none':'block'}">${buildTree(b.id, level + 1)}</div></div>`
    }).join('');
  }
  container.innerHTML = buildTree(null, 0);
  let draggedEl = null;
  container.querySelectorAll('.board-tab').forEach(tab => {
    const id = tab.getAttribute('data-id');
    tab.addEventListener('dragstart', (e) => { draggedEl = tab; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id); setTimeout(() => tab.classList.add('dragging'), 0); });
    tab.addEventListener('dragend', () => { draggedEl = null; tab.classList.remove('dragging'); container.querySelectorAll('.board-tab').forEach(t => t.classList.remove('drag-over-top', 'drag-over-bottom', 'drag-over-center')); });
    tab.addEventListener('dragover', (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (tab !== draggedEl) { const rect = tab.getBoundingClientRect(); const y = e.clientY - rect.top; tab.classList.remove('drag-over-top', 'drag-over-bottom', 'drag-over-center'); if (y < rect.height * 0.25) tab.classList.add('drag-over-top'); else if (y > rect.height * 0.75) tab.classList.add('drag-over-bottom'); else tab.classList.add('drag-over-center'); } });
    tab.addEventListener('dragleave', () => tab.classList.remove('drag-over-top', 'drag-over-bottom', 'drag-over-center'));
    tab.addEventListener('drop', (e) => {
      e.preventDefault(); const rect = tab.getBoundingClientRect(); const y = e.clientY - rect.top; tab.classList.remove('drag-over-top', 'drag-over-bottom', 'drag-over-center');
      if (tab !== draggedEl && draggedEl) {
        const draggedId = draggedEl.getAttribute('data-id'); const targetId = id; const draggedIndex = boards.findIndex(b => b.id === draggedId); const targetIndex = boards.findIndex(b => b.id === targetId);
        if (draggedIndex !== -1 && targetIndex !== -1) {
          const draggedBoard = boards[draggedIndex]; const targetBoard = boards[targetIndex];
          let currentParent = targetBoard.parentId; let isCircular = false; while (currentParent) { if (currentParent === draggedId) { isCircular = true; break; } const parentBoard = boards.find(b => b.id === currentParent); currentParent = parentBoard ? parentBoard.parentId : null; }
          if (!isCircular) {
            const [removed] = boards.splice(draggedIndex, 1);
            if (y < rect.height * 0.25) { removed.parentId = targetBoard.parentId; const newIdx = boards.findIndex(b => b.id === targetId); boards.splice(newIdx, 0, removed); }
            else if (y > rect.height * 0.75) { removed.parentId = targetBoard.parentId; const newIdx = boards.findIndex(b => b.id === targetId); boards.splice(newIdx + 1, 0, removed); }
            else { removed.parentId = targetBoard.id; boards.push(removed); }
            renderBoards(); requestSave();
          }
        }
      }
    });
    tab.addEventListener('click', (e) => {
      if (e.target.classList.contains('board-toggle')) { const isCollapsed = e.target.classList.toggle('collapsed'); const cc = document.getElementById(`children-${id}`); if (cc) cc.style.display = isCollapsed ? 'none' : 'block'; return; }
      if (e.target.classList.contains('board-delete')) { deleteBoard(id); return; }
      if (e.target.classList.contains('board-add-sub')) { const nb = { id: 'board_' + uid(), name: '新子白板', cards: [], connections: [], parentId: id }; boards.push(nb); switchBoard(nb.id); return; }
      if (e.target.classList.contains('board-drag-handle')) return; if (id !== currentBoardId) switchBoard(id);
    });
    const nameEl = tab.querySelector('.board-name');
    nameEl.addEventListener('blur', (e) => { const nn = e.target.innerText.trim(); if (nn) { const b = boards.find(x => x.id === id); if (b) b.name = nn; requestSave(); } else { e.target.innerText = boards.find(x => x.id === id).name; } });
    nameEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); nameEl.blur(); } });
  });
}

$('#btnAddBoard').addEventListener('click', () => { const nb = { id: 'board_' + uid(), name: '新白板', cards: [], connections: [], parentId: null }; boards.push(nb); switchBoard(nb.id); requestSave(); });

/* ---------- Full-project JSON backup / restore ---------- */
function exportBackup(){
  // flush in-memory board into the boards array before snapshotting
  const cur = boards.find(b => b.id === currentBoardId);
  if (cur) { cur.cards = cards; cur.connections = connections; }
  const payload = { app:'novel-whiteboard', version:1, exportedAt:new Date().toISOString(), currentBoardId, boards };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type:'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().slice(0,19).replace(/[:T]/g,'-');
  const a = document.createElement('a'); a.href=url; a.download=`小说白板备份_${stamp}.json`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  showToast(`已导出 ${boards.length} 个白板备份`);
}
function importBackup(file){
  const reader = new FileReader();
  reader.onload = () => {
    let data;
    try { data = JSON.parse(reader.result); }
    catch(e){ showToast('文件解析失败，不是有效的 JSON', 'error'); return; }
    const imported = Array.isArray(data) ? data : data.boards;
    if (!Array.isArray(imported) || imported.length === 0) { showToast('备份中没有可导入的白板数据', 'error'); return; }
    // basic normalization / validation
    const clean = imported.filter(b => b && typeof b === 'object').map(b => ({
      id: b.id || ('board_' + uid()),
      name: b.name || '导入白板',
      parentId: b.parentId || null,
      cards: Array.isArray(b.cards) ? b.cards : [],
      connections: Array.isArray(b.connections) ? b.connections : []
    }));
    if (!clean.length) { showToast('备份数据格式不正确', 'error'); return; }
    if (!confirm(`将导入 ${clean.length} 个白板，并覆盖当前全部白板。\n建议先点击 💾 导出现有数据作为备份。确定继续吗？`)) return;
    boards = clean;
    currentBoardId = (data.currentBoardId && clean.some(b=>b.id===data.currentBoardId)) ? data.currentBoardId : clean[0].id;
    const nb = boards.find(b => b.id === currentBoardId) || boards[0];
    cards = nb.cards || []; connections = nb.connections || []; selected = [];
    historyBoardId = null; ensureHistoryBoard();
    centerBoard(); renderBoards(); render(); requestSave();
    showToast(`已导入 ${clean.length} 个白板`);
  };
  reader.onerror = () => showToast('文件读取失败', 'error');
  reader.readAsText(file);
}
const _btnBackup=$('#btnBackup'); if(_btnBackup) _btnBackup.addEventListener('click', exportBackup);
const _btnImport=$('#btnImport'); if(_btnImport) _btnImport.addEventListener('click', ()=>$('#importFileInput').click());
const _importInput=$('#importFileInput');
if(_importInput) _importInput.addEventListener('change', (e)=>{ const f=e.target.files&&e.target.files[0]; if(f) importBackup(f); e.target.value=''; });

async function initData(preserveTab = false) {
  try {
    const res = await fetch('/api/whiteboard', { headers: { 'Authorization': 'Bearer ' + localStorage.getItem('auth_token') } });
    if (res.ok) {
      const data = await res.json();
      if (data.boards && data.boards.length > 0) { boards = data.boards.map(b => ({...b, parentId: b.parentId || null})); currentBoardId = (data.currentBoardId && boards.some(b => b.id === data.currentBoardId)) ? data.currentBoardId : boards[0].id; }
      else if (data.cards && data.cards.length > 0) { const db = { id: 'board_' + uid(), name: '默认白板', cards: data.cards, connections: data.connections || [], parentId: null }; boards = [db]; currentBoardId = db.id; }
      else { const db = { id: 'board_' + uid(), name: '默认白板', cards: [], connections: [], parentId: null }; boards = [db]; currentBoardId = db.id; }
      const cb = boards.find(b => b.id === currentBoardId) || boards[0]; cards = cb.cards || []; connections = cb.connections || [];
    }
  } catch (e) { console.warn('Server error, using empty data'); if (boards.length === 0) { boards = [{ id: 'board_' + uid(), name: '默认白板', cards: [], connections: [], parentId: null }]; currentBoardId = boards[0].id; } }
  isDataLoaded = true; 
  if (preserveTab) {
    await switchTab(currentTab);
  } else {
    await switchTab('novel'); 
  }
  await buildModelSelect();
}
initData();

const btnFetchData = $('#btnFetchData');
if (btnFetchData) {
  btnFetchData.addEventListener('click', async () => {
    btnFetchData.style.opacity = '0.5';
    await initData(true);
    showToast('数据已从服务器同步', 'success');
    btnFetchData.style.opacity = '1';
  });
}

/* ============================================================
   Tier 1 upgrades: Undo/Redo · Shortcuts · Search · Save status
   ============================================================ */

/* ---------- Save status indicator ---------- */
function setSaveStatus(state){
  const el = $('#saveStatus'); if(!el) return;
  if(state==='saving'){ el.textContent='● 保存中'; el.className='save-status saving'; }
  else if(state==='saved'){ el.textContent='✓ 已保存'; el.className='save-status saved'; }
  else if(state==='error'){ el.textContent='⚠ 未保存'; el.className='save-status error'; }
}
function saveNow(){
  if(!isDataLoaded) return;
  const cb = boards.find(b => b.id === currentBoardId);
  if(cb){ cb.cards = cards; cb.connections = connections; }
  clearTimeout(saveTimeout);
  setSaveStatus('saving');
  fetch('/api/whiteboard',{ method:'POST', headers:{ 'Content-Type':'application/json', 'Authorization':'Bearer ' + localStorage.getItem('auth_token') }, body:JSON.stringify({boards, currentBoardId}) })
    .then(()=>{ setSaveStatus('saved'); showToast('已保存'); })
    .catch(()=>{ setSaveStatus('error'); showToast('保存失败','error'); });
}

/* ---------- Undo / Redo (per-board snapshot history) ---------- */
let historyStack = [], redoStack = [], historyTimer = null, historyBoardId = null;
function snapshotState(){ return JSON.stringify({ cards, connections }); }
function ensureHistoryBoard(){
  if(historyBoardId !== currentBoardId){
    historyBoardId = currentBoardId;
    historyStack = [ snapshotState() ];
    redoStack = [];
    updateUndoButtons();
  }
}
function recordHistory(){
  if(typeof currentBoardId === 'undefined' || currentBoardId === null) return;
  if(historyBoardId !== currentBoardId){ ensureHistoryBoard(); return; }
  clearTimeout(historyTimer);
  historyTimer = setTimeout(()=>{
    const snap = snapshotState();
    if(historyStack.length && historyStack[historyStack.length-1] === snap) return;
    historyStack.push(snap);
    if(historyStack.length > 120) historyStack.shift();
    redoStack = [];
    updateUndoButtons();
  }, 300);
}
function restoreState(snap){
  let data; try { data = JSON.parse(snap); } catch(_) { return; }
  cards = data.cards || []; connections = data.connections || [];
  const b = boards.find(x => x.id === currentBoardId);
  if(b){ b.cards = cards; b.connections = connections; }
  selected = selected.filter(id => cards.some(c => c.id === id));
  render();                 // render() -> requestSave() -> recordHistory() (deduped, no-op)
  clearTimeout(historyTimer);
  updateUndoButtons();
}
function undo(){
  ensureHistoryBoard();
  if(historyStack.length <= 1){ showToast('没有可撤销的操作','error'); return; }
  redoStack.push(historyStack.pop());
  restoreState(historyStack[historyStack.length-1]);
  showToast('已撤销');
}
function redo(){
  ensureHistoryBoard();
  if(!redoStack.length){ showToast('没有可重做的操作','error'); return; }
  const snap = redoStack.pop();
  historyStack.push(snap);
  restoreState(snap);
  showToast('已重做');
}
function updateUndoButtons(){
  const u = $('#btnUndo'), r = $('#btnRedo');
  if(u) u.disabled = historyStack.length <= 1;
  if(r) r.disabled = redoStack.length === 0;
}

/* ---------- Multi-card actions ---------- */
let wbClipboard = [];
function deleteSelected(){
  if(!selected.length) return;
  const n = selected.length;
  cards = cards.filter(c => !selected.includes(c.id));
  connections = connections.filter(cn => !selected.includes(cn.from) && !selected.includes(cn.to));
  selected = [];
  if($('#aiPanel').style.display!=='none') updateAIPanel();
  render(); showToast(`已删除 ${n} 张卡片`);
}
function copySelected(){
  wbClipboard = cards.filter(c => selected.includes(c.id)).map(c => JSON.parse(JSON.stringify(c)));
  if(wbClipboard.length) showToast(`已复制 ${wbClipboard.length} 张卡片`);
}
function pasteClipboard(){
  if(!wbClipboard.length) return;
  const newSel = [];
  wbClipboard.forEach(c => { const nc = JSON.parse(JSON.stringify(c)); nc.id = uid(); nc.x = (nc.x||0)+40; nc.y = (nc.y||0)+40; cards.push(nc); newSel.push(nc.id); });
  selected = newSel;
  render(); showToast(`已粘贴 ${newSel.length} 张卡片`);
}
function duplicateSelected(){
  if(!selected.length) return;
  const src = cards.filter(c => selected.includes(c.id));
  const newSel = [];
  src.forEach(c => { const nc = JSON.parse(JSON.stringify(c)); nc.id = uid(); nc.x = (nc.x||0)+40; nc.y = (nc.y||0)+40; cards.push(nc); newSel.push(nc.id); });
  selected = newSel;
  render(); showToast(`已复制 ${newSel.length} 张卡片`);
}
function selectAllCards(){ selected = cards.map(c => c.id); if($('#aiPanel').style.display!=='none') updateAIPanel(); render(); }
function nudgeSelected(dx, dy){
  if(!selected.length) return;
  selected.forEach(id => { const c = cards.find(x => x.id===id); if(c){ c.x=(c.x||0)+dx; c.y=(c.y||0)+dy; } });
  render();
}
// One-click tidy layout: group cards into columns by type, stacked with estimated heights.
function autoArrangeCards(){
  if(!cards.length){ showToast('暂无卡片可整理','error'); return; }
  const groups={};
  cards.forEach(c=>{ (groups[c.type]=groups[c.type]||[]).push(c); });
  const cols=Object.keys(CARD_TYPES).filter(t=>groups[t]);
  Object.keys(groups).forEach(t=>{ if(!cols.includes(t)) cols.push(t); });
  const COL_W=340, X0=80, Y0=80, GAP=36;
  cols.forEach((t,ci)=>{
    let y=Y0;
    groups[t].forEach(c=>{
      c.x=X0+ci*COL_W; c.y=y;
      const descH=c.description?Math.min(120,Math.ceil((c.description.length||0)/22)*22+20):0;
      const traitH=(c.traits&&c.traits.length)?28:0;
      const childH=(c.expanded&&c.children&&c.children.length)?c.children.reduce((a,ch)=>a+Math.min(140,Math.ceil((ch.content||'').length/24)*22+40),0):0;
      y += 96+descH+traitH+childH+GAP;
    });
  });
  centerBoard(); render(); requestSave();
  showToast('已按类型整理布局（Ctrl+Z 可撤销）');
}

/* ---------- Card search & locate ---------- */
function searchCards(q){
  q = (q||'').trim().toLowerCase();
  document.querySelectorAll('.card.search-hit').forEach(el => el.classList.remove('search-hit'));
  if(!q) return [];
  const hits = cards.filter(c =>
    (c.name||'').toLowerCase().includes(q) ||
    (c.description||'').toLowerCase().includes(q) ||
    (Array.isArray(c.traits) ? c.traits.join(' ') : '').toLowerCase().includes(q)
  );
  hits.forEach(c => { const el = document.querySelector(`.card[data-id="${c.id}"]`); if(el) el.classList.add('search-hit'); });
  return hits;
}
function focusCard(card){
  const rect = $('#boardArea').getBoundingClientRect();
  offsetX = rect.width/2 - (card.x+140)*scale;
  offsetY = rect.height/2 - (card.y+40)*scale;
  selected = [card.id];
  render();
  searchCards($('#cardSearch') ? $('#cardSearch').value : '');
  const el = document.querySelector(`.card[data-id="${card.id}"]`);
  if(el){ el.classList.add('search-focus'); setTimeout(()=>el.classList.remove('search-focus'), 1300); }
}
function showSearchResults(hits, q){
  let box=$('#searchResults');
  if(!box){ const wrap=$('.wb-search'); if(!wrap) return; box=document.createElement('div'); box.id='searchResults'; box.className='search-results'; wrap.appendChild(box); }
  if(!q || !q.trim() || !hits.length){ box.style.display='none'; box.innerHTML=''; return; }
  box.innerHTML = hits.slice(0,12).map(c=>{ const t=CARD_TYPES[c.type]||{icon:'❓',label:'?'}; return `<div class="search-result-item" data-id="${c.id}"><span class="sr-icon">${t.icon}</span><span class="sr-name">${escHtml(c.name||'(无名)')}</span><span class="sr-type">${escHtml(t.label)}</span></div>`; }).join('')
    + (hits.length>12?`<div class="search-more">… 共 ${hits.length} 个匹配</div>`:'');
  box.style.display='block';
  box.querySelectorAll('.search-result-item').forEach(it=>it.addEventListener('mousedown',(e)=>{ e.preventDefault(); const c=cards.find(x=>x.id===it.dataset.id); if(c){ focusCard(c); box.style.display='none'; } }));
}
function hideSearchResults(){ const box=$('#searchResults'); if(box){ box.style.display='none'; } }
(function wireSearch(){
  const input = $('#cardSearch'); if(!input) return;
  input.addEventListener('input', () => { const hits=searchCards(input.value); showSearchResults(hits, input.value); });
  input.addEventListener('focus', () => { if(input.value.trim()){ const hits=searchCards(input.value); showSearchResults(hits, input.value); } });
  input.addEventListener('blur', () => { setTimeout(hideSearchResults, 150); });
  input.addEventListener('keydown', (e) => {
    if(e.key === 'Enter'){
      const hits = searchCards(input.value);
      if(hits.length){ focusCard(hits[0]); hideSearchResults(); showToast(`定位到「${hits[0].name||'卡片'}」· 共 ${hits.length} 个匹配`); }
      else if(input.value.trim()){ showToast('未找到匹配卡片','error'); }
    } else if(e.key === 'Escape'){ input.value=''; searchCards(''); hideSearchResults(); input.blur(); }
  });
})();

/* ---------- Undo/Redo buttons ---------- */
(function wireUndoRedo(){
  const u = $('#btnUndo'), r = $('#btnRedo');
  if(u) u.addEventListener('click', undo);
  if(r) r.addEventListener('click', redo);
  updateUndoButtons();
})();

/* ---------- Global keyboard shortcuts (novel canvas) ---------- */
document.addEventListener('keydown', (e) => {
  if(currentTab !== 'novel') return;
  const t = e.target;
  const typing = t && (t.tagName==='INPUT' || t.tagName==='TEXTAREA' || t.isContentEditable);
  const ctrl = e.ctrlKey || e.metaKey;
  if(typing){
    if(ctrl && (e.key==='s' || e.key==='S')){ e.preventDefault(); saveNow(); }
    return;
  }
  if(e.key === 'Escape'){
    if(connectMode){ connectMode=false; connectFrom=null; render(); return; }
    if(boxSelectMode){ boxSelectMode=false; render(); return; }
    if($('#aiPanel').style.display!=='none' || $('#timelinePanel').style.display!=='none' || $('#exportPanel').style.display!=='none'){
      $('#aiPanel').style.display='none'; $('#timelinePanel').style.display='none'; $('#exportPanel').style.display='none'; return;
    }
    if(selected.length){ selected=[]; render(); }
    return;
  }
  const modalOpen = $('#editModal').style.display!=='none' || $('#childEditModal').style.display!=='none';
  if(modalOpen) return;
  if(ctrl && (e.key==='z' || e.key==='Z')){ e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if(ctrl && (e.key==='y' || e.key==='Y')){ e.preventDefault(); redo(); return; }
  if(ctrl && (e.key==='s' || e.key==='S')){ e.preventDefault(); saveNow(); return; }
  if(ctrl && (e.key==='a' || e.key==='A')){ e.preventDefault(); selectAllCards(); return; }
  if(ctrl && (e.key==='c' || e.key==='C')){ copySelected(); return; }
  if(ctrl && (e.key==='v' || e.key==='V')){ e.preventDefault(); pasteClipboard(); return; }
  if(ctrl && (e.key==='d' || e.key==='D')){ e.preventDefault(); duplicateSelected(); return; }
  if(e.key === 'Delete'){ if(selected.length){ e.preventDefault(); deleteSelected(); } return; }
  if(e.key.startsWith('Arrow') && selected.length){
    e.preventDefault();
    const step = e.shiftKey ? 10 : 1;
    const map = { ArrowUp:[0,-step], ArrowDown:[0,step], ArrowLeft:[-step,0], ArrowRight:[step,0] };
    const d = map[e.key]; if(d) nudgeSelected(d[0], d[1]);
    return;
  }
});

/* ============================================================
   Tier 2 upgrades: Relationship graph · Type filter · Templates
   ============================================================ */

/* ---------- Type filter (layers) ---------- */
function updateFilterBtn(){ const b=$('#btnFilter'); if(b) b.classList.toggle('active', hiddenTypes.size>0); }
function buildFilterMenu(){
  const menu=$('#filterMenu'); if(!menu) return;
  const types=Object.entries(CARD_TYPES);
  menu.innerHTML =
    `<div class="pm-title">按类型显示</div>` +
    types.map(([k,t])=>`<label class="pm-row"><input type="checkbox" data-type="${k}" ${hiddenTypes.has(k)?'':'checked'}><span class="pm-dot" style="background:${t.color}"></span>${escHtml(t.label)}</label>`).join('') +
    `<div class="pm-actions"><button class="btn" id="fmAll">全选</button><button class="btn" id="fmNone">全不选</button></div>`;
  menu.querySelectorAll('input[data-type]').forEach(cb=>cb.addEventListener('change',()=>{
    if(cb.checked) hiddenTypes.delete(cb.dataset.type); else hiddenTypes.add(cb.dataset.type);
    updateFilterBtn(); render();
  }));
  const all=menu.querySelector('#fmAll'), none=menu.querySelector('#fmNone');
  if(all) all.onclick=()=>{ hiddenTypes.clear(); buildFilterMenu(); updateFilterBtn(); render(); };
  if(none) none.onclick=()=>{ Object.keys(CARD_TYPES).forEach(k=>hiddenTypes.add(k)); buildFilterMenu(); updateFilterBtn(); render(); };
}
function toggleFilterMenu(){
  const menu=$('#filterMenu'), btn=$('#btnFilter'); if(!menu||!btn) return;
  if(menu.style.display==='block'){ menu.style.display='none'; return; }
  buildFilterMenu();
  const r=btn.getBoundingClientRect();
  menu.style.left=Math.min(r.left, window.innerWidth-240)+'px'; menu.style.top=(r.bottom+6)+'px'; menu.style.display='block';
}

/* ---------- Templates ---------- */
const WB_TEMPLATES = {
  three_act: { label:'三幕结构', cards:[
      {type:'plot', name:'第一幕 · 开端', desc:'交代背景、登场人物与日常，并抛出引发故事的「激励事件」。', dx:0,   dy:0},
      {type:'plot', name:'第二幕 · 对抗', desc:'主角追求目标、不断遇到阻碍与升级冲突，迎来中点转折。', dx:300, dy:0},
      {type:'plot', name:'第三幕 · 结局', desc:'高潮决战与收束，人物完成弧光，主题落地。', dx:600, dy:0},
    ], conns:[[0,1,'related'],[1,2,'related']] },
  hero_journey: { label:'英雄之旅', cards:[
      {type:'plot', name:'平凡世界', desc:'主角的日常起点。', dx:0,   dy:0},
      {type:'plot', name:'冒险召唤', desc:'打破日常的契机。', dx:280, dy:-60},
      {type:'plot', name:'试炼之路', desc:'盟友、敌人与考验。', dx:560, dy:0},
      {type:'plot', name:'至暗时刻', desc:'最大危机与牺牲。', dx:280, dy:120},
      {type:'plot', name:'归来与蜕变', desc:'带着成长回归。', dx:560, dy:180},
    ], conns:[[0,1,'related'],[1,2,'related'],[2,3,'related'],[3,4,'related']] },
  character_set: { label:'人物关系组', cards:[
      {type:'character', name:'主角',   desc:'故事的核心视角人物。', dx:280, dy:0},
      {type:'character', name:'导师',   desc:'引导主角成长的人。', dx:0,   dy:-80},
      {type:'character', name:'挚友',   desc:'并肩同行的伙伴。',   dx:0,   dy:120},
      {type:'character', name:'反派',   desc:'与主角对立的力量。', dx:560, dy:0},
    ], conns:[[0,1,'mentor'],[0,2,'friend'],[0,3,'enemy']] },
};
function applyTemplate(key){
  const tpl=WB_TEMPLATES[key]; if(!tpl) return;
  const rect=$('#boardArea').getBoundingClientRect();
  const baseX=(rect.width/2 - offsetX)/scale - 300;
  const baseY=(rect.height/2 - offsetY)/scale - 80;
  const ids=[];
  tpl.cards.forEach(c=>{
    const id=uid(); ids.push(id);
    cards.push({ id, type:c.type, name:c.name, description:c.desc||'', x:baseX+c.dx, y:baseY+c.dy, children:[], expanded:true, traits:c.type==='character'?[]:undefined });
  });
  (tpl.conns||[]).forEach(([a,b,rel])=>{ if(ids[a]&&ids[b]) connections.push({ id:uid(), from:ids[a], to:ids[b], relation:rel||'related' }); });
  selected = ids.slice();
  render(); showToast(`已插入「${tpl.label}」模板`);
}
function toggleTemplateMenu(){
  const menu=$('#templateMenu'), btn=$('#btnTemplate'); if(!menu||!btn) return;
  if(menu.style.display==='block'){ menu.style.display='none'; return; }
  menu.innerHTML = `<div class="pm-title">插入剧情模板</div>` +
    Object.entries(WB_TEMPLATES).map(([k,t])=>`<button class="pm-item" data-tpl="${k}">📐 ${escHtml(t.label)} <span class="pm-item-meta">${t.cards.length} 张卡</span></button>`).join('');
  menu.querySelectorAll('.pm-item').forEach(b=>b.addEventListener('click',()=>{ applyTemplate(b.dataset.tpl); menu.style.display='none'; }));
  const r=btn.getBoundingClientRect();
  menu.style.left=Math.min(r.left, window.innerWidth-240)+'px'; menu.style.top=(r.bottom+6)+'px'; menu.style.display='block';
}

/* close popup menus on outside click */
document.addEventListener('mousedown',(e)=>{
  if(!e.target.closest('#filterMenu') && !e.target.closest('#btnFilter')){ const m=$('#filterMenu'); if(m) m.style.display='none'; }
  if(!e.target.closest('#templateMenu') && !e.target.closest('#btnTemplate')){ const m=$('#templateMenu'); if(m) m.style.display='none'; }
}, true);

/* ---------- Relationship graph ---------- */
let graphState = { nodes:[], edges:[] };
let graphDrag = null;
function computeGraphLayout(nodes, edges, W, H){
  const cx=W/2, cy=H/2, R=Math.min(W,H)*0.32;
  nodes.forEach((n,i)=>{ const a=2*Math.PI*i/Math.max(1,nodes.length); n.x=cx+Math.cos(a)*R; n.y=cy+Math.sin(a)*R; n.vx=0; n.vy=0; });
  const map={}; nodes.forEach(n=>map[n.id]=n);
  for(let it=0; it<320; it++){
    for(let i=0;i<nodes.length;i++) for(let j=i+1;j<nodes.length;j++){
      const a=nodes[i],b=nodes[j]; let dx=a.x-b.x, dy=a.y-b.y; let d2=dx*dx+dy*dy||0.01; let d=Math.sqrt(d2);
      const rep=9000/d2; const fx=dx/d*rep, fy=dy/d*rep; a.vx+=fx; a.vy+=fy; b.vx-=fx; b.vy-=fy;
    }
    edges.forEach(e=>{ const a=map[e.from], b=map[e.to]; if(!a||!b) return; let dx=b.x-a.x, dy=b.y-a.y; let d=Math.sqrt(dx*dx+dy*dy)||0.01; const k=(d-160)*0.03; const fx=dx/d*k, fy=dy/d*k; a.vx+=fx; a.vy+=fy; b.vx-=fx; b.vy-=fy; });
    nodes.forEach(n=>{ n.vx+=(cx-n.x)*0.003; n.vy+=(cy-n.y)*0.003; n.x+=Math.max(-30,Math.min(30,n.vx)); n.y+=Math.max(-30,Math.min(30,n.vy)); n.vx*=0.82; n.vy*=0.82; n.x=Math.max(50,Math.min(W-50,n.x)); n.y=Math.max(50,Math.min(H-60,n.y)); });
  }
}
function graphDims(){ const p=$('#graphPanel').getBoundingClientRect(); return { W:Math.max(400,p.width), H:Math.max(300,p.height-52) }; }
function buildGraph(relayout){
  const svg=$('#graphSvg'); const empty=$('#graphEmpty'); if(!svg) return;
  const visible=cards.filter(isCardVisible);
  if(!visible.length){ svg.innerHTML=''; if(empty) empty.style.display='flex'; renderGraphLegend(); return; }
  if(empty) empty.style.display='none';
  const { W, H }=graphDims();
  const edges=connections.filter(cn=>visible.some(c=>c.id===cn.from)&&visible.some(c=>c.id===cn.to));
  if(relayout || graphState.nodes.length!==visible.length){
    graphState.nodes=visible.map(c=>({ id:c.id, name:c.name, type:c.type }));
    computeGraphLayout(graphState.nodes, edges, W, H);
  }
  graphState.edges=edges;
  drawGraph();
  renderGraphLegend();
}
function drawGraph(){
  const svg=$('#graphSvg'); if(!svg) return;
  const { W, H }=graphDims();
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  const map={}; graphState.nodes.forEach(n=>map[n.id]=n);
  let edgeHtml='', nodeHtml='';
  graphState.edges.forEach(e=>{
    const a=map[e.from], b=map[e.to]; if(!a||!b) return;
    const rel=RELATIONS.find(r=>r.value===e.relation)||RELATIONS[0];
    const mx=(a.x+b.x)/2, my=(a.y+b.y)/2;
    const dash=e.relation==='enemy'?' stroke-dasharray="7,5"':'';
    edgeHtml+=`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${rel.color}" stroke-width="2.5" opacity="0.85"${dash}/>`;
    edgeHtml+=`<text x="${mx}" y="${my-4}" text-anchor="middle" font-size="11" font-weight="700" fill="${rel.color}" style="paint-order:stroke;stroke:var(--card,#fff);stroke-width:3px">${escHtml(rel.label)}</text>`;
  });
  graphState.nodes.forEach(n=>{
    const t=CARD_TYPES[n.type]||{color:'#bbb',border:'#999',icon:'❓'};
    nodeHtml+=`<g class="gnode" data-node="${n.id}" transform="translate(${n.x},${n.y})">`+
      `<circle r="24" fill="${t.color}" stroke="${t.border||t.color}" stroke-width="2.5"/>`+
      `<text text-anchor="middle" dy="7" font-size="20">${t.icon||''}</text>`+
      `<text text-anchor="middle" y="42" font-size="12" font-weight="800" style="fill:var(--t1,#1D1D1F);paint-order:stroke;stroke:var(--card,#fff);stroke-width:3.5px">${escHtml((n.name||'').slice(0,10))}</text>`+
      `</g>`;
  });
  svg.innerHTML=edgeHtml+nodeHtml;
}
function renderGraphLegend(){
  const el=$('#graphLegend'); if(!el) return;
  el.innerHTML=RELATIONS.map(r=>`<span class="glegend-item"><span class="glegend-dot" style="background:${r.color}"></span>${escHtml(r.label)}</span>`).join('');
}
function openGraph(){ const p=$('#graphPanel'); if(!p) return; p.style.display='flex'; buildGraph(true); }
function closeGraph(){ const p=$('#graphPanel'); if(p) p.style.display='none'; }

(function wireTier2(){
  const bg=$('#btnGraph'); if(bg) bg.addEventListener('click', openGraph);
  const gc=$('#graphClose'); if(gc) gc.addEventListener('click', closeGraph);
  const gr=$('#graphRelayout'); if(gr) gr.addEventListener('click', ()=>buildGraph(true));
  const bf=$('#btnFilter'); if(bf) bf.addEventListener('click', toggleFilterMenu);
  const bt=$('#btnTemplate'); if(bt) bt.addEventListener('click', toggleTemplateMenu);
  const bar=$('#btnArrange'); if(bar) bar.addEventListener('click', autoArrangeCards);
  const svg=$('#graphSvg');
  if(svg){
    svg.addEventListener('mousedown',(e)=>{ const g=e.target.closest('.gnode'); if(!g) return; graphDrag=graphState.nodes.find(n=>n.id===g.dataset.node); e.preventDefault(); });
    svg.addEventListener('dblclick',(e)=>{ const g=e.target.closest('.gnode'); if(!g) return; const card=cards.find(c=>c.id===g.dataset.node); if(card){ closeGraph(); setTimeout(()=>focusCard(card),60); } });
  }
  document.addEventListener('mousemove',(e)=>{
    if(!graphDrag) return;
    const svg=$('#graphSvg'); const rect=svg.getBoundingClientRect(); const vb=svg.viewBox.baseVal;
    if(!vb.width) return;
    graphDrag.x=(e.clientX-rect.left)/rect.width*vb.width;
    graphDrag.y=(e.clientY-rect.top)/rect.height*vb.height;
    drawGraph();
  });
  document.addEventListener('mouseup',()=>{ graphDrag=null; });
})();

/* ============================================================
   Tier 3 upgrades: Export+, Writing stats, AI analysis
   ============================================================ */

/* ---------- Writing statistics ---------- */
function computeStats(){
  let chars=0;
  cards.forEach(c=>{
    chars += (c.name||'').length + (c.description||'').length;
    (c.traits||[]).forEach(t=>chars += (t||'').length);
    (c.children||[]).forEach(ch=>chars += (ch.content||'').length);
  });
  const byType={};
  cards.forEach(c=>{ byType[c.type]=(byType[c.type]||0)+1; });
  return { chars, cardCount:cards.length, connCount:connections.length, byType };
}
function fmtNum(n){ return n>=1000 ? (n/1000).toFixed(1)+'k' : String(n); }
function getWordGoal(){ return parseInt(localStorage.getItem('wb_word_goal')||'0')||0; }
function updateWordStat(){
  const el=$('#wordStat'); if(!el) return;
  const s=computeStats();
  const goal=getWordGoal();
  el.classList.add('clickable');
  if(goal>0){
    const pct=Math.min(100,Math.round(s.chars/goal*100));
    const done=s.chars>=goal;
    el.classList.toggle('goal-done',done);
    el.innerHTML=`✍ ${fmtNum(s.chars)}/${fmtNum(goal)} 字 · <span class="goal-pct">${pct}%</span> · ${s.cardCount} 卡`;
    el.title=done?`已达成写作目标 🎉（点击修改）`:'点击修改写作目标';
  } else {
    el.classList.remove('goal-done');
    el.textContent=`✍ ${fmtNum(s.chars)} 字 · ${s.cardCount} 卡`;
    el.title='点击设置写作目标字数';
  }
}
(function wireWordGoal(){
  const el=$('#wordStat'); if(!el) return;
  el.addEventListener('click', ()=>{
    const cur=getWordGoal()||'';
    const v=prompt('设置写作目标字数（留空则取消目标）：', cur);
    if(v===null) return;
    const n=parseInt(v)||0;
    if(n>0){ localStorage.setItem('wb_word_goal',String(n)); showToast(`已设写作目标 ${n} 字`); }
    else { localStorage.removeItem('wb_word_goal'); showToast('已取消写作目标'); }
    updateWordStat();
  });
})();
function updateExportStats(){
  const el=$('#exportStats'); if(!el) return;
  const s=computeStats();
  const types=Object.entries(s.byType).map(([k,v])=>`${(CARD_TYPES[k]||{label:k}).label} ${v}`).join(' · ') || '无';
  el.textContent=`总字数 ${s.chars} · 卡片 ${s.cardCount}（${types}）· 关系 ${s.connCount}`;
}

/* ---------- Export: format toggle + download ---------- */
function setExportFormat(f){
  exportFormat = f==='md' ? 'md' : 'text';
  document.querySelectorAll('.export-fmt-btn').forEach(b=>b.classList.toggle('active', b.dataset.fmt===exportFormat));
  renderExport();
}
function downloadExport(){
  const ext = exportFormat==='md' ? 'md' : 'txt';
  const text = $('#exportPre').textContent || '';
  const bname = ((boards.find(b=>b.id===currentBoardId)||{}).name || 'whiteboard').replace(/[\\/:*?"<>|]/g,'_');
  const blob = new Blob([text], { type:'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href=url; a.download=`${bname}.${ext}`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  showToast(`已下载 ${bname}.${ext}`);
}

/* ---------- Export relationship graph as PNG ---------- */
function exportGraphPNG(){
  const svg=$('#graphSvg');
  if(!svg || !(graphState.nodes && graphState.nodes.length)){ showToast('关系图为空','error'); return; }
  const vb=svg.viewBox.baseVal;
  const W=Math.round(vb.width)||svg.clientWidth||1000, H=Math.round(vb.height)||svg.clientHeight||700;
  const clone=svg.cloneNode(true);
  clone.setAttribute('xmlns','http://www.w3.org/2000/svg');
  clone.setAttribute('width',W); clone.setAttribute('height',H);
  const rect=document.createElementNS('http://www.w3.org/2000/svg','rect');
  rect.setAttribute('width',W); rect.setAttribute('height',H); rect.setAttribute('fill','#ffffff');
  clone.insertBefore(rect, clone.firstChild);
  const xml=new XMLSerializer().serializeToString(clone);
  const url=URL.createObjectURL(new Blob([xml],{type:'image/svg+xml;charset=utf-8'}));
  const img=new Image();
  img.onload=()=>{
    const sf=2; const canvas=document.createElement('canvas'); canvas.width=W*sf; canvas.height=H*sf;
    const ctx=canvas.getContext('2d'); ctx.scale(sf,sf); ctx.drawImage(img,0,0);
    URL.revokeObjectURL(url);
    canvas.toBlob(b=>{ const u=URL.createObjectURL(b); const a=document.createElement('a'); a.href=u; a.download='关系图谱.png'; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(()=>URL.revokeObjectURL(u),1000); showToast('关系图已导出 PNG'); });
  };
  img.onerror=()=>{ URL.revokeObjectURL(url); showToast('导出失败','error'); };
  img.src=url;
}

/* ---------- AI analysis (consistency / plot ideas) ---------- */
function boardContextText(){
  const chars=cards.filter(c=>c.type==='character');
  const others=cards.filter(c=>c.type!=='character');
  let s='';
  if(chars.length){ s+='【人物】\n'+chars.map(c=>`- ${c.name}：${c.description||'无'}${c.traits?.length?'（'+c.traits.join('、')+'）':''}`).join('\n')+'\n\n'; }
  if(others.length){ s+='【情节/场景/设定】\n'+others.map(c=>{const tp=CARD_TYPES[c.type]||{label:''};return `- [${tp.label}] ${c.name}：${c.description||'无'}`;}).join('\n')+'\n\n'; }
  if(connections.length){ s+='【关系】\n'+connections.map(cn=>{const f=cards.find(c=>c.id===cn.from),t=cards.find(c=>c.id===cn.to),r=RELATIONS.find(x=>x.value===cn.relation);return f&&t?`- ${f.name} —${r?.label||'关联'}→ ${t.name}`:'';}).filter(Boolean).join('\n'); }
  return s.trim();
}
async function runAIAnalysis(kind){
  const ctxText=boardContextText();
  if(!ctxText){ showToast('白板暂无内容可分析','error'); return; }
  let sys, usr;
  if(kind==='conflict'){
    sys='你是一位严谨的小说责编。请根据提供的人物设定、情节与关系，找出其中可能存在的设定矛盾、逻辑冲突或前后不一致之处，并给出具体的修改建议。请用条目清晰列出，没有问题也请说明。';
  } else {
    sys='你是一位资深的小说策划。请根据提供的人物、情节与关系，指出潜在的剧情漏洞，并给出 3-5 条接下来可以发展的剧情方向建议。请用条目清晰列出。';
  }
  usr='以下是当前小说素材：\n\n'+ctxText;
  const label = kind==='conflict' ? '设定矛盾检测' : '剧情建议';
  const btns=[$('#btnAnalyzeConflict'), $('#btnAnalyzePlot')];
  btns.forEach(b=>{ if(b) b.disabled=true; });
  showToast(label+' 中…');
  await streamResult(sys, usr, label, null);
  btns.forEach(b=>{ if(b) b.disabled=false; });
}
async function openAIPanelForAnalyze(){
  $('#aiPanel').style.display=''; $('#timelinePanel').style.display='none'; $('#exportPanel').style.display='none';
  const gp=$('#graphPanel'); if(gp) gp.style.display='none';
  await updateAIPanel();
}

(function wireTier3(){
  document.querySelectorAll('.export-fmt-btn').forEach(b=>b.addEventListener('click',()=>setExportFormat(b.dataset.fmt)));
  const dl=$('#exportDownload'); if(dl) dl.addEventListener('click', downloadExport);
  const ge=$('#graphExport'); if(ge) ge.addEventListener('click', exportGraphPNG);
  const ba=$('#btnAnalyze'); if(ba) ba.addEventListener('click', openAIPanelForAnalyze);
  const bc=$('#btnAnalyzeConflict'); if(bc) bc.addEventListener('click', ()=>runAIAnalysis('conflict'));
  const bp=$('#btnAnalyzePlot'); if(bp) bp.addEventListener('click', ()=>runAIAnalysis('plot'));
})();

/* ---------- Dark / light theme ---------- */
function applyWbTheme(theme){
  const dark = theme==='dark';
  document.body.classList.toggle('dark', dark);
  const btn=document.getElementById('wbThemeToggle');
  if(btn){ btn.textContent = dark ? '☀️' : '🌙'; btn.title = dark ? '切换浅色模式' : '切换深色模式'; }
}
function toggleWbTheme(){
  const next = document.body.classList.contains('dark') ? 'light' : 'dark';
  try { localStorage.setItem('wb_theme', next); } catch(e) {}
  applyWbTheme(next);
}
applyWbTheme((function(){ try { return localStorage.getItem('wb_theme') || 'light'; } catch(e) { return 'light'; } })());
