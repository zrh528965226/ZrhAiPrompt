// Global Utility Functions

// HTML Escaping
function esc(s) {
    if (!s) return '';
    return String(s)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// Format Date
function formatDate(timestamp) {
    if (!timestamp) return '';
    const d = new Date(timestamp);
    return d.toLocaleString('zh-CN', { 
        year: 'numeric', month: '2-digit', day: '2-digit', 
        hour: '2-digit', minute: '2-digit', second: '2-digit' 
    }).replace(/\//g, '-');
}

// Global Toast Notification
function showToast(msg, type = 'info') {
    let t = document.getElementById('globalToast');
    if (!t) {
        t = document.createElement('div');
        t.id = 'globalToast';
        t.style.cssText = 'position:fixed;bottom:30px;left:50%;transform:translateX(-50%);padding:10px 24px;border-radius:30px;color:#fff;font-size:0.9rem;font-weight:500;z-index:99999;box-shadow:0 4px 12px rgba(0,0,0,0.15);transition:opacity 0.3s, transform 0.3s;opacity:0;pointer-events:none;display:flex;align-items:center;gap:8px;font-family:system-ui,-apple-system,sans-serif;';
        document.body.appendChild(t);
    }
    
    // Set color based on type
    if (type === 'error') {
        t.style.background = 'rgba(239, 68, 68, 0.95)'; // Red
    } else if (type === 'success') {
        t.style.background = 'rgba(16, 185, 129, 0.95)'; // Green
    } else if (type === 'warning') {
        t.style.background = 'rgba(245, 158, 11, 0.95)'; // Orange
    } else {
        t.style.background = 'rgba(17, 24, 39, 0.95)'; // Dark Gray
    }
    
    t.innerHTML = `<span>${esc(msg)}</span>`;
    
    // Force reflow
    t.offsetHeight; 
    
    t.style.opacity = '1';
    t.style.transform = 'translate(-50%, -10px)';
    
    if (t.timer) clearTimeout(t.timer);
    t.timer = setTimeout(() => {
        t.style.opacity = '0';
        t.style.transform = 'translate(-50%, 0)';
    }, 2500);
}

// Global Confirm Dialog
function showConfirm(title, message, onConfirm, onCancel = null, options = null) {
    let modal = document.getElementById('globalConfirmModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'globalConfirmModal';
        modal.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;z-index:100000;opacity:0;visibility:hidden;transition:opacity 0.2s;backdrop-filter:blur(4px);';
        
        modal.innerHTML = `
            <div style="background:#fff;border-radius:16px;width:380px;max-width:90%;box-shadow:0 20px 40px rgba(0,0,0,0.2);transform:scale(0.95);transition:transform 0.2s;overflow:hidden;font-family:system-ui,-apple-system,sans-serif;">
                <div style="padding:24px 24px 16px 24px;">
                    <h3 id="globalConfirmTitle" style="margin:0 0 12px 0;font-size:1.15rem;color:#111827;font-weight:600;">提示</h3>
                    <p id="globalConfirmMessage" style="margin:0;font-size:0.95rem;color:#4b5563;line-height:1.5;white-space:pre-wrap;"></p>
                </div>
                <div style="display:flex;border-top:1px solid #e5e7eb;background:#f9fafb;">
                    <button id="globalConfirmExtraBtn" style="display:none;flex:1;padding:14px;background:none;border:none;border-right:1px solid #e5e7eb;font-size:0.95rem;color:#2563eb;cursor:pointer;font-weight:600;transition:background 0.2s;">更多</button>
                    <button id="globalConfirmCancelBtn" style="flex:1;padding:14px;background:none;border:none;border-right:1px solid #e5e7eb;font-size:0.95rem;color:#6b7280;cursor:pointer;font-weight:500;transition:background 0.2s;">取消</button>
                    <button id="globalConfirmOkBtn" style="flex:1;padding:14px;background:none;border:none;font-size:0.95rem;color:#ef4444;cursor:pointer;font-weight:600;transition:background 0.2s;">确定</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        
        // Add hover effects
        const extraBtn = document.getElementById('globalConfirmExtraBtn');
        const cancelBtn = document.getElementById('globalConfirmCancelBtn');
        const okBtn = document.getElementById('globalConfirmOkBtn');
        extraBtn.onmouseover = () => extraBtn.style.background = '#dbeafe';
        extraBtn.onmouseout = () => extraBtn.style.background = 'none';
        cancelBtn.onmouseover = () => cancelBtn.style.background = '#f3f4f6';
        cancelBtn.onmouseout = () => cancelBtn.style.background = 'none';
        okBtn.onmouseover = () => okBtn.style.background = '#fee2e2';
        okBtn.onmouseout = () => okBtn.style.background = 'none';
    }
    
    document.getElementById('globalConfirmTitle').innerText = title || '提示';
    document.getElementById('globalConfirmMessage').innerText = message || '确定要执行此操作吗？';
    
    const extraBtn = document.getElementById('globalConfirmExtraBtn');
    const cancelBtn = document.getElementById('globalConfirmCancelBtn');
    const okBtn = document.getElementById('globalConfirmOkBtn');
    const confirmOptions = options && typeof options === 'object' ? options : {};
    
    // Clear previous event listeners
    const newExtraBtn = extraBtn.cloneNode(true);
    const newCancelBtn = cancelBtn.cloneNode(true);
    const newOkBtn = okBtn.cloneNode(true);
    extraBtn.parentNode.replaceChild(newExtraBtn, extraBtn);
    cancelBtn.parentNode.replaceChild(newCancelBtn, cancelBtn);
    okBtn.parentNode.replaceChild(newOkBtn, okBtn);
    newExtraBtn.innerText = confirmOptions.extraText || '更多';
    newCancelBtn.innerText = confirmOptions.cancelText || '取消';
    newOkBtn.innerText = confirmOptions.confirmText || '确定';
    newExtraBtn.style.display = confirmOptions.extraText ? 'block' : 'none';
    newExtraBtn.style.borderRight = confirmOptions.extraText ? '1px solid #e5e7eb' : 'none';
    newExtraBtn.onmouseover = () => newExtraBtn.style.background = '#dbeafe';
    newExtraBtn.onmouseout = () => newExtraBtn.style.background = 'none';
    newCancelBtn.onmouseover = () => newCancelBtn.style.background = '#f3f4f6';
    newCancelBtn.onmouseout = () => newCancelBtn.style.background = 'none';
    newOkBtn.onmouseover = () => newOkBtn.style.background = '#fee2e2';
    newOkBtn.onmouseout = () => newOkBtn.style.background = 'none';
    
    const closeModal = () => {
        if (modal.hideTimer) clearTimeout(modal.hideTimer);
        modal.style.opacity = '0';
        modal.children[0].style.transform = 'scale(0.95)';
        modal.hideTimer = setTimeout(() => {
            modal.style.visibility = 'hidden';
            modal.hideTimer = null;
        }, 200);
    };
    
    newExtraBtn.onclick = () => {
        closeModal();
        if (typeof confirmOptions.onExtra === 'function') confirmOptions.onExtra();
    };
    
    newCancelBtn.onclick = () => {
        closeModal();
        if (typeof onCancel === 'function') onCancel();
    };
    
    newOkBtn.onclick = () => {
        closeModal();
        if (typeof onConfirm === 'function') onConfirm();
    };
    
    if (modal.hideTimer) {
        clearTimeout(modal.hideTimer);
        modal.hideTimer = null;
    }
    modal.style.visibility = 'visible';
    // Force reflow
    modal.offsetHeight;
    modal.style.opacity = '1';
    modal.children[0].style.transform = 'scale(1)';
}

function showInfoDialog(title, message, buttonText = '知道了', onClose = null) {
    let modal = document.getElementById('globalInfoModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'globalInfoModal';
        modal.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;z-index:100000;opacity:0;visibility:hidden;transition:opacity 0.2s;backdrop-filter:blur(4px);';

        modal.innerHTML = `
            <div style="background:#fff;border-radius:16px;width:420px;max-width:92%;box-shadow:0 20px 40px rgba(0,0,0,0.2);transform:scale(0.95);transition:transform 0.2s;overflow:hidden;font-family:system-ui,-apple-system,sans-serif;">
                <div style="padding:24px 24px 16px 24px;">
                    <h3 id="globalInfoTitle" style="margin:0 0 12px 0;font-size:1.15rem;color:#111827;font-weight:600;">提示</h3>
                    <div id="globalInfoMessage" style="margin:0;font-size:0.95rem;color:#4b5563;line-height:1.7;white-space:pre-wrap;"></div>
                </div>
                <div style="display:flex;border-top:1px solid #e5e7eb;background:#f9fafb;">
                    <button id="globalInfoOkBtn" style="flex:1;padding:14px;background:none;border:none;font-size:0.95rem;color:#111827;cursor:pointer;font-weight:600;transition:background 0.2s;">知道了</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const okBtn = document.getElementById('globalInfoOkBtn');
        okBtn.onmouseover = () => okBtn.style.background = '#f3f4f6';
        okBtn.onmouseout = () => okBtn.style.background = 'none';
    }

    document.getElementById('globalInfoTitle').innerText = title || '提示';
    document.getElementById('globalInfoMessage').innerText = message || '';

    const okBtn = document.getElementById('globalInfoOkBtn');
    const newOkBtn = okBtn.cloneNode(true);
    okBtn.parentNode.replaceChild(newOkBtn, okBtn);

    const closeModal = () => {
        if (modal.hideTimer) clearTimeout(modal.hideTimer);
        modal.style.opacity = '0';
        modal.children[0].style.transform = 'scale(0.95)';
        modal.hideTimer = setTimeout(() => {
            modal.style.visibility = 'hidden';
            modal.hideTimer = null;
        }, 200);
    };

    newOkBtn.onmouseover = () => newOkBtn.style.background = '#f3f4f6';
    newOkBtn.onmouseout = () => newOkBtn.style.background = 'none';
    newOkBtn.onclick = () => {
        closeModal();
        if (typeof onClose === 'function') onClose();
    };

    if (modal.hideTimer) {
        clearTimeout(modal.hideTimer);
        modal.hideTimer = null;
    }
    modal.style.visibility = 'visible';
    modal.offsetHeight;
    modal.style.opacity = '1';
    modal.children[0].style.transform = 'scale(1)';
}

// Loading Skeleton / Overlay
function showLoading(msg = '处理中...') {
    let loader = document.getElementById('globalLoader');
    if (!loader) {
        loader = document.createElement('div');
        loader.id = 'globalLoader';
        loader.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;background:rgba(255,255,255,0.7);backdrop-filter:blur(2px);display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:100001;opacity:0;visibility:hidden;transition:opacity 0.2s;';
        
        loader.innerHTML = `
            <div style="width:40px;height:40px;border:3px solid #f3f4f6;border-top-color:#38bdf8;border-radius:50%;animation:spin 1s linear infinite;"></div>
            <div id="globalLoaderMsg" style="margin-top:16px;color:#4b5563;font-size:0.95rem;font-weight:500;font-family:system-ui,-apple-system,sans-serif;"></div>
            <style>@keyframes spin { to { transform: rotate(360deg); } }</style>
        `;
        document.body.appendChild(loader);
    }
    
    document.getElementById('globalLoaderMsg').innerText = msg;
    loader.style.visibility = 'visible';
    loader.offsetHeight;
    loader.style.opacity = '1';
}

function hideLoading() {
    const loader = document.getElementById('globalLoader');
    if (loader) {
        loader.style.opacity = '0';
        setTimeout(() => loader.style.visibility = 'hidden', 200);
    }
}
