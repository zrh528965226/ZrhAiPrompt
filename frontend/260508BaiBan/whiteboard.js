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
      board.style.backgroundImage='radial-gradient(circle,#e2e8f0 1px,transparent 1px)';
      board.style.backgroundSize=`${24*scale}px ${24*scale}px`;
      board.style.backgroundPosition=`${offsetX}px ${offsetY}px`;
    }
    const zoomLabel = $('#zoomLabel'); if(zoomLabel) zoomLabel.textContent=Math.round(scale*100)+'%';
    const emptyState = $('#emptyState'); if(emptyState) emptyState.style.display=cards.length===0?'':'none';
    inner.querySelectorAll('.card').forEach(el=>el.remove());
    cards.forEach(card=>{
      const t=CARD_TYPES[card.type]||{label:'未知',icon:'❓',color:'#cccccc',border:'#999999'};
      const el=document.createElement('div');
      el.className='card'+(selected.includes(card.id)?' selected':'');
      el.dataset.id=card.id;el.style.left=card.x+'px';el.style.top=card.y+'px';
      if(!selected.includes(card.id))el.style.borderColor=t.border;
      let chHTML='';
      if(card.children&&card.children.length>0){
        if(card.expanded){
          chHTML=`<div class="card-children" style="border-top:1px solid ${t.border}33">${card.children.map((ch,ci)=>`<div class="card-child" data-card-id="${card.id}" data-child-idx="${ci}" style="border-left:3px solid ${t.border}"><div class="child-actions"><button class="child-action-btn child-copy-btn" data-card-id="${card.id}" data-child-idx="${ci}" title="复制">📋</button><button class="child-action-btn child-edit-btn" data-card-id="${card.id}" data-child-idx="${ci}" title="编辑">✎</button><button class="child-action-btn child-del-btn" data-card-id="${card.id}" data-child-idx="${ci}" title="删除">✕</button></div><div class="child-style">${escHtml(ch.style||'AI 生成')}</div><div class="child-content">${escHtml(ch.content)}</div></div>`).join('')}</div>`;
        }
      }
      let trHTML='';
      if(card.traits&&Array.isArray(card.traits)&&card.traits.length){trHTML=`<div class="traits">${card.traits.map(tr=>`<span class="trait-tag" style="background:${t.color}33;color:${t.color}">${escHtml(tr)}</span>`).join('')}</div>`;}
      const hasChildren=card.children&&card.children.length>0;
      const expandBtn=hasChildren?`<button class="toggle-expand" data-id="${card.id}" title="${card.expanded?'收起':'展开'}">${card.expanded?'▾':'▸ '+card.children.length}</button>`:'';
      el.innerHTML=`<div class="card-header" style="background:linear-gradient(135deg,${t.color}22,${t.border}18);border-bottom:1px solid ${t.border}44"><span class="icon">${t.icon}</span><span class="type-label" style="color:${t.color}">${t.label}</span><span class="spacer"></span>${expandBtn}<button class="copy-card-btn" data-id="${card.id}" title="复制">📋</button><button class="edit-btn" data-id="${card.id}">✎</button><button class="del-btn" data-id="${card.id}">✕</button></div><div class="card-body"><div class="name">${escHtml(card.name)}</div>${card.description?`<div class="desc">${escHtml(card.description)}</div>`:''}${trHTML}</div>${chHTML}`;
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
    bg.setAttribute('rx',11);bg.setAttribute('fill','#FFF0F3cc');bg.setAttribute('stroke',rel.color);bg.setAttribute('stroke-width','1');
    bg.style.pointerEvents='all';bg.style.cursor='pointer';
    bg.addEventListener('click', showMenu);
    g.appendChild(bg);
    const text=document.createElementNS('http://www.w3.org/2000/svg','text');
    text.setAttribute('x',mx);text.setAttribute('y',my-8);text.setAttribute('text-anchor','middle');
    text.setAttribute('fill',rel.color);text.setAttribute('font-size','12');text.setAttribute('font-weight','600');
    text.setAttribute('font-family',"'Noto Serif SC', serif");text.textContent=rel.label;
    text.style.pointerEvents='all';text.style.cursor='pointer';
    text.addEventListener('click', showMenu);
    g.appendChild(text);svg.appendChild(g);
  });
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
    render();
  }
  if(panning){offsetX=panOX+(e.clientX-panStartX);offsetY=panOY+(e.clientY-panStartY);render();}
  if(boxSelecting){
    const x = Math.min(e.clientX, boxStartX); const y = Math.min(e.clientY, boxStartY); const w = Math.abs(e.clientX - boxStartX); const h = Math.abs(e.clientY - boxStartY);
    const sbox = $('#selectionBox'); sbox.style.left = x + 'px'; sbox.style.top = y + 'px'; sbox.style.width = w + 'px'; sbox.style.height = h + 'px';
  }
});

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
  dragging=null;panning=false;boxSelecting=false;board.classList.remove('panning');document.body.style.userSelect='';
});

