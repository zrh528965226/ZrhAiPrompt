const express = require('express');
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');

function createImageUploadRouter({ imageDir, thumbDir }) {
    const router = express.Router();

    // Upload images
    router.post('/upload-images', (req, res) => {
        const files = Array.isArray(req.body?.files) ? req.body.files : [];
        const title = String(req.body?.title || '').trim();
        const folder = String(req.body?.folder || '').trim(); // e.g. 'blog'
        if (!files.length) {
            return res.status(400).json({ error: 'No files provided' });
        }

        try {
            const safeTitle = title
                ? title.replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, '_').slice(0, 80)
                : '';
            const nowStamp = Date.now();
            const savedPaths = files.map((file, index) => {
                const originalName = String(file.name || `image_${Date.now()}_${index}.png`);
                const safeName = path.basename(originalName).replace(/[^\w.\-\u4e00-\u9fa5]/g, '_');
                const ext = path.extname(safeName) || '.png';
                const baseName = path.basename(safeName, ext);
                const finalBaseName = safeTitle || baseName;
                const suffix = files.length > 1 ? `_${index + 1}` : '';
                const finalName = `${finalBaseName}${suffix}_${nowStamp}${ext}`;
                const dataUrl = String(file.dataUrl || '');
                const match = dataUrl.match(/^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/);

                if (!match) {
                    throw new Error(`文件 ${originalName} 不是有效的图片数据`);
                }

                const buffer = Buffer.from(match[1], 'base64');
                
                let currentImageDir = imageDir;
                let currentThumbDir = thumbDir;
                let returnPathPrefix = 'img';
                
                // 获取当前年月
                const now = new Date();
                const year = now.getFullYear();
                const month = (now.getMonth() + 1) + '月';
                
                if (folder) {
                    const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, '');
                    if (safeFolder) {
                        // 按 文件夹/年/月 结构存储
                        const subPath = path.join(safeFolder, String(year), month);
                        currentImageDir = path.join(imageDir, subPath);
                        currentThumbDir = path.join(thumbDir, subPath);
                        returnPathPrefix = `img/${safeFolder}/${year}/${month}`;
                        
                        if (!fs.existsSync(currentImageDir)) {
                            fs.mkdirSync(currentImageDir, { recursive: true });
                        }
                        if (!fs.existsSync(currentThumbDir)) {
                            fs.mkdirSync(currentThumbDir, { recursive: true });
                        }
                    }
                }

                const savePath = path.join(currentImageDir, finalName);
                const thumbPath = path.join(currentThumbDir, finalName);

                return (async () => {
                    // Save original
                    fs.writeFileSync(savePath, buffer);
                    
                    // Generate and save thumbnail with watermark
                    const svgText = `
                    <svg width="300" height="100">
                      <text x="50%" y="50%" text-anchor="middle" dy=".3em" font-size="28" fill="rgba(255,255,255,0.8)" font-weight="bold">ZrhAiPrompts</text>
                    </svg>`;
                    
                    try {
                        await sharp(buffer)
                            .resize({ width: 300, withoutEnlargement: true })
                            .composite([{
                                input: Buffer.from(svgText),
                                gravity: 'center'
                            }])
                            .toFile(thumbPath);
                    } catch (sharpErr) {
                        console.error('Thumbnail generation failed:', sharpErr);
                        // Fallback to original if sharp fails
                        fs.writeFileSync(thumbPath, buffer);
                    }

                    return `${returnPathPrefix}/${finalName}`;
                })();
            });

            Promise.all(savedPaths).then(paths => {
                res.json({ success: true, paths: paths });
            }).catch(err => {
                console.error('File save error:', err);
                res.status(500).json({ success: false, error: err.message || 'File save error' });
            });
        } catch (err) {
            console.error('图片上传失败:', err);
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // Delete uploaded image
    router.post('/delete-image', (req, res) => {
        let { url } = req.body;
        if (!url) {
            return res.status(400).json({ error: 'Missing image url' });
        }

        try {
            console.log('--- Request to delete image ---');
            console.log('Raw URL:', url);

            // Strip query params just in case
            url = url.split('?')[0];

            // If it's a full URL, extract the pathname
            if (url.startsWith('http://') || url.startsWith('https://')) {
                try {
                    url = new URL(url).pathname;
                } catch (e) {}
            }

            // Decode URI component (handles %20, %E6%9C%88, etc.)
            try {
                url = decodeURIComponent(url);
            } catch (e) {}

            // Normalize slashes
            const normalizedUrl = url.replace(/\\/g, '/');
            console.log('Normalized URL:', normalizedUrl);
            
            let relativePath = '';
            if (normalizedUrl.startsWith('/img/')) {
                relativePath = normalizedUrl.substring('/img/'.length);
            } else if (normalizedUrl.startsWith('img/')) {
                relativePath = normalizedUrl.substring('img/'.length);
            } else {
                console.log('Invalid path prefix:', normalizedUrl);
                return res.status(403).json({ error: 'Invalid path: ' + normalizedUrl });
            }

            if (relativePath.includes('..')) {
                return res.status(403).json({ error: 'Invalid path traversal' });
            }

            const originalPath = path.join(imageDir, relativePath);
            const thumbnailPath = path.join(thumbDir, relativePath);
            console.log('Target original path:', originalPath);

            let deleted = false;
            
            if (fs.existsSync(originalPath)) {
                try {
                    fs.unlinkSync(originalPath);
                    console.log('Successfully deleted original image:', originalPath);
                    deleted = true;
                } catch (e) {
                    console.error('Failed to delete original image:', e);
                }
            } else {
                console.log('Original image not found on disk:', originalPath);
            }
            
            if (fs.existsSync(thumbnailPath)) {
                try {
                    fs.unlinkSync(thumbnailPath);
                    console.log('Successfully deleted thumbnail image:', thumbnailPath);
                } catch (e) {
                    console.error('Failed to delete thumbnail image:', e);
                }
            } else {
                console.log('Thumbnail not found on disk:', thumbnailPath);
            }

            if (deleted) {
                res.json({ success: true, message: 'Image deleted successfully' });
            } else {
                // Even if we couldn't find the file on disk, we might want to return success 
                // so the frontend can still remove the local record.
                console.log('File not found, but returning success to clear frontend state.');
                res.json({ success: true, message: 'Image not found, assumed already deleted' });
            }
        } catch (err) {
            console.error('Image deletion error:', err);
            res.status(500).json({ error: 'Failed to delete image: ' + err.message });
        }
    });

    return router;
}

module.exports = createImageUploadRouter;
