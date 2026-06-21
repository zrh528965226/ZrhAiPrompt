// nav-auth.js

function readAuthPermissions() {
    let raw = localStorage.getItem('auth_permissions');
    if (raw === 'undefined' || !raw) return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
        console.warn('auth_permissions cache is invalid, fallback to []', err);
        return [];
    }
}

window.getAuthPermissions = window.getAuthPermissions || readAuthPermissions;

const GLOBAL_PAGE_VISIBILITY_SETTING_KEY = 'global_visible_pages';
const GLOBAL_LOCKED_VISIBLE_PAGES = ['users.html'];
const GLOBAL_VISIBLE_PAGE_DEFAULTS = [
    'index.html',
    'IndexView.html',
    'timeline.html',
    'ZmtView.html',
    'blog.html',
    'News.html',
    'ContentPopup/BasePop.html',
    'ContentPopup/Compare.html',
    'ContentPopup/Headlines.html',
    'Ai.html',
    'AiDrawing.html',
    'AiTest.html',
    'Aiimg.html',
    'ImgAll.html',
    'ImgCopy.html',
    'AllApi.html',
    'ViewMD.html',
    '260508BaiBan/index.html',
    '260508BaiBan/storage.html',
    '260508BaiBan/admin.html',
    '260508BaiBan/pageB.html',
    '260508BaiBan/pageC.html',
    '260508BaiBan/pageD.html',
    'richen/schedule.html',
    'richen/index.html',
    'richen/year.html',
    'richen/year_stats.html',
    'richen/year_fields.html',
    'users.html'
];
const MANAGEMENT_SHELL_PERMS = ['dashboard.html', 'account.html', 'publish.html', 'logs.html', 'users.html', 'config_ai', 'config_global', 'config_models'];
const SCHEDULE_GROUP_PAGES = ['richen/schedule.html', 'richen/index.html', 'richen/year.html', 'richen/year_stats.html', 'richen/year_fields.html'];

const NAV_ITEMS = [
    {
        kind: 'button',
        label: '首页',
        href: 'index.html',
        pagePath: 'index.html',
        navPerm: 'nav_home',
        isActive: (state) => state.currentPagePath === 'index.html'
    },
    {
        kind: 'dropdown',
        label: '视图',
        navPerm: 'nav_view',
        isActive: (state) => state.currentPagePath === 'IndexView.html' || state.currentPagePath === 'manage.html',
        items: [
            { label: '视图1', href: 'IndexView.html', pagePath: 'IndexView.html' },
            { label: 'manage', href: 'manage.html', pagePath: 'manage.html' }
        ]
    },
    {
        kind: 'dropdown',
        label: '媒体',
        navPerm: 'nav_media',
        isActive: (state) => state.currentPagePath === 'ZmtView.html',
        items: [
            { label: 'ZmtView', href: 'ZmtView.html', pagePath: 'ZmtView.html' }
        ]
    },
    {
        kind: 'button',
        label: '管理',
        href: 'users.html',
        pagePath: 'users.html',
        navPerm: 'nav_manage',
        isActive: (state) => state.currentPagePath === 'users.html'
    },
    {
        kind: 'dropdown',
        label: 'AiApi',
        navPerm: 'nav_aiapi',
        isActive: (state) => ['Ai.html', 'ImgAll.html', 'AiDrawing.html', 'AiTest.html', 'Aiimg.html', 'ImgCopy.html', 'AllApi.html'].includes(state.currentPagePath),
        items: [
            { label: 'Ai', href: 'Ai.html', pagePath: 'Ai.html' },
            { label: 'ImgAll', href: 'ImgAll.html', pagePath: 'ImgAll.html' },
            { label: 'Ai绘图', href: 'AiDrawing.html', pagePath: 'AiDrawing.html' },
            { label: 'AiTest', href: 'AiTest.html', pagePath: 'AiTest.html' },
            { label: 'Aiimg', href: 'Aiimg.html', pagePath: 'Aiimg.html' },
            { label: 'ImgCopy', href: 'ImgCopy.html', pagePath: 'ImgCopy.html' },
            { label: 'AllApi', href: 'AllApi.html', pagePath: 'AllApi.html' }
        ]
    },
    {
        kind: 'dropdown',
        label: '工具',
        navPerm: 'nav_tools',
        isActive: (state) => state.currentPagePath === 'ViewMD.html' || state.currentPagePath.startsWith('260508BaiBan/'),
        items: [
            { label: 'MD', href: 'ViewMD.html', pagePath: 'ViewMD.html' },
            { label: '白板', href: '260508BaiBan/index.html', pagePath: '260508BaiBan/index.html' },
            { label: '存储', href: '260508BaiBan/storage.html', pagePath: '260508BaiBan/storage.html' }
        ]
    },
    {
        kind: 'dropdown',
        label: '内容',
        navPerm: 'nav_content',
        isActive: (state) => ['blog.html', 'News.html'].includes(state.currentPagePath),
        items: [
            { label: '博客', href: 'blog.html', pagePath: 'blog.html' },
            { label: 'News', href: 'News.html', pagePath: 'News.html' }
        ]
    },
    {
        kind: 'dropdown',
        label: '日程',
        navPerm: 'nav_schedule',
        isActive: (state) => SCHEDULE_GROUP_PAGES.includes(state.currentPagePath),
        items: [
            { label: '个人', href: 'richen/schedule.html?mode=personal', pagePath: 'richen/schedule.html' },
            { label: '共享', href: 'richen/schedule.html?mode=shared', pagePath: 'richen/schedule.html' }
        ]
    }
];

