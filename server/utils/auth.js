const crypto = require('crypto');

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SESSION_COOKIE_NAME = 'zrh_session_token';
const MANAGEMENT_SHELL_PERMS = ['dashboard.html', 'account.html', 'publish.html', 'logs.html', 'users.html', 'config_ai', 'config_models', 'config_global'];
const INVITE_CODE = 'zrh528965226';
const ADMIN_PERMISSIONS = ["nav_home", "nav_view", "nav_media", "nav_manage", "nav_aiapi", "nav_tools", "nav_content", "nav_schedule", "index.html", "dashboard.html", "account.html", "publish.html", "logs.html", "users.html", "config_ai", "config_models", "config_global", "IndexView.html", "ZmtView.html", "ViewMD.html", "blog.html", "News.html", "content_edit_mode", "Ai.html", "AiDrawing.html", "AiTest.html", "Aiimg.html", "ImgAll.html", "ImgCopy.html", "AllApi.html", "260508BaiBan/index.html", "260508BaiBan/storage.html", "richen/schedule.html", "richen/index.html", "richen/year.html", "richen/year_stats.html", "richen/year_fields.html", "whiteboard.html", "view_prompt", "view_details", "show_orig", "show_original", "edit_index", "edit_card", "add_card", "delete_card", "create_tag", "config_overlay", "view_overlay", "view_recycle", "view_filter"];
const DEFAULT_USER_PERMISSIONS = ["index.html", "nav_view", "nav_tools", "nav_content", "IndexView.html", "ViewMD.html", "blog.html"];

function hashPassword(password) {
    return crypto.createHash('sha256').update(password).digest('hex');
}

function issueSessionToken() {
    return crypto.randomBytes(32).toString('hex');
}

