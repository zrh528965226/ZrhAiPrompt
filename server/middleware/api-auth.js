function createApiAuthMiddleware({ getAuthCandidateTokens, getUserFromRequest }) {
    return function apiAuthMiddleware(req, res, next) {
        if (req.path === '/login' || req.path === '/register' || req.path === '/reset-password' || req.path === '/logout') {
            return next();
        }

        if (req.method === 'GET' && req.path === '/settings/global_visible_pages') {
            return next();
        }

        if (getAuthCandidateTokens(req).length === 0) {
            return res.status(401).json({ success: false, message: '未授权访问: 缺少 Token' });
        }

        getUserFromRequest(req, (err, user) => {
            if (err || !user) {
                return res.status(401).json({ success: false, message: '无效的用户 Token' });
            }

            req.user = user;

            if (req.path === '/whiteboard') {
                if (user.role !== 'admin' && !user.permissions.includes('whiteboard.html') && !user.permissions.includes('260508BaiBan/index.html')) {
                    return res.status(403).json({ success: false, message: '权限不足: 无法访问白板' });
                }
            }

            if (req.path.startsWith('/users')) {
                if (req.method !== 'GET' && user.role !== 'admin' && user.username !== 'zrh') {
                    return res.status(403).json({ success: false, message: '权限不足: 只有管理员可以管理用户' });
                }
            }

            const isWriteRequest = ['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method);
            const canEditContent = user.role === 'admin'
                || user.username === 'zrh'
                || user.permissions.includes('content_edit_mode')
                || user.permissions.includes('edit_card')
                || user.permissions.includes('edit_index');

            if (isWriteRequest && (req.path.startsWith('/news') || req.path.startsWith('/recycle-bin/news'))) {
                if (!canEditContent) {
                    return res.status(403).json({ success: false, message: '权限不足: 当前账号不能编辑资讯内容' });
                }
            }

            if (isWriteRequest && (req.path.startsWith('/blogs') || req.path.startsWith('/recycle-bin/blogs'))) {
                if (!canEditContent) {
                    return res.status(403).json({ success: false, message: '权限不足: 当前账号不能编辑博客内容' });
                }
            }

            if (isWriteRequest && req.path === '/settings/zrh_news_badges') {
                if (!canEditContent) {
                    return res.status(403).json({ success: false, message: '权限不足: 当前账号不能修改资讯角标' });
                }
            }

            if (isWriteRequest && req.path === '/settings/zrh_footer_config') {
                if (!canEditContent) {
                    return res.status(403).json({ success: false, message: '权限不足: 当前账号不能修改首页页脚' });
                }
            }

            if (isWriteRequest && req.path === '/settings/zrh_custom_tags') {
                if (!(canEditContent || user.permissions.includes('create_tag'))) {
                    return res.status(403).json({ success: false, message: '权限不足: 当前账号不能修改自定义标签' });
                }
            }

            const adminWriteEndpoints = ['/settings', '/custom-tags'];
            if (isWriteRequest && adminWriteEndpoints.some(ep => req.path.startsWith(ep))) {
                if (req.path === '/settings/zrh_footer_config' || req.path === '/settings/zrh_custom_tags') {
                    return next();
                }
                if (user.role !== 'admin') {
                    return res.status(403).json({ success: false, message: '高级权限不足: 只有管理员才能修改系统全局配置或新闻数据' });
                }
            }

            next();
        });
    };
}

module.exports = createApiAuthMiddleware;
