const express = require('express');

function normalizeGalleryScope(value, fallback = 'private') {
    const safeValue = String(value || '').trim().toLowerCase();
    if (safeValue === 'public') return 'public';
    if (safeValue === 'private') return 'private';
    return fallback;
}

function createAiGalleryRouter({ db }) {
    const router = express.Router();

    // --- AiDrawing & Aiimg Endpoints ---
    router.get('/ai-drawings', (req, res) => {
        const type = req.query.type || 'AiDrawing';
        const view = String(req.query.view || 'my').trim().toLowerCase();
        const params = view === 'public'
            ? [req.user.id, type]
            : [req.user.id, type];
        const sql = view === 'public'
            ? "SELECT id, url, prompt, time, COALESCE(pushed_home, 0) AS pushedHome, COALESCE(scope, 'private') AS scope, CASE WHEN user_id = ? THEN 1 ELSE 0 END AS isOwner FROM ai_drawings WHERE COALESCE(scope, 'private') = 'public' AND type = ? ORDER BY time DESC"
            : "SELECT id, url, prompt, time, COALESCE(pushed_home, 0) AS pushedHome, COALESCE(scope, 'private') AS scope, 1 AS isOwner FROM ai_drawings WHERE user_id = ? AND type = ? ORDER BY time DESC";
        db.all(sql, params, (err, rows) => {
            if (err) return res.status(500).json({ success: false, message: err.message });
            res.json({ success: true, items: rows });
        });
    });

    router.post('/ai-drawings', (req, res) => {
        const type = req.body.type || 'AiDrawing';
        const items = Array.isArray(req.body.items) ? req.body.items : [req.body];
        let inserted = [];
        let count = 0;
        
        if (items.length === 0) return res.json({ success: true, items: [] });
        
        items.forEach(item => {
            const time = item.time || Date.now();
            const scope = normalizeGalleryScope(item.scope, 'private');
            db.run("INSERT INTO ai_drawings (user_id, url, prompt, time, type, pushed_home, scope) VALUES (?, ?, ?, ?, ?, ?, ?)", [req.user.id, item.url, item.prompt || '', time, type, item.pushedHome ? 1 : 0, scope], function(err) {
                if (!err) inserted.push({ id: this.lastID, url: item.url, prompt: item.prompt || '', time, pushedHome: item.pushedHome ? 1 : 0, scope, isOwner: 1 });
                count++;
                if (count === items.length) {
                    res.json({ success: true, items: inserted });
                }
            });
        });
    });

    router.patch('/ai-drawings/:id/push-home', (req, res) => {
        db.run("UPDATE ai_drawings SET pushed_home = 1 WHERE id = ? AND user_id = ?", [req.params.id, req.user.id], function(err) {
            if (err) return res.status(500).json({ success: false, message: err.message });
            if (!this.changes) return res.status(404).json({ success: false, message: '记录不存在' });
            res.json({ success: true, pushedHome: 1 });
        });
    });

    router.patch('/ai-drawings/:id/scope', (req, res) => {
        const scope = normalizeGalleryScope(req.body.scope, 'private');
        db.run("UPDATE ai_drawings SET scope = ? WHERE id = ? AND user_id = ?", [scope, req.params.id, req.user.id], function(err) {
            if (err) return res.status(500).json({ success: false, message: err.message });
            if (!this.changes) return res.status(404).json({ success: false, message: '记录不存在' });
            res.json({ success: true, scope });
        });
    });

    router.delete('/ai-drawings/:id', (req, res) => {
        db.run("DELETE FROM ai_drawings WHERE id = ? AND user_id = ?", [req.params.id, req.user.id], (err) => {
            if (err) return res.status(500).json({ success: false, message: err.message });
            res.json({ success: true });
        });
    });

    // --- ImgCopy Items Endpoints ---
    router.get('/imgcopy/items', (req, res) => {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 50;
        const offset = (page - 1) * limit;
        const view = String(req.query.view || 'my').trim().toLowerCase();
        const countSql = view === 'public'
            ? "SELECT COUNT(*) as count FROM imgcopy_items WHERE COALESCE(scope, 'private') = 'public'"
            : "SELECT COUNT(*) as count FROM imgcopy_items WHERE user_id = ?";
        const countParams = view === 'public' ? [] : [req.user.id];

        db.get(countSql, countParams, (err, row) => {
            if (err) return res.status(500).json({ success: false, message: err.message });
            const total = row.count;
            const totalPages = Math.ceil(total / limit);

            const listSql = view === 'public'
                ? "SELECT id, url, created_at as date, card_username, card_link, card_text, card_text_2, card_text_3, group_urls, ai_model, ai_size, COALESCE(scope, 'private') AS scope, CASE WHEN user_id = ? THEN 1 ELSE 0 END AS isOwner FROM imgcopy_items WHERE COALESCE(scope, 'private') = 'public' ORDER BY created_at DESC LIMIT ? OFFSET ?"
                : "SELECT id, url, created_at as date, card_username, card_link, card_text, card_text_2, card_text_3, group_urls, ai_model, ai_size, COALESCE(scope, 'private') AS scope, 1 AS isOwner FROM imgcopy_items WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?";
            const listParams = view === 'public' ? [req.user.id, limit, offset] : [req.user.id, limit, offset];

            db.all(listSql, listParams, (err, rows) => {
                if (err) return res.status(500).json({ success: false, message: err.message });
                res.json({ success: true, items: rows, total, page, totalPages });
            });
        });
    });

    router.post('/imgcopy/items', (req, res) => {
        const urls = Array.isArray(req.body.urls) ? req.body.urls : [req.body.url];
        const { ai_model = '', ai_size = '', card_username = '', card_link = '', card_text = '', card_text_2 = '', card_text_3 = '' } = req.body;
        const groupUrls = Array.isArray(req.body.group_urls)
            ? req.body.group_urls.filter(Boolean)
            : (Array.isArray(req.body.groupUrls) ? req.body.groupUrls.filter(Boolean) : []);
        const group_urls = groupUrls.length ? JSON.stringify(groupUrls) : '';
        const scope = normalizeGalleryScope(req.body.scope, 'private');
        const created_at = Date.now();
        let inserted = [];
        let count = 0;
        
        if (urls.length === 0) return res.json({ success: true, items: [] });
        
        urls.forEach(url => {
            db.run(
                "INSERT INTO imgcopy_items (user_id, url, created_at, card_username, card_link, card_text, card_text_2, card_text_3, group_urls, ai_model, ai_size, scope) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                [req.user.id, url, created_at, card_username || '', card_link || '', card_text || '', card_text_2 || '', card_text_3 || '', group_urls, ai_model, ai_size, scope],
                function(err) {
                if (!err) inserted.push({ id: this.lastID, url, date: created_at, card_username, card_link, card_text, card_text_2, card_text_3, group_urls, ai_model, ai_size, scope, isOwner: 1 });
                count++;
                if (count === urls.length) {
                    res.json({ success: true, items: inserted });
                }
            });
        });
    });

    router.patch('/imgcopy/items/:id/scope', (req, res) => {
        const scope = normalizeGalleryScope(req.body.scope, 'private');
        db.run("UPDATE imgcopy_items SET scope = ? WHERE id = ? AND user_id = ?", [scope, req.params.id, req.user.id], function(err) {
            if (err) return res.status(500).json({ success: false, message: err.message });
            if (!this.changes) return res.status(404).json({ success: false, message: '记录不存在' });
            res.json({ success: true, scope });
        });
    });

    router.put('/imgcopy/items/:id', (req, res) => {
        const { card_username, card_link, card_text, card_text_2, card_text_3 } = req.body;
        db.run(
            "UPDATE imgcopy_items SET card_username = ?, card_link = ?, card_text = ?, card_text_2 = ?, card_text_3 = ? WHERE id = ? AND user_id = ?",
            [card_username || '', card_link || '', card_text || '', card_text_2 || '', card_text_3 || '', req.params.id, req.user.id],
            function(err) {
                if (err) return res.status(500).json({ success: false, message: err.message });
                res.json({ success: true });
            }
        );
    });

    router.delete('/imgcopy/items/:id', (req, res) => {
        db.run("DELETE FROM imgcopy_items WHERE id = ? AND user_id = ?", [req.params.id, req.user.id], (err) => {
            if (err) return res.status(500).json({ success: false, message: err.message });
            res.json({ success: true });
        });
    });

    // --- ImgCopy History Endpoints (生成记录) ---
    function parseHistoryRow(row) {
        try {
            const record = JSON.parse(row.data);
            if (record && typeof record === 'object') {
                record.id = row.id;
                return record;
            }
        } catch (e) {}
        return null;
    }

    router.get('/imgcopy/history', (req, res) => {
        const page = parseInt(req.query.page) || 1;
        const limit = Math.min(parseInt(req.query.limit) || 300, 1000);
        const offset = (page - 1) * limit;
        db.get("SELECT COUNT(*) as count FROM imgcopy_history WHERE user_id = ?", [req.user.id], (err, row) => {
            if (err) return res.status(500).json({ success: false, message: err.message });
            const total = row.count;
            const totalPages = Math.ceil(total / limit) || 1;
            db.all(
                "SELECT id, data FROM imgcopy_history WHERE user_id = ? ORDER BY time DESC LIMIT ? OFFSET ?",
                [req.user.id, limit, offset],
                (err2, rows) => {
                    if (err2) return res.status(500).json({ success: false, message: err2.message });
                    const records = (rows || []).map(parseHistoryRow).filter(Boolean);
                    res.json({ success: true, records, total, page, totalPages });
                }
            );
        });
    });

    // 单条或批量 upsert（按 id 冲突时仅允许本人覆盖本人记录）
    router.post('/imgcopy/history', (req, res) => {
        const records = Array.isArray(req.body.records)
            ? req.body.records
            : (req.body.record ? [req.body.record] : []);
        const valid = records.filter(r => r && typeof r === 'object' && r.id);
        if (valid.length === 0) return res.json({ success: true, count: 0 });

        const stmt = db.prepare(
            "INSERT INTO imgcopy_history (id, user_id, time, data) VALUES (?, ?, ?, ?) " +
            "ON CONFLICT(id) DO UPDATE SET data = excluded.data, time = excluded.time " +
            "WHERE imgcopy_history.user_id = excluded.user_id"
        );
        let count = 0;
        let failed = false;
        valid.forEach(record => {
            const id = String(record.id);
            const time = Number(record.time) || Date.now();
            stmt.run([id, req.user.id, time, JSON.stringify(record)], (err) => {
                if (err) failed = true;
                count++;
                if (count === valid.length) {
                    stmt.finalize(() => {
                        if (failed) return res.status(500).json({ success: false, message: '部分记录保存失败' });
                        res.json({ success: true, count: valid.length });
                    });
                }
            });
        });
    });

    router.delete('/imgcopy/history/:id', (req, res) => {
        db.run("DELETE FROM imgcopy_history WHERE id = ? AND user_id = ?", [req.params.id, req.user.id], (err) => {
            if (err) return res.status(500).json({ success: false, message: err.message });
            res.json({ success: true });
        });
    });

    router.delete('/imgcopy/history', (req, res) => {
        db.run("DELETE FROM imgcopy_history WHERE user_id = ?", [req.user.id], (err) => {
            if (err) return res.status(500).json({ success: false, message: err.message });
            res.json({ success: true });
        });
    });

    // --- ImgCopy Push Logs Endpoints ---
    router.get('/imgcopy/push-logs', (req, res) => {
        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 100);
        const offset = (page - 1) * limit;
        db.get("SELECT COUNT(*) as count FROM imgcopy_push_logs WHERE user_id = ?", [req.user.id], (err, row) => {
            if (err) return res.status(500).json({ success: false, message: err.message });
            const total = row.count;
            const totalPages = Math.ceil(total / limit) || 1;
            db.all(
                "SELECT id, time, source_item_id AS sourceItemId, source_url AS sourceUrl, copied_url AS copiedUrl, home_card_index AS homeCardIndex, title, prompt, status, reason, mode FROM imgcopy_push_logs WHERE user_id = ? ORDER BY time DESC, id DESC LIMIT ? OFFSET ?",
                [req.user.id, limit, offset],
                (err2, rows) => {
                    if (err2) return res.status(500).json({ success: false, message: err2.message });
                    res.json({ success: true, records: rows || [], total, page, totalPages, limit });
                }
            );
        });
    });

    router.post('/imgcopy/push-logs', (req, res) => {
        const input = Array.isArray(req.body.logs)
            ? req.body.logs
            : (Array.isArray(req.body.records) ? req.body.records : [req.body]);
        const logs = input.filter(log => log && typeof log === 'object');
        if (!logs.length) return res.json({ success: true, count: 0 });

        const stmt = db.prepare(
            "INSERT INTO imgcopy_push_logs (user_id, time, source_item_id, source_url, copied_url, home_card_index, title, prompt, status, reason, mode) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
        );
        let done = 0;
        let failed = false;
        logs.forEach(log => {
            const status = log.status === 'success' ? 'success' : 'failed';
            const params = [
                req.user.id,
                Number(log.time) || Date.now(),
                String(log.sourceItemId || log.source_item_id || ''),
                String(log.sourceUrl || log.source_url || ''),
                String(log.copiedUrl || log.copied_url || ''),
                Number(log.homeCardIndex || log.home_card_index) || null,
                String(log.title || '').slice(0, 240),
                String(log.prompt || '').slice(0, 4000),
                status,
                String(log.reason || '').slice(0, 1000),
                String(log.mode || '').slice(0, 40)
            ];
            stmt.run(params, (err) => {
                if (err) failed = true;
                done++;
                if (done === logs.length) {
                    stmt.finalize(() => {
                        if (failed) return res.status(500).json({ success: false, message: '部分推送日志保存失败' });
                        res.json({ success: true, count: logs.length });
                    });
                }
            });
        });
    });

    return router;
}

module.exports = createAiGalleryRouter;