function clearSessionCookie(res) {
    res.setHeader('Set-Cookie', `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

function getSessionTokenFromCookie(req) {
    const rawCookie = String(req.headers.cookie || '');
    if (!rawCookie) return '';
    const cookieParts = rawCookie.split(';');
    for (const part of cookieParts) {
        const [key, ...rest] = part.trim().split('=');
        if (key === SESSION_COOKIE_NAME) {
            return decodeURIComponent(rest.join('=') || '');
        }
    }
    return '';
}

function normalizeRequestedPagePath(rawPath) {
    let page = String(rawPath || '/').split('?')[0].split('#')[0].trim();
    if (!page || page === '/') return 'index.html';
    page = page.replace(/^\/+/, '');
    if (page.endsWith('/')) page += 'index.html';
    return page;
}

function getProtectedPageRequirement(pagePath) {
    const normalized = normalizeRequestedPagePath(pagePath);
    const pagePermMap = {
        'index.html': ['index.html'],
        'manage.html': ['index.html'],
        'IndexView.html': ['IndexView.html'],
        'ZmtView.html': ['ZmtView.html'],
        'Ai.html': ['Ai.html'],
        'AiDrawing.html': ['AiDrawing.html'],
        'AiTest.html': ['AiTest.html'],
        'Aiimg.html': ['Aiimg.html'],
        'ImgAll.html': ['ImgAll.html'],
        'ImgCopy.html': ['ImgCopy.html'],
        'AllApi.html': ['AllApi.html'],
        'ViewMD.html': ['ViewMD.html'],
        'timeline.html': ['IndexView.html'],
        'blog.html': ['blog.html'],
        'News.html': ['News.html'],
        'ContentPopup/BasePop.html': ['blog.html', 'News.html', 'content_edit_mode'],
        'ContentPopup/Compare.html': ['blog.html', 'News.html', 'content_edit_mode'],
        'ContentPopup/Headlines.html': ['blog.html', 'News.html', 'content_edit_mode'],
        'users.html': MANAGEMENT_SHELL_PERMS,
        'dashboard.html': ['dashboard.html'],
        'account.html': ['account.html'],
        'publish.html': ['publish.html'],
        'logs.html': ['logs.html'],
        '260508BaiBan/index.html': ['260508BaiBan/index.html', 'whiteboard.html'],
        '260508BaiBan/storage.html': ['260508BaiBan/storage.html'],
        '260508BaiBan/admin.html': ['260508BaiBan/index.html', 'whiteboard.html'],
        '260508BaiBan/pageB.html': ['260508BaiBan/index.html', 'whiteboard.html'],
        '260508BaiBan/pageC.html': ['260508BaiBan/index.html', 'whiteboard.html'],
        '260508BaiBan/pageD.html': ['260508BaiBan/index.html', 'whiteboard.html'],
        'richen/schedule.html': ['richen/schedule.html'],
        'richen/index.html': ['richen/index.html'],
        'richen/year.html': ['richen/year.html'],
        'richen/year_stats.html': ['richen/year_stats.html'],
        'richen/year_fields.html': ['richen/year_fields.html']
    };
    return pagePermMap[normalized] || null;
}

function isElevatedUser(user) {
    return !!user && (user.role === 'admin' || user.username === 'zrh');
}

function getPermissionsForAccount(accountLike) {
    if (isElevatedUser(accountLike)) {
        return ADMIN_PERMISSIONS.slice();
    }

    if (Array.isArray(accountLike?.permissions)) {
        return accountLike.permissions;
    }

    try {
        const parsed = JSON.parse(accountLike?.permissions || '[]');
        return Array.isArray(parsed) && parsed.length ? parsed : DEFAULT_USER_PERMISSIONS.slice();
    } catch (e) {
        return DEFAULT_USER_PERMISSIONS.slice();
    }
}

function serializePermissionsForStorage(accountLike) {
    return JSON.stringify(getPermissionsForAccount(accountLike));
}

function getUserBySessionToken(db, token, callback) {
    const now = Date.now();
    db.get(
        `SELECT u.id, u.username, u.role, u.permissions
         FROM session_tokens st
         JOIN users u ON u.id = st.user_id
         WHERE st.token = ? AND st.expires_at > ?`,
        [token, now],
        (err, user) => {
            if (err) return callback(err);
            if (!user) {
                db.run('DELETE FROM session_tokens WHERE token = ? OR expires_at <= ?', [token, now], () => callback(null, null));
                return;
            }
            callback(null, { ...user, permissions: getPermissionsForAccount(user) });
        }
    );
}

function getAuthCandidateTokens(req) {
    const authHeader = req.headers.authorization;
    const headerToken = authHeader && authHeader.split(' ')[1];
    const queryToken = req.query.token;
    const cookieToken = getSessionTokenFromCookie(req);
    const tokens = [headerToken, queryToken, cookieToken].filter((token) => typeof token === 'string' && token.trim());
    return [...new Set(tokens)];
}

function getUserFromRequest(db, req, callback) {
    const tokens = getAuthCandidateTokens(req);
    if (tokens.length === 0) {
        return callback(null, null);
    }

    let index = 0;
    const tryNext = () => {
        if (index >= tokens.length) {
            return callback(null, null);
        }
        const token = tokens[index++];
        getUserBySessionToken(db, token, (err, user) => {
            if (err) return callback(err);
            if (user) return callback(null, user);
            tryNext();
        });
    };

    tryNext();
}

module.exports = {
    ADMIN_PERMISSIONS,
    DEFAULT_USER_PERMISSIONS,
    INVITE_CODE,
    MANAGEMENT_SHELL_PERMS,
    SESSION_COOKIE_NAME,
    SESSION_TTL_MS,
    clearSessionCookie,
    getAuthCandidateTokens,
    getPermissionsForAccount,
    getProtectedPageRequirement,
    getSessionTokenFromCookie,
    getUserBySessionToken,
    getUserFromRequest,
    hashPassword,
    issueSessionToken,
    normalizeRequestedPagePath,
    serializePermissionsForStorage
};
