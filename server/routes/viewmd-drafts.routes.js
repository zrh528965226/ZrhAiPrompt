const express = require('express');

function createViewMdDraftsRouter({ db }) {
    const router = express.Router();

    // --- ViewMD Draft Endpoints ---
    router.get('/md-draft', (req, res) => {
        db.get("SELECT content, filename FROM md_drafts WHERE user_id = ?", [req.user.id], (err, row) => {
            if (err) return res.status(500).json({ success: false, message: err.message });
            res.json({ success: true, draft: row || null });
        });
    });

    router.post('/md-draft', (req, res) => {
        const { content, filename } = req.body;
        db.run("INSERT OR REPLACE INTO md_drafts (user_id, content, filename) VALUES (?, ?, ?)", [req.user.id, content || '', filename || 'untitled.skill'], (err) => {
            if (err) return res.status(500).json({ success: false, message: err.message });
            res.json({ success: true });
        });
    });

    return router;
}

module.exports = createViewMdDraftsRouter;
