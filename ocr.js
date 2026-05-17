const OCR_API_KEY = 'helloworld';
const OCR_API_URL = 'https://api.ocr.space/parse/image';

let tesseractLoaded = false;
let tesseractWorker = null;

async function loadTesseract() {
  if (tesseractLoaded) return true;

  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/tesseract.js@v4.0.2/dist/tesseract.min.js';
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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { extractText, performOCRspace, performTesseract };
}