board.addEventListener('wheel',e=>{e.preventDefault();scale=Math.min(2,Math.max(0.3,scale-e.deltaY*0.001));render();},{passive:false});

board.addEventListener('contextmenu',e=>{
  e.preventDefault();
  const cardEl=e.target.closest('.card');
  if(cardEl){ rightClickSourceCard=cardEl.dataset.id; } else { rightClickSourceCard=null; }
  showCtxMenu(e.clientX,e.clientY);
});

function showCtxMenu(x,y){
  const menu=$('#ctxMenu');menu.style.left=x+'px';menu.style.top=y+'px';menu.style.display='';
  const cats = config.cardCategories || ['默认分类'];
  let html = '';
  cats.forEach(cat => {
    const typesInCat = Object.entries(CARD_TYPES).filter(([k,t]) => (t.category || '默认分类') === cat);
    if (typesInCat.length === 0) return;
    html += `<div class="ctx-item"><button>📁 ${escHtml(cat)} <span>▶</span></button><div class="ctx-sub-menu">${typesInCat.map(([k,t]) => `<button class="ctx-add-card-btn" data-type="${k}"><span style="font-size:18px; margin-right: 6px;">${t.icon}</span><span style="flex:1; text-align: left;">${t.label}卡片</span><span class="dot" style="background:${t.color}; margin-left: 12px;"></span></button>`).join('')}</div></div>`;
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

function showConnEditMenu(x,y,connId){
  currentEditConnId=connId; const menu=$('#connEditMenu'); menu.style.left=x+'px'; menu.style.top=y+'px'; menu.style.display='';
  let html=`<div style="padding:4px 12px;font-size:12px;color:#8B7B7D;border-bottom:1px solid var(--border);margin-bottom:4px;">修改关系</div>`;
  html+=RELATIONS.map(r=>`<button data-val="${r.value}"><span class="dot" style="background:${r.color}"></span>${r.label}</button>`).join('');
  html+=`<div style="border-top:1px solid var(--border);margin-top:4px;padding-top:4px;"><button id="btnConnDel" style="color:#FF4757;justify-content:center;">🗑 解除关系</button></div>`;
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

$('#zoomIn').addEventListener('click',()=>{scale=Math.min(2,scale+0.15);render();});
$('#zoomOut').addEventListener('click',()=>{scale=Math.max(0.3,scale-0.15);render();});

function openEdit(id){ editingCardId=id;const card=cards.find(c=>c.id===id);if(!card)return;$('#editModalTitle').textContent='编辑卡片';$('#editName').value=card.name;$('#editDesc').value=card.description||'';$('#editTraits').value=(card.traits||[]).join('、');$('#editModal').style.display='';setTimeout(()=>$('#editName').focus(),50); }
$('#editCancel').addEventListener('click',()=>{$('#editModal').style.display='none';editingCardId=null;});
$('#editSave').addEventListener('click',()=>{ if(!editingCardId)return;const card=cards.find(c=>c.id===editingCardId);if(card){card.name=$('#editName').value||card.name;card.description=$('#editDesc').value;const raw=$('#editTraits').value;if(raw)card.traits=raw.split(/[,，、]/).map(s=>s.trim()).filter(Boolean);else if(card.type==='character')card.traits=[];}$('#editModal').style.display='none';editingCardId=null;render();showToast('卡片保存成功！', 'success'); });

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
  const ctx=$('#aiContext');ctx.innerHTML=''; const selCards=cards.filter(c=>selected.includes(c.id)); const charCards=selCards.filter(c=>c.type==='character'); const otherCards=selCards.filter(c=>c.type!=='character');
  if(charCards.length>0){
    const div=document.createElement('div');div.className='ai-ctx-block';
    div.innerHTML=`<div class="ai-ctx-label">👤 人物设定（自动注入）</div><div class="ai-ctx-content">${charCards.map(c=>`<b>${escHtml(c.name)}</b>：${escHtml(c.description||'暂无描述')}${c.traits?.length?' · '+c.traits.join('、'):''}`).join('<br>')}</div>`;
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

async function callAI(sys,usr){
  const modelKey=$('#aiModelSelect').value;
  if(modelKey==='none') throw new Error('请先在 AllApi 中配置文本模型和 API Key');
  const selOption = $('#aiModelSelect').options[$('#aiModelSelect').selectedIndex];
  const providerKey = selOption.dataset.provider;
  const aiCfg = config.ai_config || {};

  if(providerKey === 'deepseek') {
    const key = aiCfg.deepseekKey || config.deepseek.key;
    const baseUrl = config.deepseek.url.replace(/\/+$/,'')+'/chat/completions';
    const r=await fetch(baseUrl,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+key},
      body:JSON.stringify({model:modelKey,messages:[{role:'system',content:sys},{role:'user',content:usr}],max_tokens:2000,temperature:0.8})});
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
    const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+key},
      body:JSON.stringify({model:modelKey,messages:[{role:'system',content:sys},{role:'user',content:usr}],tokens_to_generate:2000,temperature:0.8})});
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
      body = { model: modelKey, messages: [{role:'system',content:sys},{role:'user',content:usr}], max_tokens: 2000, temperature: 0.8 };
    } else if (m.protocol === 'anthropic') {
      body = { model: modelKey, max_tokens: 2000, messages: [{role:'user',content:usr}], temperature: 0.8, system: sys };
    } else if (m.protocol === 'gemini') {
      body = { contents: [{ parts: [{ text: `System: ${sys}` }, { text: usr }] }] };
    }
    
    const r = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
    const d = await r.json();
    
    if (m.protocol === 'openai') {
      if (d.error) throw new Error(d.error.message || JSON.stringify(d.error));
      return d.choices?.[0]?.message?.content || '生成失败';
    } else if (m.protocol === 'anthropic') {
      if (d.error) throw new Error(d.error.message || JSON.stringify(d.error));
      return d.content?.[0]?.text || '生成失败';
    } else if (m.protocol === 'gemini') {
      if (d.error) throw new Error(d.error.message || JSON.stringify(d.error));
      return d.candidates?.[0]?.content?.parts?.[0]?.text || '生成失败';
    }
  }
  throw new Error('未知的 API Provider');
}

