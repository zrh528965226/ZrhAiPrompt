const express = require('express');

function createActivitiesRouter({ db }) {
    const router = express.Router();

    // Record an activity
    router.post('/activities', (req, res) => {
        const { username, role, page, action, target } = req.body;
        if (!username || !page || !action || !target) {
            return res.status(400).json({ error: "Missing required fields" });
        }
        
        const timestamp = Date.now();
        const query = "INSERT INTO activities (username, role, page, action, target, timestamp) VALUES (?, ?, ?, ?, ?, ?)";
        db.run(query, [username, role, page, action, target, timestamp], function(err) {
            if (err) {
                console.error("记录活动失败:", err);
                return res.status(500).json({ success: false, message: err.message });
            }
            res.json({ success: true, id: this.lastID });
        });
    });

    // Get activities
    router.get('/activities', (req, res) => {
        const limit = parseInt(req.query.limit) || 50;
        db.all("SELECT * FROM activities ORDER BY timestamp DESC LIMIT ?", [limit], (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json(rows);
        });
    });

    return router;
}

module.exports = createActivitiesRouter;
