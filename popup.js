document.addEventListener('DOMContentLoaded', () => {
  const captureBtn = document.getElementById('capture-btn');

  captureBtn.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) return;

    if (!tab.url || tab.url.startsWith('chrome://') || tab.url.startsWith('about:')) {
      alert('Cannot capture on this page. Please open a webpage first.');
      window.close();
      return;
    }

    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });
      await chrome.tabs.sendMessage(tab.id, { action: 'startSelection' });
    } catch (e) {
      console.error('Error:', e.message);
    }
    window.close();
  });
});