$('#aiSubmit').addEventListener('click',async()=>{
  if(selected.length===0)return; const modelKey=$('#aiModelSelect').value; if(modelKey==='none'){showAIResult({content:'❌ 请先在 AllApi 中配置文本模型和 API Key',style:'配置缺失'});return;}
  const btn=$('#aiSubmit');btn.textContent='生成中...';btn.style.cursor='wait';btn.disabled=true;
  const selCards=cards.filter(c=>selected.includes(c.id)); const charCards=selCards.filter(c=>c.type==='character'); const otherCards=selCards.filter(c=>c.type!=='character');
  let sys='你是一位专业的小说写作助手。请根据提供的人物设定和内容上下文来生成高质量的小说文案。';
  if(charCards.length>0){ sys+='\n\n【人物设定】\n'+charCards.map(c=>`角色「${c.name}」：${c.description||'暂无描述'}${c.traits?.length?`，特征：${c.traits.join('、')}`:''}`).join('\n'); }
  let usr=''; if(otherCards.length>0){ usr+='【内容上下文】\n'+otherCards.map(c=>{const tp=CARD_TYPES[c.type]||{label:'未知'};return `[${tp.label}] ${c.name}：${c.description||'暂无描述'}`;}).join('\n')+'\n\n'; }
  const style=AI_STYLES.find(s=>s.value===aiStyleValue); const userInput=$('#aiInput').value.trim(); usr+=style.prompt+'。'; if(userInput)usr+='\n\n补充要求：'+userInput;
  try{const text=await callAI(sys,usr);showAIResult({content:text,style:style.label});} catch(err){showAIResult({content:'请求失败：'+err.message,style:'错误'});}
  btn.textContent='改写';btn.style.cursor='pointer';btn.disabled=false;
});

function showAIResult(result){
  const c=$('#aiResults'),div=document.createElement('div');div.className='ai-result';
  div.innerHTML=`<div class="result-header"><span class="result-style">${escHtml(result.style)}</span><span style="flex:1"></span><button class="result-apply">应用到卡片 ↓</button></div><div class="result-content">${escHtml(result.content)}</div>`;
  div.querySelector('.result-apply').addEventListener('click',()=>{
    if (selected.length > 1) {
      const validSelected = selected.map(id => cards.find(c => c.id === id)).filter(Boolean); if (validSelected.length === 0) return;
      let minX = Infinity, maxX = -Infinity, maxY = -Infinity;
      validSelected.forEach(c => { minX = Math.min(minX, c.x); maxX = Math.max(maxX, c.x); maxY = Math.max(maxY, c.y); });
      const newCard = { id: 'card_' + uid(), type: 'plot', name: 'AI 综合生成', description: '', children: [{content: result.content, style: result.style}], expanded: true, x: minX + (maxX - minX) / 2, y: maxY + 250 };
      cards.push(newCard);
      validSelected.forEach(c => { connections.push({ id: 'conn_' + uid(), from: c.id, to: newCard.id, relation: RELATIONS.length > 0 ? RELATIONS[0].value : 'related' }); });
      selected = [newCard.id]; render(); requestSave();
    } else {
      const targets=selected.filter(id=>{const c=cards.find(card=>card.id===id);return c&&c.type!=='character';});
      const tid=targets.length>0?targets[0]:selected[0];if(!tid)return;
      const card=cards.find(c=>c.id===tid);if(card){if(!card.children)card.children=[];card.children.push({content:result.content,style:result.style});card.expanded=true;render();requestSave();}
    }
  });
  c.prepend(div);
}