function normalizePagePath(rawPath) {
    let page = String(rawPath || '').split('#')[0].split('?')[0].trim();
    page = page.replace(/^https?:\/\/[^/]+/i, '');
    page = page.replace(/^\/+/, '');
    page = page.replace(/^(\.\.\/|\.\/)+/, '');
    if (!page) page = 'index.html';
    return page;
}

function hasAnyPermission(perms, requiredPerms) {
    return requiredPerms.some((perm) => perms.includes(perm));
}

function normalizeGlobalVisiblePages(source) {
    const allowed = new Set(GLOBAL_VISIBLE_PAGE_DEFAULTS);
    const normalized = Array.isArray(source)
        ? source.map((item) => normalizePagePath(item)).filter((item) => allowed.has(item))
        : [];
    GLOBAL_LOCKED_VISIBLE_PAGES.forEach((page) => {
        if (!normalized.includes(page)) normalized.push(page);
    });
    return normalized;
}

function getCachedGlobalVisiblePages() {
    try {
        const raw = localStorage.getItem(GLOBAL_PAGE_VISIBILITY_SETTING_KEY);
        if (!raw) return normalizeGlobalVisiblePages(GLOBAL_VISIBLE_PAGE_DEFAULTS);
        return normalizeGlobalVisiblePages(JSON.parse(raw));
    } catch (e) {
        return normalizeGlobalVisiblePages(GLOBAL_VISIBLE_PAGE_DEFAULTS);
    }
}

function getAuthRequestHeaders() {
    const token = localStorage.getItem('auth_token') || '';
    return token ? { Authorization: 'Bearer ' + token } : {};
}

function hasAuthCredentialForRequest() {
    return !!(localStorage.getItem('auth_token') || document.cookie.includes('zrh_session_token='));
}

async function fetchGlobalVisiblePages() {
    if (!hasAuthCredentialForRequest()) {
        return getCachedGlobalVisiblePages();
    }

    const res = await fetch(`/api/settings/${GLOBAL_PAGE_VISIBILITY_SETTING_KEY}`, {
        headers: getAuthRequestHeaders(),
        credentials: 'same-origin'
    });
    if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    const normalized = normalizeGlobalVisiblePages(data);
    localStorage.setItem(GLOBAL_PAGE_VISIBILITY_SETTING_KEY, JSON.stringify(normalized));
    return normalized;
}

