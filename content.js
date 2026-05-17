(function() {
  'use strict';

  const OCR_API_KEY = 'helloworld';
  const OCR_API_URL = 'https://api.ocr.space/parse/image';

  let isSelecting = false;
  let startX, startY;
  let selectionOverlay = null;
  let selectionRect = null;
  let toastContainer = null;
  let tesseractLoaded = false;
  let tesseractWorker = null;

  async function loadTesseract() {
    if (tesseractLoaded) return true;

    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/tesseract.js@v4.1.1/dist/tesseract.min.js';
      script.onload = () => {
        tesseractLoaded = true;
        resolve(true);
      };
      script.onerror = () => {
        console.error('Failed to load Tesseract.js');
        resolve(false);
      };
      document.head.appendChild(script);
    });
  }

  async function performOCRspace(imageData, isUrl = false) {
    const formData = new FormData();

    if (isUrl) {
      formData.append('url', imageData);
    } else {
      formData.append('base64Image', imageData);
    }

    formData.append('language', 'eng');
    formData.append('isOverlayRequired', 'false');
    formData.append('detectOrientation', 'true');
    formData.append('scale', 'true');
    formData.append('OCREngine', '2');

    const response = await fetch(OCR_API_URL, {
      method: 'POST',
      headers: {
        'apikey': OCR_API_KEY
      },
      body: formData
    });

    if (!response.ok) {
      throw new Error(`OCR.space API error: ${response.status}`);
    }

    const data = await response.json();

    if (data.IsErroredOnProcessing) {
      throw new Error(data.ErrorMessage?.[0] || 'OCR processing failed');
    }

    if (data.ParsedResults && data.ParsedResults.length > 0) {
      return data.ParsedResults[0].ParsedText;
    }

    return '';
  }

  async function performTesseract(imageData) {
    const loaded = await loadTesseract();
    if (!loaded) {
      throw new Error('Failed to load Tesseract.js');
    }

    if (!tesseractWorker) {
      tesseractWorker = await Tesseract.createWorker('eng');
    }

    const result = await tesseractWorker.recognize(imageData);
    return result.data.text;
  }

  async function extractText(imageData, isUrl = false) {
    try {
      return await performOCRspace(imageData, isUrl);
    } catch (error) {
      console.log('OCR.space failed, trying Tesseract:', error.message);

      try {
        return await performTesseract(imageData);
      } catch (tesseractError) {
        console.error('Tesseract also failed:', tesseractError.message);
        throw new Error('Both OCR methods failed');
      }
    }
  }

  function createStyles() {
    if (document.getElementById('snapocr-styles')) return;

    const style = document.createElement('style');
    style.id = 'snapocr-styles';
    style.textContent = `
      #snapocr-overlay {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.5);
        z-index: 2147483646;
        cursor: crosshair;
      }

      #snapocr-selection {
        position: absolute;
        border: 2px solid #3b82f6;
        background: rgba(59, 130, 246, 0.1);
        pointer-events: none;
      }

      .snapocr-toast {
        position: fixed;
        top: 20px;
        right: 20px;
        background: #1f2937;
        color: #fff;
        padding: 12px 16px;
        border-radius: 8px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        font-size: 14px;
        z-index: 2147483647;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
        display: flex;
        align-items: center;
        gap: 10px;
        animation: snapocr-fadeIn 0.2s ease-out;
      }

      .snapocr-toast.success {
        border-left: 4px solid #10b981;
      }

      .snapocr-toast.error {
        border-left: 4px solid #ef4444;
      }

      .snapocr-toast.warning {
        border-left: 4px solid #f59e0b;
      }

      @keyframes snapocr-fadeIn {
        from { opacity: 0; transform: translateX(20px); }
        to { opacity: 1; transform: translateX(0); }
      }

      @keyframes snapocr-fadeOut {
        from { opacity: 1; }
        to { opacity: 0; }
      }

      #snapocr-loading {
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: #1f2937;
        padding: 20px 30px;
        border-radius: 12px;
        color: #fff;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        font-size: 14px;
        z-index: 2147483647;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
      }

      #snapocr-loading .spinner {
        width: 24px;
        height: 24px;
        border: 3px solid #374151;
        border-top: 3px solid #3b82f6;
        border-radius: 50%;
        animation: spin 1s linear infinite;
        margin: 0 auto 12px;
      }

      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
    `;
    document.head.appendChild(style);
  }

  function createToast(message, type = 'success') {
    if (toastContainer) {
      toastContainer.remove();
    }

    toastContainer = document.createElement('div');
    toastContainer.className = `snapocr-toast ${type}`;
    toastContainer.textContent = message;
    document.body.appendChild(toastContainer);

    setTimeout(() => {
      toastContainer.style.animation = 'snapocr-fadeOut 0.5s ease-out forwards';
      setTimeout(() => {
        if (toastContainer) {
          toastContainer.remove();
          toastContainer = null;
        }
      }, 500);
    }, 3000);
  }

  function showLoading() {
    const loading = document.createElement('div');
    loading.id = 'snapocr-loading';
    loading.innerHTML = '<div class="spinner"></div>Processing...';
    document.body.appendChild(loading);
    return loading;
  }

  function startSelection() {
    createStyles();

    selectionOverlay = document.createElement('div');
    selectionOverlay.id = 'snapocr-overlay';
    document.body.appendChild(selectionOverlay);

    selectionRect = document.createElement('div');
    selectionRect.id = 'snapocr-selection';
    selectionOverlay.appendChild(selectionRect);

    selectionOverlay.addEventListener('mousedown', onMouseDown);
    selectionOverlay.addEventListener('mousemove', onMouseMove);
    selectionOverlay.addEventListener('mouseup', onMouseUp);
    selectionOverlay.addEventListener('keydown', onKeyDown);
    selectionOverlay.tabIndex = 0;
    selectionOverlay.focus();
  }

  function onMouseDown(e) {
    if (e.button !== 0) {
      cancelSelection();
      return;
    }
    isSelecting = true;
    startX = e.clientX;
    startY = e.clientY;
    selectionRect.style.left = `${startX}px`;
    selectionRect.style.top = `${startY}px`;
    selectionRect.style.width = '0px';
    selectionRect.style.height = '0px';
    selectionRect.style.display = 'block';
  }

  function onMouseMove(e) {
    if (!isSelecting) return;

    const currentX = e.clientX;
    const currentY = e.clientY;

    const left = Math.min(startX, currentX);
    const top = Math.min(startY, currentY);
    const width = Math.abs(currentX - startX);
    const height = Math.abs(currentY - startY);

    selectionRect.style.left = `${left}px`;
    selectionRect.style.top = `${top}px`;
    selectionRect.style.width = `${width}px`;
    selectionRect.style.height = `${height}px`;
  }

  async function cropImage(dataUrl, rect, scale) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = rect.width;
        canvas.height = rect.height;

        const ctx = canvas.getContext('2d');
        ctx.drawImage(
          img,
          rect.x * scale,
          rect.y * scale,
          rect.width * scale,
          rect.height * scale,
          0,
          0,
          rect.width,
          rect.height
        );

        resolve(canvas.toDataURL('image/png'));
      };
      img.src = dataUrl;
    });
  }

  async function onMouseUp(e) {
    if (!isSelecting) return;
    isSelecting = false;

    const rect = selectionRect.getBoundingClientRect();

    if (rect.width < 10 || rect.height < 10) {
      createToast('⚠️ Selection too small', 'warning');
      cancelSelection();
      return;
    }

    const loading = showLoading();
    const scale = window.devicePixelRatio || 1;

    try {
      const captureResponse = await new Promise((resolve, reject) => {
        chrome.runtime.sendMessage({
          action: 'captureTab',
          rect: {
            x: rect.left,
            y: rect.top,
            width: rect.width,
            height: rect.height
          },
          scale: scale
        }, (response) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
          } else {
            resolve(response);
          }
        });
      });

      if (captureResponse.error) {
        loading.remove();
        createToast(`❌ ${captureResponse.error}`, 'error');
        cancelSelection();
        return;
      }

      const croppedImage = await cropImage(
        captureResponse.capturedImage,
        captureResponse.rect,
        captureResponse.scale
      );

      const text = await extractText(croppedImage, false);

      loading.remove();

      if (text && text.trim()) {
        await navigator.clipboard.writeText(text);
        const charCount = text.length;
        createToast(`✅ Text copied! (${charCount} chars)`, 'success');
      } else {
        createToast('⚠️ No text detected', 'warning');
      }
    } catch (error) {
      loading.remove();
      createToast(`❌ ${error.message}`, 'error');
    }

    cancelSelection();
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') {
      cancelSelection();
    }
  }

  function cancelSelection() {
    if (selectionOverlay) {
      selectionOverlay.remove();
      selectionOverlay = null;
      selectionRect = null;
    }
  }

  async function handleOCRRequest(imageData, isUrl) {
    const loading = showLoading();

    try {
      const text = await extractText(imageData, isUrl);

      if (text && text.trim()) {
        await navigator.clipboard.writeText(text);
        const charCount = text.length;
        createToast(`✅ Text copied! (${charCount} chars)`, 'success');
      } else {
        createToast('⚠️ No text detected', 'warning');
      }
    } catch (error) {
      createToast(`❌ ${error.message}`, 'error');
    }

    loading.remove();
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'startSelection') {
      startSelection();
      return;
    }

    if (message.action === 'showResult') {
      const charCount = message.text.length;
      createToast(`✅ Text copied! (${charCount} chars)`, 'success');
      return;
    }

    if (message.action === 'showError') {
      createToast(`❌ ${message.message}`, 'error');
      return;
    }

    if (message.action === 'performOCR') {
      if (message.imageUrl && message.isUrl) {
        handleOCRRequest(message.imageUrl, true);
      } else if (message.imageData) {
        handleOCRRequest(message.imageData, false);
      }
      return;
    }
  });

  console.log('SnapOCR content script loaded');
})();