function renderTimeline(){
  const body=$('#tlBody'),pCards=cards.filter(c=>['plot','dialogue','scene'].includes(c.type)),chCards=cards.filter(c=>c.type==='character');
  if(!pCards.length){body.innerHTML='<div style="color:#666;text-align:center;margin-top:60px">暂无情节/场景/对话卡片</div>';return;}
  body.innerHTML=pCards.map((card,i)=>{
    const t=CARD_TYPES[card.type]||{label:'未知'};
    const rChars=connections.filter(cn=>cn.from===card.id||cn.to===card.id).map(cn=>{const oid=cn.from===card.id?cn.to:cn.from;return chCards.find(c=>c.id===oid);}).filter(Boolean);
    const chHTML=rChars.length?`<div class="tl-chars">${rChars.map(ch=>`<span class="tl-char-tag">👤 ${escHtml(ch.name)}</span>`).join('')}</div>`:'';
    const cdHTML=(card.children&&card.children.length)?`<div style="margin-top:8px;padding-left:10px;border-left:2px solid var(--border)">${card.children.map(ch=>`<div style="font-size:12px;color:var(--text-secondary);margin-bottom:4px;line-height:1.6">${escHtml(ch.content)}</div>`).join('')}</div>`:'';
    return `<div class="tl-item"><div class="tl-left"><div class="tl-dot" style="background:${t.color}">${t.icon}</div>${i<pCards.length-1?'<div class="tl-line"></div>':''}</div><div class="tl-right"><div class="tl-name">${escHtml(card.name)}</div>${card.description?`<div class="tl-desc">${escHtml(card.description)}</div>`:''}${chHTML}${cdHTML}</div></div>`;
  }).join('');
}

function renderExport(){
  const chars=cards.filter(c=>c.type==='character'),others=cards.filter(c=>c.type!=='character');
  let t='═══ 小说素材导出 ═══\n\n';
  if(chars.length){t+='【人物设定】\n';chars.forEach(c=>{t+=`\n◆ ${c.name}\n`;if(c.description)t+=`  ${c.description}\n`;if(c.traits?.length)t+=`  特征: ${c.traits.join('、')}\n`;if(c.children?.length)c.children.forEach(ch=>{t+=`  [${ch.style||'AI'}] ${ch.content}\n`;});});}
  if(others.length){t+='\n【内容卡片】\n';others.forEach(c=>{const tp=CARD_TYPES[c.type]||{label:'未知'};t+=`\n◆ [${tp.label}] ${c.name}\n`;if(c.description)t+=`  ${c.description}\n`;if(c.children?.length)c.children.forEach(ch=>{t+=`  [${ch.style||'AI'}] ${ch.content}\n`;});});}
  if(connections.length){t+='\n【关系网络】\n';connections.forEach(cn=>{const from=cards.find(c=>c.id===cn.from),to=cards.find(c=>c.id===cn.to),rel=RELATIONS.find(r=>r.value===cn.relation);if(from&&to)t+=`  ${from.name} —[${rel?.label||'关联'}]→ ${to.name}\n`;});}
  $('#exportPre').textContent=t;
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
    const urls = { 'admin': 'admin.html', 'pageB': 'pageB.html', 'pageC': 'pageC.html', 'pageD': 'pageD.html' };
    if(urls[tab]) frame.src = urls[tab];
  }
  $('#aiPanel').style.display='none'; $('#timelinePanel').style.display='none'; $('#exportPanel').style.display='none';
}
$$('.nav-tab').forEach(t=>t.addEventListener('click',()=>switchTab(t.dataset.tab)));

let saveTimeout=null, isDataLoaded=false;
function requestSave(){
  if(!isDataLoaded)return;
  const currentBoard = boards.find(b => b.id === currentBoardId);
  if (currentBoard) { currentBoard.cards = cards; currentBoard.connections = connections; }
  clearTimeout(saveTimeout);
  saveTimeout=setTimeout(()=>{ fetch('/api/whiteboard',{ method:'POST', headers:{ 'Content-Type':'application/json', 'Authorization':'Bearer ' + localStorage.getItem('auth_token') }, body:JSON.stringify({boards, currentBoardId}) }).catch(e=>console.error('Save failed:',e)); }, 100);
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