function evaluatePageGlobalVisibility(pagePath, globalVisiblePages) {
    const normalizedPage = normalizePagePath(pagePath);
    if (!GLOBAL_VISIBLE_PAGE_DEFAULTS.includes(normalizedPage)) return true;
    if (GLOBAL_LOCKED_VISIBLE_PAGES.includes(normalizedPage)) return true;
    return globalVisiblePages.has(normalizedPage);
}

function hasPagePermission(pagePath, state) {
    if (state.role === 'admin') return true;
    const normalizedPage = normalizePagePath(pagePath);
    if (normalizedPage === 'users.html') {
        return hasAnyPermission(state.perms, MANAGEMENT_SHELL_PERMS);
    }
    return state.perms.includes(normalizedPage);
}

function canAccessPage(pagePath, state) {
    return hasPagePermission(pagePath, state) && evaluatePageGlobalVisibility(pagePath, state.globalVisiblePages);
}

function setConditionalElementVisible(element, visible) {
    if (!element) return;
    if (visible) {
        if (Object.prototype.hasOwnProperty.call(element.dataset, 'originalDisplay')) {
            element.style.display = element.dataset.originalDisplay;
        } else {
            element.style.removeProperty('display');
        }
        element.hidden = false;
        return;
    }

    if (!Object.prototype.hasOwnProperty.call(element.dataset, 'originalDisplay')) {
        element.dataset.originalDisplay = element.style.display || '';
    }
    element.style.display = 'none';
    element.hidden = true;
}

function applyConditionalPageEntrances(state, root = document) {
    if (!root || typeof root.querySelectorAll !== 'function') return;
    root.querySelectorAll('[data-access-page]').forEach((element) => {
        const pagePath = element.getAttribute('data-access-page') || '';
        setConditionalElementVisible(element, pagePath ? canAccessPage(pagePath, state) : true);
    });
}

function getRelativePrefixForCurrentPage(currentPagePath) {
    const normalizedPage = normalizePagePath(currentPagePath);
    const depth = Math.max(0, normalizedPage.split('/').length - 1);
    return '../'.repeat(depth);
}

function getFirstAccessiblePagePath(state) {
    for (const pagePath of GLOBAL_VISIBLE_PAGE_DEFAULTS) {
        if (canAccessPage(pagePath, state)) {
            return pagePath;
        }
    }
    return 'login.html';
}

function syncLogoTargets(state, root = document) {
    if (!root || typeof root.querySelectorAll !== 'function') return;
    const prefix = getRelativePrefixForCurrentPage(state.currentPagePath);
    const targetPage = getFirstAccessiblePagePath(state);
    const targetHref = `${prefix}${targetPage}`;
    root.querySelectorAll('.logo').forEach((element) => {
        element.setAttribute('onclick', `location.href='${escapeAttr(targetHref)}'`);
    });
}

function getNavAreaPrefix(navArea) {
    return navArea ? navArea.getAttribute('data-prefix') || '' : '';
}

