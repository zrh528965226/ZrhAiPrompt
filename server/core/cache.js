function appendVaryHeader(res, value) {
    const current = String(res.getHeader('Vary') || '').trim();
    const values = current ? current.split(',').map(item => item.trim()).filter(Boolean) : [];
    if (!values.includes(value)) values.push(value);
    res.setHeader('Vary', values.join(', '));
}

function setNoStoreHeaders(res) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Surrogate-Control', 'no-store');
    res.setHeader('X-ZRH-Cache-Policy', 'no-store');
}

function hasVersionedAssetQuery(req) {
    const query = req.query || {};
    return ['v', 'ver', 'version', 'hash'].some((key) => {
        const value = query[key];
        return typeof value === 'string' ? value.trim() !== '' : value !== undefined;
    });
}

function setStaticCacheHeaders(req, res, filePath) {
    const path = require('path');
    const ext = path.extname(filePath).toLowerCase();
    const versioned = hasVersionedAssetQuery(req);
    const noStoreExts = new Set(['.html', '.js', '.mjs', '.css', '.json', '.map']);
    const mediaExts = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.ico', '.bmp', '.woff', '.woff2', '.ttf', '.otf']);

    appendVaryHeader(res, 'Accept-Encoding');

    if (ext === '.html') {
        appendVaryHeader(res, 'Cookie');
        setNoStoreHeaders(res);
        return;
    }

    if (versioned) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.setHeader('X-ZRH-Cache-Policy', 'versioned-immutable');
        return;
    }

    if (noStoreExts.has(ext)) {
        setNoStoreHeaders(res);
        return;
    }

    if (mediaExts.has(ext)) {
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.setHeader('X-ZRH-Cache-Policy', 'media-short');
        return;
    }

    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('X-ZRH-Cache-Policy', 'default-short');
}

module.exports = {
    appendVaryHeader,
    setNoStoreHeaders,
    hasVersionedAssetQuery,
    setStaticCacheHeaders
};
