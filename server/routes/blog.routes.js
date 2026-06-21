const crypto = require('crypto');
const express = require('express');
const path = require('path');
const fs = require('fs');

function computeBlogRevision(items) {
    const normalized = (Array.isArray(items) ? items : [])
        .map(item => {
            const safeItem = item && typeof item === 'object' ? item : {};
            return { ...safeItem, id: safeItem.id ? String(safeItem.id) : '' };
        })
        .sort((a, b) => a.id.localeCompare(b.id));
    return crypto.createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}

function createBlogRouter({ db }) {
    const router = express.Router();

    function loadBlogItems(callback) {
        db.all('SELECT data FROM blogs', [], (err, rows) => {
            if (err) return callback(err);
            try {
                const data = rows.map(r => JSON.parse(r.data));
                data.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
                callback(null, data);
            } catch (parseErr) {
                callback(parseErr);
            }
        });
    }

    router.get('/blogs', (req, res) => {
        loadBlogItems((err, data) => {
            if (err) return res.status(500).json({ error: err.message });
            res.set('X-Blog-Revision', computeBlogRevision(data));
            res.json(data);
        });
    });

    router.post('/blogs/item', (req, res) => {
        const item = req.body;
        if (!item || typeof item !== 'object') {
            return res.status(400).json({ success: false, message: 'Invalid item' });
        }
        const id = item.id ? String(item.id) : `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const normalizedItem = { ...item, id };

        db.run('INSERT OR REPLACE INTO blogs (id, data) VALUES (?, ?)', [id, JSON.stringify(normalizedItem)], function(err) {
            if (err) {
                console.error('保存单个博客失败:', err);
                return res.status(500).json({ success: false, message: err.message });
            }
            db.run('DELETE FROM deleted_blogs WHERE id = ?', [id], function(deleteErr) {
                if (deleteErr) {
                    console.error('清理博客回收站残留失败:', deleteErr);
                    return res.status(500).json({ success: false, message: deleteErr.message });
                }
                loadBlogItems((loadErr, items) => {
                    if (loadErr) return res.status(500).json({ success: false, message: loadErr.message });
                    const revision = computeBlogRevision(items);
                    res.set('X-Blog-Revision', revision);
                    res.json({ success: true, message: 'Blog saved successfully.', item: normalizedItem, revision });
                });
            });
        });
    });

    router.post('/blogs', (req, res) => {
        const items = req.body;
        if (!Array.isArray(items)) return res.status(400).json({ error: 'Expected an array' });
        if (items.length === 0) return res.status(400).json({ error: 'Empty array not allowed to prevent accidental deletion' });

        loadBlogItems((readErr, currentItems) => {
            if (readErr) return res.status(500).json({ error: readErr.message });

            const currentRevision = computeBlogRevision(currentItems);
            const clientRevision = String(req.headers['if-match'] || req.headers['x-blog-revision'] || '');
            if (clientRevision && clientRevision !== currentRevision) {
                res.set('X-Blog-Revision', currentRevision);
                return res.status(409).json({
                    success: false,
                    message: '博客数据已被其他会话更新，请刷新后重试',
                    revision: currentRevision,
                    items: currentItems
                });
            }

            const normalizedItems = items.map(item => {
                const safeItem = item && typeof item === 'object' ? item : {};
                return {
                    ...safeItem,
                    id: safeItem.id ? String(safeItem.id) : `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
                };
            });
            const nextRevision = computeBlogRevision(normalizedItems);

            db.serialize(() => {
                db.run('BEGIN TRANSACTION');
                db.run('DELETE FROM blogs');
                const stmt = db.prepare('INSERT INTO blogs (id, data) VALUES (?, ?)');
                let hasError = false;
                normalizedItems.forEach(item => {
                    stmt.run(item.id, JSON.stringify(item), (err) => {
                        if (err) hasError = true;
                    });
                });
                stmt.finalize();
                if (hasError) {
                    db.run('ROLLBACK');
                    return res.status(500).json({ success: false, message: 'Database error during insertion, rolled back' });
                } else {
                    db.run('COMMIT', (err) => {
                        if (err) {
                            console.error('保存博客笔记失败:', err);
                            return res.status(500).json({ success: false, message: err.message });
                        }
                        res.set('X-Blog-Revision', nextRevision);
                        res.json({ success: true, message: 'Blogs saved to SQLite successfully.', revision: nextRevision });
                    });
                }
            });
        });
    });

    router.get('/recycle-bin/blogs', (req, res) => {
        db.all('SELECT data FROM deleted_blogs', [], (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            try {
                const data = rows.map(r => JSON.parse(r.data));
                data.sort((a, b) => (b.deletedAt || b.updatedAt) - (a.deletedAt || a.updatedAt));
                res.json(data);
            } catch (parseErr) {
                res.status(500).json({ error: parseErr.message });
            }
        });
    });

    router.post('/recycle-bin/blogs', (req, res) => {
        const item = req.body;
        if (!item || !item.id) return res.status(400).json({ error: 'Invalid item' });

        item.deletedAt = Date.now();
        const id = String(item.id);

        db.run('INSERT OR REPLACE INTO deleted_blogs (id, data) VALUES (?, ?)', [id, JSON.stringify(item)], function(err) {
            if (err) {
                console.error('添加到回收站失败:', err);
                return res.status(500).json({ success: false, message: err.message });
            }
            res.json({ success: true, message: 'Moved to recycle bin successfully.' });
        });
    });

    router.post('/recycle-bin/blogs/:id/restore', (req, res) => {
        const id = req.params.id;
        db.get('SELECT data FROM deleted_blogs WHERE id = ?', [id], (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!row) return res.status(404).json({ error: 'Item not found in recycle bin' });

            db.serialize(() => {
                db.run('BEGIN TRANSACTION');
                db.run('INSERT OR REPLACE INTO blogs (id, data) VALUES (?, ?)', [id, row.data]);
                db.run('DELETE FROM deleted_blogs WHERE id = ?', [id]);
                db.run('COMMIT', (commitErr) => {
                    if (commitErr) {
                        console.error('恢复笔记失败:', commitErr);
                        return res.status(500).json({ success: false, message: commitErr.message });
                    }
                    res.json({ success: true, message: 'Restored successfully.' });
                });
            });
        });
    });

    router.delete('/recycle-bin/blogs/:id', (req, res) => {
        const id = req.params.id;

        if (id === 'clear') {
            db.run('DELETE FROM deleted_blogs', [], function(err) {
                if (err) {
                    console.error('清空博客回收站失败:', err);
                    return res.status(500).json({ success: false, message: err.message });
                }
                res.json({ success: true, message: 'Blog recycle bin cleared.' });
            });
            return;
        }

        db.get('SELECT data FROM deleted_blogs WHERE id = ?', [id], (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            if (row) {
                try {
                    const item = JSON.parse(row.data);
                    const imgs = item.imgs || [];
                    const contentImgsMatch = (item.content || '').match(/src=["']([^"']+)["']/g) || [];
                    const contentImgs = contentImgsMatch.map(src => {
                        let path = src.replace(/src=["']|["']/g, '');
                        path = path.split('?')[0];
                        return path;
                    });

                    const allImgs = [...new Set([...imgs, ...contentImgs])];

                    allImgs.forEach(imgPath => {
                        let cleanPath = imgPath.replace(/^(?:\.\/)?/, '');
                        let fullPath = path.join(__dirname, '..', cleanPath);
                        if (fs.existsSync(fullPath) && cleanPath.startsWith('img')) {
                            fs.unlinkSync(fullPath);
                        }
                        let thumbPath = cleanPath.replace(/^img\//, 'img_thumb/');
                        let fullThumbPath = path.join(__dirname, '..', thumbPath);
                        if (fs.existsSync(fullThumbPath) && thumbPath.startsWith('img_thumb')) {
                            fs.unlinkSync(fullThumbPath);
                        }
                    });
                } catch (parseErr) {
                    console.error('解析博客数据失败:', parseErr);
                }
            }

            db.run('DELETE FROM deleted_blogs WHERE id = ?', [id], function(deleteErr) {
                if (deleteErr) {
                    console.error('彻底删除博客失败:', deleteErr);
                    return res.status(500).json({ success: false, message: deleteErr.message });
                }
                res.json({ success: true, message: 'Permanently deleted.' });
            });
        });
    });

    return router;
}

module.exports = createBlogRouter;
