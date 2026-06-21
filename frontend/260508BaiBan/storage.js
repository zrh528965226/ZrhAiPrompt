let currentParentId = 'root';
let currentPath = '';
let breadcrumbs = [{ id: 'root', name: '根目录', path: '' }];

const API_BASE = '/api';
const token = localStorage.getItem('auth_token');

document.addEventListener('DOMContentLoaded', () => {
    loadFiles();
    setupEventListeners();
});

function setupEventListeners() {
    document.getElementById('btnMkdir').onclick = () => showModal('mkdirModal');
    document.getElementById('btnUpload').onclick = () => document.getElementById('fileInput').click();
    document.getElementById('fileInput').onchange = handleUpload;
    document.getElementById('confirmMkdir').onclick = handleMkdir;
    document.getElementById('confirmRename').onclick = handleRename;
    
    // 拖拽上传事件监听
    setupDragAndDropUpload();
}

function setupDragAndDropUpload() {
    const container = document.querySelector('.storage-container');
    const dragOverlay = document.getElementById('dragOverlay');

    // 阻止浏览器默认行为
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        container.addEventListener(eventName, preventDefaults, false);
        document.body.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    // 拖入显示覆盖层
    ['dragenter', 'dragover'].forEach(eventName => {
        container.addEventListener(eventName, () => {
            // 确保拖拽的包含文件
            container.classList.add('drag-active');
        }, false);
    });

    // 拖出隐藏覆盖层
    ['dragleave', 'drop'].forEach(eventName => {
        container.addEventListener(eventName, (e) => {
            // 只有当离开容器且不是离开到子元素时才移除状态
            if (e.type === 'dragleave' && container.contains(e.relatedTarget)) {
                return;
            }
            container.classList.remove('drag-active');
        }, false);
    });

    // 处理放置
    container.addEventListener('drop', (e) => {
        container.classList.remove('drag-active');
        const dt = e.dataTransfer;
        
        // 判断是否是拖拽已存在的文件，如果是则不触发上传
        const draggedId = dt.getData('text/plain');
        if (draggedId) {
            return;
        }
        
        const files = dt.files;
        if (files && files.length > 0) {
            handleUploadFiles(files);
        }
    }, false);
}

async function handleUploadFiles(files) {
    if (!files || !files.length) return;

    for (let file of files) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('parentId', currentParentId);
        formData.append('path', currentPath);

        try {
            const res = await fetch(`${API_BASE}/storage/upload?token=${token}`, {
                method: 'POST',
                body: formData
            });
            if (!res.ok) {
                const errData = await res.json();
                alert(`上传失败: ${errData.error || errData.message || '未知错误'}`);
            }
        } catch (e) {
            console.error('上传失败:', file.name, e);
            alert(`上传出错: ${file.name}`);
        }
    }
    loadFiles();
}

let currentFiles = [];

async function loadFiles() {
    try {
        const res = await fetch(`${API_BASE}/storage/list?parentId=${currentParentId}&token=${token}`);
        currentFiles = await res.json();
        renderFiles(currentFiles);
        renderBreadcrumbs();
    } catch (e) {
        console.error('加载文件失败:', e);
    }
}

