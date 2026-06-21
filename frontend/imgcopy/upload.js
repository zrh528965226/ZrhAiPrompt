(function initImgCopyUpload() {
  window.readFileAsDataURL = function readFileAsDataURL(file) {
    return new Promise(function(resolve, reject) {
      var reader = new FileReader();
      reader.onload = function() { resolve(reader.result); };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  window.loadImageFromFile = function loadImageFromFile(file) {
    return new Promise(function(resolve, reject) {
      var objectUrl = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function() {
        URL.revokeObjectURL(objectUrl);
        resolve(img);
      };
      img.onerror = function(err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      };
      img.src = objectUrl;
    });
  };

  window.readBlobAsDataURL = function readBlobAsDataURL(blob) {
    return new Promise(function(resolve, reject) {
      var reader = new FileReader();
      reader.onload = function() { resolve(reader.result); };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  window.waitForImageReady = function waitForImageReady(imgElement) {
    return new Promise(function(resolve, reject) {
      if (!imgElement) {
        reject(new Error('图片元素不存在'));
        return;
      }
      if (imgElement.complete && (imgElement.naturalWidth || imgElement.width)) {
        resolve(imgElement);
        return;
      }
      var handleLoad = function() {
        cleanup();
        resolve(imgElement);
      };
      var handleError = function(err) {
        cleanup();
        reject(err || new Error('图片加载失败'));
      };
      var cleanup = function() {
        imgElement.removeEventListener('load', handleLoad);
        imgElement.removeEventListener('error', handleError);
      };
      imgElement.addEventListener('load', handleLoad, { once: true });
      imgElement.addEventListener('error', handleError, { once: true });
    });
  };

  window.canvasToCompressedDataURL = function canvasToCompressedDataURL(source, width, height, limits, mimeType) {
    var safeLimits = limits || ANALYZE_IMAGE_LIMITS;
    var safeMimeType = mimeType || 'image/jpeg';
    var safeWidth = Math.max(1, width || 1);
    var safeHeight = Math.max(1, height || 1);
    var scale = Math.min(1, safeLimits.maxImageDimension / Math.max(safeWidth, safeHeight));
    var canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(safeWidth * scale));
    canvas.height = Math.max(1, Math.round(safeHeight * scale));
    var ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 初始化失败');
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL(safeMimeType, safeLimits.jpegQuality);
  };

  window.compressBlobToDataURL = async function compressBlobToDataURL(blob, limits) {
    var safeLimits = limits || ANALYZE_IMAGE_LIMITS;
    try {
      var objectUrl = URL.createObjectURL(blob);
      var img = new Image();
      img.src = objectUrl;
      await window.waitForImageReady(img);
      var dataUrl = window.canvasToCompressedDataURL(
        img,
        img.naturalWidth || img.width,
        img.naturalHeight || img.height,
        safeLimits
      );
      URL.revokeObjectURL(objectUrl);
      return dataUrl;
    } catch (error) {
      console.warn('压缩图片失败，回退原始 DataURL', error);
      return window.readBlobAsDataURL(blob);
    }
  };

  window.buildUploadPayloadItem = async function buildUploadPayloadItem(file) {
    var shouldCompress = /^image\/(jpeg|jpg|png|webp)$/i.test(file.type) && file.type !== 'image/gif';
    if (!shouldCompress) {
      return { name: file.name, dataUrl: await window.readFileAsDataURL(file), compressed: false };
    }

    var img = await window.loadImageFromFile(file);
    var width = img.naturalWidth || img.width;
    var height = img.naturalHeight || img.height;
    var scale = Math.min(1, UPLOAD_LIMITS.maxImageDimension / Math.max(width, height));
    var needsResize = scale < 1;
    var needsCompression = file.size > UPLOAD_LIMITS.compressAboveBytes;

    if (!needsResize && !needsCompression) {
      return { name: file.name, dataUrl: await window.readFileAsDataURL(file), compressed: false };
    }

    var canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    var ctx = canvas.getContext('2d');
    if (!ctx) {
      return { name: file.name, dataUrl: await window.readFileAsDataURL(file), compressed: false };
    }

    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    var outputType = file.type === 'image/png' ? 'image/png' : (file.type === 'image/webp' ? 'image/webp' : 'image/jpeg');
    var dataUrl = outputType === 'image/png'
      ? canvas.toDataURL(outputType)
      : canvas.toDataURL(outputType, UPLOAD_LIMITS.jpegQuality);

    return { name: file.name, dataUrl: dataUrl, compressed: true };
  };

  window.handleUpload = async function handleUpload(files) {
    if (!files.length) return;

    var imageFiles = Array.from(files).filter(Boolean).filter(function(f) {
      return f && f.type && f.type.startsWith('image/');
    });
    if (!imageFiles.length) {
      showToast('请选择图片文件', 'warning');
      return;
    }

    if (imageFiles.length > UPLOAD_LIMITS.maxFiles) {
      showToast('单次最多上传 ' + UPLOAD_LIMITS.maxFiles + ' 张图片', 'warning');
      return;
    }

    var oversizedFiles = imageFiles.filter(function(f) {
      return f.size > UPLOAD_LIMITS.maxSingleFileBytes;
    });
    if (oversizedFiles.length) {
      showToast('存在超过 ' + formatBytes(UPLOAD_LIMITS.maxSingleFileBytes) + ' 的图片，请压缩后重试', 'warning');
      return;
    }

    var totalBytes = imageFiles.reduce(function(sum, file) {
      return sum + (file.size || 0);
    }, 0);
    if (totalBytes > UPLOAD_LIMITS.maxTotalBytes) {
      showToast('本次上传总大小不能超过 ' + formatBytes(UPLOAD_LIMITS.maxTotalBytes), 'warning');
      return;
    }

    showToast('正在上传 ' + imageFiles.length + ' 张图片...');
    try {
      var token = localStorage.getItem('auth_token') || '';
      var payload = [];
      var compressedCount = 0;
      for (var i = 0; i < imageFiles.length; i += 1) {
        var prepared = await window.buildUploadPayloadItem(imageFiles[i]);
        payload.push({ name: prepared.name, dataUrl: prepared.dataUrl });
        if (prepared.compressed) compressedCount += 1;
      }

      var res = await fetch('/api/upload-images', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token
        },
        body: JSON.stringify({ files: payload, title: 'ImgCopy', folder: 'ImgCopy' })
      });

      if (!res.ok) throw new Error('上传失败');
      var data = await res.json();
      var paths = data.paths || [];

      if (paths.length > 0) {
        var saveScope = getCreateGalleryItemScope();
        var saveRes = await fetch('/api/imgcopy/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
          body: JSON.stringify({ urls: paths, scope: saveScope })
        });
        if (saveRes.ok) {
          var saveData = await saveRes.json();
          clearImgCopyPageCache();
          items = mergeItemsUnique(saveData.items, items);
          showToast(saveScope === 'public' ? '图片已保存到公共图库' : '图片已保存到我的图库', 'success');
        }
        renderImages();
        showToast('成功上传 ' + paths.length + ' 张图片' + (compressedCount ? ('，其中 ' + compressedCount + ' 张已自动优化') : ''), 'success');
      } else {
        showToast('未能获取到上传后的图片路径', 'warning');
      }
    } catch (e) {
      console.error(e);
      showToast('上传失败', 'error');
    }
  };

  var fileInput = document.getElementById('fileInput');
  if (fileInput) {
    fileInput.addEventListener('change', function(e) {
      var files = Array.from(e.target.files || []);
      window.handleUpload(files);
      e.target.value = '';
    });
  }

  document.addEventListener('paste', function(e) {
    var pasteItems = (e.clipboardData || e.originalEvent.clipboardData).items;
    var files = [];
    for (var index in pasteItems) {
      var item = pasteItems[index];
      if (item && item.kind === 'file' && item.type.startsWith('image/')) {
        files.push(item.getAsFile());
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      window.handleUpload(files);
    }
  });

  var dragOverlay = document.getElementById('dragOverlay');

  document.addEventListener('dragenter', function(e) {
    e.preventDefault();
    if (e.dataTransfer.types && e.dataTransfer.types.includes('Files')) {
      dragCounter++;
      if (dragOverlay) dragOverlay.classList.add('active');
    }
  });

  document.addEventListener('dragover', function(e) {
    e.preventDefault();
  });

  document.addEventListener('dragleave', function(e) {
    e.preventDefault();
    dragCounter--;
    if (dragCounter === 0 && dragOverlay) {
      dragOverlay.classList.remove('active');
    }
  });

  document.addEventListener('drop', function(e) {
    e.preventDefault();
    dragCounter = 0;
    if (dragOverlay) dragOverlay.classList.remove('active');

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      var files = Array.from(e.dataTransfer.files).filter(function(f) {
        return f.type.startsWith('image/');
      });
      if (files.length > 0) {
        window.handleUpload(files);
      } else {
        showToast('请拖拽图片文件');
      }
    }
  });
})();
