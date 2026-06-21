const express = require('express');

function createUsersRouter({
    db,
    getPermissionsForAccount,
    hashPassword,
    serializePermissionsForStorage
}) {
    const router = express.Router();

    router.get('/users', (req, res) => {
        db.all('SELECT id, username, email, createdAt, role, permissions FROM users ORDER BY createdAt DESC', [], (err, rows) => {
            if (err) {
                console.error('查询用户列表失败:', err);
                return res.status(500).json({ success: false, message: '获取用户列表失败' });
            }
            const data = (rows || []).map((row) => ({
                ...row,
                permissions: getPermissionsForAccount(row)
            }));
            res.json({ success: true, data });
        });
    });

    router.post('/users', (req, res) => {
        const { username, password, role, permissions } = req.body;
        if (!username || !password) {
            return res.status(400).json({ success: false, message: '参数不完整' });
        }

        const hashedPassword = hashPassword(password);
        const id = Date.now().toString() + Math.random();
        const createdAt = Date.now();
        const nextRole = role || 'user';
        const permissionText = serializePermissionsForStorage({ username, role: nextRole, permissions });

        const stmt = db.prepare('INSERT INTO users (id, username, password, createdAt, role, permissions) VALUES (?, ?, ?, ?, ?, ?)');
        stmt.run([id, username, hashedPassword, createdAt, nextRole, permissionText], function(err) {
            if (err) {
                if (err.message.includes('UNIQUE constraint failed')) {
                    return res.status(400).json({ success: false, message: '用户名已存在' });
                }
                return res.status(500).json({ success: false, message: '添加失败' });
            }
            res.json({ success: true, message: '添加成功' });
        });
        stmt.finalize();
    });

    router.delete('/users/:id', (req, res) => {
        const id = req.params.id;
        db.get('SELECT username FROM users WHERE id = ?', [id], (err, row) => {
            if (err) return res.status(500).json({ success: false, message: '查询失败' });
            if (!row) return res.status(404).json({ success: false, message: '用户不存在' });
            if (row.username === 'zrh') return res.status(403).json({ success: false, message: '不能删除默认管理员' });

            db.run('DELETE FROM users WHERE id = ?', [id], (deleteErr) => {
                if (deleteErr) return res.status(500).json({ success: false, message: '删除失败' });
                res.json({ success: true, message: '删除成功' });
            });
        });
    });

    router.put('/users/:id', (req, res) => {
        const id = req.params.id;
        const { role, permissions } = req.body;

        db.get('SELECT username FROM users WHERE id = ?', [id], (err, row) => {
            if (err) return res.status(500).json({ success: false, message: '查询失败' });
            if (!row) return res.status(404).json({ success: false, message: '用户不存在' });
            if (row.username === 'zrh') return res.status(403).json({ success: false, message: '不能修改默认管理员' });

            const nextRole = role || 'user';
            const permissionText = serializePermissionsForStorage({ username: row.username, role: nextRole, permissions });
            db.run('UPDATE users SET role = ?, permissions = ? WHERE id = ?', [nextRole, permissionText, id], (updateErr) => {
                if (updateErr) return res.status(500).json({ success: false, message: '修改失败' });
                res.json({ success: true, message: '修改成功' });
            });
        });
    });

    return router;
}

module.exports = createUsersRouter;
