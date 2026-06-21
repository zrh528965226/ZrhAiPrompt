const express = require('express');
const path = require('path');
const cors = require('cors');
const fs = require('fs');
const crypto = require('crypto');
const dns = require('dns').promises;
const net = require('net');
const sharp = require('sharp');
const multer = require('multer');
const { appendVaryHeader, setNoStoreHeaders, setStaticCacheHeaders } = require('./server/core/cache');
const {
    createDatabase,
    dbAllAsync: coreDbAllAsync,
    dbRunAsync: coreDbRunAsync
} = require('./server/core/db');
const {
    INVITE_CODE,
    SESSION_COOKIE_NAME,
    SESSION_TTL_MS,
    getAuthCandidateTokens,
    getProtectedPageRequirement,
    getSessionTokenFromCookie,
    getUserBySessionToken: lookupUserBySessionToken,
    getUserFromRequest: lookupUserFromRequest,
    normalizeRequestedPagePath,
    clearSessionCookie,
    getPermissionsForAccount,
    hashPassword,
    issueSessionToken,
    serializePermissionsForStorage
} = require('./server/utils/auth');
const createApiAuthMiddleware = require('./server/middleware/api-auth');
const createPageAuthMiddleware = require('./server/middleware/page-auth');
const createAuthRouter = require('./server/routes/auth.routes');
const createNewsRouter = require('./server/routes/news.routes');
const createSettingsRouter = require('./server/routes/settings.routes');
const createUsersRouter = require('./server/routes/users.routes');
const createBlogRouter = require('./server/routes/blog.routes');
const createPromptsRouter = require('./server/routes/prompts.routes');
const createAiGalleryRouter = require('./server/routes/ai-gallery.routes');
const createViewMdDraftsRouter = require('./server/routes/viewmd-drafts.routes');
const createImageUploadRouter = require('./server/routes/image-upload.routes');
const createActivitiesRouter = require('./server/routes/activities.routes');
const createAiRouter = require('./server/routes/ai.routes');
const createStatsRouter = require('./server/routes/stats.routes');
const {
    GLOBAL_PAGE_VISIBILITY_SETTING_KEY,
    createDefaultGlobalVisiblePages,
    GLOBAL_FRONTEND_LOCKED_PAGE_PATHS
} = require('./server/config/global-pages');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const imageDir = path.join(__dirname, 'img');
const thumbDir = path.join(__dirname, 'img_thumb');
const downloadDir = process.env.DOWNLOAD_DIR || path.join(__dirname, 'Download');

app.disable('etag');
app.use(cors());
app.use(express.json({ limit: '100mb' }));
app.use('/api', (req, res, next) => {
    appendVaryHeader(res, 'Authorization');
    appendVaryHeader(res, 'Cookie');
    setNoStoreHeaders(res);
    next();
});

if (!fs.existsSync(imageDir)) {
    fs.mkdirSync(imageDir, { recursive: true });
}
if (!fs.existsSync(thumbDir)) {
    fs.mkdirSync(thumbDir, { recursive: true });
}
if (!fs.existsSync(downloadDir)) {
    fs.mkdirSync(downloadDir, { recursive: true });
}

// Storage Multer configuration
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        // req.user is set by auth middleware for /api routes
        const userDownloadDir = req.user && req.user.id ? path.join(downloadDir, String(req.user.id)) : downloadDir;
        let uploadPath = userDownloadDir;
        
        // 确保清理掉 'root' 以及前后斜杠
        const relativePath = req.body.path;
        const cleanPath = (relativePath === 'root' || !relativePath) ? '' : relativePath.replace(/^\/+|\/+$/g, '');
        
        if (cleanPath) {
            uploadPath = path.join(userDownloadDir, cleanPath);
        }
        
        if (!fs.existsSync(uploadPath)) {
            fs.mkdirSync(uploadPath, { recursive: true });
        }
        cb(null, uploadPath);
    },
    filename: function (req, file, cb) {
        // Use original name but handle encoding if needed
        const originalname = Buffer.from(file.originalname, 'latin1').toString('utf8');
        cb(null, originalname);
    }
});
const upload = multer({ storage: storage });

// Initialize SQLite DB
const dbFile = process.env.DB_PATH || path.join(__dirname, 'database.sqlite');
const db = createDatabase(dbFile);
const dbAllAsync = (sql, params = []) => coreDbAllAsync(db, sql, params);
const dbRunAsync = (sql, params = []) => coreDbRunAsync(db, sql, params);
const getUserBySessionToken = (token, callback) => lookupUserBySessionToken(db, token, callback);
const getUserFromRequest = (req, callback) => lookupUserFromRequest(db, req, callback);
const apiAuthMiddleware = createApiAuthMiddleware({
    getAuthCandidateTokens,
    getUserFromRequest
});
const pageAuthMiddleware = createPageAuthMiddleware({
    db,
    appendVaryHeader,
    setNoStoreHeaders,
    normalizeRequestedPagePath,
    getProtectedPageRequirement,
    getSessionTokenFromCookie,
    getUserBySessionToken,
    clearSessionCookie,
    globalPageVisibilitySettingKey: GLOBAL_PAGE_VISIBILITY_SETTING_KEY,
    lockedPagePaths: GLOBAL_FRONTEND_LOCKED_PAGE_PATHS
});
const authRouter = createAuthRouter({
    db,
    INVITE_CODE,
    SESSION_COOKIE_NAME,
    SESSION_TTL_MS,
    clearSessionCookie,
    getSessionTokenFromCookie,
    getPermissionsForAccount,
    hashPassword,
    issueSessionToken,
    serializePermissionsForStorage
});
const newsRouter = createNewsRouter({ db });
const settingsRouter = createSettingsRouter({ db });
const usersRouter = createUsersRouter({
    db,
    getPermissionsForAccount,
    hashPassword,
    serializePermissionsForStorage
});
const blogRouter = createBlogRouter({ db });
const promptsRouter = createPromptsRouter({ db });
const aiGalleryRouter = createAiGalleryRouter({ db });
const viewMdDraftsRouter = createViewMdDraftsRouter({ db });
const imageUploadRouter = createImageUploadRouter({ imageDir, thumbDir });
const activitiesRouter = createActivitiesRouter({ db });
const aiRouter = createAiRouter({ db });
const statsRouter = createStatsRouter({ db });

