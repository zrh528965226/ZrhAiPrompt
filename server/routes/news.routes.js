const crypto = require('crypto');
const express = require('express');

function computeNewsRevision(items) {
    const normalized = (Array.isArray(items) ? items : [])
        .map((item) => {
            const safeItem = item && typeof item === 'object' ? item : {};
            return { ...safeItem, id: safeItem.id ? String(safeItem.id) : '' };
        })
        .sort((a, b) => a.id.localeCompare(b.id));

    return crypto.createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}

function createNewsRouter({ db }) {
    const router = express.Router();

    function loadNewsItems(callback) {
        db.all('SELECT data FROM news', [], (err, rows) => {
            if (err) return callback(err);

            try {
                const data = rows.map((row) => JSON.parse(row.data));
                data.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
                callback(null, data);
            } catch (parseErr) {
                callback(parseErr);
            }
        });
    }

    router.get('/news', (req, res) => {
        loadNewsItems((err, data) => {
            if (err) return res.status(500).json({ error: err.message });
            res.set('X-News-Revision', computeNewsRevision(data));
            res.json(data);
        });
    });

    router.post('/news', (req, res) => {
        const items = req.body;
        if (!Array.isArray(items)) return res.status(400).json({ error: 'Expected an array' });
        if (items.length === 0) return res.status(400).json({ error: 'Empty array not allowed to prevent accidental deletion' });

        loadNewsItems((readErr, currentItems) => {
            if (readErr) return res.status(500).json({ error: readErr.message });

            const currentRevision = computeNewsRevision(currentItems);
            const clientRevision = String(req.headers['if-match'] || req.headers['x-news-revision'] || '');

            if (clientRevision && clientRevision !== currentRevision) {
                res.set('X-News-Revision', currentRevision);
                return res.status(409).json({
                    success: false,
                    message: '资讯数据已被其他会话更新，请刷新后重试',
                    revision: currentRevision,
                    items: currentItems
                });
            }

            const normalizedItems = items.map((item) => {
                const safeItem = item && typeof item === 'object' ? item : {};
                return {
                    ...safeItem,
                    id: safeItem.id ? String(safeItem.id) : crypto.randomBytes(8).toString('hex')
                };
            });
            const nextRevision = computeNewsRevision(normalizedItems);

            db.serialize(() => {
                db.run('BEGIN TRANSACTION');
                db.run('DELETE FROM news');
                const stmt = db.prepare('INSERT INTO news (id, data) VALUES (?, ?)');
                let hasError = false;

                normalizedItems.forEach((item) => {
                    stmt.run(item.id, JSON.stringify(item), (err) => {
                        if (err) hasError = true;
                    });
                });

                stmt.finalize();

                if (hasError) {
                    db.run('ROLLBACK');
                    return res.status(500).json({ success: false, message: 'Database error during insertion, rolled back' });
                }

                db.run('COMMIT', (err) => {
                    if (err) {
                        console.error('保存资讯失败:', err);
                        return res.status(500).json({ success: false, message: err.message });
                    }
                    res.set('X-News-Revision', nextRevision);
                    res.json({ success: true, message: 'News saved to SQLite successfully.', revision: nextRevision });
                });
            });
        });
    });

    router.get('/recycle-bin/news', (req, res) => {
        db.all('SELECT data FROM deleted_news', [], (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });

            try {
                const data = rows.map((row) => JSON.parse(row.data));
                data.sort((a, b) => (b.deletedAt || b.updatedAt) - (a.deletedAt || a.updatedAt));
                res.json(data);
            } catch (parseErr) {
                res.status(500).json({ error: parseErr.message });
            }
        });
    });

    router.post('/recycle-bin/news', (req, res) => {
        const item = req.body;
        if (!item || !item.id) return res.status(400).json({ error: 'Invalid item' });

        item.deletedAt = Date.now();
        const id = String(item.id);

        db.run('INSERT OR REPLACE INTO deleted_news (id, data) VALUES (?, ?)', [id, JSON.stringify(item)], function(err) {
            if (err) {
                console.error('添加到资讯回收站失败:', err);
                return res.status(500).json({ success: false, message: err.message });
            }
            res.json({ success: true, message: 'Moved to recycle bin successfully.' });
        });
    });

    router.post('/recycle-bin/news/:id/restore', (req, res) => {
        const id = req.params.id;
        db.get('SELECT data FROM deleted_news WHERE id = ?', [id], (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!row) return res.status(404).json({ error: 'Item not found in recycle bin' });

            db.serialize(() => {
                db.run('BEGIN TRANSACTION');
                db.run('INSERT OR REPLACE INTO news (id, data) VALUES (?, ?)', [id, row.data]);
                db.run('DELETE FROM deleted_news WHERE id = ?', [id]);
                db.run('COMMIT', (commitErr) => {
                    if (commitErr) {
                        console.error('恢复资讯失败:', commitErr);
                        return res.status(500).json({ success: false, message: commitErr.message });
                    }
                    res.json({ success: true, message: 'Restored successfully.' });
                });
            });
        });
    });

    router.delete('/recycle-bin/news/:id', (req, res) => {
        const id = req.params.id;

        if (id === 'clear') {
            db.run('DELETE FROM deleted_news', [], function(err) {
                if (err) {
                    console.error('清空回收站失败:', err);
                    return res.status(500).json({ success: false, message: err.message });
                }
                res.json({ success: true, message: 'Recycle bin cleared.' });
            });
            return;
        }

        db.run('DELETE FROM deleted_news WHERE id = ?', [id], function(err) {
            if (err) {
                console.error('彻底删除资讯失败:', err);
                return res.status(500).json({ success: false, message: err.message });
            }
            res.json({ success: true, message: 'Permanently deleted.' });
        });
    });

    return router;
}

module.exports = createNewsRouter;
