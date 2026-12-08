/* 註冊 Service Worker（PWA 離線快取與安裝） */
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('Service Worker 註冊失敗：', err);
    });
  });
}
