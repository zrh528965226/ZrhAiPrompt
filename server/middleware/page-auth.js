function createPageAuthMiddleware({
    db,
    appendVaryHeader,
    setNoStoreHeaders,
    normalizeRequestedPagePath,
    getProtectedPageRequirement,
    getSessionTokenFromCookie,
    getUserBySessionToken,
    clearSessionCookie,
    globalPageVisibilitySettingKey = 'global_visible_pages',
    lockedPagePaths = []
}) {
    return function pageAuthMiddleware(req, res, next) {
        const normalizedPage = normalizeRequestedPagePath(req.path);
        const isHtmlLikeRequest = normalizedPage === 'index.html' || normalizedPage.endsWith('.html');
        const publicPages = new Set(['login.html']);
        const lockedPageSet = new Set(lockedPagePaths);

        if (!isHtmlLikeRequest) {
            return next();
        }

        appendVaryHeader(res, 'Cookie');
        setNoStoreHeaders(res);

        if (publicPages.has(normalizedPage)) {
            return next();
        }

        const token = getSessionTokenFromCookie(req);
        if (!token) {
            return res.redirect('/login.html');
        }

        getUserBySessionToken(token, (err, user) => {
            if (err || !user) {
                clearSessionCookie(res);
                return res.redirect('/login.html');
            }

            const continueWithPermissionCheck = () => {
                const requiredPerms = getProtectedPageRequirement(normalizedPage);
                if (!requiredPerms) {
                    return next();
                }
                if (user.role === 'admin') {
                    return next();
                }
                const allowed = requiredPerms.some((perm) => user.permissions.includes(perm));
                if (!allowed) {
                    return res.status(403).send('Forbidden: No page permission');
                }
                next();
            };

            if (lockedPageSet.has(normalizedPage)) {
                return continueWithPermissionCheck();
            }

            db.get('SELECT value FROM settings WHERE key = ?', [globalPageVisibilitySettingKey], (settingsErr, row) => {
                if (!settingsErr && row && row.value) {
                    try {
                        const parsed = JSON.parse(row.value);
                        const visiblePages = Array.isArray(parsed) ? parsed : [];
                        if (!visiblePages.includes(normalizedPage)) {
                            return res.status(403).send('Forbidden: Page entry disabled globally');
                        }
                    } catch (parseErr) {
                        console.warn('Failed to parse global page visibility config:', parseErr);
                    }
                }
                continueWithPermissionCheck();
            });
        });
    };
}

module.exports = createPageAuthMiddleware;