const SAFE_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp']);
const BLOCKED_FETCH_HOSTS = new Set([
    'localhost',
    '127.0.0.1',
    '::1',
    '0.0.0.0',
    'host.docker.internal',
    'metadata.google.internal'
]);

function isPrivateIp(address) {
    const family = net.isIP(address);
    if (family === 4) {
        const parts = address.split('.').map(n => parseInt(n, 10));
        if (parts.length !== 4 || parts.some(Number.isNaN)) return true;
        if (parts[0] === 10) return true;
        if (parts[0] === 127) return true;
        if (parts[0] === 169 && parts[1] === 254) return true;
        if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
        if (parts[0] === 192 && parts[1] === 168) return true;
        return false;
    }
    if (family === 6) {
        const normalized = address.toLowerCase();
        return normalized === '::1' || normalized === '::' || normalized.startsWith('fc') || normalized.startsWith('fd') || normalized.startsWith('fe80:');
    }
    return true;
}

async function assertSafeRemoteImageUrl(rawUrl) {
    let parsed;
    try {
        parsed = new URL(String(rawUrl || ''));
    } catch (e) {
        throw new Error('无效的远程图片地址');
    }

    if (!['http:', 'https:'].includes(parsed.protocol)) {
        throw new Error('仅支持 http/https 图片地址');
    }

    const hostname = parsed.hostname.toLowerCase();
    if (BLOCKED_FETCH_HOSTS.has(hostname) || hostname.endsWith('.localhost')) {
        throw new Error('禁止请求本地或内网地址');
    }

    if (net.isIP(hostname) && isPrivateIp(hostname)) {
        throw new Error('禁止请求私有 IP 地址');
    }

    const records = await dns.lookup(hostname, { all: true });
    if (!records.length || records.some(record => isPrivateIp(record.address))) {
        throw new Error('禁止请求内网解析地址');
    }

    return parsed.toString();
}

function sanitizeFolderName(folder) {
    const safe = String(folder || 'AiIMG').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 50);
    return safe || 'AiIMG';
}

function sanitizeFilename(filename, fallbackName = 'untitled.png') {
    const source = String(filename || fallbackName);
    const rawExt = path.extname(source).toLowerCase();
    const ext = SAFE_IMAGE_EXTS.has(rawExt) ? rawExt : '.png';
    const base = path.basename(source, rawExt).replace(/[^\w.\-\u4e00-\u9fa5]/g, '_').slice(0, 80) || 'untitled';
    return `${base}${ext}`;
}

function decodeLegacyImagePathValue(value) {
    if (typeof value !== 'string' || !value.includes('%')) return value;
    const normalized = value.replace(/\\/g, '/');
    if (!normalized.includes('/img/') && !normalized.startsWith('img/') && !normalized.startsWith('/img/')) return value;
    try {
        return decodeURIComponent(value);
    } catch (err) {
        return value;
    }
}

function normalizeLegacyImagePaths(payload) {
    if (Array.isArray(payload)) {
        return payload.map((item) => normalizeLegacyImagePaths(item));
    }
    if (payload && typeof payload === 'object') {
        const next = {};
        Object.keys(payload).forEach((key) => {
            next[key] = normalizeLegacyImagePaths(payload[key]);
        });
        return next;
    }
    return decodeLegacyImagePathValue(payload);
}

async function migrateLegacyEncodedImagePaths() {
    const dataTables = [
        { table: 'prompts', column: 'data', pk: 'id', isJson: true },
        { table: 'deleted_prompts', column: 'data', pk: 'id', isJson: true },
        { table: 'blogs', column: 'data', pk: 'id', isJson: true },
        { table: 'deleted_blogs', column: 'data', pk: 'id', isJson: true },
        { table: 'news', column: 'data', pk: 'id', isJson: true },
        { table: 'deleted_news', column: 'data', pk: 'id', isJson: true },
        { table: 'whiteboards', column: 'data', pk: 'id', isJson: true },
        { table: 'user_whiteboards', column: 'data', pk: 'user_id', isJson: true },
        { table: 'settings', column: 'value', pk: 'key', isJson: false },
        { table: 'md_drafts', column: 'content', pk: 'user_id', isJson: false }
    ];
    const urlTables = ['imgcopy_items', 'ai_drawings'];
    let totalUpdated = 0;

    for (const { table, column, pk, isJson } of dataTables) {
        const rows = await dbAllAsync(`SELECT ${pk} AS _pk, ${column} AS payload FROM ${table}`);
        for (const row of rows) {
            if (!row?.payload || !String(row.payload).includes('%')) continue;
            let normalizedPayload;
            if (isJson) {
                let parsed;
                try {
                    parsed = JSON.parse(row.payload);
                } catch (err) {
                    continue;
                }
                normalizedPayload = JSON.stringify(normalizeLegacyImagePaths(parsed));
            } else {
                normalizedPayload = normalizeLegacyImagePaths(String(row.payload));
            }

            if (normalizedPayload !== row.payload) {
                await dbRunAsync(`UPDATE ${table} SET ${column} = ? WHERE ${pk} = ?`, [normalizedPayload, row._pk]);
                totalUpdated += 1;
            }
        }
    }

    for (const tableName of urlTables) {
        const rows = await dbAllAsync(`SELECT id, url FROM ${tableName} WHERE url LIKE '%\\%%' ESCAPE '\\'`);
        for (const row of rows) {
            const nextUrl = decodeLegacyImagePathValue(row?.url);
            if (nextUrl && nextUrl !== row.url) {
                await dbRunAsync(`UPDATE ${tableName} SET url = ? WHERE id = ?`, [nextUrl, row.id]);
                totalUpdated += 1;
            }
        }
    }

    if (totalUpdated > 0) {
        console.log(`[Migration] 已修复 ${totalUpdated} 条历史图片路径编码记录`);
    } else {
        console.log('[Migration] 未发现需要修复的历史图片路径编码记录');
    }
}

// Middleware for intercepting original image requests
// API Authentication Middleware
app.use('/api', apiAuthMiddleware);
app.use('/api', authRouter);
app.use('/api', newsRouter);
app.use('/api', settingsRouter);
app.use('/api', usersRouter);
app.use('/api', blogRouter);
app.use('/api', promptsRouter);
app.use('/api', aiGalleryRouter);
app.use('/api', viewMdDraftsRouter);
app.use('/api', imageUploadRouter);
app.use('/api', activitiesRouter);
app.use('/api', aiRouter);
app.use('/api', statsRouter);

