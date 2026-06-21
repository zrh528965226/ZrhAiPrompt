const path = require('path');
const fs = require('fs');

function createPromptsRouter({ db }) {
    const router = require('express').Router();

    function loadDeletedPromptIds(callback) {
        db.all("SELECT id FROM deleted_prompts", [], (err, rows) => {
            if (err) return callback(err);
            const deletedIds = new Set((rows || []).map((row) => String(row.id)));
            callback(null, deletedIds);
        });
    }

    function getLegacyPromptDefaultTime() {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        yesterday.setHours(0, 0, 0, 0);
        return yesterday.getTime();
    }

    function normalizePromptDates(item) {
        const normalized = item && typeof item === 'object' ? item : {};
        if (!normalized.createdAt) normalized.createdAt = getLegacyPromptDefaultTime();
        if (!normalized.updatedAt) normalized.updatedAt = normalized.createdAt;
        return normalized;
    }

    function toPromptListItem(item) {
        const normalized = normalizePromptDates(item);
        return {
            index: normalized.index,
            title: normalized.title || normalized.imgAlt || '',
            imgAlt: normalized.imgAlt || normalized.title || '',
            imgs: Array.isArray(normalized.imgs) ? normalized.imgs : [],
            imgSrc: Array.isArray(normalized.imgs) && normalized.imgs.length ? normalized.imgs[0] : (normalized.imgSrc || ''),
            tags: Array.isArray(normalized.tags) ? normalized.tags : [],
            emojiTags: Array.isArray(normalized.emojiTags) ? normalized.emojiTags : [],
            showP: !!normalized.showP,
            showXHS: !!normalized.showXHS,
            showCheck: !!normalized.showCheck,
            createdAt: normalized.createdAt,
            updatedAt: normalized.updatedAt,
            customTags: Array.isArray(normalized.customTags) ? normalized.customTags : [],
            tagBgColor: normalized.tagBgColor,
            tagBgOpacity: normalized.tagBgOpacity,
            tagBgImage: normalized.tagBgImage
        };
    }

    function toPromptManageItem(item) {
        const normalized = normalizePromptDates(item);
        return {
            ...toPromptListItem(normalized),
            prompt_cn: normalized.prompt_cn || '',
            prompt_en: normalized.prompt_en || '',
            copywriting: normalized.copywriting || '',
            creator: normalized.creator || '',
            editor: normalized.editor || ''
        };
    }

    function normalizeLocalImagePath(imgPath) {
        if (!imgPath || typeof imgPath !== 'string') return '';
        let cleanPath = imgPath.split('?')[0].replace(/^(?:\.\/|\/)?/, '').replace(/\\/g, '/');
        try {
            cleanPath = decodeURIComponent(cleanPath);
        } catch (err) {
            // Keep the original value when it is not URL-encoded.
        }
        return cleanPath;
    }

    function unlinkLocalImageFile(relPath) {
        if (!relPath || !/^(img|img_thumb)\//.test(relPath)) return false;
        const rootDir = path.resolve(__dirname, '..', '..');
        const fullPath = path.resolve(rootDir, relPath);
        if (!fullPath.startsWith(rootDir + path.sep)) return false;
        if (!fs.existsSync(fullPath)) return false;
        fs.unlinkSync(fullPath);
        return true;
    }

    function deletePromptImageFiles(item) {
        const imgs = Array.isArray(item?.imgs) ? item.imgs : (item?.imgSrc ? [item.imgSrc] : []);
        const candidates = new Set();

        imgs.forEach((imgPath) => {
            const cleanPath = normalizeLocalImagePath(imgPath);
            if (/^img\//.test(cleanPath)) {
                candidates.add(cleanPath);
                candidates.add(cleanPath.replace(/^img\//, 'img_thumb/'));
            } else if (/^img_thumb\//.test(cleanPath)) {
                candidates.add(cleanPath);
                candidates.add(cleanPath.replace(/^img_thumb\//, 'img/'));
            }
        });

        let deletedCount = 0;
        candidates.forEach((candidate) => {
            try {
                if (unlinkLocalImageFile(candidate)) deletedCount += 1;
            } catch (err) {
                console.error("删除提示词图片文件失败:", candidate, err);
            }
        });
        return deletedCount;
    }

    // Get prompts with pagination and search
    router.get('/prompts', (req, res) => {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 100;
        const search = req.query.search ? req.query.search.toLowerCase() : '';
        const tag = req.query.tag || 'all';
        const dateRange = req.query.range || '';
        const fieldsMode = req.query.fields || 'full';

        loadDeletedPromptIds((deletedErr, deletedIds) => {
            if (deletedErr) return res.status(500).json({ error: deletedErr.message });

            // If no pagination requested, return all (legacy support)
            if (!req.query.page && !req.query.limit) {
                db.all("SELECT data FROM prompts", [], (err, rows) => {
                    if (err) return res.status(500).json({ error: err.message });
                    try {
                        let data = rows
                            .map(r => JSON.parse(r.data))
                            .map(normalizePromptDates)
                            .filter((item) => !deletedIds.has(String(item?.index ?? '')) && !item?.deletedAt);
                        data.sort((a, b) => b.index - a.index);
                        if (fieldsMode === 'list') data = data.map(toPromptListItem);
                        if (fieldsMode === 'manage') data = data.map(toPromptManageItem);
                        return res.json(data);
                    } catch (parseErr) {
                        return res.status(500).json({ error: parseErr.message });
                    }
                });
                return;
            }

            db.all("SELECT data FROM prompts", [], (err, rows) => {
                if (err) return res.status(500).json({ error: err.message });
                try {
                    let data = rows
                        .map(r => JSON.parse(r.data))
                        .map(normalizePromptDates)
                        .filter((item) => !deletedIds.has(String(item?.index ?? '')) && !item?.deletedAt);

                    // Helper function for date filtering
                    const isDateInRange = (ts, range, updatedTs) => {
                        if (!ts && !updatedTs) return false;
                        const now = new Date();
                        if (range === '30日更新') {
                            const createdTs = ts || getLegacyPromptDefaultTime();
                            const diffMs = now.getTime() - new Date(createdTs).getTime();
                            const diffDays = diffMs / (1000 * 60 * 60 * 24);
                            return diffDays >= 0 && diffDays <= 30;
                        }
                        const d = new Date((range === '本周编辑' || range === '今日编辑') ? (updatedTs || ts) : ts);
                        now.setHours(0,0,0,0);
                        d.setHours(0,0,0,0);
                        const diffTime = now - d;
                        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                        
                        if (range === '今日上新') return diffDays === 0;
                        if (range === '今日编辑') return diffDays === 0 && updatedTs && updatedTs !== ts;
                        if (range === '本周更新') {
                            const day = now.getDay() || 7;
                            return diffDays >= 0 && diffDays < day;
                        }
                        if (range === '本周编辑') {
                            const day = now.getDay() || 7;
                            return diffDays >= 0 && diffDays < day && updatedTs && updatedTs !== ts;
                        }
                        if (range === '本月更新') return now.getMonth() === d.getMonth() && now.getFullYear() === d.getFullYear();
                        return false;
                    };

                    // Filter logic
                    data = data.filter(i => {
                        const matchQ = !search || 
                            (i.title && i.title.toLowerCase().includes(search)) || 
                            (i.imgAlt && i.imgAlt.toLowerCase().includes(search)) || 
                            (i.tags && i.tags.some(t => t.toLowerCase().includes(search)));
                        
                        let matchT = false;
                        if (tag === 'all') {
                            matchT = true;
                        } else if (tag.startsWith('__custom__')) {
                            const targetCustomTag = tag.replace('__custom__', '');
                            matchT = i.customTags && i.customTags.includes(targetCustomTag);
                        } else if (['30日更新', '今日上新', '今日编辑', '本周更新', '本周编辑', '本月更新'].includes(tag)) {
                            matchT = isDateInRange(i.createdAt || i.updatedAt, tag, i.updatedAt);
                        } else {
                            matchT = i.tags && i.tags.includes(tag);
                        }
                        
                        return matchQ && matchT;
                    });

                    // Sort
                    data.sort((a, b) => b.index - a.index);
                    
                    const total = data.length;
                    const totalPages = Math.max(1, Math.ceil(total / limit));
                    
                    // Pagination
                    const start = (page - 1) * limit;
                    const paginatedData = data.slice(start, start + limit);
                    
                    const responseData = fieldsMode === 'list'
                        ? paginatedData.map(toPromptListItem)
                        : (fieldsMode === 'manage' ? paginatedData.map(toPromptManageItem) : paginatedData);

                    res.json({
                        data: responseData,
                        total: total,
                        page: page,
                        totalPages: totalPages,
                        limit: limit
                    });
                } catch (parseErr) {
                    res.status(500).json({ error: parseErr.message });
                }
            });
        });
    });

    router.get('/prompt/:id', (req, res) => {
        const id = String(req.params.id || '');
        if (!id) return res.status(400).json({ error: 'Invalid prompt id' });

        loadDeletedPromptIds((deletedErr, deletedIds) => {
            if (deletedErr) return res.status(500).json({ error: deletedErr.message });

            db.get("SELECT data FROM prompts WHERE id = ?", [id], (err, row) => {
                if (err) return res.status(500).json({ error: err.message });
                if (!row) return res.status(404).json({ error: 'Prompt not found' });

                try {
                    const item = normalizePromptDates(JSON.parse(row.data));
                    if (deletedIds.has(String(item?.index ?? '')) || item?.deletedAt) {
                        return res.status(404).json({ error: 'Prompt not found' });
                    }
                    return res.json(item);
                } catch (parseErr) {
                    return res.status(500).json({ error: parseErr.message });
                }
            });
        });
    });

    // Save single prompt
    router.post('/prompt', (req, res) => {
        if (req.user.role !== 'admin' && !req.user.permissions.includes('edit_index') && !req.user.permissions.includes('add_card') && !req.user.permissions.includes('edit_card')) {
            return res.status(403).json({ error: "没有保存提示词的权限" });
        }
        const item = req.body;
        if (!item || !item.index) return res.status(400).json({ error: "Invalid item" });
        const id = String(item.index);

        db.serialize(() => {
            db.run("BEGIN TRANSACTION");
            db.run("INSERT OR REPLACE INTO prompts (id, data) VALUES (?, ?)", [id, JSON.stringify(item)], function(insertErr) {
                if (insertErr) {
                    console.error("保存单个提示词失败:", insertErr);
                    return db.run("ROLLBACK", () => res.status(500).json({ success: false, message: insertErr.message }));
                }

                db.run("DELETE FROM deleted_prompts WHERE id = ?", [id], function(deleteErr) {
                    if (deleteErr) {
                        console.error("清理提示词回收站残留失败:", deleteErr);
                        return db.run("ROLLBACK", () => res.status(500).json({ success: false, message: deleteErr.message }));
                    }

                    db.run("COMMIT", (commitErr) => {
                        if (commitErr) {
                            console.error("提交单个提示词保存事务失败:", commitErr);
                            return db.run("ROLLBACK", () => res.status(500).json({ success: false, message: commitErr.message }));
                        }
                        res.json({ success: true, message: 'Prompt saved successfully.' });
                    });
                });
            });
        });
    });

    // Delete custom tag from all prompts
    router.post('/prompts/delete-custom-tag', (req, res) => {
        if (req.user.role !== 'admin' && !req.user.permissions.includes('edit_index') && !req.user.permissions.includes('edit_card')) {
            return res.status(403).json({ error: "权限不足" });
        }
        const { tag } = req.body;
        if (!tag) return res.status(400).json({ error: "Missing tag" });

        db.all("SELECT id, data FROM prompts", [], (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            
            db.serialize(() => {
                db.run("BEGIN TRANSACTION");
                const stmt = db.prepare("UPDATE prompts SET data = ? WHERE id = ?");
                rows.forEach(row => {
                    try {
                        let item = JSON.parse(row.data);
                        if (item.customTags && item.customTags.includes(tag)) {
                            item.customTags = item.customTags.filter(t => t !== tag);
                            stmt.run(JSON.stringify(item), row.id);
                        }
                    } catch(e) {}
                });
                stmt.finalize();
                db.run("COMMIT", (err2) => {
                    if (err2) return res.status(500).json({ error: err2.message });
                    res.json({ success: true });
                });
            });
        });
    });

    // Rename custom tag in all prompts
    router.post('/prompts/rename-custom-tag', (req, res) => {
        if (req.user.role !== 'admin' && !req.user.permissions.includes('edit_index') && !req.user.permissions.includes('edit_card')) {
            return res.status(403).json({ error: "权限不足" });
        }
        const { oldTag, newTag } = req.body;
        if (!oldTag || !newTag) return res.status(400).json({ error: "Missing tags" });

        db.all("SELECT id, data FROM prompts", [], (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            
            db.serialize(() => {
                db.run("BEGIN TRANSACTION");
                const stmt = db.prepare("UPDATE prompts SET data = ? WHERE id = ?");
                rows.forEach(row => {
                    try {
                        let item = JSON.parse(row.data);
                        if (item.customTags && item.customTags.includes(oldTag)) {
                            item.customTags = item.customTags.map(t => t === oldTag ? newTag : t);
                            stmt.run(JSON.stringify(item), row.id);
                        }
                    } catch(e) {}
                });
                stmt.finalize();
                db.run("COMMIT", (err2) => {
                    if (err2) return res.status(500).json({ error: err2.message });
                    res.json({ success: true });
                });
            });
        });
    });

    // Save prompts (Transactional bulk update)
    router.post('/prompts', (req, res) => {
        // 权限校验
        if (req.user.role !== 'admin' && !req.user.permissions.includes('edit_index') && !req.user.permissions.includes('add_card')) {
            return res.status(403).json({ error: "没有保存提示词的权限" });
        }

        const items = req.body;
        if (!Array.isArray(items)) return res.status(400).json({ error: "Expected an array" });
        if (items.length === 0) return res.status(400).json({ error: "Empty array not allowed to prevent accidental deletion" });
        const idsToKeep = items
            .map(item => item && item.index ? String(item.index) : '')
            .filter(Boolean);
        
        db.serialize(() => {
            db.run("BEGIN TRANSACTION");
            db.run("DELETE FROM prompts");
            const stmt = db.prepare("INSERT INTO prompts (id, data) VALUES (?, ?)");
            let hasError = false;
            items.forEach(item => {
                const id = item.index ? String(item.index) : Date.now().toString() + Math.random();
                stmt.run(id, JSON.stringify(item), (err) => {
                    if (err) hasError = true;
                });
            });
            stmt.finalize();
            
            if (hasError) {
                db.run("ROLLBACK");
                return res.status(500).json({ success: false, message: 'Database error during insertion, rolled back' });
            } else {
                const placeholders = idsToKeep.map(() => '?').join(', ');
                const deleteSql = idsToKeep.length
                    ? `DELETE FROM deleted_prompts WHERE id IN (${placeholders})`
                    : "DELETE FROM deleted_prompts WHERE 1=0";
                db.run(deleteSql, idsToKeep, (deleteErr) => {
                    if (deleteErr) {
                        console.error("批量保存后清理提示词回收站残留失败:", deleteErr);
                        return db.run("ROLLBACK", () => res.status(500).json({ success: false, message: deleteErr.message }));
                    }

                    db.run("COMMIT", (err) => {
                        if (err) {
                            console.error("保存提示词失败:", err);
                            return res.status(500).json({ success: false, message: err.message });
                        }
                        res.json({ success: true, message: 'Prompts saved to SQLite successfully.' });
                    });
                });
            }
        });
    });

    // ----------------------------------------------------
    // API Endpoints for Recycle Bin (deleted prompts)
    // ----------------------------------------------------

    router.get('/recycle-bin/prompts', (req, res) => {
        db.all("SELECT data FROM deleted_prompts", [], (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            try {
                const data = rows.map(r => JSON.parse(r.data));
                data.sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0));
                res.json(data);
            } catch (parseErr) {
                res.status(500).json({ error: parseErr.message });
            }
        });
    });

    router.post('/recycle-bin/prompts', (req, res) => {
        const item = req.body;
        if (!item || !item.index) return res.status(400).json({ error: "Invalid item" });
        
        const recycledItem = { ...item, deletedAt: Date.now() };
        const id = String(item.index);

        db.serialize(() => {
            db.run("BEGIN TRANSACTION");
            db.run("INSERT OR REPLACE INTO deleted_prompts (id, data) VALUES (?, ?)", [id, JSON.stringify(recycledItem)], function(insertErr) {
                if (insertErr) {
                    console.error("添加到回收站失败:", insertErr);
                    return db.run("ROLLBACK", () => res.status(500).json({ success: false, message: insertErr.message }));
                }

                db.run("DELETE FROM prompts WHERE id = ?", [id], function(deleteErr) {
                    if (deleteErr) {
                        console.error("从主列表移除提示词失败:", deleteErr);
                        return db.run("ROLLBACK", () => res.status(500).json({ success: false, message: deleteErr.message }));
                    }

                    db.run("COMMIT", (commitErr) => {
                        if (commitErr) {
                            console.error("提交提示词回收站事务失败:", commitErr);
                            return db.run("ROLLBACK", () => res.status(500).json({ success: false, message: commitErr.message }));
                        }
                        res.json({ success: true, message: 'Moved to recycle bin successfully.' });
                    });
                });
            });
        });
    });

    router.post('/recycle-bin/prompts/:id/restore', (req, res) => {
        const id = req.params.id;
        db.get("SELECT data FROM deleted_prompts WHERE id = ?", [id], (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!row) return res.status(404).json({ error: "Item not found in recycle bin" });
            let restoredItem;
            try {
                restoredItem = JSON.parse(row.data);
                if (restoredItem && typeof restoredItem === 'object') {
                    delete restoredItem.deletedAt;
                }
            } catch (parseErr) {
                return res.status(500).json({ error: parseErr.message });
            }
            
            db.serialize(() => {
                db.run("BEGIN TRANSACTION");
                db.run("INSERT OR REPLACE INTO prompts (id, data) VALUES (?, ?)", [id, JSON.stringify(restoredItem)]);
                db.run("DELETE FROM deleted_prompts WHERE id = ?", [id]);
                db.run("COMMIT", (err2) => {
                    if (err2) {
                        console.error("恢复提示词失败:", err2);
                        return res.status(500).json({ success: false, message: err2.message });
                    }
                    res.json({ success: true, message: 'Restored successfully.' });
                });
            });
        });
    });

    router.delete('/recycle-bin/prompts/clear', (req, res) => {
        db.all("SELECT id, data FROM deleted_prompts", [], (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });

            let imageDeleteCount = 0;
            (rows || []).forEach((row) => {
                try {
                    imageDeleteCount += deletePromptImageFiles(JSON.parse(row.data));
                } catch (parseErr) {
                    console.error("解析回收站提示词失败:", row.id, parseErr);
                }
            });

            db.run("DELETE FROM deleted_prompts", [], function(deleteErr) {
                if (deleteErr) {
                    console.error("清空提示词回收站失败:", deleteErr);
                    return res.status(500).json({ success: false, message: deleteErr.message });
                }
                res.json({
                    success: true,
                    message: 'Prompt recycle bin cleared.',
                    items: rows || [],
                    deletedImages: imageDeleteCount
                });
            });
        });
    });

    router.delete('/recycle-bin/prompts/:id', (req, res) => {
        const id = req.params.id;
        
        db.get("SELECT data FROM deleted_prompts WHERE id = ?", [id], (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            if (row) {
                try {
                    const item = JSON.parse(row.data);
                    deletePromptImageFiles(item);
                } catch(e) {
                    console.error("解析提示词图片路径失败:", e);
                }
            }
            
            db.run("DELETE FROM deleted_prompts WHERE id = ?", [id], function(deleteErr) {
                if (deleteErr) {
                    console.error("彻底删除提示词失败:", deleteErr);
                    return res.status(500).json({ success: false, message: deleteErr.message });
                }
                res.json({ success: true, message: 'Deleted permanently.' });
            });
        });
    });

    return router;
}

module.exports = createPromptsRouter;
