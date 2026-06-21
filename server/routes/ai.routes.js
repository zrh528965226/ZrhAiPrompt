const express = require('express');
const path = require('path');
const fs = require('fs');

function createAiRouter({ db }) {
    const router = express.Router();

    // Record AI logs
    router.post('/ai/logs', (req, res) => {
        const { username, model, prompt, response } = req.body;
        if (!model || !prompt || !response) {
            return res.status(400).json({ error: "Missing required fields" });
        }
        
        const timestamp = Date.now();
        const query = "INSERT INTO ai_logs (username, model, prompt, response, timestamp) VALUES (?, ?, ?, ?, ?)";
        db.run(query, [username || 'unknown', model, prompt, response, timestamp], function(err) {
            if (err) {
                console.error("记录AI对话失败:", err);
                return res.status(500).json({ success: false, message: err.message });
            }
            res.json({ success: true, id: this.lastID });
        });
    });

    // Get AI logs
    router.get('/ai/logs', (req, res) => {
        let query = "SELECT * FROM ai_logs WHERE 1=1";
        const params = [];
        
        if (req.query.startDate) {
            query += " AND timestamp >= ?";
            params.push(parseInt(req.query.startDate));
        }
        if (req.query.endDate) {
            query += " AND timestamp <= ?";
            params.push(parseInt(req.query.endDate));
        }
        
        query += " ORDER BY timestamp DESC LIMIT ?";
        params.push(parseInt(req.query.limit) || 30);
        
        db.all(query, params, (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json(rows);
        });
    });

    // AI Writing proxy
    router.post('/ai-writing', (req, res) => {
        db.get("SELECT value FROM settings WHERE key = ?", ['ai_config'], async (err, row) => {
            if (err) {
                console.error('读取 AI 配置失败:', err);
                return res.status(500).json({ success: false, message: '读取 AI 配置失败' });
            }

            let aiConfig = {};
            try {
                aiConfig = row?.value ? JSON.parse(row.value) : {};
            } catch (parseErr) {
                console.error('解析 AI 配置失败:', parseErr);
                return res.status(500).json({ success: false, message: 'AI 配置格式异常' });
            }

            const deepseekConfig = aiConfig.deepseek || {};
            const apiKey = deepseekConfig.key || aiConfig.deepseekKey || '';
            const model = deepseekConfig.model || aiConfig.deepseekModel || 'deepseek-chat';
            const baseUrl = String(deepseekConfig.url || aiConfig.deepseek?.url || 'https://api.deepseek.com').replace(/\/+$/, '');
            const endpoint = /\/chat\/completions$/i.test(baseUrl) ? baseUrl : `${baseUrl}/v1/chat/completions`;

            if (!apiKey) {
                return res.status(400).json({ success: false, message: '未配置 DeepSeek API Key' });
            }

            const body = req.body && typeof req.body === 'object' ? req.body : {};
            const action = String(body.action || 'polish').trim().toLowerCase();
            const title = String(body.title || '').trim();
            const summary = String(body.summary || '').trim();
            const content = String(body.content || '').trim();
            const keywords = String(body.keywords || '').trim();
            const status = String(body.status || 'draft').trim();
            const extraPrompt = String(body.prompt || '').trim();

            const actionPromptMap = {
                title: '请基于以下内容给出 3 个中文标题候选，每行一个，不要解释，不要编号。',
                summary: '请输出一段可直接使用的中文摘要，控制在 80 到 140 字之间，不要加标题。',
                continue: '请延续当前内容继续写作，补充 3 到 5 段可直接发布的正文，延续现有语气和信息密度。',
                polish: '请在不改变事实、专有名词和关键结论的前提下润色正文，输出可直接替换的正文内容。',
                keywords: '请提炼 5 到 8 个适合 SEO 的中文关键词，用逗号分隔输出，不要解释。'
            };

            const taskPrompt = actionPromptMap[action] || actionPromptMap.polish;
            const promptSections = [
                `任务：${taskPrompt}`,
                `状态：${status || 'draft'}`,
                title ? `标题：${title}` : '',
                summary ? `摘要：${summary}` : '',
                keywords ? `已有关键词：${keywords}` : '',
                content ? `正文：\n${content}` : '正文：当前正文为空',
                extraPrompt ? `额外要求：${extraPrompt}` : ''
            ].filter(Boolean);

            try {
                const response = await fetch(endpoint, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${apiKey}`
                    },
                    body: JSON.stringify({
                        model,
                        temperature: action === 'title' ? 0.9 : 0.7,
                        max_tokens: action === 'continue' || action === 'polish' ? 1800 : 600,
                        messages: [
                            {
                                role: 'system',
                                content: '你是一名中文内容编辑助手，输出必须简洁、可直接使用，不要解释你的思路。除非用户要求，否则不要使用 Markdown 标题包裹结果。'
                            },
                            {
                                role: 'user',
                                content: promptSections.join('\n\n')
                            }
                        ]
                    })
                });

                const rawText = await response.text();
                if (!response.ok) {
                    console.error('AI 写作请求失败:', response.status, rawText);
                    return res.status(502).json({ success: false, message: `AI 写作请求失败：HTTP ${response.status}` });
                }

                let parsed = {};
                try {
                    parsed = JSON.parse(rawText);
                } catch (parseErr) {
                    console.error('AI 写作响应解析失败:', parseErr);
                    return res.status(502).json({ success: false, message: 'AI 写作返回格式异常' });
                }

                const result =
                    parsed?.choices?.[0]?.message?.content ||
                    parsed?.choices?.[0]?.text ||
                    parsed?.output_text ||
                    '';

                if (!String(result || '').trim()) {
                    return res.status(502).json({ success: false, message: 'AI 未返回可用内容' });
                }

                res.json({
                    success: true,
                    provider: 'deepseek',
                    model,
                    action,
                    result: String(result).trim()
                });
            } catch (requestErr) {
                console.error('AI 写作代理异常:', requestErr);
                res.status(500).json({ success: false, message: requestErr.message || 'AI 写作请求失败' });
            }
        });
    });

    // Get AI Images
    router.get('/ai-images', (req, res) => {
        const aiImgDir = path.join(__dirname, '..', 'img', 'AiIMG');
        if (!fs.existsSync(aiImgDir)) {
            return res.json([]);
        }
        
        let images = [];
        
        // Recursive function to read all images inside img/AiIMG
        function readDir(dir) {
            const files = fs.readdirSync(dir);
            files.forEach(file => {
                const fullPath = path.join(dir, file);
                const stat = fs.statSync(fullPath);
                if (stat.isDirectory()) {
                    readDir(fullPath);
                } else if (/\.(png|jpg|jpeg|gif|webp)$/i.test(file)) {
                    // Get relative path starting from 'img/AiIMG/...'
                    const relativePath = path.relative(path.join(__dirname, '..'), fullPath).replace(/\\/g, '/');
                    images.push({
                        url: `/${relativePath}`,
                        filename: file,
                        createdAt: stat.birthtimeMs || stat.mtimeMs
                    });
                }
            });
        }
        
        try {
            readDir(aiImgDir);
            // Sort by creation time descending (newest first)
            images.sort((a, b) => b.createdAt - a.createdAt);
            res.json(images);
        } catch (e) {
            console.error("Error reading AI images:", e);
            res.status(500).json({ error: e.message });
        }
    });

    return router;
}

module.exports = createAiRouter;
