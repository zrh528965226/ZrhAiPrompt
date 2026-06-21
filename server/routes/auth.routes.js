const express = require('express');

function createAuthRouter({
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
}) {
    const router = express.Router();

    router.post('/register', (req, res) => {
        const { username, password, inviteCode } = req.body;

        if (!username || !password || !inviteCode) {
            return res.status(400).json({ success: false, message: '请填写完整信息' });
        }

        if (inviteCode !== INVITE_CODE) {
            return res.status(400).json({ success: false, message: '邀请码错误' });
        }

        const hashedPassword = hashPassword(password);
        const id = Date.now().toString() + Math.random();
        const createdAt = Date.now();
        const role = username === 'zrh' ? 'admin' : 'user';
        const permissions = serializePermissionsForStorage({ username, role });

        const stmt = db.prepare('INSERT INTO users (id, username, password, createdAt, role, permissions) VALUES (?, ?, ?, ?, ?, ?)');
        stmt.run([id, username, hashedPassword, createdAt, role, permissions], function(err) {
            if (err) {
                if (err.message.includes('UNIQUE constraint failed')) {
                    return res.status(400).json({ success: false, message: '用户名已存在' });
                }
                console.error('注册失败:', err);
                return res.status(500).json({ success: false, message: '注册失败，内部错误' });
            }
            res.json({ success: true, message: '注册成功，请登录' });
        });
        stmt.finalize();
    });

    router.post('/login', (req, res) => {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ success: false, message: '请输入用户名和密码' });
        }

        const hashedPassword = hashPassword(password);

        db.get('SELECT id, username, role, permissions FROM users WHERE username = ? AND password = ?', [username, hashedPassword], (err, row) => {
            if (err) {
                console.error('登录查询失败:', err);
                return res.status(500).json({ success: false, message: '登录失败，内部错误' });
            }
            if (!row) {
                return res.status(401).json({ success: false, message: '用户名或密码错误' });
            }

            const perms = getPermissionsForAccount(row);
            const token = issueSessionToken();
            const now = Date.now();
            const expiresAt = now + SESSION_TTL_MS;

            db.run(
                'INSERT INTO session_tokens (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
                [token, row.id, now, expiresAt],
                (insertErr) => {
                    if (insertErr) {
                        console.error('会话创建失败:', insertErr);
                        return res.status(500).json({ success: false, message: '登录失败，会话创建异常' });
                    }
                    res.setHeader('Set-Cookie', `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`);
                    res.json({ success: true, message: '登录成功', token, user: { id: row.id, username: row.username, role: row.role, permissions: perms } });
                }
            );
        });
    });

    router.post('/logout', (req, res) => {
        const authHeader = req.headers.authorization;
        const token = (authHeader && authHeader.split(' ')[1]) || getSessionTokenFromCookie(req);
        if (!token) {
            clearSessionCookie(res);
            return res.json({ success: true, message: '已退出登录' });
        }
        db.run('DELETE FROM session_tokens WHERE token = ?', [token], (err) => {
            if (err) {
                console.error('退出登录失败:', err);
                clearSessionCookie(res);
                return res.status(500).json({ success: false, message: '退出登录失败' });
            }
            clearSessionCookie(res);
            res.json({ success: true, message: '已退出登录' });
        });
    });

    router.post('/reset-password', (req, res) => {
        const { username, oldPassword, newPassword } = req.body;

        if (!username || !oldPassword || !newPassword) {
            return res.status(400).json({ success: false, message: '请输入用户名、原密码和新密码' });
        }

        const hashedOldPassword = hashPassword(oldPassword);
        const hashedNewPassword = hashPassword(newPassword);

        db.get('SELECT id, password FROM users WHERE username = ?', [username], (err, row) => {
            if (err) {
                console.error('密码重置查询失败:', err);
                return res.status(500).json({ success: false, message: '内部错误' });
            }
            if (!row) {
                return res.status(404).json({ success: false, message: '该用户名不存在' });
            }

            if (row.password !== hashedOldPassword) {
                return res.status(401).json({ success: false, message: '原密码不正确' });
            }

            db.run('UPDATE users SET password = ? WHERE id = ?', [hashedNewPassword, row.id], function(updateErr) {
                if (updateErr) {
                    console.error('密码重置更新失败:', updateErr);
                    return res.status(500).json({ success: false, message: '密码重置失败' });
                }
                res.json({ success: true, message: '密码重置成功' });
            });
        });
    });

    return router;
}

module.exports = createAuthRouter;
