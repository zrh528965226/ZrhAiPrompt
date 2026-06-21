const express = require('express');

function parseStringArraySettingValue(rawValue) {
    if (!rawValue) return [];
    try {
        const parsed = JSON.parse(rawValue);
        const source = Array.isArray(parsed)
            ? parsed
            : (parsed && Array.isArray(parsed.value) ? parsed.value : []);
        return source
            .map(item => typeof item === 'string' ? item.trim() : '')
            .filter(Boolean);
    } catch (err) {
        return [];
    }
}

function createStatsRouter({ db }) {
    const router = express.Router();

    // Get dashboard statistics
    router.get('/stats', (req, res) => {
        let prompts = [];
        let blogs = [];
        let customTags = [];
        
        // Parse target year and month from query parameters
        let targetYear, targetMonth;
        if (req.query.year && req.query.month) {
            targetYear = parseInt(req.query.year);
            targetMonth = parseInt(req.query.month) - 1; // JS months are 0-11
        } else {
            const now = new Date();
            targetYear = now.getFullYear();
            targetMonth = now.getMonth();
        }
        
        db.serialize(() => {
            // Read custom tags from settings table (zrh_custom_tags is the key used in index.html)
            db.get("SELECT value FROM settings WHERE key = 'zrh_custom_tags'", [], (err, row) => {
                if (!err && row) {
                    customTags = parseStringArraySettingValue(row.value);
                }
                
                db.all("SELECT data FROM prompts", [], (err, pRows) => {
                    if (!err) prompts = pRows.map(r => JSON.parse(r.data));
                    
                    // If customTags is empty, extract all unique customTags from prompts data
                    if (!customTags || customTags.length === 0) {
                        const allTags = new Set();
                        prompts.forEach(p => {
                            if (p.customTags && Array.isArray(p.customTags)) {
                                p.customTags
                                    .map(t => typeof t === 'string' ? t.trim() : '')
                                    .filter(Boolean)
                                    .forEach(t => allTags.add(t));
                            }
                        });
                        customTags = Array.from(allTags);
                    }
                    
                    db.all("SELECT data FROM blogs", [], (err, bRows) => {
                        if (!err) blogs = bRows.map(r => JSON.parse(r.data));
                        
                        const now = new Date();
                        now.setHours(0,0,0,0);
                        
                        const isToday = (ts) => {
                            const d = new Date(ts);
                            d.setHours(0,0,0,0);
                            return now.getTime() === d.getTime();
                        };
                        
                        const isThisWeek = (ts) => {
                            const d = new Date(ts);
                            d.setHours(0,0,0,0);
                            const diffTime = now - d;
                            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                            const day = now.getDay() || 7;
                            return diffDays < day && diffDays >= 0;
                        };
                        
                        const isThisMonth = (ts) => {
                            const d = new Date(ts);
                            return now.getMonth() === d.getMonth() && now.getFullYear() === d.getFullYear();
                        };
                        
                        const isTargetMonth = (ts) => {
                            const d = new Date(ts);
                            return d.getMonth() === targetMonth && d.getFullYear() === targetYear;
                        };
                        
                        // Generate month tag stats
                        const monthTagStats = {};
                        
                        // Initialize empty stats for all custom tags we know
                        customTags.forEach(tag => {
                            monthTagStats[tag] = {};
                        });
                        
                        // Fill tag stats based on prompts created/updated in the target month
                        prompts.forEach(p => {
                            const promptTags = (Array.isArray(p.customTags) ? p.customTags : [])
                                .map(t => typeof t === 'string' ? t.trim() : '')
                                .filter(Boolean);

                            // Check all possible timestamps (createdAt, updatedAt, id parsing if numeric)
                            const tsArray = [];
                            if (p.createdAt) tsArray.push(p.createdAt);
                            if (p.updatedAt) tsArray.push(p.updatedAt);
                            if (p.id && !isNaN(parseInt(p.id, 10)) && p.id.length >= 13) {
                                tsArray.push(parseInt(p.id, 10)); // In case id is a timestamp
                            }
                            if (p.index && p.index > 1000000000000) {
                                tsArray.push(p.index); // Some old data uses index as timestamp
                            }
                            
                            // We count a tag if any of the timestamps fall into the target month
                            let matchDay = -1;
                            for (const ts of tsArray) {
                                if (isTargetMonth(ts)) {
                                    matchDay = new Date(ts).getDate();
                                    break;
                                }
                            }
                            
                            if (matchDay !== -1) {
                                promptTags.forEach(t => {
                                    if (!monthTagStats[t]) {
                                        monthTagStats[t] = {};
                                        if (!customTags.includes(t)) customTags.push(t);
                                    }
                                    if (!monthTagStats[t][matchDay]) {
                                        monthTagStats[t][matchDay] = 0;
                                    }
                                    monthTagStats[t][matchDay]++;
                                });
                            }
                        });

                        customTags = Array.from(new Set(customTags.map(t => typeof t === 'string' ? t.trim() : '').filter(Boolean)));
                        
                        const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
                        
                        // Fetch news badges and news data
                        db.get("SELECT value FROM settings WHERE key = 'zrh_news_badges'", [], (err, nbRow) => {
                            let newsBadges = [];
                            if (!err && nbRow) {
                                newsBadges = parseStringArraySettingValue(nbRow.value);
                            }

                            db.all("SELECT data FROM news", [], (err, nRows) => {
                                let news = [];
                                if (!err) news = nRows.map(r => JSON.parse(r.data));

                                // If newsBadges is empty, extract from news data
                                if (!newsBadges || newsBadges.length === 0) {
                                    const allBadges = new Set();
                                    news.forEach(n => {
                                        if (n.badges && Array.isArray(n.badges)) {
                                            n.badges
                                                .map(t => typeof t === 'string' ? t.trim() : '')
                                                .filter(Boolean)
                                                .forEach(t => allBadges.add(t));
                                        }
                                    });
                                    newsBadges = Array.from(allBadges);
                                }

                                // Generate month news badge stats
                                const monthNewsBadgeStats = {};
                                newsBadges.forEach(badge => {
                                    monthNewsBadgeStats[badge] = {};
                                });

                                news.forEach(n => {
                                    // Only count news items that are placed on the calendar
                                    if (!n.assignedDate) return;

                                    const nBadges = (Array.isArray(n.badges) ? n.badges : [])
                                        .map(t => typeof t === 'string' ? t.trim() : '')
                                        .filter(Boolean);

                                    // Parse assignedDate (e.g. "2026-05-03")
                                    const [aYear, aMonth, aDay] = n.assignedDate.split('-').map(Number);
                                    
                                    // Check if assignedDate matches the target year and month
                                    // 注意：前端传过来的 targetMonth 是 0-11，但用户字符串中的月份是 1-12
                                    if (aYear === targetYear && aMonth - 1 === targetMonth) {
                                        const matchDay = aDay;
                                        nBadges.forEach(b => {
                                            if (!monthNewsBadgeStats[b]) {
                                                monthNewsBadgeStats[b] = {};
                                                if (!newsBadges.includes(b)) newsBadges.push(b);
                                            }
                                            if (!monthNewsBadgeStats[b][matchDay]) {
                                                monthNewsBadgeStats[b][matchDay] = 0;
                                            }
                                            monthNewsBadgeStats[b][matchDay]++;
                                        });
                                    }
                                });

                                newsBadges = Array.from(new Set(newsBadges.map(t => typeof t === 'string' ? t.trim() : '').filter(Boolean)));

                                const stats = {
                                    targetYear: targetYear,
                                    targetMonth: targetMonth,
                                    daysInMonth: daysInMonth,
                                    prompts: {
                                        total: prompts.length,
                                        today: prompts.filter(p => isToday(p.createdAt || p.updatedAt || 0)).length,
                                        todayEdit: prompts.filter(p => p.updatedAt && p.updatedAt !== p.createdAt && isToday(p.updatedAt)).length,
                                        week: prompts.filter(p => isThisWeek(p.createdAt || p.updatedAt || 0)).length,
                                        weekEdit: prompts.filter(p => p.updatedAt && p.updatedAt !== p.createdAt && isThisWeek(p.updatedAt)).length,
                                        month: prompts.filter(p => isThisMonth(p.createdAt || p.updatedAt || 0)).length,
                                        recent: prompts.sort((a, b) => (b.createdAt || b.updatedAt || b.index || 0) - (a.createdAt || a.updatedAt || a.index || 0)).slice(0, 5)
                                    },
                                    blogs: {
                                        total: blogs.length,
                                        today: blogs.filter(b => isToday(b.createdAt || b.updatedAt || 0)).length,
                                        week: blogs.filter(b => isThisWeek(b.createdAt || b.updatedAt || 0)).length,
                                        month: blogs.filter(b => isThisMonth(b.createdAt || b.updatedAt || 0)).length,
                                        recent: blogs.sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)).slice(0, 5)
                                    },
                                    tagStats: monthTagStats,
                                    customTags: customTags,
                                    newsBadgeStats: monthNewsBadgeStats,
                                    newsBadges: newsBadges
                                };
                                
                                res.json(stats);
                            });
                        });
                    });
                });
            });
        });
    });

    return router;
}

module.exports = createStatsRouter;
