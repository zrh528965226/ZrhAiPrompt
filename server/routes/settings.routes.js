const express = require('express');

function sanitizeAiConfigForClient(config) {
    if (!config || typeof config !== 'object') return null;

    const safe = {};

    if (config.gpt2?.url) safe.gpt2 = { url: config.gpt2.url };
    if (config.aiDrawing?.url) safe.aiDrawing = { url: config.aiDrawing.url };
    if (config.ai6800BaseUrl) safe.ai6800BaseUrl = config.ai6800BaseUrl;
    if (config.deepseek?.url) safe.deepseek = { url: config.deepseek.url };
    if (config.minimax?.url || config.minimax?.region || config.minimax?.group) {
        safe.minimax = {
            url: config.minimax?.url || '',
            region: config.minimax?.region || '',
            group: config.minimax?.group || ''
        };
    }
    if (config.minimaxRegion) safe.minimaxRegion = config.minimaxRegion;
    if (config.minimaxGroupId) safe.minimaxGroupId = config.minimaxGroupId;

    return safe;
}

function createSettingsRouter({ db }) {
    const router = express.Router();

    router.get('/settings/:key', (req, res) => {
        const key = req.params.key;
        db.get('SELECT value FROM settings WHERE key = ?', [key], (err, row) => {
            if (err) return res.status(500).json({ error: err.message });

            if (!row) {
                return res.json(null);
            }

            try {
                const parsed = JSON.parse(row.value);
                if (key === 'ai_config' && req.user?.role !== 'admin') {
                    return res.json(sanitizeAiConfigForClient(parsed));
                }
                return res.json(parsed);
            } catch (e) {
                return res.json(row.value);
            }
        });
    });

    router.post('/settings/:key', (req, res) => {
        const key = req.params.key;
        const value = JSON.stringify(req.body);
        db.run(
            'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
            [key, value],
            function(err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ success: true });
            }
        );
    });

    return router;
}

module.exports = createSettingsRouter;