function escapeAttr(value) {
    return String(value || '').replace(/&/g, '&amp;').replace(/'/g, '&#39;');
}

function injectGlobalThemeStyles() {
    if (document.getElementById('globalThemeStyles')) return;
    const style = document.createElement('style');
    style.id = 'globalThemeStyles';
    style.textContent = `
body.dark {
    --bg: #0f172a;
    --card: #1e293b;
    --accent: #f59e0b;
    --t1: #f1f5f9;
    --t2: #cbd5e1;
    --t3: #94a3b8;
    --bd: #334155;
    --tg: #1e293b;
    --tc: #94a3b8;
    --ui-bg: #0f172a;
    --ui-surface: #1e293b;
    --ui-surface-soft: #162033;
    --ui-text: #f1f5f9;
    --ui-text-soft: #cbd5e1;
    --ui-text-muted: #94a3b8;
    --ui-line: #334155;
    --ui-line-strong: #475569;
    --ui-accent: #f59e0b;
    --ui-brand: #f59e0b;
    --ui-brand-soft: rgba(245, 158, 11, .14);
    --ui-focus: 0 0 0 4px rgba(245, 158, 11, .18);
    background: var(--bg, #0f172a);
    color: var(--t1, #f1f5f9);
}
body.dark .hd {
    background: rgba(15, 23, 42, .92);
    border-color: #334155;
}
body.dark .nb:not(.a),
body.dark .dropbtn,
body.dark .ui-btn,
body.dark .btn,
body.dark .tool-btn {
    background: rgba(30, 41, 59, .78);
    border-color: #334155;
    color: var(--t2, #cbd5e1);
}
body.dark .dropdown-content,
body.dark .ui-menu {
    background: rgba(30, 41, 59, .98);
    border-color: #334155;
    box-shadow: 0 18px 46px rgba(0, 0, 0, .36);
}
body.dark .dropdown-content .nb-drop {
    color: var(--t2, #cbd5e1);
}
body.dark input,
body.dark textarea,
body.dark select {
    background-color: #111827;
    border-color: #334155;
    color: #f1f5f9;
}
.global-theme-toggle {
    width: 34px;
    min-width: 34px;
    height: 28px;
    padding: 0;
    border-radius: 7px;
    border: 1px solid var(--bd, #cbd5e1);
    background: var(--card, #fff);
    color: var(--t1, #111827);
    cursor: pointer;
    font-size: .85rem;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background .18s ease, border-color .18s ease, color .18s ease, transform .18s ease, box-shadow .18s ease;
}
.global-theme-toggle:hover {
    border-color: var(--or, #f59e0b);
    box-shadow: 0 4px 12px rgba(15, 23, 42, .12);
    transform: translateY(-1px);
}
body.dark .global-theme-toggle {
    background: #1e293b;
    border-color: #475569;
    color: #facc15;
}
`;
    document.head.appendChild(style);
}

function applyGlobalThemePreference() {
    const isDark = localStorage.getItem('zrh_dark_mode') === '1';
    document.body.classList.toggle('dark', isDark);
    const btn = document.getElementById('darkToggle');
    if (btn) {
        btn.innerHTML = isDark ? '&#9728;&#65039;' : '&#127769;';
        btn.setAttribute('aria-label', isDark ? '切换浅色模式' : '切换深色模式');
        btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
    }
}

function toggleDarkMode() {
    const isDark = !document.body.classList.contains('dark');
    document.body.classList.toggle('dark', isDark);
    localStorage.setItem('zrh_dark_mode', isDark ? '1' : '0');
    applyGlobalThemePreference();
}

window.toggleDarkMode = toggleDarkMode;

function renderButtonItem(item, state, prefix) {
    if (item.navPerm && state.role !== 'admin' && !state.perms.includes(item.navPerm)) return '';
    if (!canAccessPage(item.pagePath, state)) return '';
    const href = `${prefix}${item.href}`;
    const activeClass = item.isActive(state) ? ' a' : '';
    return `<button class="nb${activeClass}" data-nav-perm="${item.navPerm || ''}" onclick="location.href='${escapeAttr(href)}'">${item.label}</button>`;
}

function renderDropdownItem(item, state, prefix) {
    if (!canAccessPage(item.pagePath, state)) return '';
    const href = `${prefix}${item.href}`;
    const activeClass = normalizePagePath(item.pagePath) === state.currentPagePath ? ' a' : '';
    return `<button class="nb-drop${activeClass}" onclick="location.href='${escapeAttr(href)}'">${item.label}</button>`;
}

function renderDropdownGroup(group, state, prefix) {
    if (group.navPerm && state.role !== 'admin' && !state.perms.includes(group.navPerm)) return '';
    const itemHtml = group.items.map((item) => renderDropdownItem(item, state, prefix)).filter(Boolean).join('');
    if (!itemHtml) return '';
    const activeClass = group.isActive(state) ? ' a' : '';
    return `
        <div class="dropdown" data-nav-perm="${group.navPerm || ''}">
            <button class="nb${activeClass}" data-nav-perm="${group.navPerm || ''}">${group.label} ▼</button>
            <div class="dropdown-content">
                ${itemHtml}
            </div>
        </div>
    `;
}

function renderUserMenu(prefix, user) {
    const buttonText = user ? `${user} ▼` : 'User ▼';
    const displayStyle = user ? 'display:inline-block;' : 'display:none;';
    return `
        <div class="dropdown">
            <button class="nb" id="usernameDisplay" style="${displayStyle} font-weight:700; color:var(--or);">${buttonText}</button>
            <div class="dropdown-content">
                <button class="nb-drop logout" onclick="performLogout('${escapeAttr(prefix)}')" style="color:#ef4444;">退出登录</button>
            </div>
        </div>
    `;
}

function renderGlobalThemeToggle() {
    return `<button type="button" class="global-theme-toggle" id="darkToggle" onclick="toggleDarkMode()" title="切换主题颜色" aria-label="切换深色模式" aria-pressed="false">&#127769;</button>`;
}

function renderCommonNavigation(state) {
    if (window !== window.top) return;
    const navArea = document.getElementById('commonNavArea');
    if (!navArea) {
        applyConditionalPageEntrances(state);
        syncLogoTargets(state);
        return;
    }

    const prefix = getNavAreaPrefix(navArea);
    const navHtml = NAV_ITEMS.map((item) => {
        if (item.kind === 'dropdown') {
            return renderDropdownGroup(item, state, prefix);
        }
        return renderButtonItem(item, state, prefix);
    }).filter(Boolean).join('') + renderUserMenu(prefix, state.user) + renderGlobalThemeToggle();

    navArea.innerHTML = navHtml;
    applyGlobalThemePreference();

    const userBtn = document.getElementById('usernameDisplay');
    if (userBtn && state.user) {
        userBtn.textContent = state.user + ' ▼';
        userBtn.style.display = '';
        userBtn.style.setProperty('display', 'inline-block', 'important');
    }

    applyConditionalPageEntrances(state);
    syncLogoTargets(state);
}

async function performLogout(prefix = '') {
    try {
        await fetch('/api/logout', {
            method: 'POST',
            headers: getAuthRequestHeaders(),
            credentials: 'same-origin'
        });
    } catch (e) {
        console.error('Logout request failed:', e);
    }
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    localStorage.removeItem('auth_role');
    localStorage.removeItem('auth_permissions');
    window.location.href = prefix ? `${prefix}login.html` : '/login.html';
}

window.performLogout = performLogout;
window.logout = function() {
    return performLogout('');
};

document.addEventListener('DOMContentLoaded', () => {
    injectGlobalThemeStyles();
    applyGlobalThemePreference();

    const state = {
        role: localStorage.getItem('auth_role'),
        perms: readAuthPermissions(),
        user: localStorage.getItem('auth_user'),
        currentPagePath: normalizePagePath(window.location.pathname),
        globalVisiblePages: new Set(getCachedGlobalVisiblePages())
    };

    const applyNavigation = () => renderCommonNavigation(state);

    window.isPageGloballyVisible = function(pagePath) {
        return evaluatePageGlobalVisibility(pagePath, state.globalVisiblePages);
    };

    window.canAccessGlobalPage = function(pagePath) {
        return canAccessPage(pagePath, state);
    };

    window.syncConditionalPageEntrances = function(root = document) {
        applyConditionalPageEntrances(state, root);
    };

    window.checkAuthAndUpdateNav = function(navId = 'commonNavArea', prefix = '') {
        const navArea = document.getElementById(navId);
        if (navArea && typeof prefix === 'string') {
            navArea.setAttribute('data-prefix', prefix);
        }
        applyNavigation();
    };

    applyNavigation();
    fetchGlobalVisiblePages()
        .then((pages) => {
            state.globalVisiblePages = new Set(pages);
            applyNavigation();
        })
        .catch((err) => {
            console.warn('加载全局页面入口配置失败，已使用本地缓存继续渲染导航', err);
        });
});