function renderFiles(files) {
    const grid = document.getElementById('fileGrid');
    grid.innerHTML = '';

    if (files.length === 0) {
        grid.innerHTML = '<div style="grid-column: 1/-1; text-align: center; padding: 40px; color: #999;">此文件夹为空</div>';
    }

    // Add drop handler to grid for reordering/moving back to root
    grid.ondragover = (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
    };

    grid.ondrop = async (e) => {
        if (e.target === grid) {
            e.preventDefault();
            const draggedId = e.dataTransfer.getData('text/plain');
            // Reordering logic can be triggered here if needed
        }
    };

    files.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = 'file-item';
        div.setAttribute('draggable', 'true');
        
        const icon = item.type === 'folder' ? '📁' : getFileIcon(item.name);
        const sizeStr = item.type === 'file' ? formatSize(item.size) : '';
        const dateStr = new Date(item.updatedAt).toLocaleString();
        
        div.innerHTML = `
            <div class="file-icon">${icon}</div>
            <div class="file-name" title="${item.name}">${item.name}</div>
            <div class="file-info">${sizeStr} ${sizeStr ? '|' : ''} ${dateStr}</div>
            <div class="file-footer">
                <button class="footer-btn download" onclick="downloadFile('${item.path}', '${item.name}')" title="下载">⬇️</button>
                <button class="footer-btn rename" onclick="showRenameModal('${item.id}', '${item.name}', '${item.type}')" title="重命名">✏️</button>
                <button class="footer-btn delete" onclick="handleDelete('${item.id}', '${item.name}', '${item.type}')" title="删除">🗑️</button>
            </div>
        `;

        div.onclick = (e) => {
            if (e.target.closest('.file-footer')) return;
            if (item.type === 'folder') {
                enterFolder(item.id, item.name, item.path);
            } else {
                downloadFile(item.path, item.name);
            }
        };

        // Drag and Drop
        div.ondragstart = (e) => {
            e.dataTransfer.setData('text/plain', item.id);
            e.dataTransfer.setData('index', index);
            div.classList.add('dragging');
        };

        div.ondragend = () => {
            div.classList.remove('dragging');
            const overs = document.querySelectorAll('.drag-over');
            overs.forEach(o => o.classList.remove('drag-over'));
        };

        div.ondragover = (e) => {
            e.preventDefault();
            div.classList.add('drag-over');
        };

        div.ondragleave = () => {
            div.classList.remove('drag-over');
        };

        div.ondrop = async (e) => {
            e.preventDefault();
            div.classList.remove('drag-over');
            const draggedId = e.dataTransfer.getData('text/plain');
            const draggedIndex = parseInt(e.dataTransfer.getData('index'));
            
            if (draggedId === item.id) return;

            console.log(`Dropping ${draggedId} onto ${item.name} (${item.type})`);

            // If dropped on a folder, move into it
            if (item.type === 'folder') {
                await moveItem(draggedId, item.id, item.path);
            } else {
                // If dropped on a file, reorder
                await handleReorder(draggedIndex, index);
            }
        };

        grid.appendChild(div);
    });
}

async function handleReorder(fromIndex, toIndex) {
    const newFiles = [...currentFiles];
    const [movedItem] = newFiles.splice(fromIndex, 1);
    newFiles.splice(toIndex, 0, movedItem);
    
    const ids = newFiles.map(f => f.id);
    
    try {
        const res = await fetch(`${API_BASE}/storage/reorder?token=${token}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ids })
        });
        if (res.ok) {
            loadFiles();
        }
    } catch (e) {
        console.error('排序失败:', e);
    }
}

async function moveItem(id, targetParentId, targetPath) {
    try {
        const res = await fetch(`${API_BASE}/storage/move?token=${token}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id,
                targetParentId,
                targetPath
            })
        });
        if (res.ok) {
            loadFiles();
        } else {
            const errData = await res.json();
            alert(`移动失败: ${errData.error || '未知错误'}`);
        }
    } catch (e) {
        alert('移动失败');
    }
}

function getFileIcon(filename) {
    const ext = filename.split('.').pop().toLowerCase();
    if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext)) return '🖼️';
    if (['mp4', 'webm', 'mov', 'avi'].includes(ext)) return '🎬';
    if (['mp3', 'wav', 'ogg'].includes(ext)) return '🎵';
    if (['pdf'].includes(ext)) return '📄';
    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return '📦';
    if (['doc', 'docx'].includes(ext)) return '📝';
    if (['xls', 'xlsx'].includes(ext)) return '📊';
    if (['ppt', 'pptx'].includes(ext)) return '📽️';
    if (['txt', 'md'].includes(ext)) return '📑';
    return '📄';
}

function formatSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function enterFolder(id, name, path) {
    currentParentId = id;
    currentPath = path;
    breadcrumbs.push({ id, name, path });
    loadFiles();
}

function renderBreadcrumbs() {
    const container = document.getElementById('breadcrumb');
    container.innerHTML = '';
    breadcrumbs.forEach((bc, index) => {
        const span = document.createElement('span');
        span.className = 'breadcrumb-item';
        span.textContent = bc.name;
        span.onclick = () => {
            breadcrumbs = breadcrumbs.slice(0, index + 1);
            currentParentId = bc.id;
            currentPath = bc.path;
            loadFiles();
        };

        // Allow dropping onto breadcrumbs to move files
        span.ondragover = (e) => {
            e.preventDefault();
            span.classList.add('drag-over');
        };

        span.ondragleave = () => {
            span.classList.remove('drag-over');
        };

        span.ondrop = async (e) => {
            e.preventDefault();
            span.classList.remove('drag-over');
            const draggedId = e.dataTransfer.getData('text/plain');
            if (draggedId === bc.id) return;
            
            await moveItem(draggedId, bc.id, bc.path);
        };

        container.appendChild(span);
    });
    
    document.getElementById('btnBack').style.display = breadcrumbs.length > 1 ? 'inline-block' : 'none';
    document.getElementById('btnBack').onclick = () => {
        breadcrumbs.pop();
        const last = breadcrumbs[breadcrumbs.length - 1];
        currentParentId = last.id;
        currentPath = last.path;
        loadFiles();
    };
}

async function handleMkdir() {
    const name = document.getElementById('folderNameInput').value.trim();
    if (!name) return;

    try {
        const res = await fetch(`${API_BASE}/storage/mkdir?token=${token}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name,
                parentId: currentParentId,
                path: currentPath
            })
        });
        if (res.ok) {
            closeModal('mkdirModal');
            document.getElementById('folderNameInput').value = '';
            loadFiles();
        } else {
            const errData = await res.json();
            alert(`创建失败: ${errData.error || '未知错误'}`);
        }
    } catch (e) {
        alert('创建文件夹失败');
    }
}

async function handleUpload(e) {
    const files = e.target.files;
    await handleUploadFiles(files);
    e.target.value = '';
}

let renameTarget = null;
function showRenameModal(id, name, type) {
    renameTarget = { id, name, type };
    document.getElementById('newNameInput').value = name;
    showModal('renameModal');
}

async function handleRename() {
    const newName = document.getElementById('newNameInput').value.trim();
    if (!newName || newName === renameTarget.name) return;

    try {
        const res = await fetch(`${API_BASE}/storage/rename?token=${token}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id: renameTarget.id,
                oldName: renameTarget.name,
                newName: newName,
                path: currentPath,
                type: renameTarget.type
            })
        });
        if (res.ok) {
            closeModal('renameModal');
            loadFiles();
        } else {
            const errData = await res.json();
            alert(`重命名失败: ${errData.error || '未知错误'}`);
        }
    } catch (e) {
        alert('重命名失败');
    }
}

async function handleDelete(id, name, type) {
    if (!confirm(`确定删除 ${name} 及其所有内容吗？`)) return;

    try {
        const res = await fetch(`${API_BASE}/storage/delete?token=${token}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id,
                name,
                path: currentPath,
                type
            })
        });
        if (res.ok) {
            loadFiles();
        } else {
            const errData = await res.json();
            alert(`删除失败: ${errData.error || '未知错误'}`);
        }
    } catch (e) {
        alert('删除失败');
    }
}

function downloadFile(path, name) {
    const link = document.createElement('a');
    link.href = `${API_BASE}/storage/file?path=${encodeURIComponent(path)}&token=${token}`;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function showModal(id) {
    document.getElementById(id).style.display = 'flex';
}

function closeModal(id) {
    document.getElementById(id).style.display = 'none';
}

function logout() {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_username');
    localStorage.removeItem('auth_role');
    localStorage.removeItem('auth_permissions');
    window.location.href = '../login.html';
}