app.get('/api/session', (req, res) => {
    if (!req.user) {
        return res.status(401).json({ success: false, message: '未登录' });
    }
    res.json({
        success: true,
        user: {
            id: req.user.id,
            username: req.user.username,
            role: req.user.role,
            permissions: req.user.permissions || []
        }
    });
});

const protectedImageMiddleware = (req, res, next) => {
    if (getAuthCandidateTokens(req).length === 0) {
        return res.status(403).send('Forbidden: No token provided');
    }
    getUserFromRequest(req, (err, user) => {
        if (err || !user) {
            return res.status(403).send('Forbidden: Invalid User');
        }
        // Raw image files are used by shared galleries, so any authenticated user
        // with a valid session should be able to load them in the browser.
        next();
    });
};

app.use('/img', protectedImageMiddleware);
app.use('/img_thumb', protectedImageMiddleware);

// Middleware for generating missing thumbnails on-the-fly
app.use('/img_thumb', (req, res, next) => {
    // Decode URI component to handle paths with Chinese characters
    let decodedPath;
    try {
        decodedPath = decodeURIComponent(req.path);
    } catch (e) {
        decodedPath = req.path;
    }
    const thumbPath = path.join(__dirname, 'img_thumb', decodedPath);
    const origPath = path.join(__dirname, 'img', decodedPath);
    
    if (fs.existsSync(thumbPath)) {
        return next();
    }
    
    if (fs.existsSync(origPath)) {
        const dir = path.dirname(thumbPath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        
        const svgText = `
        <svg width="300" height="100">
          <text x="50%" y="50%" text-anchor="middle" dy=".3em" font-size="28" fill="rgba(255,255,255,0.8)" font-weight="bold">ZrhAiPrompts</text>
        </svg>`;
        
        sharp(origPath)
            .resize({ width: 300, withoutEnlargement: true })
            .composite([{
                input: Buffer.from(svgText),
                gravity: 'center'
            }])
            .toFile(thumbPath)
            .then(() => {
                next();
            })
            .catch(err => {
                console.error('On-the-fly thumbnail generation failed:', err);
                next();
            });
    } else {
        next();
    }
});

app.use('/img', express.static(imageDir, {
    etag: false,
    lastModified: false,
    setHeaders: (res, filePath) => {
        setStaticCacheHeaders(res.req, res, filePath);
    }
}));

app.use('/img_thumb', express.static(thumbDir, {
    etag: false,
    lastModified: false,
    setHeaders: (res, filePath) => {
        setStaticCacheHeaders(res.req, res, filePath);
    }
}));

// News Table Creation
db.serialize(() => {
    db.run("CREATE TABLE IF NOT EXISTS news (id TEXT PRIMARY KEY, data TEXT)");
    db.run("CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)");
});

// ============================================================================
// Schedule API (Extracted to server/routes/schedule_api.js)
// ============================================================================
require('./server/routes/schedule_api.js')(app, db);

// Prevent static serving of sensitive files
app.use((req, res, next) => {
    const ext = path.extname(req.path).toLowerCase();
    const forbiddenExts = ['.sqlite', '.sqlite-journal', '.bak', '.md'];
    const forbiddenFiles = ['/server.js', '/package.json', '/package-lock.json', '/zrh-prompts.json', '/zrhblog.json'];
    
    if (forbiddenExts.includes(ext) || forbiddenFiles.includes(req.path)) {
        return res.status(403).send('Forbidden: Access to sensitive file denied');
    }
    next();
});

app.use(pageAuthMiddleware);

app.use(express.static(path.join(__dirname, 'frontend'), {
    etag: false,
    lastModified: false,
    setHeaders: (res, filePath) => {
        setStaticCacheHeaders(res.req, res, filePath);
    }
}));

db.serialize(() => {
    // Create tables: we store the JSON string in the 'data' column for flexibility and performance
    db.run("CREATE TABLE IF NOT EXISTS prompts (id TEXT PRIMARY KEY, data TEXT)");
    db.run("CREATE TABLE IF NOT EXISTS blogs (id TEXT PRIMARY KEY, data TEXT)");
    db.run("CREATE TABLE IF NOT EXISTS deleted_blogs (id TEXT PRIMARY KEY, data TEXT)");
    db.run("CREATE TABLE IF NOT EXISTS deleted_prompts (id TEXT PRIMARY KEY, data TEXT)");
    db.run("CREATE TABLE IF NOT EXISTS deleted_news (id TEXT PRIMARY KEY, data TEXT)");
    db.run("CREATE TABLE IF NOT EXISTS activities (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT, role TEXT, page TEXT, action TEXT, target TEXT, timestamp INTEGER)");
    db.run("CREATE TABLE IF NOT EXISTS ai_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT, model TEXT, prompt TEXT, response TEXT, timestamp INTEGER)");
    db.run("CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, username TEXT UNIQUE, password TEXT, createdAt INTEGER, role TEXT DEFAULT 'user', permissions TEXT DEFAULT '[\"index.html\", \"nav_view\", \"nav_tools\", \"nav_content\", \"nav_aiapi\", \"nav_schedule\", \"IndexView.html\", \"ViewMD.html\", \"blog.html\", \"News.html\", \"Ai.html\", \"richen/schedule.html\", \"AiTest.html\", \"Aiimg.html\", \"ImgAll.html\", \"ImgCopy.html\"]')");
    db.run("CREATE TABLE IF NOT EXISTS session_tokens (token TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)");
    db.run("CREATE TABLE IF NOT EXISTS imgcopy_items (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, url TEXT, created_at INTEGER)");
    
    // Add columns for card edit info
    db.all("PRAGMA table_info(imgcopy_items)", (err, columns) => {
        if (!err && columns) {
            const colNames = columns.map(c => c.name);
            if (!colNames.includes('card_username')) db.run("ALTER TABLE imgcopy_items ADD COLUMN card_username TEXT DEFAULT ''");
            if (!colNames.includes('card_link')) db.run("ALTER TABLE imgcopy_items ADD COLUMN card_link TEXT DEFAULT ''");
            if (!colNames.includes('card_text')) db.run("ALTER TABLE imgcopy_items ADD COLUMN card_text TEXT DEFAULT ''");
            if (!colNames.includes('card_text_2')) db.run("ALTER TABLE imgcopy_items ADD COLUMN card_text_2 TEXT DEFAULT ''");
            if (!colNames.includes('card_text_3')) db.run("ALTER TABLE imgcopy_items ADD COLUMN card_text_3 TEXT DEFAULT ''");
            if (!colNames.includes('group_urls')) db.run("ALTER TABLE imgcopy_items ADD COLUMN group_urls TEXT DEFAULT ''");
            if (!colNames.includes('ai_model')) db.run("ALTER TABLE imgcopy_items ADD COLUMN ai_model TEXT DEFAULT ''");
            if (!colNames.includes('ai_size')) db.run("ALTER TABLE imgcopy_items ADD COLUMN ai_size TEXT DEFAULT ''");
            if (!colNames.includes('scope')) {
                db.run("ALTER TABLE imgcopy_items ADD COLUMN scope TEXT DEFAULT 'private'");
            } else {
                db.run("UPDATE imgcopy_items SET scope = 'private' WHERE scope IS NULL OR scope = ''");
            }
        }
    });

    db.run("CREATE TABLE IF NOT EXISTS ai_drawings (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, url TEXT, prompt TEXT, time INTEGER, type TEXT DEFAULT 'AiDrawing', pushed_home INTEGER DEFAULT 0)");
    db.all("PRAGMA table_info(ai_drawings)", (err, columns) => {
        if (!err && columns) {
            const colNames = columns.map(col => col.name);
            if (!colNames.includes('pushed_home')) db.run("ALTER TABLE ai_drawings ADD COLUMN pushed_home INTEGER DEFAULT 0");
            if (!colNames.includes('scope')) {
                db.run("ALTER TABLE ai_drawings ADD COLUMN scope TEXT DEFAULT 'private'");
            } else {
                db.run("UPDATE ai_drawings SET scope = 'private' WHERE scope IS NULL OR scope = ''");
            }
        }
    });
    // ImgCopy 生成记录（解析/生图/文案历史），按用户隔离，data 存完整记录 JSON
    db.run("CREATE TABLE IF NOT EXISTS imgcopy_history (id TEXT PRIMARY KEY, user_id TEXT, time INTEGER, data TEXT)");
    db.run("CREATE TABLE IF NOT EXISTS imgcopy_push_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, time INTEGER, source_item_id TEXT, source_url TEXT, copied_url TEXT, home_card_index INTEGER, title TEXT, prompt TEXT, status TEXT, reason TEXT, mode TEXT)");
    db.run("CREATE INDEX IF NOT EXISTS idx_imgcopy_push_logs_user_time ON imgcopy_push_logs(user_id, time DESC)");

    db.run("CREATE TABLE IF NOT EXISTS md_drafts (user_id TEXT PRIMARY KEY, content TEXT, filename TEXT)");

    // Add email column if not exists
    db.all("PRAGMA table_info(users)", (err, columns) => {
        if (!err && columns) {
            const hasEmail = columns.some(col => col.name === 'email');
            if (!hasEmail) {
                db.run("ALTER TABLE users ADD COLUMN email TEXT DEFAULT ''");
            }
        }
    });
    db.run("CREATE TABLE IF NOT EXISTS whiteboards (id INTEGER PRIMARY KEY AUTOINCREMENT, data TEXT)");
    db.run("CREATE TABLE IF NOT EXISTS user_whiteboards (user_id TEXT PRIMARY KEY, data TEXT)");
    db.run("CREATE TABLE IF NOT EXISTS storage_items (id TEXT PRIMARY KEY, name TEXT, path TEXT, type TEXT, size INTEGER, updatedAt INTEGER, parentId TEXT, sort_order INTEGER DEFAULT 0, user_id TEXT)");

    db.run("ALTER TABLE storage_items ADD COLUMN sort_order INTEGER DEFAULT 0", (err) => {
        // ignore error if column exists
    });
    db.run("ALTER TABLE storage_items ADD COLUMN user_id TEXT", (err) => {
        // ignore error if column exists
    });

    // Add role and permissions columns if they don't exist (for existing databases)
    db.run("ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'user'", (err) => {
        // ignore error if column exists
    });
    db.run("ALTER TABLE users ADD COLUMN permissions TEXT DEFAULT '[\"index.html\", \"nav_view\", \"nav_tools\", \"nav_content\", \"nav_aiapi\", \"nav_schedule\", \"IndexView.html\", \"ViewMD.html\", \"blog.html\", \"News.html\", \"Ai.html\", \"richen/schedule.html\", \"AiTest.html\", \"Aiimg.html\", \"ImgAll.html\", \"ImgCopy.html\"]'", (err) => {
        // ignore error if column exists
    });

    // Initialize root user if not exists
    db.run("UPDATE users SET role = 'admin', permissions = '[\"nav_home\", \"nav_view\", \"nav_media\", \"nav_manage\", \"nav_aiapi\", \"nav_tools\", \"nav_content\", \"nav_schedule\", \"index.html\", \"dashboard.html\", \"account.html\", \"publish.html\", \"logs.html\", \"users.html\", \"config_ai\", \"config_models\", \"config_global\", \"IndexView.html\", \"ZmtView.html\", \"ViewMD.html\", \"blog.html\", \"News.html\", \"content_edit_mode\", \"Ai.html\", \"AiDrawing.html\", \"AiTest.html\", \"Aiimg.html\", \"ImgAll.html\", \"ImgCopy.html\", \"AllApi.html\", \"260508BaiBan/index.html\", \"260508BaiBan/storage.html\", \"richen/schedule.html\", \"richen/index.html\", \"richen/year.html\", \"richen/year_stats.html\", \"richen/year_fields.html\", \"whiteboard.html\", \"view_prompt\", \"view_details\", \"show_orig\", \"show_original\", \"edit_index\", \"edit_card\", \"add_card\", \"delete_card\", \"create_tag\", \"config_overlay\", \"view_overlay\", \"view_recycle\", \"view_filter\"]' WHERE username = 'zrh'");

    // Backfill old users so existing regular accounts also gain the default View1 permission.
    db.all("SELECT id, username, role, permissions FROM users", (err, rows) => {
        if (err || !Array.isArray(rows)) return;
        rows.forEach((row) => {
            if (!row || row.role === 'admin' || row.username === 'zrh') return;
            let perms = [];
            try {
                perms = JSON.parse(row.permissions || '[]');
            } catch (e) {
                perms = [];
            }
            if (!Array.isArray(perms)) perms = [];
            const navBackfillRules = [
                { nav: 'nav_home', pages: ['index.html'] },
                { nav: 'nav_view', pages: ['IndexView.html'] },
                { nav: 'nav_media', pages: ['ZmtView.html'] },
                { nav: 'nav_manage', pages: ['dashboard.html', 'account.html', 'publish.html', 'logs.html', 'users.html', 'config_ai', 'config_models', 'config_global'] },
                { nav: 'nav_aiapi', pages: ['Ai.html', 'AiDrawing.html', 'AiTest.html', 'Aiimg.html', 'ImgAll.html', 'ImgCopy.html', 'AllApi.html'] },
                { nav: 'nav_tools', pages: ['ViewMD.html', '260508BaiBan/index.html', '260508BaiBan/storage.html'] },
                { nav: 'nav_content', pages: ['blog.html', 'News.html'] },
                { nav: 'nav_schedule', pages: ['richen/schedule.html', 'richen/index.html', 'richen/year.html', 'richen/year_stats.html', 'richen/year_fields.html'] }
            ];
            let changed = false;
            if (!perms.includes('index.html')) {
                perms.push('index.html');
                changed = true;
            }
            if (!perms.includes('IndexView.html')) {
                perms.push('IndexView.html');
                changed = true;
            }
            if (perms.includes('show_orig') && !perms.includes('show_original')) {
                perms.push('show_original');
                changed = true;
            }
            if (perms.includes('show_original') && !perms.includes('show_orig')) {
                perms.push('show_orig');
                changed = true;
            }
            if (perms.includes('edit_index') && !perms.includes('edit_card')) {
                perms.push('edit_card');
                changed = true;
            }
            if (perms.includes('edit_card') && !perms.includes('edit_index')) {
                perms.push('edit_index');
                changed = true;
            }
            if ((perms.includes('edit_card') || perms.includes('edit_index')) && !perms.includes('content_edit_mode')) {
                perms.push('content_edit_mode');
                changed = true;
            }
            if (perms.includes('content_edit_mode') && !perms.includes('edit_card')) {
                perms.push('edit_card');
                changed = true;
            }
            navBackfillRules.forEach((rule) => {
                if (!perms.includes(rule.nav) && rule.pages.some((page) => perms.includes(page))) {
                    perms.push(rule.nav);
                    changed = true;
                }
            });
            if (!changed) return;
            db.run("UPDATE users SET permissions = ? WHERE id = ?", [JSON.stringify(perms), row.id]);
        });
    });

    // Initialize schedule auth config if not exists
    db.get("SELECT value FROM settings WHERE key = 'schedule_auth_config'", (err, row) => {
        if (!row) {
            db.run("INSERT INTO settings (key, value) VALUES ('schedule_auth_config', ?)", [JSON.stringify({ enabled: true, password: 'rihang123' })]);
        }
    });

    db.get("SELECT value FROM settings WHERE key = ?", [GLOBAL_PAGE_VISIBILITY_SETTING_KEY], (err, row) => {
        if (!row) {
            db.run(
                "INSERT INTO settings (key, value) VALUES (?, ?)",
                [GLOBAL_PAGE_VISIBILITY_SETTING_KEY, JSON.stringify(createDefaultGlobalVisiblePages())]
            );
        } else if (row.value) {
            // 迁移：确保新增的 manage.html 出现在已有的全局可见页面列表中
            try {
                const pages = JSON.parse(row.value);
                if (Array.isArray(pages) && !pages.includes('manage.html')) {
                    pages.push('manage.html');
                    db.run("UPDATE settings SET value = ? WHERE key = ?", [JSON.stringify(pages), GLOBAL_PAGE_VISIBILITY_SETTING_KEY]);
                }
            } catch (e) {}
        }
    });

    
    // Migration logic: Auto-migrate JSON to SQLite sequentially
    migrateData('zrh-prompts.json', 'prompts', 'index', () => {
        migrateData('zrhblog.json', 'blogs', 'id', () => {
            migrateWhiteboardData(() => {
                migrateLegacyEncodedImagePaths()
                    .then(() => {
                        console.log("[System] 数据初始化与迁移检查完成。");
                    })
                    .catch((migrationErr) => {
                        console.error("[Migration] 历史图片路径编码修复失败:", migrationErr);
                        console.log("[System] 数据初始化与迁移检查完成。");
                    });
            });
        });
    });
});

function migrateWhiteboardData(callback) {
    const wbFilePath = path.join(__dirname, '260506baiban', 'data.json');
    if (fs.existsSync(wbFilePath)) {
        db.get("SELECT COUNT(*) as count FROM whiteboards", (err, row) => {
            if (!err && row.count === 0) {
                console.log("[Migration] 开始将 260506baiban/data.json 迁移到 SQLite 数据库的 whiteboards 表中...");
                try {
                    const data = fs.readFileSync(wbFilePath, 'utf8');
                    db.run("INSERT INTO whiteboards (id, data) VALUES (1, ?)", [data], (insertErr) => {
                        if (!insertErr) {
                            console.log("[Migration] 成功迁移白板数据。");
                        } else {
                            console.error("[Migration] 白板数据迁移失败:", insertErr);
                        }
                        if(callback) callback();
                    });
                } catch (e) {
                    console.error("[Migration] 白板数据读取失败:", e);
                    if(callback) callback();
                }
            } else {
                if(callback) callback();
            }
        });
    } else {
        if(callback) callback();
    }
}

function migrateData(jsonFileName, tableName, idField, callback) {
    const filePath = path.join(__dirname, jsonFileName);
    if (fs.existsSync(filePath)) {
        db.get(`SELECT COUNT(*) as count FROM ${tableName}`, (err, row) => {
            if (!err && row.count === 0) {
                console.log(`[Migration] 开始将 ${jsonFileName} 迁移到 SQLite 数据库的 ${tableName} 表中...`);
                try {
                    let data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
                    if (tableName === 'blogs' && data && typeof data === 'object' && !Array.isArray(data) && data.notes) {
                        data = data.notes;
                    }
                    if (Array.isArray(data)) {
                        db.serialize(() => {
                            db.run("BEGIN TRANSACTION");
                            const stmt = db.prepare(`INSERT OR REPLACE INTO ${tableName} (id, data) VALUES (?, ?)`);
                            data.forEach(item => {
                                const id = item[idField] ? String(item[idField]) : Date.now().toString() + Math.random();
                                stmt.run(id, JSON.stringify(item));
                            });
                            stmt.finalize();
                            db.run("COMMIT", (commitErr) => {
                                if(!commitErr) {
                                    console.log(`[Migration] 成功将 ${data.length} 条数据迁移至 ${tableName}。`);
                                    fs.renameSync(filePath, filePath + '.bak');
                                    console.log(`[Migration] 原文件已重命名为 ${jsonFileName}.bak 作为备份。`);
                                } else {
                                    console.error(`[Migration] 提交事务失败 (${tableName}):`, commitErr);
                                }
                                if(callback) callback();
                            });
                        });
                    } else {
                        if(callback) callback();
                    }
                } catch (e) {
                    console.error("[Migration] 迁移失败:", e);
                    if(callback) callback();
                }
            } else {
                if(callback) callback();
            }
        });
    } else {
        if(callback) callback();
    }
}

// ----------------------------------------------------
// API Endpoints for Whiteboard
// ----------------------------------------------------

app.get('/api/whiteboard', (req, res) => {
    db.get("SELECT data FROM user_whiteboards WHERE user_id = ?", [req.user.id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (row && row.data) {
            try {
                res.json(JSON.parse(row.data));
            } catch (e) {
                res.status(500).json({ error: 'Failed to parse whiteboard data' });
            }
        } else {
            // 如果是超级管理员(zrh)，并且他还没有个人数据，才去尝试迁移旧的全局数据
            // 对于其他普通用户或新注册用户，直接返回空数据，确保他们拥有一块干净的白板
            if (req.user.username === 'zrh') {
                db.get("SELECT data FROM whiteboards WHERE id = 1", [], (err2, oldRow) => {
                    if (!err2 && oldRow && oldRow.data) {
                        try {
                            const oldData = JSON.parse(oldRow.data);
                            db.run("INSERT INTO user_whiteboards (user_id, data) VALUES (?, ?)", [req.user.id, oldRow.data]);
                            res.json(oldData);
                        } catch (e) {
                            res.json({ boards: [], currentBoardId: null });
                        }
                    } else {
                        res.json({ boards: [], currentBoardId: null });
                    }
                });
            } else {
                res.json({ boards: [], currentBoardId: null });
            }
        }
    });
});

app.post('/api/whiteboard', (req, res) => {
    const dataStr = JSON.stringify(req.body);
    db.run("INSERT OR REPLACE INTO user_whiteboards (user_id, data) VALUES (?, ?)", [req.user.id, dataStr], function(err) {
        if (err) {
            console.error("保存白板数据失败:", err);
            return res.status(500).json({ success: false, message: err.message });
        }
        res.json({ success: true, message: 'Whiteboard saved successfully.' });
    });
});

// ----------------------------------------------------
// API Endpoints for AI Drawing Image Saving
// ----------------------------------------------------
app.post('/api/save-ai-image', express.json({ limit: '50mb' }), async (req, res) => {
    try {
        const { base64, imageUrl, filename, folder } = req.body;
        if (!base64 && !imageUrl) return res.status(400).json({ error: 'Missing image data' });
        
        const now = new Date();
        const year = now.getFullYear();
        const monthStr = (now.getMonth() + 1) + '月';
        const targetFolder = sanitizeFolderName(folder);
        
        const aiImgDir = path.join(__dirname, 'img', targetFolder, String(year), monthStr);
        if (!fs.existsSync(aiImgDir)) {
            fs.mkdirSync(aiImgDir, { recursive: true });
        }
        
        const timeStr = now.toISOString().replace(/T/, '_').replace(/:/g, '').split('.')[0];
        const safeFilename = sanitizeFilename(filename, `${timeStr}_untitled.png`);
        const filePath = path.join(aiImgDir, safeFilename);
        
        if (base64) {
            const base64Data = base64.replace(/^data:image\/\w+;base64,/, "");
            const buffer = Buffer.from(base64Data, 'base64');
            fs.writeFileSync(filePath, buffer);
        } else if (imageUrl) {
            const safeImageUrl = await assertSafeRemoteImageUrl(imageUrl);
            // Use global fetch (Node v18+) to handle redirects and downloads easily
            try {
                const response = await fetch(safeImageUrl, { redirect: 'error' });
                if (!response.ok) throw new Error(`Failed to fetch image: ${response.statusText}`);
                const contentType = String(response.headers.get('content-type') || '');
                if (contentType && !contentType.startsWith('image/')) {
                    throw new Error('远程地址未返回图片内容');
                }
                const arrayBuffer = await response.arrayBuffer();
                const buffer = Buffer.from(arrayBuffer);
                fs.writeFileSync(filePath, buffer);
            } catch (fetchErr) {
                // Fallback for older Node versions or fetch issues
                const https = require('https');
                const http = require('http');
                const client = safeImageUrl.startsWith('https') ? https : http;
                await new Promise((resolve, reject) => {
                    client.get(safeImageUrl, (response) => {
                        if (response.statusCode === 200) {
                            const contentType = String(response.headers['content-type'] || '');
                            if (contentType && !contentType.startsWith('image/')) {
                                response.resume();
                                reject(new Error('远程地址未返回图片内容'));
                                return;
                            }
                            const fileStream = fs.createWriteStream(filePath);
                            response.pipe(fileStream);
                            fileStream.on('finish', () => {
                                fileStream.close();
                                resolve();
                            });
                        } else {
                            reject(new Error(`Failed to download image: ${response.statusCode}`));
                        }
                    }).on('error', reject);
                });
            }
        }
        
        // --- ADDED THUMBNAIL GENERATION HERE ---
        const thumbDirTarget = path.join(__dirname, 'img_thumb', targetFolder, String(year), monthStr);
        if (!fs.existsSync(thumbDirTarget)) {
            fs.mkdirSync(thumbDirTarget, { recursive: true });
        }
        const thumbPath = path.join(thumbDirTarget, safeFilename);
        
        const svgText = `
        <svg width="300" height="100">
          <text x="50%" y="50%" text-anchor="middle" dy=".3em" font-size="28" fill="rgba(255,255,255,0.8)" font-weight="bold">ZrhAiPrompts</text>
        </svg>`;
        
        try {
            await sharp(filePath)
                .resize({ width: 300, withoutEnlargement: true })
                .composite([{
                    input: Buffer.from(svgText),
                    gravity: 'center'
                }])
                .toFile(thumbPath);
        } catch (sharpErr) {
            console.error('Save AI Image Thumbnail generation failed:', sharpErr);
        }
        // ---------------------------------------

        console.log(`[AI Drawing] Saved image to: ${filePath}`);
        // 与 /api/upload-images 保持一致，返回可读路径；浏览器请求时会自动处理中文 URL 编码
        const returnPath = `/img/${targetFolder}/${year}/${monthStr}/${safeFilename}`;
        res.json({ success: true, path: returnPath });
    } catch (e) {
        console.error("Save AI image error:", e);
        res.status(500).json({ error: e.message });
    }
});

// ----------------------------------------------------
// API Endpoints for Storage
// ----------------------------------------------------

/**
 * Cloud Deployment Optimization Suggestion:
 * 1. For Aliyun, use 'ali-oss' for file storage instead of local 'fs'.
 * 2. Set downloadDir via environment variables for persistent volume mounting.
 * 3. Use a CDN for faster file access.
 */

app.get('/api/storage/list', (req, res) => {
    const parentId = req.query.parentId || 'root';
    db.all("SELECT * FROM storage_items WHERE parentId = ? AND user_id = ? ORDER BY sort_order ASC, type DESC, name ASC", [parentId, req.user.id], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/storage/mkdir', (req, res) => {
    const { name, parentId, path: relativePath } = req.body;
    if (!name) return res.status(400).json({ error: '文件夹名称不能为空' });
    
    // 强制清理路径中的前导和尾随斜杠，并确保根目录为空字符串
    const cleanPath = (relativePath === 'root' || !relativePath) ? '' : relativePath.replace(/^\/+|\/+$/g, '');
    const userDownloadDir = path.join(downloadDir, String(req.user.id));
    const fullPath = path.resolve(userDownloadDir, cleanPath, name);
    
    try {
        if (!fs.existsSync(fullPath)) {
            fs.mkdirSync(fullPath, { recursive: true });
        }
        
        const id = crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex');
        const now = Date.now();
        // 数据库路径统一使用 posix 风格 (/)
        const itemPath = cleanPath ? path.posix.join(cleanPath, name) : name;
        
        db.run("INSERT INTO storage_items (id, name, path, type, size, updatedAt, parentId, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            [id, name, itemPath, 'folder', 0, now, parentId || 'root', req.user.id],
            function(err) {
                if (err) {
                    console.error("DB Error (mkdir):", err.message);
                    return res.status(500).json({ error: err.message });
                }
                res.json({ success: true, id: id });
            }
        );
    } catch (e) {
        console.error("FS Error (mkdir):", e.message);
        res.status(500).json({ error: '创建文件夹失败: ' + e.message });
    }
});

app.post('/api/storage/upload', upload.single('file'), (req, res) => {
    const { parentId, path: relativePath } = req.body;
    const file = req.file;
    if (!file) return res.status(400).json({ error: '没有接收到上传的文件' });
    
    const cleanPath = (relativePath === 'root' || !relativePath) ? '' : relativePath.replace(/^\/+|\/+$/g, '');
    const originalname = Buffer.from(file.originalname, 'latin1').toString('utf8');
    const id = crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex');
    const now = Date.now();
    const filePath = cleanPath ? path.posix.join(cleanPath, originalname) : originalname;
    
    db.run("INSERT INTO storage_items (id, name, path, type, size, updatedAt, parentId, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [id, originalname, filePath, 'file', file.size, now, parentId || 'root', req.user.id],
        function(err) {
            if (err) {
                console.error("DB Error (upload):", err.message);
                return res.status(500).json({ error: err.message });
            }
            res.json({ success: true, id: id });
        }
    );
});

app.post('/api/storage/rename', (req, res) => {
    const { id, oldName, newName, path: relativeDir, type } = req.body;
    const normalizedDir = (relativeDir || '').replace(/\\/g, '/');
    
    const userDownloadDir = path.join(downloadDir, String(req.user.id));
    const oldPathOnDisk = path.join(userDownloadDir, normalizedDir, oldName);
    const newPathOnDisk = path.join(userDownloadDir, normalizedDir, newName);
    
    try {
        if (fs.existsSync(oldPathOnDisk)) {
            fs.renameSync(oldPathOnDisk, newPathOnDisk);
        }
        
        const newRelativePath = path.join(normalizedDir, newName).replace(/\\/g, '/');
        const now = Date.now();
        
        db.serialize(() => {
            db.run("UPDATE storage_items SET name = ?, path = ?, updatedAt = ? WHERE id = ? AND user_id = ?", [newName, newRelativePath, now, id, req.user.id], (err) => {
                if (err) return res.status(500).json({ error: '重命名数据库更新失败' });
                
                // If it's a folder, we need to update paths of all children recursively
                if (type === 'folder') {
                    const oldPrefix = path.join(normalizedDir, oldName).replace(/\\/g, '/') + '/';
                    const newPrefix = newRelativePath + '/';
                    
                    db.all("SELECT id, path FROM storage_items WHERE path LIKE ? AND user_id = ?", [oldPrefix + '%', req.user.id], (err, rows) => {
                        if (!err && rows) {
                            rows.forEach(row => {
                                const updatedPath = row.path.replace(oldPrefix, newPrefix);
                                db.run("UPDATE storage_items SET path = ? WHERE id = ? AND user_id = ?", [updatedPath, row.id, req.user.id]);
                            });
                        }
                    });
                }
                res.json({ success: true });
            });
        });
    } catch (e) {
        console.error("Rename error:", e);
        res.status(500).json({ error: '重命名失败: ' + e.message });
    }
});

app.post('/api/storage/delete', (req, res) => {
    const { id, name, path: relativeDir, type } = req.body;
    const normalizedDir = (relativeDir || '').replace(/\\/g, '/');
    const userDownloadDir = path.join(downloadDir, String(req.user.id));
    const fullPath = path.join(userDownloadDir, normalizedDir, name);
    
    try {
        if (fs.existsSync(fullPath)) {
            if (type === 'folder') {
                fs.rmSync(fullPath, { recursive: true, force: true });
            } else {
                fs.unlinkSync(fullPath);
            }
        }
        
        db.serialize(() => {
            db.run("DELETE FROM storage_items WHERE id = ? AND user_id = ?", [id, req.user.id]);
            if (type === 'folder') {
                // Delete all children recursively
                const prefix = path.join(normalizedDir, name).replace(/\\/g, '/') + '/';
                db.run("DELETE FROM storage_items WHERE path LIKE ? AND user_id = ?", [prefix + '%', req.user.id]);
            }
            res.json({ success: true });
        });
    } catch (e) {
        console.error("Delete error:", e);
        res.status(500).json({ error: '删除失败: ' + e.message });
    }
});

// Serve files from Download directory with authentication
app.get('/api/storage/file', (req, res) => {
    const filePath = req.query.path;
    if (!filePath) return res.status(400).send('Missing path');
    
    const userDownloadDir = path.join(downloadDir, String(req.user.id));
    const fullPath = path.join(userDownloadDir, filePath);
    if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
        res.sendFile(fullPath);
    } else {
        res.status(404).send('File not found');
    }
});

app.post('/api/storage/reorder', (req, res) => {
    const { ids } = req.body; // Array of IDs in the new order
    if (!Array.isArray(ids)) return res.status(400).json({ error: 'Invalid data' });
    
    db.serialize(() => {
        db.run("BEGIN TRANSACTION");
        const stmt = db.prepare("UPDATE storage_items SET sort_order = ? WHERE id = ? AND user_id = ?");
        ids.forEach((id, index) => {
            stmt.run(index, id, req.user.id);
        });
        stmt.finalize();
        db.run("COMMIT", (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        });
    });
});

app.post('/api/storage/move', (req, res) => {
    const { id, targetParentId, targetPath } = req.body;
    console.log(`[Move Request] id: ${id}, targetParentId: ${targetParentId}, targetPath: ${targetPath}`);
    
    const targetParentPath = (targetPath === 'root' || !targetPath) ? '' : targetPath;
    
    db.get("SELECT * FROM storage_items WHERE id = ? AND user_id = ?", [id, req.user.id], (err, item) => {
        if (err || !item) {
            console.error(`[Move Error] Item not found: ${id}`);
            return res.status(404).json({ error: '项目不存在' });
        }
        
        // 统一使用正斜杠处理路径
        const normalizedItemPath = item.path.replace(/\\/g, '/');
        const userDownloadDir = path.join(downloadDir, String(req.user.id));
        const oldFullPath = path.resolve(userDownloadDir, normalizedItemPath);
        
        const newRelativePath = path.posix.join(targetParentPath, item.name);
        const newFullPath = path.resolve(userDownloadDir, newRelativePath);
        
        console.log(`[Move Path Trace] 
            Old Relative: ${normalizedItemPath}
            New Relative: ${newRelativePath}
            Old Absolute: ${oldFullPath}
            New Absolute: ${newFullPath}`);

        if (normalizedItemPath === newRelativePath) {
            return res.json({ success: true, message: '已经在该位置' });
        }

        try {
            // 确保目标目录存在
            const targetDir = path.dirname(newFullPath);
            if (!fs.existsSync(targetDir)) {
                fs.mkdirSync(targetDir, { recursive: true });
                console.log(`[Move] Created target directory: ${targetDir}`);
            }
            
            // 物理移动
            if (fs.existsSync(oldFullPath)) {
                fs.renameSync(oldFullPath, newFullPath);
                console.log(`[Move] File moved on disk successfully.`);
            } else {
                console.warn(`[Move Warning] Source not found on disk: ${oldFullPath}. Proceeding with DB update.`);
            }
            
            db.serialize(() => {
                db.run("UPDATE storage_items SET parentId = ?, path = ? WHERE id = ? AND user_id = ?", [targetParentId || 'root', newRelativePath, id, req.user.id], (dbErr) => {
                    if (dbErr) {
                        console.error("[Move DB Error]", dbErr);
                        return res.status(500).json({ error: '数据库更新失败' });
                    }
                    
                    if (item.type === 'folder') {
                        // 递归更新子项路径
                        const oldPrefix = normalizedItemPath + '/';
                        const newPrefix = newRelativePath + '/';
                        
                        db.all("SELECT id, path FROM storage_items WHERE path LIKE ? AND user_id = ?", [normalizedItemPath + '/%', req.user.id], (err, rows) => {
                            if (err) {
                                console.error("[Move Children Error]", err);
                                return;
                            }
                            if (rows) {
                                rows.forEach(row => {
                                    const updatedPath = row.path.replace(normalizedItemPath + '/', newPrefix);
                                    db.run("UPDATE storage_items SET path = ? WHERE id = ? AND user_id = ?", [updatedPath, row.id, req.user.id]);
                                });
                                console.log(`[Move] Updated ${rows.length} children paths.`);
                            }
                        });
                    }
                    res.json({ success: true });
                });
            });
        } catch (e) {
            console.error("[Move Fatal Error]", e);
            res.status(500).json({ error: '文件移动失败: ' + e.message });
        }
    });
});




// Start the server
app.listen(PORT, '0.0.0.0', () => {
    // 获取本机局域网 IP
    const os = require('os');
    const interfaces = os.networkInterfaces();
    let localIps = [];
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                localIps.push(iface.address);
            }
        }
    }

    console.log('===================================================');
    console.log(`🚀 Local Server is running with SQLite!`);
    console.log(`👉 Prompts app: http://localhost:${PORT}/`);
    console.log(`👉 Blog app:    http://localhost:${PORT}/blog.html`);
    console.log(`👉 MD editor:   http://localhost:${PORT}/ViewMD.html`);
    console.log('---------------------------------------------------');
    console.log(`🌐 局域网访问 (同一 WiFi 下其他电脑/手机请访问):`);
    if (localIps.length > 0) {
        localIps.forEach(ip => {
            console.log(`👉 http://${ip}:${PORT}/`);
        });
    } else {
         console.log(`未找到局域网IP，请使用 localhost`);
    }
    console.log('===================================================');
});
