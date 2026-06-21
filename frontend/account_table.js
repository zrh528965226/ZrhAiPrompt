const accountManager = {
    lists: [],
    editingLists: new Set(),

    async init() {
        await this.loadData();
        this.renderAll();
    },

    async loadData() {
        try {
            const token = localStorage.getItem('auth_token') || '';
            const res = await fetch('/api/settings/account_lists', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                if (data && Array.isArray(data)) {
                    this.lists = data;
                    if (typeof window.markWorkspaceMeta === 'function') {
                        const time = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
                        window.markWorkspaceMeta(`账号已加载 ${time}`, 'info');
                    }
                }
            }
        } catch (e) {
            console.error('Failed to load account lists:', e);
        }
    },

    async saveData() {
        try {
            const token = localStorage.getItem('auth_token') || '';
            const res = await fetch('/api/settings/account_lists', {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(this.lists)
            });
            if (res.ok && typeof window.markWorkspaceSaved === 'function') {
                window.markWorkspaceSaved('账号列表已保存');
            } else if (!res.ok && typeof window.markWorkspaceError === 'function') {
                window.markWorkspaceError('账号列表保存失败');
            }
        } catch (e) {
            console.error('Failed to save account lists:', e);
            if (typeof window.markWorkspaceError === 'function') {
                window.markWorkspaceError('账号列表保存失败');
            }
        }
    },

    generateId() {
        return Math.random().toString(36).substr(2, 9);
    },

    getList(listId) {
        return this.lists.find(l => l.id === listId);
    },

    valueToText(value) {
        if (Array.isArray(value)) return value.join('; ');
        if (value === true) return 'TRUE';
        if (value === false || value == null) return '';
        return String(value);
    },

    listToMatrix(list) {
        const columns = Array.isArray(list?.columns) ? list.columns : [];
        const rows = Array.isArray(list?.rows) ? list.rows : [];
        return [
            columns.map(col => this.valueToText(col.name || '')),
            ...rows.map(row => columns.map(col => this.valueToText(row.cells?.[col.id])))
        ];
    },

    matrixToTsv(matrix) {
        return matrix
            .map(row => row.map(cell => {
                const text = this.valueToText(cell);
                return /[\t\r\n"]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
            }).join('\t'))
            .join('\n');
    },

    async copyText(text) {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            return;
        }
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (!ok) throw new Error('copy failed');
    },

    notify(message, type = 'success') {
        if (typeof window.showToast === 'function') window.showToast(message, type);
        else alert(message);
    },

    async copyList(listId) {
        const list = this.getList(listId);
        if (!list) return;
        try {
            await this.copyText(this.matrixToTsv(this.listToMatrix(list)));
            this.notify('列表已复制，可直接粘贴到 Excel');
        } catch (e) {
            console.error('Failed to copy account list:', e);
            this.notify('复制失败', 'error');
        }
    },

    safeFileName(name) {
        return String(name || 'account-list').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'account-list';
    },

    downloadBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    },

    exportListExcel(listId) {
        const list = this.getList(listId);
        if (!list) return;
        const matrix = this.listToMatrix(list);
        const filenameBase = this.safeFileName(list.name);
        if (window.XLSX && XLSX.utils && XLSX.writeFile) {
            const ws = XLSX.utils.aoa_to_sheet(matrix);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'accounts');
            XLSX.writeFile(wb, `${filenameBase}.xlsx`);
            this.notify('Excel 已导出');
            return;
        }
        const htmlRows = matrix.map(row => `<tr>${row.map(cell => `<td>${this.escapeHtml(this.valueToText(cell))}</td>`).join('')}</tr>`).join('');
        const html = `<html><head><meta charset="UTF-8"></head><body><table>${htmlRows}</table></body></html>`;
        this.downloadBlob(new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8' }), `${filenameBase}.xls`);
        this.notify('Excel 已导出');
    },

    triggerImportExcel(listId) {
        const input = document.getElementById(`accountImport_${listId}`);
        if (input) input.click();
    },

    async importListExcel(listId, file) {
        const list = this.getList(listId);
        if (!list || !file) return;
        if (!window.XLSX || !XLSX.read) {
            this.notify('Excel 解析库未加载，请刷新页面后重试', 'error');
            return;
        }
        try {
            const buffer = await file.arrayBuffer();
            const wb = XLSX.read(buffer, { type: 'array' });
            const sheetName = wb.SheetNames[0];
            const ws = wb.Sheets[sheetName];
            const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', blankrows: false });
            if (!matrix.length) throw new Error('empty file');
            const rawHeaders = (matrix[0] || []).map(v => this.valueToText(v).trim());
            const headers = rawHeaders.map((name, i) => name || `Column ${i + 1}`);
            const used = new Map();
            const columns = headers.map(name => {
                const count = (used.get(name) || 0) + 1;
                used.set(name, count);
                const finalName = count > 1 ? `${name}_${count}` : name;
                const existing = (list.columns || []).find(col => col.name === finalName);
                return { id: existing?.id || 'col_' + this.generateId(), name: finalName, type: 'text', options: [] };
            });
            const rows = matrix.slice(1)
                .filter(row => row.some(cell => this.valueToText(cell).trim() !== ''))
                .map(row => {
                    const cells = {};
                    columns.forEach((col, i) => { cells[col.id] = this.valueToText(row[i]); });
                    return { id: 'row_' + this.generateId(), cells };
                });
            const confirmed = !list.rows?.length || confirm('导入会替换当前列表的列和行，确定继续吗？');
            if (!confirmed) return;
            list.columns = columns;
            list.rows = rows;
            await this.saveData();
            this.renderAll();
            this.notify(`已导入 ${rows.length} 行`);
        } catch (e) {
            console.error('Failed to import account Excel:', e);
            this.notify('导入失败，请确认文件为有效 Excel', 'error');
        }
    },

    isEditMode(listId) {
        return this.editingLists.has(listId);
    },

    toggleEditMode(listId) {
        if (this.editingLists.has(listId)) this.editingLists.delete(listId);
        else this.editingLists.add(listId);
        this.renderAll();
    },

    createNewList() {
        const newList = {
            id: 'list_' + this.generateId(),
            name: '新账号列表',
            columns: [
                { id: 'col_' + this.generateId(), name: '平台/网站', type: 'text', options: [] },
                { id: 'col_' + this.generateId(), name: '账号', type: 'text', options: [] },
                { id: 'col_' + this.generateId(), name: '密码', type: 'text', options: [] }
            ],
            rows: []
        };
        this.lists.push(newList);
        this.saveData();
        this.renderAll();
    },

    deleteList(listId) {
        if (confirm('确定要删除这个列表吗？')) {
            this.lists = this.lists.filter(l => l.id !== listId);
            this.saveData();
            this.renderAll();
        }
    },

    updateListName(listId, newName) {
        const list = this.lists.find(l => l.id === listId);
        if (list) {
            list.name = newName;
            this.saveData();
        }
    },

    addColumn(listId) {
        this.openColConfigModal(listId, null);
    },

    editColumn(listId, colId) {
        this.openColConfigModal(listId, colId);
    },

    deleteColumn(listId, colId) {
        if (confirm('确定要删除这一列吗？数据将丢失。')) {
            const list = this.lists.find(l => l.id === listId);
            if (list) {
                list.columns = list.columns.filter(c => c.id !== colId);
                // Also clean up cell data
                list.rows.forEach(row => {
                    delete row.cells[colId];
                });
                this.saveData();
                this.renderAll();
            }
        }
    },

    addRow(listId) {
        const list = this.lists.find(l => l.id === listId);
        if (list) {
            const newRow = { id: 'row_' + this.generateId(), cells: {} };
            list.columns.forEach(col => {
                newRow.cells[col.id] = col.type === 'checkbox' ? false : (col.type === 'multi-select' ? [] : '');
            });
            list.rows.push(newRow);
            this.saveData();
            this.renderAll();
        }
    },

    deleteRow(listId, rowId) {
        if (confirm('确定要删除这行数据吗？')) {
            const list = this.lists.find(l => l.id === listId);
            if (list) {
                list.rows = list.rows.filter(r => r.id !== rowId);
                this.saveData();
                this.renderAll();
            }
        }
    },

    updateCell(listId, rowId, colId, value) {
        const list = this.lists.find(l => l.id === listId);
        if (list) {
            const row = list.rows.find(r => r.id === rowId);
            if (row) {
                row.cells[colId] = value;
                this.saveData();
            }
        }
    },

    // UI Rendering
    renderAll() {
        const container = document.getElementById('accountListsContainer');
        if (!container) return;
        if (typeof window.renderAccountOverview === 'function') {
            window.renderAccountOverview(this.lists);
        }

        if (this.lists.length === 0) {
            container.innerHTML = '<div class="empty-card" style="padding:40px 20px;">暂无列表，请点击“新增列表”创建</div>';
            return;
        }

        container.innerHTML = '';
        this.lists.forEach(list => {
            const isEditMode = this.isEditMode(list.id);
            const wrapper = document.createElement('div');
            wrapper.className = 'account-list-wrapper';
            
            // Header
            const header = document.createElement('div');
            header.className = 'account-list-header';
            header.innerHTML = `
                <div class="account-list-title-row">
                    <input type="text" class="account-list-title" value="${this.escapeHtml(list.name)}" onchange="accountManager.updateListName('${list.id}', this.value)">
                </div>
                <div class="account-list-actions">
                    <button class="account-edit-toggle ${isEditMode ? 'active' : ''}" type="button" onclick="accountManager.toggleEditMode('${list.id}')">${isEditMode ? '关闭编辑模式' : '打开编辑模式'}</button>
                    <button class="account-copy-btn" type="button" onclick="accountManager.copyList('${list.id}')">复制列表</button>
                    <button class="account-copy-btn" type="button" onclick="accountManager.exportListExcel('${list.id}')">导出Excel</button>
                    <button class="account-copy-btn" type="button" onclick="accountManager.triggerImportExcel('${list.id}')">导入Excel</button>
                    <input id="accountImport_${list.id}" type="file" accept=".xlsx,.xls" style="display:none" onchange="accountManager.importListExcel('${list.id}', this.files[0]); this.value = '';">
                    <button class="add-col-btn" type="button" onclick="accountManager.addColumn('${list.id}')">新增列</button>
                    <button class="add-col-btn" type="button" onclick="accountManager.addRow('${list.id}')">新增一行</button>
                    <button class="btn btn-danger" type="button" onclick="accountManager.deleteList('${list.id}')">删除列表</button>
                    <span class="account-edit-hint">${isEditMode ? '设置/删除按钮已显示' : '打开编辑模式后显示设置和删除按钮'}</span>
                </div>
            `;
            wrapper.appendChild(header);

            // Table Wrapper (for overflow)
            const tableWrap = document.createElement('div');
            tableWrap.style.overflowX = 'auto';

            // Table
            const table = document.createElement('table');
            table.className = 'account-table';
            
            // Thead
            const thead = document.createElement('thead');
            const trHead = document.createElement('tr');
            
            // Row action header
            const thAction = document.createElement('th');
            thAction.className = 'account-action-col';
            thAction.textContent = '操作';
            trHead.appendChild(thAction);

            list.columns.forEach((col, colIndex) => {
                const th = document.createElement('th');
                th.style.width = '150px';
                th.draggable = isEditMode;
                th.dataset.colId = col.id;
                th.dataset.listId = list.id;
                
                // Column drag events
                th.addEventListener('dragstart', (e) => {
                    e.dataTransfer.setData('text/plain', JSON.stringify({ type: 'col', listId: list.id, colId: col.id }));
                    th.classList.add('dragging-col');
                });
                th.addEventListener('dragend', () => th.classList.remove('dragging-col'));
                th.addEventListener('dragover', (e) => { e.preventDefault(); th.classList.add('drag-over-col'); });
                th.addEventListener('dragleave', () => th.classList.remove('drag-over-col'));
                th.addEventListener('drop', (e) => this.handleDrop(e, 'col', list.id, col.id));

                th.innerHTML = `
                    <div class="col-header-content">
                        <span class="col-drag-handle" title="拖拽排序列">↔</span>
                        <span style="flex:1;overflow:hidden;text-overflow:ellipsis;" title="${this.escapeHtml(col.name)}">${this.escapeHtml(col.name)}</span>
                        <div class="col-actions">
                            <button class="col-action-btn ${isEditMode ? '' : 'hidden'}" type="button" onclick="accountManager.editColumn('${list.id}', '${col.id}')" title="设置">⚙</button>
                            <button class="col-action-btn ${isEditMode ? '' : 'hidden'}" type="button" onclick="accountManager.deleteColumn('${list.id}', '${col.id}')" title="删除">×</button>
                        </div>
                    </div>
                `;
                trHead.appendChild(th);
            });

            // Add col button header
            const thAddCol = document.createElement('th');
            thAddCol.style.width = '80px';
            thAddCol.style.padding = '4px';
            thAddCol.innerHTML = `<span style="font-size:0.74rem;color:var(--t3);font-weight:700;">新增列</span>`;
            trHead.appendChild(thAddCol);

            thead.appendChild(trHead);
            table.appendChild(thead);

            // Tbody
            const tbody = document.createElement('tbody');
            list.rows.forEach((row, rowIndex) => {
                const tr = document.createElement('tr');
                tr.draggable = isEditMode;
                tr.dataset.rowId = row.id;
                tr.dataset.listId = list.id;

                // Row drag events
                tr.addEventListener('dragstart', (e) => {
                    e.dataTransfer.setData('text/plain', JSON.stringify({ type: 'row', listId: list.id, rowId: row.id }));
                    tr.classList.add('dragging-row');
                });
                tr.addEventListener('dragend', () => tr.classList.remove('dragging-row'));
                tr.addEventListener('dragover', (e) => { e.preventDefault(); tr.classList.add('drag-over-row'); });
                tr.addEventListener('dragleave', () => tr.classList.remove('drag-over-row'));
                tr.addEventListener('drop', (e) => this.handleDrop(e, 'row', list.id, row.id));

                // Row Action Cell
                const tdAction = document.createElement('td');
                tdAction.className = 'account-action-cell';
                tdAction.innerHTML = `
                    <div class="row-action-stack">
                        <button class="row-action-btn" type="button" title="拖拽排序行">↕ 排序</button>
                        <button class="row-action-btn ${isEditMode ? '' : 'hidden'}" style="color:var(--red);" type="button" onclick="accountManager.deleteRow('${list.id}', '${row.id}')" title="删除行">× 删除</button>
                    </div>
                `;
                tr.appendChild(tdAction);

                // Cells
                list.columns.forEach(col => {
                    const td = document.createElement('td');
                    td.appendChild(this.renderCell(list.id, row.id, col, row.cells[col.id]));
                    tr.appendChild(td);
                });

                // Empty cell under add-col header
                const tdEmpty = document.createElement('td');
                tr.appendChild(tdEmpty);

                tbody.appendChild(tr);
            });
            table.appendChild(tbody);
            tableWrap.appendChild(table);
            wrapper.appendChild(tableWrap);

            container.appendChild(wrapper);
        });
    },

    renderCell(listId, rowId, col, value) {
        const div = document.createElement('div');
        div.className = 'cell-content';

        if (col.type === 'text') {
            const input = document.createElement('input');
            input.type = 'text';
            input.className = 'cell-input-text';
            input.value = value || '';
            input.onchange = (e) => this.updateCell(listId, rowId, col.id, e.target.value);
            div.appendChild(input);
        } 
        else if (col.type === 'checkbox') {
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.className = 'cell-checkbox';
            input.checked = !!value;
            input.onchange = (e) => this.updateCell(listId, rowId, col.id, e.target.checked);
            div.appendChild(input);
        }
        else if (col.type === 'select') {
            const select = document.createElement('select');
            select.className = 'cell-select';
            const defaultOpt = document.createElement('option');
            defaultOpt.value = '';
            defaultOpt.textContent = '-';
            select.appendChild(defaultOpt);
            (col.options || []).forEach(opt => {
                const option = document.createElement('option');
                option.value = opt;
                option.textContent = opt;
                if (value === opt) option.selected = true;
                select.appendChild(option);
            });
            select.onchange = (e) => this.updateCell(listId, rowId, col.id, e.target.value);
            div.appendChild(select);
        }
        else if (col.type === 'multi-select') {
            // Simple multi-select via checkboxes in a dropdown-like or list (for simplicity, we render as checkboxes here)
            const opts = col.options || [];
            const vals = Array.isArray(value) ? value : [];
            opts.forEach(opt => {
                const label = document.createElement('label');
                label.style.display = 'block';
                label.style.fontSize = '0.85rem';
                const chk = document.createElement('input');
                chk.type = 'checkbox';
                chk.checked = vals.includes(opt);
                chk.onchange = (e) => {
                    let newVals = [...vals];
                    if (e.target.checked) newVals.push(opt);
                    else newVals = newVals.filter(v => v !== opt);
                    this.updateCell(listId, rowId, col.id, newVals);
                    this.renderAll(); // Re-render to update array reference
                };
                label.appendChild(chk);
                label.appendChild(document.createTextNode(' ' + opt));
                div.appendChild(label);
            });
        }
        else if (col.type === 'radio') {
            const opts = col.options || [];
            opts.forEach(opt => {
                const label = document.createElement('label');
                label.style.display = 'block';
                label.style.fontSize = '0.85rem';
                const rdo = document.createElement('input');
                rdo.type = 'radio';
                rdo.name = `radio_${listId}_${rowId}_${col.id}`;
                rdo.checked = value === opt;
                rdo.className = 'cell-radio';
                rdo.onchange = (e) => {
                    if (e.target.checked) this.updateCell(listId, rowId, col.id, opt);
                };
                label.appendChild(rdo);
                label.appendChild(document.createTextNode(' ' + opt));
                div.appendChild(label);
            });
        }
        else if (col.type === 'link') {
            const input = document.createElement('input');
            input.type = 'text';
            input.className = 'cell-input-text';
            input.value = value || '';
            input.placeholder = '输入 URL...';
            input.onchange = (e) => {
                this.updateCell(listId, rowId, col.id, e.target.value);
                this.renderAll();
            };
            div.appendChild(input);
            if (value) {
                const a = document.createElement('a');
                a.href = value.startsWith('http') ? value : 'http://' + value;
                a.target = '_blank';
                a.className = 'cell-link';
                a.textContent = '打开';
                a.style.fontSize = '0.8rem';
                div.appendChild(a);
            }
        }
        else if (col.type === 'image') {
            const uploadBtn = document.createElement('button');
            uploadBtn.className = 'img-upload-btn';
            uploadBtn.textContent = value ? '更换图片' : '上传图片';
            const fileInput = document.createElement('input');
            fileInput.type = 'file';
            fileInput.accept = 'image/*';
            fileInput.style.display = 'none';
            fileInput.onchange = (e) => {
                const file = e.target.files[0];
                if (file) {
                    const reader = new FileReader();
                    reader.onload = (re) => {
                        this.updateCell(listId, rowId, col.id, re.target.result);
                        this.renderAll();
                    };
                    reader.readAsDataURL(file);
                }
            };
            uploadBtn.onclick = () => fileInput.click();
            div.appendChild(uploadBtn);
            div.appendChild(fileInput);
            if (value) {
                const img = document.createElement('img');
                img.src = value;
                img.className = 'cell-image';
                div.appendChild(img);
                
                const delBtn = document.createElement('button');
                delBtn.className = 'col-action-btn';
                delBtn.textContent = '移除';
                delBtn.style.display = 'block';
                delBtn.style.marginTop = '4px';
                delBtn.onclick = () => {
                    this.updateCell(listId, rowId, col.id, '');
                    this.renderAll();
                };
                div.appendChild(delBtn);
            }
        }

        return div;
    },

    handleDrop(e, type, listId, targetId) {
        e.preventDefault();
        document.querySelectorAll('.drag-over-col, .drag-over-row').forEach(el => {
            el.classList.remove('drag-over-col', 'drag-over-row');
        });

        try {
            const data = JSON.parse(e.dataTransfer.getData('text/plain'));
            if (data.listId !== listId || data.type !== type) return;

            const list = this.lists.find(l => l.id === listId);
            if (!list) return;

            if (type === 'col') {
                const oldIndex = list.columns.findIndex(c => c.id === data.colId);
                const newIndex = list.columns.findIndex(c => c.id === targetId);
                if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
                    const [removed] = list.columns.splice(oldIndex, 1);
                    list.columns.splice(newIndex, 0, removed);
                    this.saveData();
                    this.renderAll();
                }
            } else if (type === 'row') {
                const oldIndex = list.rows.findIndex(r => r.id === data.rowId);
                const newIndex = list.rows.findIndex(r => r.id === targetId);
                if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
                    const [removed] = list.rows.splice(oldIndex, 1);
                    list.rows.splice(newIndex, 0, removed);
                    this.saveData();
                    this.renderAll();
                }
            }
        } catch(err) {
            console.error('Drop error', err);
        }
    },

    // Column Config Modal
    openColConfigModal(listId, colId) {
        let existingModal = document.getElementById('colConfigModal');
        if (existingModal) existingModal.remove();

        const list = this.lists.find(l => l.id === listId);
        if (!list) return;

        let col = colId ? list.columns.find(c => c.id === colId) : { name: '新列', type: 'text', options: [] };

        const modal = document.createElement('div');
        modal.id = 'colConfigModal';
        modal.className = 'col-config-modal';
        
        modal.innerHTML = `
            <div class="col-config-content">
                <h3>${colId ? '编辑列' : '新增列'}</h3>
                <div class="col-config-group">
                    <label>列名</label>
                    <input type="text" id="colConfigName" value="${this.escapeHtml(col.name)}">
                </div>
                <div class="col-config-group">
                    <label>列类型</label>
                    <select id="colConfigType" onchange="document.getElementById('colConfigOptionsGroup').style.display = ['select', 'multi-select', 'radio'].includes(this.value) ? 'block' : 'none'">
                        <option value="text" ${col.type==='text'?'selected':''}>文本</option>
                        <option value="checkbox" ${col.type==='checkbox'?'selected':''}>复选框 (Checkbox)</option>
                        <option value="select" ${col.type==='select'?'selected':''}>下拉菜单 (Select)</option>
                        <option value="multi-select" ${col.type==='multi-select'?'selected':''}>多选 (Multi-select)</option>
                        <option value="radio" ${col.type==='radio'?'selected':''}>单选 (Radio)</option>
                        <option value="link" ${col.type==='link'?'selected':''}>链接 (Link)</option>
                        <option value="image" ${col.type==='image'?'selected':''}>图片 (Image)</option>
                    </select>
                </div>
                <div class="col-config-group" id="colConfigOptionsGroup" style="display: ${['select', 'multi-select', 'radio'].includes(col.type) ? 'block' : 'none'}">
                    <label>选项（用逗号分隔）</label>
                    <input type="text" id="colConfigOptions" value="${(col.options||[]).join(',')}">
                </div>
                <div class="col-config-actions">
                    <button class="btn" onclick="document.getElementById('colConfigModal').remove()">取消</button>
                    <button class="btn btn-primary" id="colConfigSaveBtn">保存</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        document.getElementById('colConfigSaveBtn').onclick = () => {
            const name = document.getElementById('colConfigName').value.trim();
            const type = document.getElementById('colConfigType').value;
            const optionsStr = document.getElementById('colConfigOptions').value;
            const options = ['select', 'multi-select', 'radio'].includes(type) ? optionsStr.split(',').map(s=>s.trim()).filter(Boolean) : [];

            if (!name) return alert('列名不能为空');

            if (colId) {
                // Update
                col.name = name;
                col.type = type;
                col.options = options;
                // If type changes, maybe clean data? We'll keep it simple and just let it render differently.
            } else {
                // Add
                const newCol = {
                    id: 'col_' + this.generateId(),
                    name, type, options
                };
                list.columns.push(newCol);
                list.rows.forEach(r => {
                    r.cells[newCol.id] = type === 'checkbox' ? false : (type === 'multi-select' ? [] : '');
                });
            }

            this.saveData();
            this.renderAll();
            modal.remove();
        };
    },

    escapeHtml(unsafe) {
        return (unsafe || '').toString().replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }
};

// Initialize when tab is ready
document.addEventListener('DOMContentLoaded', () => {
    accountManager.init();
});

