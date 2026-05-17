# SnapOCR - Chrome Extension Specification

## Project Overview
- **Project Name**: SnapOCR
- **Type**: Chrome Extension (Manifest V3)
- **Core Functionality**: Extract text from screen regions and images using OCR
- **Target Users**: Anyone who needs to extract text from images, screenshots, or non-selectable text on webpages

## UI/UX Specification

### Layout Structure

**Popup Panel (Result Display)**
- Floating panel, draggable, positioned near selection
- Dimensions: 320px width, auto height (max 400px)
- Contains: editable textarea, action buttons

**Toast Notifications**
- Position: top-right corner of viewport
- Dimensions: auto width, 40px height
- Auto-dismiss: 3 seconds

**Extension Popup**
- Standard Chrome popup: 400px x 500px
- Tabs: "Results" and "Settings"

### Visual Design

**Color Palette**
- Primary: #2563EB (blue)
- Secondary: #1E293B (dark slate)
- Accent: #10B981 (emerald green)
- Background: #0F172A (dark navy)
- Surface: #1E293B (card background)
- Text Primary: #F8FAFC
- Text Secondary: #94A3B8
- Error: #EF4444
- Warning: #F59E0B
- Success: #10B981

**Typography**
- Font Family: 'Segoe UI', system-ui, sans-serif
- Heading: 16px bold
- Body: 14px regular
- Small: 12px

**Selection Overlay**
- Background: rgba(0, 0, 0, 0.5) dimmed overlay
- Selection border: 2px solid #2563EB
- Selection fill: rgba(37, 99, 235, 0.1)

**Toast**
- Background: #1E293B
- Border-left: 4px solid #10B981 (success) / #EF4444 (error)
- Border-radius: 8px

### Components

**Result Panel**
- Draggable header with title "Extracted Text"
- Editable textarea (readonly option)
- Button row: "Copy All", "Close"
- Auto-dismiss countdown (10 seconds)

**Context Menu Item**
- Icon: clipboard emoji
- Label: "📋 Extract Text from Image"

**Toast Notification**
- Icon + message + char count
- Fade-in animation (200ms)
- Fade-out animation (500ms after 3s)

## Functionality Specification

### Core Features

**1. Area Selection Tool**
- Trigger: Click extension icon OR keyboard shortcut (Alt+Shift+S)
- Flow:
  1. Page dims with overlay
  2. Cursor changes to crosshair
  3. Click and drag to select region
  4. Show selection rectangle with coordinates
  5. On mouse up: capture, crop, OCR, display result
- Capture method: chrome.tabs.captureVisibleTab with devicePixelRatio

**2. Image Click-to-OCR**
- Right-click any <img> element
- Context menu: "📋 Extract Text from Image"
- Send image URL directly to OCR.space
- Handle both same-origin and cross-origin images

**3. Auto-copy & Display**
- Auto-copy to clipboard on successful OCR
- Show toast notification with char count
- Display in floating panel for review/edit

**4. History**
- Store last 5 extracted texts in chrome.storage.local
- Display in popup history tab
- Click to re-copy any previous result

### OCR Flow

**Primary: OCR.space API**
- Endpoint: https://api.ocr.space/parse/image
- API Key: helloworld (free demo key)
- Support: image URLs and base64
- Languages: auto-detect

**Fallback: Tesseract.js**
- Loaded via CDN: https://unpkg.com/tesseract.js@v4.0.2/dist/tesseract.min.js
- Works offline, no API needed
- Silent fallback if OCR.space fails

### Error Handling
- OCR.space rate limit (500/day): Show warning in popup, enable Tesseract fallback
- Selection too small (<10x10px): "Selection too small" toast
- No text found: "No text detected in this area" toast
- Network error: Auto-retry with Tesseract

### Data Flow
1. User triggers action (selection or right-click)
2. background.js receives message
3. If selection: capture tab, crop to coordinates
4. Send to ocr.js for processing
5. Return result to content.js
6. Show toast and panel
7. Store in history

## File Structure
```
snapocr/
├── manifest.json
├── background.js
├── content.js
├── ocr.js
├── popup.html
├── popup.js
├── styles.css
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── _locales/
    └── en/
        └── messages.json
```

## Permissions Required
- activeTab: Access current tab for capture
- clipboardWrite: Copy extracted text
- contextMenus: Add right-click menu
- scripting: Inject content.js
- storage: Store history and settings

## Acceptance Criteria
- [ ] Extension loads without errors in Chrome
- [ ] Area selection captures correct region and extracts text
- [ ] Right-click context menu appears on images
- [ ] OCR.space returns text for clear images
- [ ] Tesseract.js fallback works when API fails
- [ ] Toast shows correct character count
- [ ] Result panel is editable and copyable
- [ ] History stores last 5 results
- [ ] Works on YouTube video pages
- [ ] Keyboard shortcut (Alt+Shift+S) triggers selection mode
