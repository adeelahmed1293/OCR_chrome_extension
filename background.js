try {
  chrome.contextMenus?.create({
    id: 'extractImageText',
    title: '📋 Extract Text from Image',
    contexts: ['image']
  });
} catch (e) {
  // Context menu already exists
}

chrome.contextMenus?.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'extractImageText') {
    const imageUrl = info.srcUrl;

    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });
      await chrome.tabs.sendMessage(tab.id, {
        action: 'performOCR',
        imageUrl: imageUrl,
        isUrl: true
      });
    } catch (error) {
      console.error('Failed to send message to content script:', error.message);
    }
  }
});

chrome.commands?.onCommand.addListener(async (command) => {
  if (command === 'capture-area') {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.url && !tab.url.startsWith('chrome://')) {
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['content.js']
        });
        await chrome.tabs.sendMessage(tab.id, { action: 'startSelection' });
      } catch (error) {
        console.error('Failed to send message:', error.message);
      }
    }
  }
});

chrome.action?.onClicked?.addListener(async (tab) => {
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js']
    });
    await chrome.tabs.sendMessage(tab.id, { action: 'startSelection' });
  } catch (error) {
    console.error('Failed to send message:', error.message);
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'captureTab') {
    const tab = sender.tab;
    if (!tab || !tab.id) {
      sendResponse({ error: 'No active tab found' });
      return;
    }

    chrome.tabs.get(tab.id, (targetTab) => {
      if (chrome.runtime.lastError) {
        sendResponse({ error: chrome.runtime.lastError.message });
        return;
      }

      chrome.tabs.captureVisibleTab(targetTab.windowId, {
        format: 'png',
        quality: 100
      }, (dataUrl) => {
        if (chrome.runtime.lastError) {
          sendResponse({ error: chrome.runtime.lastError.message });
          return;
        }

        if (!dataUrl) {
          sendResponse({ error: 'Failed to capture tab' });
          return;
        }

        sendResponse({
          capturedImage: dataUrl,
          rect: message.rect,
          scale: message.scale || 1
        });
      });
    });
    return true;
  }
});