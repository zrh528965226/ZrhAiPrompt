module.exports = function(app, mainDb) {
    // 按照用户需求，统一使用主数据库 database.sqlite (即传入的 mainDb)
    mainDb.run("CREATE TABLE IF NOT EXISTS schedules (username TEXT PRIMARY KEY, data TEXT, updated_at INTEGER DEFAULT 0)");
    mainDb.run("CREATE TABLE IF NOT EXISTS schedule_presence (session_id TEXT PRIMARY KEY, username TEXT NOT NULL, mode TEXT NOT NULL, page TEXT DEFAULT '', is_editing INTEGER DEFAULT 1, last_seen INTEGER DEFAULT 0)");
    mainDb.all("PRAGMA table_info(schedules)", (err, columns) => {
        if (!err && Array.isArray(columns)) {
            const columnNames = columns.map((column) => column.name);
            // 兜底回调：列已存在/表初建竞态时吞掉错误，避免未捕获异常导致进程崩溃（schedules 建表时已含这两列）
            if (!columnNames.includes('updated_at')) {
                mainDb.run("ALTER TABLE schedules ADD COLUMN updated_at INTEGER DEFAULT 0", () => {});
            }
            if (!columnNames.includes('updated_by')) {
                mainDb.run("ALTER TABLE schedules ADD COLUMN updated_by TEXT DEFAULT ''", () => {});
            }
        }
    });

    function getAuthenticatedUser(req) {
        return req && req.user && req.user.username ? req.user : null;
    }

    function cleanupPresence(mode, callback) {
        const expireBefore = Date.now() - 45000;
        mainDb.run(
            "DELETE FROM schedule_presence WHERE mode = ? AND last_seen < ?",
            [mode, expireBefore],
            () => callback && callback()
        );
    }

    function getPresenceSummary(mode, callback) {
        cleanupPresence(mode, () => {
            mainDb.all(
                "SELECT username, page, last_seen, is_editing FROM schedule_presence WHERE mode = ? ORDER BY last_seen DESC",
                [mode],
                (err, rows) => {
                    if (err) return callback(err);
                    const editorMap = new Map();
                    (rows || []).forEach((row) => {
                        const username = String(row.username || '').trim();
                        if (!username) return;
                        if (!editorMap.has(username)) {
                            editorMap.set(username, {
                                username,
                                page: row.page || '',
                                lastSeen: Number(row.last_seen || 0),
                                isEditing: !!row.is_editing
                            });
                        }
                    });
                    const editors = Array.from(editorMap.values());
                    callback(null, {
                        editorCount: editors.length,
                        editors
                    });
                }
            );
        });
    }

    function sendSchedulePayload(res, mode, row) {
        const payload = {
            success: true,
            data: row ? row.data : null,
            version: row ? Number(row.updatedAt || 0) : 0,
            updatedAt: row ? Number(row.updatedAt || 0) : 0,
            updatedBy: row ? String(row.updatedBy || '') : ''
        };
        if (mode !== 'shared') {
            return res.json(payload);
        }
        getPresenceSummary('shared', (presenceErr, presence) => {
            if (presenceErr) {
                return res.json(Object.assign(payload, { editorCount: 0, editors: [] }));
            }
            res.json(Object.assign(payload, presence));
        });
    }

    // Get schedule data for current user or shared
    app.get('/api/schedule', (req, res) => {
        const user = getAuthenticatedUser(req);
        if (!user) return res.status(401).json({ success: false, message: '未授权' });

        const mode = req.query.mode;
        const targetUsername = mode === 'shared' ? '__shared__' : user.username;
        
        mainDb.get("SELECT data, COALESCE(updated_at, 0) AS updatedAt, COALESCE(updated_by, '') AS updatedBy FROM schedules WHERE username = ?", [targetUsername], (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            sendSchedulePayload(res, mode, row);
        });
    });

    // Save schedule data for current user or shared
    app.post('/api/schedule', (req, res) => {
        const user = getAuthenticatedUser(req);
        if (!user) return res.status(401).json({ success: false, message: '未授权' });

        const mode = req.query.mode;
        const targetUsername = mode === 'shared' ? '__shared__' : user.username;

        const dataStr = JSON.stringify(req.body || {});
        const clientVersion = Number(req.headers['x-schedule-version'] || 0);
        const nextVersion = Date.now();

        mainDb.get("SELECT COALESCE(updated_at, 0) AS updatedAt FROM schedules WHERE username = ?", [targetUsername], (selectErr, row) => {
            if (selectErr) return res.status(500).json({ success: false, message: selectErr.message });

            const serverVersion = Number(row?.updatedAt || 0);
            if (clientVersion && serverVersion && clientVersion !== serverVersion) {
                return res.status(409).json({
                    success: false,
                    code: 'SCHEDULE_CONFLICT',
                    message: mode === 'shared' ? '共享日程已被其他人更新，请先刷新最新内容' : '云端日程已更新，请先刷新最新内容',
                    serverVersion
                });
            }

            const done = (writeErr) => {
                if (writeErr) return res.status(500).json({ success: false, message: writeErr.message });
                sendSchedulePayload(res, mode, {
                    data: dataStr,
                    updatedAt: nextVersion,
                    updatedBy: user.username
                });
            };

            if (row) {
                mainDb.run(
                    "UPDATE schedules SET data = ?, updated_at = ?, updated_by = ? WHERE username = ?",
                    [dataStr, nextVersion, user.username, targetUsername],
                    done
                );
            } else {
                mainDb.run(
                    "INSERT INTO schedules (username, data, updated_at, updated_by) VALUES (?, ?, ?, ?)",
                    [targetUsername, dataStr, nextVersion, user.username],
                    done
                );
            }
        });
    });

    app.post('/api/schedule/presence', (req, res) => {
        const user = getAuthenticatedUser(req);
        if (!user) return res.status(401).json({ success: false, message: '未授权' });

        const mode = req.query.mode === 'shared' ? 'shared' : 'personal';
        if (mode !== 'shared') {
            return res.json({ success: true, editorCount: 0, editors: [] });
        }

        const sessionId = String(req.body?.sessionId || '').trim().slice(0, 80);
        const page = String(req.body?.page || '').trim().slice(0, 80);
        const active = req.body?.active !== false;
        const isEditing = req.body?.isEditing !== false;
        if (!sessionId) {
            return res.status(400).json({ success: false, message: '缺少会话标识' });
        }

        const finish = () => {
            mainDb.get(
                "SELECT COALESCE(updated_at, 0) AS updatedAt, COALESCE(updated_by, '') AS updatedBy FROM schedules WHERE username = '__shared__'",
                [],
                (metaErr, scheduleRow) => {
                    if (metaErr) return res.status(500).json({ success: false, message: metaErr.message });
                    getPresenceSummary('shared', (presenceErr, presence) => {
                        if (presenceErr) return res.status(500).json({ success: false, message: presenceErr.message });
                        res.json({
                            success: true,
                            updatedAt: Number(scheduleRow?.updatedAt || 0),
                            updatedBy: String(scheduleRow?.updatedBy || ''),
                            editorCount: presence.editorCount,
                            editors: presence.editors
                        });
                    });
                }
            );
        };

        if (!active) {
            return mainDb.run(
                "DELETE FROM schedule_presence WHERE session_id = ?",
                [sessionId],
                () => finish()
            );
        }

        mainDb.run(
            "INSERT OR REPLACE INTO schedule_presence (session_id, username, mode, page, is_editing, last_seen) VALUES (?, ?, ?, ?, ?, ?)",
            [sessionId, user.username, mode, page, isEditing ? 1 : 0, Date.now()],
            (writeErr) => {
                if (writeErr) return res.status(500).json({ success: false, message: writeErr.message });
                finish();
            }
        );
    });
};
