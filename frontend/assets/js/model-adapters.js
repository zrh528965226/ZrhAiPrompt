/**
 * Global Model Adapters
 * Centralized logic for building request payloads and parsing responses for various AI models.
 */

const ModelAdapter = {
    /**
     * Builds the request body for image generation based on the model ID.
     * @param {string} modelId - The ID of the model (e.g., 'gpt-image-2', 'kling-v3')
     * @param {string} prompt - The prompt for image generation
     * @param {Object} params - User selected parameters (size, quality, etc.)
     * @param {string} [refB64] - Optional reference image in Base64
     * @returns {Object} The constructed request body
     */
    buildImageRequest: function(modelId, prompt, params, refB64) {
        if (modelId.startsWith('gpt-image') || modelId.startsWith('grok')) {
            const body = { model: modelId, prompt, n: 1, size: params.size || params.aspectRatio };
            if (modelId.startsWith('gpt')) { body.quality = params.quality || 'high'; body.background = 'opaque'; }
            if (modelId.startsWith('grok')) body.response_format = 'url';
            if (refB64 && modelId.startsWith('gpt')) body.images = [refB64];
            return body;
        }
        
        if (modelId.startsWith('kling')) {
            return { 
                model: modelId, 
                model_name: modelId, 
                n: 1, 
                prompt, 
                aspect_ratio: params.aspect_ratio || params.aspectRatio, 
                resolution: params.resolution, 
                negative_prompt: '模糊，低质量' 
            };
        }
        
        if (modelId.startsWith('mj_')) {
            let fullPrompt = prompt;
            if (params.aspectRatio && params.aspectRatio !== '1:1') fullPrompt += ` --ar ${params.aspectRatio}`;
            if (params.quality && params.quality !== '1') fullPrompt += ` --q ${params.quality}`;
            if (params.stylize && params.stylize !== '100') fullPrompt += ` --s ${params.stylize}`;
            return { 
                model: modelId, 
                prompt: fullPrompt, 
                base64Array: [], 
                state: '', 
                botType: params.botType || 'MID_JOURNEY' 
            };
        }
        
        if (modelId.startsWith('vidu')) {
            return { 
                model: modelId, 
                prompt, 
                params: { 
                    aspect_ratio: params.aspect_ratio || params.aspectRatio, 
                    resolution: params.resolution, 
                    quality: params.quality 
                } 
            };
        }
        
        if (modelId.startsWith('qwen') || modelId.startsWith('wan')) {
            return { 
                model: modelId, 
                input: { prompt }, 
                parameters: { 
                    n: 1, 
                    prompt_extend: params.prompt_extend === 'true', 
                    size: params.size || '1024*1024', 
                    watermark: false 
                } 
            };
        }
        
        if (modelId.startsWith('gemini')) {
            return { 
                model: modelId, 
                prompt, 
                params: { 
                    aspectRatio: params.aspectRatio, 
                    imageSize: params.imageSize 
                } 
            };
        }
        
        // Default fallback
        return { model: modelId, prompt, params };
    },

    /**
     * Parses the response from the image generation API to extract the URL, Task ID, or Base64 data.
     * @param {Object} data - The JSON response from the API
     * @returns {Object} An object containing { url }, { taskId }, or { base64, mime }
     */
    parseImageResponse: function(data) {
        // Direct URL returns
        if (data.data?.[0]?.url) return { url: data.data[0].url };
        
        // Midjourney direct task ID
        if (data.result) return { taskId: data.result };
        
        // Standard task IDs
        if (data.task_id) return { taskId: data.task_id };
        if (data.data?.task_id) return { taskId: data.data.task_id };
        if (data.output?.task_id) return { taskId: data.output.task_id };
        
        // Gemini inline Base64 data
        if (data.candidates?.[0]?.content?.parts) {
            for (const p of data.candidates[0].content.parts) {
                if (p.inlineData?.data) {
                    return { 
                        base64: p.inlineData.data, 
                        mime: p.inlineData.mimeType || 'image/png' 
                    };
                }
            }
        }
        
        return {};
    }
};
