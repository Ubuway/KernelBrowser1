// webview-preload.js
const { ipcRenderer, contextBridge } = require('electron');

// Безопасный мост для webview
contextBridge.exposeInMainWorld('kernelWebviewAPI', {
  // Отправка событий в основной процесс
  sendToHost: (channel, data) => {
    const validChannels = [
      'title-changed',
      'favicon-changed',
      'loading-state',
      'url-changed',
      'dom-ready',
      'error-occurred',
      'permission-request'
    ];
    
    if (validChannels.includes(channel)) {
      ipcRenderer.sendToHost(channel, data);
    }
  },
  
  // Получение данных от основного процесса
  onMessage: (channel, callback) => {
    const validChannels = ['execute-javascript', 'inject-css', 'scroll-to'];
    
    if (validChannels.includes(channel)) {
      ipcRenderer.on(channel, (event, ...args) => callback(...args));
    }
  }
});

// Мониторинг изменений страницы
document.addEventListener('DOMContentLoaded', () => {
  if (window.kernelWebviewAPI) {
    window.kernelWebviewAPI.sendToHost('dom-ready', {
      title: document.title,
      url: window.location.href,
      readyState: document.readyState
    });
    
    // Сбор информации о фавиконках
    const icons = [];
    document.querySelectorAll('link[rel*="icon"]').forEach(link => {
      if (link.href) {
        icons.push({
          url: link.href,
          sizes: link.sizes,
          type: link.type
        });
      }
    });
    
    if (icons.length > 0) {
      window.kernelWebviewAPI.sendToHost('favicon-changed', icons);
    }
  }
});

// Отслеживание изменений title
let lastTitle = '';
const titleObserver = new MutationObserver(() => {
  if (document.title !== lastTitle && window.kernelWebviewAPI) {
    lastTitle = document.title;
    window.kernelWebviewAPI.sendToHost('title-changed', document.title);
  }
});

if (document.head) {
  const titleElement = document.head.querySelector('title');
  if (titleElement) {
    titleObserver.observe(titleElement, { childList: true });
  }
}

// Отслеживание изменения URL (для SPA)
let lastUrl = window.location.href;
const urlObserver = new MutationObserver(() => {
  if (window.location.href !== lastUrl && window.kernelWebviewAPI) {
    lastUrl = window.location.href;
    window.kernelWebviewAPI.sendToHost('url-changed', window.location.href);
  }
});

urlObserver.observe(document.body, {
  childList: true,
  subtree: true
});

// Инжект полезных функций в страницу
window.addEventListener('load', () => {
  // Добавляем стили для улучшения читаемости в Kernel
  const style = document.createElement('style');
  style.textContent = `
    /* Оптимизация для Kernel Browser */
    .kernel-optimized {
      scroll-behavior: smooth;
    }
    
    /* Улучшение фокуса */
    :focus-visible {
      outline: 2px solid #0066ff !important;
      outline-offset: 2px !important;
    }
  `;
  document.head.appendChild(style);
  
  // Добавляем класс для идентификации
  document.documentElement.classList.add('kernel-optimized');
});

// Обработка ошибок
window.addEventListener('error', (event) => {
  if (window.kernelWebviewAPI) {
    window.kernelWebviewAPI.sendToHost('error-occurred', {
      message: event.message,
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
      error: event.error?.toString()
    });
  }
});

window.addEventListener('unhandledrejection', (event) => {
  if (window.kernelWebviewAPI) {
    window.kernelWebviewAPI.sendToHost('error-occurred', {
      type: 'promise-rejection',
      reason: event.reason?.toString()
    });
  }
});

// Оптимизация производительности
if (window.requestIdleCallback) {
  window.requestIdleCallback(() => {
    // Отложенная инициализация не критичных элементов
    const lazyElements = document.querySelectorAll('[data-lazy]');
    lazyElements.forEach(el => {
      el.setAttribute('data-loaded', 'true');
    });
  });
}

// Экспортируем полезные функции
window.__kernel = {
  version: '2.0.0',
  engine: 'blink',
  optimize: () => {
    // Функция для оптимизации страницы
    const images = document.querySelectorAll('img[loading="lazy"]');
    images.forEach(img => {
      if (img.getBoundingClientRect().top < window.innerHeight * 2) {
        img.loading = 'eager';
      }
    });
  },
  getPageInfo: () => {
    return {
      title: document.title,
      url: window.location.href,
      description: document.querySelector('meta[name="description"]')?.content,
      keywords: document.querySelector('meta[name="keywords"]')?.content,
      wordCount: document.body.innerText.split(/\s+/).length,
      images: document.images.length,
      links: document.links.length
    };
  }
};

// Сообщаем о готовности
if (window.kernelWebviewAPI) {
  window.kernelWebviewAPI.sendToHost('loading-state', {
    isLoading: false,
    canGoBack: window.history.length > 1,
    canGoForward: false
  });
}