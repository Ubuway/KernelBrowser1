// Kernel Browser - Powered by Ubuway
// ВЕРСИЯ 2.0 С WebView И ОПТИМИЗАЦИЕЙ

const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
const isElectron = window.isElectron || false;

const browserState = {
    tabs: [],
    currentTabId: null,
    tabCounter: 0,
    searchEngine: "bing",
    performance: {
        memory: {
            total: 0,
            used: 0
        },
        tabsLoaded: 0,
        lastCleanup: Date.now()
    }
};

const searchEngines = {
    bing: {
        url: "https://www.bing.com/search?q=",
        name: "Bing",
        icon: "fab fa-microsoft"
    },
    duckduckgo: {
        url: "https://duckduckgo.com/?q=",
        name: "DuckDuckGo",
        icon: "fas fa-search"
    },
    google: {
        url: "https://www.google.com/search?q=",
        name: "Google",
        icon: "fab fa-google"
    },
    yandex: {
        url: "https://yandex.ru/search/?text=",
        name: "Яндекс",
        icon: "fab fa-yandex"
    }
};

const quickLinks = [
    { name: "YouTube", url: "https://www.youtube.com", icon: "fab fa-youtube", color: "#FF0000" },
    { name: "Bing", url: "https://bing.com", icon: "fab fa-microsoft", color: "#008373" },
    { name: "Google", url: "https://google.com", icon: "fab fa-google", color: "#4285F4" },
    { name: "VK", url: "https://vk.com", icon: "fab fa-vk", color: "#0077FF" },
    { name: "GitHub", url: "https://github.com", icon: "fab fa-github", color: "#181717" },
    { name: "Яндекс", url: "https://yandex.ru", icon: "fab fa-yandex", color: "#FF0000" },
    { name: "Twitch", url: "https://twitch.tv", icon: "fab fa-twitch", color: "#9146FF" },
    { name: "Discord", url: "https://discord.com", icon: "fab fa-discord", color: "#5865F2" }
];

// Инициализация
document.addEventListener('DOMContentLoaded', async function() {
    console.log('🚀 Kernel Browser 2.0 запускается...');
    
    const loadingScreen = document.getElementById('loadingScreen');
    const browserContainer = document.getElementById('browserContainer');
    
    // Загружаем настройки
    await loadSettings();
    
    // Создаем первую вкладку
    createNewTab();
    setupEventListeners();
    
    // Показываем браузер быстрее
    setTimeout(function() {
        if (loadingScreen) {
            loadingScreen.style.opacity = '0';
            setTimeout(() => {
                loadingScreen.style.display = 'none';
                if (browserContainer) {
                    browserContainer.style.display = 'flex';
                }
                updateStatus('Браузер готов');
                
                // Запускаем мониторинг производительности
                startPerformanceMonitoring();
            }, 300);
        }
    }, 400);
});

async function loadSettings() {
    if (isElectron && window.kernelAPI) {
        try {
            const settings = await window.kernelAPI.getSettings();
            browserState.searchEngine = settings.searchEngine || "bing";
        } catch (e) {
            console.warn('Не удалось загрузить настройки:', e);
        }
    } else {
        const savedEngine = localStorage.getItem('kernel-search-engine');
        if (savedEngine && searchEngines[savedEngine]) {
            browserState.searchEngine = savedEngine;
        }
    }
    
    const select = document.getElementById('searchEngineSelect');
    if (select) {
        select.value = browserState.searchEngine;
    }
}

function setupEventListeners() {
    const urlInput = document.getElementById('urlInput');
    
    if (urlInput) {
        urlInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                navigateCurrentTab(this.value);
            }
        });
        
        urlInput.addEventListener('focus', function() {
            this.select();
        });
        
        setTimeout(() => {
            if (!isMobile) urlInput.focus();
        }, 100);
    }
    
    // Мобильные жесты
    if (isMobile) {
        setupMobileGestures();
    }
    
    // Горячие клавиши
    document.addEventListener('keydown', function(e) {
        if (e.ctrlKey && e.key === 't') {
            e.preventDefault();
            createNewTab();
        }
        if (e.ctrlKey && e.key === 'w') {
            e.preventDefault();
            closeCurrentTab();
        }
        if (e.ctrlKey && e.key === 'Tab') {
            e.preventDefault();
            if (e.shiftKey) {
                switchToPrevTab();
            } else {
                switchToNextTab();
            }
        }
        if (e.key === 'F5') {
            e.preventDefault();
            reloadCurrentTab();
        }
        if (e.ctrlKey && e.key === 'F5') {
            e.preventDefault();
            hardReloadCurrentTab();
        }
        if (e.ctrlKey && e.key === 'l') {
            e.preventDefault();
            urlInput?.focus();
            urlInput?.select();
        }
        if (e.ctrlKey && e.key === 'h') {
            e.preventDefault();
            goHome();
        }
    });
    
    // Контекстное меню для вкладок
    document.addEventListener('contextmenu', function(e) {
        const tab = e.target.closest('.tab');
        if (tab) {
            e.preventDefault();
            showTabContextMenu(tab, e.clientX, e.clientY);
        }
    });
}

function setupMobileGestures() {
    let startX = 0;
    const tabsContainer = document.getElementById('tabsContainer');
    
    if (tabsContainer) {
        tabsContainer.addEventListener('touchstart', function(e) {
            startX = e.touches[0].clientX;
        });
        
        tabsContainer.addEventListener('touchend', function(e) {
            const endX = e.changedTouches[0].clientX;
            const diff = startX - endX;
            
            if (Math.abs(diff) > 50) {
                if (diff > 0) {
                    switchToNextTab();
                } else {
                    switchToPrevTab();
                }
            }
        });
    }
}

// ОСНОВНЫЕ ФУНКЦИИ

function createNewTab(url = '', title = 'Новая вкладка', incognito = false) {
    browserState.tabCounter++;
    const tabId = browserState.tabCounter;
    
    const newTab = {
        id: tabId,
        title: title,
        url: url,
        favicon: '',
        history: [],
        historyIndex: -1,
        isLoading: false,
        isStartPage: !url,
        isIncognito: incognito,
        createdAt: Date.now(),
        lastActive: Date.now(),
        memoryUsage: 0
    };
    
    browserState.tabs.push(newTab);
    
    if (browserState.currentTabId === null) {
        browserState.currentTabId = tabId;
    }
    
    createTabElement(tabId, title);
    createTabContent(tabId, incognito);
    
    if (url) {
        navigateInTab(tabId, url);
    }
    
    switchToTab(tabId);
    updateStatus('Новая вкладка создана');
    
    // Мониторинг производительности
    browserState.performance.tabsLoaded++;
    
    return tabId;
}

function createTabElement(tabId, title) {
    const tabsContainer = document.getElementById('tabsContainer');
    if (!tabsContainer) return;
    
    const tabElement = document.createElement('div');
    tabElement.className = 'tab';
    tabElement.dataset.tabId = tabId;
    tabElement.innerHTML = `
        <span class="tab-favicon" id="tabFavicon-${tabId}">
            <i class="fas fa-globe"></i>
        </span>
        <span class="tab-title">${title}</span>
        <button class="tab-close" onclick="closeTab(${tabId})">×</button>
    `;
    
    tabElement.addEventListener('click', function(e) {
        if (!e.target.classList.contains('tab-close')) {
            switchToTab(tabId);
        }
    });
    
    tabsContainer.appendChild(tabElement);
    return tabElement;
}

function createTabContent(tabId, incognito = false) {
    const contentContainer = document.getElementById('contentContainer');
    if (!contentContainer) return;
    
    const tabContent = document.createElement('div');
    tabContent.className = 'tab-content';
    tabContent.id = `tabContent-${tabId}`;
    
    const startPage = document.createElement('div');
    startPage.className = 'start-page';
    startPage.id = `startPage-${tabId}`;
    startPage.innerHTML = `
        <h1>Kernel Browser</h1>
        <p class="powered-by">Powered by Ubuway</p>
        
        <div class="search-container">
            <input type="text" 
                   placeholder="Введите адрес или поисковый запрос..." 
                   id="searchInput-${tabId}"
                   autocomplete="off">
            <button onclick="searchInTab(${tabId})">
                <i class="fas fa-search"></i> Поиск
            </button>
        </div>
        
        ${isElectron ? `
        <div style="margin: 30px 0;">
            <button class="install-main-btn" onclick="showInstallOverlay()" style="
                background: linear-gradient(135deg, #0066ff, #00ccff);
                border: none;
                color: white;
                padding: 18px 40px;
                border-radius: 15px;
                font-size: 22px;
                font-weight: bold;
                cursor: pointer;
                transition: all 0.3s;
                box-shadow: 0 10px 30px rgba(0, 102, 255, 0.3);
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 15px;
            ">
                <i class="fas fa-bolt"></i>
                ⚡️ Установить Kernel ⚡️
                <i class="fas fa-bolt"></i>
            </button>
            <p style="color: #a0a0ff; margin-top: 10px; font-size: 14px;">
                <i class="fas fa-desktop"></i> Создать ярлык на рабочем столе
            </p>
        </div>
        ` : ''}
        
        <div class="quick-links">
            <h3><i class="fas fa-rocket"></i> Быстрые ссылки</h3>
            <div class="links-grid" id="quickLinks-${tabId}"></div>
        </div>
    `;
    
    const searchInput = startPage.querySelector(`#searchInput-${tabId}`);
    if (searchInput) {
        searchInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                searchInTab(tabId);
            }
        });
    }
    
    // Создаем WebView вместо iframe
    let webviewHTML = '';
    
    if (isElectron) {
        const partition = incognito ? `temp:kernel-incognito-${tabId}` : `persist:kernel-${tabId}`;
        webviewHTML = `
            <webview 
                id="webview-${tabId}"
                class="browser-frame"
                style="display: none;"
                partition="${partition}"
                preload="./webview-preload.js"
                webpreferences="
                    contextIsolation=yes,
                    sandbox=yes,
                    nodeIntegration=no,
                    webgl=yes,
                    experimentalFeatures=yes,
                    enableBlinkFeatures=WebGPU,WebXR,
                    scrollBounce=true"
                allowpopups
                allowfullscreen
                disablewebsecurity="${incognito ? 'yes' : 'no'}"
            ></webview>
        `;
    } else {
        // Fallback для веб-версии
        webviewHTML = `
            <iframe 
                id="browserFrame-${tabId}"
                class="browser-frame"
                style="display: none;"
                sandbox="allow-same-origin allow-scripts allow-popups allow-forms"
                referrerpolicy="no-referrer"
                allow="fullscreen"
            ></iframe>
        `;
    }
    
    tabContent.innerHTML += webviewHTML;
    contentContainer.appendChild(tabContent);
    
    // Заполняем быстрые ссылки
    const quickLinksContainer = document.getElementById(`quickLinks-${tabId}`);
    if (quickLinksContainer) {
        quickLinksContainer.innerHTML = '';
        quickLinks.forEach(link => {
            const linkElement = document.createElement('div');
            linkElement.className = 'link';
            linkElement.innerHTML = `
                <i class="${link.icon}" style="color: ${link.color};"></i>
                <span>${link.name}</span>
            `;
            
            linkElement.addEventListener('click', function() {
                navigateInTab(tabId, link.url);
            });
            
            quickLinksContainer.appendChild(linkElement);
        });
    }
    
    // Инициализируем WebView события
    if (isElectron) {
        setTimeout(() => {
            const webview = document.getElementById(`webview-${tabId}`);
            if (webview) {
                setupWebViewEvents(webview, tabId);
            }
        }, 100);
    }
}

function setupWebViewEvents(webview, tabId) {
    webview.addEventListener('did-start-loading', () => {
        onWebViewStartLoading(tabId);
    });
    
    webview.addEventListener('did-stop-loading', () => {
        onWebViewStopLoading(tabId);
    });
    
    webview.addEventListener('page-title-updated', (e) => {
        onWebViewTitleUpdated(tabId, e.title);
    });
    
    webview.addEventListener('page-favicon-updated', (e) => {
        onWebViewFaviconUpdated(tabId, e.favicons);
    });
    
    webview.addEventListener('did-navigate', (e) => {
        onWebViewNavigated(tabId, e.url);
    });
    
    webview.addEventListener('did-navigate-in-page', (e) => {
        onWebViewNavigatedInPage(tabId, e.url);
    });
    
    webview.addEventListener('new-window', (e) => {
        e.preventDefault();
        createNewTab(e.url);
    });
    
    webview.addEventListener('dom-ready', () => {
        onWebViewDOMReady(tabId);
    });
    
    webview.addEventListener('ipc-message', (e) => {
        handleWebViewIPCMessage(tabId, e.channel, e.args);
    });
    
    webview.addEventListener('crashed', () => {
        onWebViewCrashed(tabId);
    });
    
    webview.addEventListener('gpu-crashed', () => {
        onWebViewGPUCrashed(tabId);
    });
}

function onWebViewStartLoading(tabId) {
    const tab = browserState.tabs.find(t => t.id === tabId);
    if (!tab) return;
    
    tab.isLoading = true;
    updateTabTitle(tabId, 'Загрузка...');
    
    const favicon = document.getElementById(`tabFavicon-${tabId}`);
    if (favicon) {
        favicon.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
    }
    
    updateStatus(`Загрузка: ${tab.url ? getDomain(tab.url) : ''}`);
}

function onWebViewStopLoading(tabId) {
    const tab = browserState.tabs.find(t => t.id === tabId);
    if (!tab) return;
    
    tab.isLoading = false;
    tab.lastActive = Date.now();
    
    updateStatus(`Загружено: ${getDomain(tab.url)}`);
    updateNavButtons(tabId);
    
    // Оптимизация памяти
    optimizeTabMemory(tabId);
}

function onWebViewTitleUpdated(tabId, title) {
    const tab = browserState.tabs.find(t => t.id === tabId);
    if (!tab) return;
    
    tab.title = title || getDomain(tab.url) || 'Без названия';
    updateTabTitle(tabId, tab.title);
    
    if (browserState.currentTabId === tabId) {
        updatePageTitle(tab.title);
    }
}

function onWebViewFaviconUpdated(tabId, favicons) {
    const tab = browserState.tabs.find(t => t.id === tabId);
    if (!tab) return;
    
    if (favicons && favicons.length > 0) {
        tab.favicon = favicons[0];
        updateTabFavicon(tabId, favicons[0]);
    }
}

function onWebViewNavigated(tabId, url) {
    const tab = browserState.tabs.find(t => t.id === tabId);
    if (!tab) return;
    
    if (url !== 'about:blank') {
        // Сохраняем в историю
        if (url && url !== tab.history[tab.historyIndex]) {
            tab.history.push(url);
            tab.historyIndex = tab.history.length - 1;
            
            // Ограничиваем размер истории
            if (tab.history.length > 100) {
                tab.history = tab.history.slice(-100);
                tab.historyIndex = tab.history.length - 1;
            }
        }
        
        tab.url = url;
        tab.isStartPage = false;
        
        if (browserState.currentTabId === tabId) {
            updateUrlBar(url);
        }
    }
}

function onWebViewDOMReady(tabId) {
    const webview = document.getElementById(`webview-${tabId}`);
    if (!webview) return;
    
    // Внедряем оптимизации
    webview.executeJavaScript(`
        // Добавляем класс для Kernel
        document.documentElement.classList.add('kernel-browser');
        
        // Оптимизация изображений
        const images = document.querySelectorAll('img');
        images.forEach(img => {
            if (!img.hasAttribute('loading')) {
                img.setAttribute('loading', 'lazy');
            }
        });
        
        // Оптимизация видео
        const videos = document.querySelectorAll('video');
        videos.forEach(video => {
            video.preload = 'metadata';
        });
    `).catch(() => {});
}

function handleWebViewIPCMessage(tabId, channel, args) {
    switch(channel) {
        case 'title-changed':
            onWebViewTitleUpdated(tabId, args[0]);
            break;
        case 'favicon-changed':
            onWebViewFaviconUpdated(tabId, args[0]);
            break;
        case 'loading-state':
            // Обновление состояния загрузки
            break;
    }
}

function onWebViewCrashed(tabId) {
    console.error(`WebView вкладки ${tabId} упал`);
    
    const webview = document.getElementById(`webview-${tabId}`);
    if (webview) {
        webview.reload();
        updateStatus(`Вкладка восстановлена после сбоя`);
    }
}

function onWebViewGPUCrashed(tabId) {
    console.warn(`GPU для вкладки ${tabId} упал`);
    
    // Пытаемся перезапустить с программной отрисовкой
    const webview = document.getElementById(`webview-${tabId}`);
    if (webview) {
        webview.setAttribute('disablehardwareacceleration', 'true');
        webview.reload();
    }
}

function switchToTab(tabId) {
    const tab = browserState.tabs.find(t => t.id === tabId);
    if (!tab) return;
    
    // Обновляем время активности
    tab.lastActive = Date.now();
    
    // Сохраняем предыдущую активную вкладку
    const prevTab = browserState.tabs.find(t => t.id === browserState.currentTabId);
    if (prevTab) {
        // Оптимизация: выгружаем неактивный WebView
        if (isElectron && prevTab.id !== tabId) {
            const prevWebview = document.getElementById(`webview-${prevTab.id}`);
            if (prevWebview && !prevTab.isStartPage) {
                prevWebview.style.display = 'none';
            }
        }
    }
    
    browserState.currentTabId = tabId;
    
    // Обновляем UI
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    
    const tabElement = document.querySelector(`.tab[data-tab-id="${tabId}"]`);
    const tabContent = document.getElementById(`tabContent-${tabId}`);
    
    if (tabElement) tabElement.classList.add('active');
    if (tabContent) tabContent.classList.add('active');
    
    // Показываем WebView активной вкладки
    if (isElectron && !tab.isStartPage) {
        const webview = document.getElementById(`webview-${tabId}`);
        if (webview) {
            webview.style.display = 'block';
        }
    }
    
    // Обновляем URL-бар и заголовок
    const urlInput = document.getElementById('urlInput');
    if (urlInput) {
        urlInput.value = tab.url || '';
    }
    
    updateNavButtons(tabId);
    updatePageTitle(tab.title);
    updateStatus(`Активна: ${tab.title}`);
    
    // Оптимизация памяти
    optimizeMemory();
}

function switchToNextTab() {
    const tabs = browserState.tabs;
    if (tabs.length <= 1) return;
    
    const currentIndex = tabs.findIndex(t => t.id === browserState.currentTabId);
    const nextIndex = (currentIndex + 1) % tabs.length;
    
    switchToTab(tabs[nextIndex].id);
}

function switchToPrevTab() {
    const tabs = browserState.tabs;
    if (tabs.length <= 1) return;
    
    const currentIndex = tabs.findIndex(t => t.id === browserState.currentTabId);
    const prevIndex = currentIndex > 0 ? currentIndex - 1 : tabs.length - 1;
    
    switchToTab(tabs[prevIndex].id);
}

function closeTab(tabId) {
    if (browserState.tabs.length <= 1) {
        alert('Нельзя закрыть последнюю вкладку');
        return;
    }
    
    const tabIndex = browserState.tabs.findIndex(t => t.id === tabId);
    if (tabIndex === -1) return;
    
    const tab = browserState.tabs[tabIndex];
    
    // Очищаем ресурсы WebView
    if (isElectron) {
        const webview = document.getElementById(`webview-${tabId}`);
        if (webview) {
            try {
                webview.remove();
            } catch (e) {
                console.warn('Ошибка при удалении WebView:', e);
            }
        }
    }
    
    // Удаляем из состояния
    browserState.tabs.splice(tabIndex, 1);
    
    // Удаляем из DOM
    const tabElement = document.querySelector(`.tab[data-tab-id="${tabId}"]`);
    const tabContent = document.getElementById(`tabContent-${tabId}`);
    
    if (tabElement) tabElement.remove();
    if (tabContent) tabContent.remove();
    
    // Переключаемся на другую вкладку
    if (browserState.currentTabId === tabId) {
        const newTabId = tabIndex > 0 ? browserState.tabs[tabIndex - 1].id : browserState.tabs[0].id;
        switchToTab(newTabId);
    }
    
    updateStatus('Вкладка закрыта');
    browserState.performance.tabsLoaded--;
}

function closeCurrentTab() {
    if (browserState.currentTabId) {
        closeTab(browserState.currentTabId);
    }
}

function navigateCurrentTab(input) {
    if (!browserState.currentTabId) return;
    navigateInTab(browserState.currentTabId, input);
}

function navigateInTab(tabId, input) {
    const tab = browserState.tabs.find(t => t.id === tabId);
    if (!tab) return;
    
    const url = parseInput(input);
    
    if (!url || url === '') {
        // Показать стартовую страницу
        showStartPage(tabId);
        return;
    }
    
    // Скрыть стартовую страницу и показать WebView/iframe
    const startPage = document.getElementById(`startPage-${tabId}`);
    
    if (isElectron) {
        const webview = document.getElementById(`webview-${tabId}`);
        if (startPage && webview) {
            startPage.style.display = 'none';
            webview.style.display = 'block';
            
            try {
                webview.src = url;
            } catch (error) {
                console.error('Ошибка навигации:', error);
                showErrorPage(tabId, url, error.message);
            }
        }
    } else {
        const iframe = document.getElementById(`browserFrame-${tabId}`);
        if (startPage && iframe) {
            startPage.style.display = 'none';
            iframe.style.display = 'block';
            iframe.src = url;
        }
    }
    
    tab.url = url;
    tab.isStartPage = false;
    tab.isLoading = true;
    
    updateTabTitle(tabId, 'Загрузка...');
    updateUrlBar(url);
    updateStatus(`Переход: ${getDomain(url)}`);
}

function showStartPage(tabId) {
    const startPage = document.getElementById(`startPage-${tabId}`);
    const tab = browserState.tabs.find(t => t.id === tabId);
    
    if (startPage && tab) {
        startPage.style.display = 'flex';
        
        if (isElectron) {
            const webview = document.getElementById(`webview-${tabId}`);
            if (webview) {
                webview.style.display = 'none';
                webview.src = 'about:blank';
            }
        } else {
            const iframe = document.getElementById(`browserFrame-${tabId}`);
            if (iframe) {
                iframe.style.display = 'none';
                iframe.src = 'about:blank';
            }
        }
        
        tab.isStartPage = true;
        tab.url = '';
        updateTabTitle(tabId, 'Новая вкладка');
        updateUrlBar('');
        
        // Фокус на поле поиска
        const searchInput = document.getElementById(`searchInput-${tabId}`);
        if (searchInput) {
            searchInput.focus();
        }
    }
}

function parseInput(input) {
    if (!input || input.trim() === '') return '';
    
    input = input.trim();
    
    if (input === 'about:blank' || input === 'about:home') return '';
    
    // Проверяем, это ли поисковый запрос
    if (isSearchQuery(input)) {
        const engine = searchEngines[browserState.searchEngine];
        if (engine) {
            return engine.url + encodeURIComponent(input);
        }
    }
    
    // Проверяем, это ли URL
    if (isValidUrl(input)) {
        if (!input.startsWith('http://') && !input.startsWith('https://')) {
            return 'https://' + input;
        }
        return input;
    }
    
    // По умолчанию - поиск
    const engine = searchEngines[browserState.searchEngine];
    return engine.url + encodeURIComponent(input);
}

function isSearchQuery(input) {
    // Простой эвристический анализ
    if (input.includes(' ')) return true;
    if (input.includes('?')) return false;
    if (input.includes('.') && !input.includes(' ')) {
        return !isValidUrl(input);
    }
    return true;
}

function isValidUrl(string) {
    if (string.includes(' ')) return false;
    
    try {
        new URL(string);
        return true;
    } catch {
        // Проверяем домен
        const domainRegex = /^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9](?:\.[a-zA-Z]{2,})+$/;
        if (domainRegex.test(string)) {
            return true;
        }
        
        // Проверяем localhost и IP
        const localRegex = /^(localhost|\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})(:\d+)?$/;
        return localRegex.test(string);
    }
}

function searchInTab(tabId) {
    const searchInput = document.getElementById(`searchInput-${tabId}`);
    if (!searchInput) return;
    
    const query = searchInput.value.trim();
    if (!query) return;
    
    navigateInTab(tabId, query);
}

function searchCurrent() {
    const urlInput = document.getElementById('urlInput');
    if (!urlInput) return;
    
    navigateCurrentTab(urlInput.value);
}

function goBack() {
    if (!isElectron || !window.kernelAPI) {
        // Fallback для веб-версии
        const tab = browserState.tabs.find(t => t.id === browserState.currentTabId);
        if (!tab || tab.historyIndex < 0) return;
        
        tab.historyIndex--;
        const url = tab.history[tab.historyIndex];
        
        if (url) {
            navigateInTab(tab.id, url);
        }
        
        updateNavButtons();
        return;
    }
    
    // Используем WebView API
    if (browserState.currentTabId) {
        window.kernelAPI.webviewGoBack(browserState.currentTabId)
            .then(success => {
                if (success) {
                    updateStatus('Назад');
                }
            });
    }
}

function goForward() {
    if (!isElectron || !window.kernelAPI) {
        // Fallback для веб-версии
        const tab = browserState.tabs.find(t => t.id === browserState.currentTabId);
        if (!tab || tab.historyIndex >= tab.history.length - 1) return;
        
        tab.historyIndex++;
        const url = tab.history[tab.historyIndex];
        
        if (url) {
            navigateInTab(tab.id, url);
        }
        
        updateNavButtons();
        return;
    }
    
    // Используем WebView API
    if (browserState.currentTabId) {
        window.kernelAPI.webviewGoForward(browserState.currentTabId)
            .then(success => {
                if (success) {
                    updateStatus('Вперед');
                }
            });
    }
}

function reload() {
    if (!isElectron || !window.kernelAPI) {
        // Fallback для веб-версии
        const tab = browserState.tabs.find(t => t.id === browserState.currentTabId);
        if (!tab || !tab.url) return;
        
        const browserFrame = document.getElementById(`browserFrame-${tab.id}`);
        if (browserFrame && browserFrame.src) {
            browserFrame.src = browserFrame.src;
            updateStatus('Обновление...');
            tab.isLoading = true;
        }
        return;
    }
    
    // Используем WebView API
    if (browserState.currentTabId) {
        window.kernelAPI.webviewReload(browserState.currentTabId);
        updateStatus('Обновление...');
    }
}

function hardReloadCurrentTab() {
    if (!isElectron || !window.kernelAPI) {
        reload();
        return;
    }
    
    // Жесткая перезагрузка с очисткой кэша
    if (browserState.currentTabId) {
        window.kernelAPI.webviewExecuteJavaScript(
            browserState.currentTabId,
            'location.reload(true);'
        ).then(() => {
            updateStatus('Жесткая перезагрузка...');
        });
    }
}

function reloadCurrentTab() {
    reload();
}

function goHome() {
    const tab = browserState.tabs.find(t => t.id === browserState.currentTabId);
    if (!tab) return;
    
    navigateInTab(tab.id, '');
    updateStatus('Домашняя страница');
}

function updateTabTitle(tabId, title) {
    const tabElement = document.querySelector(`.tab[data-tab-id="${tabId}"] .tab-title`);
    if (tabElement) {
        const shortTitle = title.length > 20 ? title.substring(0, 20) + '...' : title;
        tabElement.textContent = shortTitle;
        tabElement.title = title; // Полное название в tooltip
    }
    
    const tab = browserState.tabs.find(t => t.id === tabId);
    if (tab) {
        tab.title = title;
    }
}

function updateTabFavicon(tabId, faviconUrl) {
    const faviconElement = document.getElementById(`tabFavicon-${tabId}`);
    if (!faviconElement) return;
    
    const tab = browserState.tabs.find(t => t.id === tabId);
    if (!tab) return;
    
    if (faviconUrl) {
        tab.favicon = faviconUrl;
        faviconElement.innerHTML = `<img src="${faviconUrl}" onerror="this.style.display='none'; this.parentElement.innerHTML='<i class=\\'fas fa-globe\\'></i>';" style="width: 16px; height: 16px; border-radius: 2px;">`;
    } else {
        faviconElement.innerHTML = '<i class="fas fa-globe"></i>';
    }
}

function updateUrlBar(url) {
    const urlInput = document.getElementById('urlInput');
    if (urlInput) {
        urlInput.value = url || '';
    }
}

function updateNavButtons(tabId = browserState.currentTabId) {
    if (!isElectron || !window.kernelAPI) {
        // Fallback для веб-версии
        const tab = browserState.tabs.find(t => t.id === tabId);
        if (!tab) return;
        
        const backBtn = document.getElementById('backBtn');
        const forwardBtn = document.getElementById('forwardBtn');
        
        if (backBtn) backBtn.disabled = tab.historyIndex < 0;
        if (forwardBtn) forwardBtn.disabled = tab.historyIndex >= tab.history.length - 1;
        return;
    }
    
    // Для WebView проверяем состояние навигации
    if (tabId) {
        const webview = document.getElementById(`webview-${tabId}`);
        if (webview) {
            const backBtn = document.getElementById('backBtn');
            const forwardBtn = document.getElementById('forwardBtn');
            
            if (backBtn) backBtn.disabled = !webview.canGoBack();
            if (forwardBtn) forwardBtn.disabled = !webview.canGoForward();
        }
    }
}

function updatePageTitle(title) {
    const pageTitle = document.getElementById('pageTitle');
    if (pageTitle) {
        pageTitle.textContent = title || 'Kernel Browser';
    }
    
    // Обновляем заголовок страницы
    if (title && title !== 'Новая вкладка') {
        document.title = `${title} - Kernel Browser`;
    } else {
        document.title = 'Kernel Browser - Powered by Ubuway';
    }
}

function updateStatus(message) {
    const statusText = document.getElementById('statusText');
    if (statusText) {
        statusText.textContent = message;
        
        // Автоматически очищаем через 3 секунды
        if (message !== 'Готов' && message !== 'Браузер готов') {
            setTimeout(() => {
                if (statusText.textContent === message) {
                    statusText.textContent = 'Готов';
                }
            }, 3000);
        }
    }
}

function changeSearchEngine(engine) {
    if (searchEngines[engine]) {
        browserState.searchEngine = engine;
        localStorage.setItem('kernel-search-engine', engine);
        
        const select = document.getElementById('searchEngineSelect');
        if (select) {
            select.innerHTML = '';
            Object.keys(searchEngines).forEach(key => {
                const option = document.createElement('option');
                option.value = key;
                option.textContent = searchEngines[key].name;
                if (key === engine) option.selected = true;
                select.appendChild(option);
            });
        }
        
        updateStatus(`Поисковик: ${searchEngines[engine].name}`);
    }
}

function getDomain(url) {
    try {
        if (!url) return '';
        const urlObj = new URL(url.startsWith('http') ? url : 'https://' + url);
        let domain = urlObj.hostname;
        
        // Убираем www
        if (domain.startsWith('www.')) {
            domain = domain.substring(4);
        }
        
        return domain;
    } catch {
        return url || '';
    }
}

// ОПТИМИЗАЦИЯ ПАМЯТИ И ПРОИЗВОДИТЕЛЬНОСТИ

function startPerformanceMonitoring() {
    // Мониторинг использования памяти
    if (window.performance && window.performance.memory) {
        setInterval(() => {
            const memory = window.performance.memory;
            browserState.performance.memory = {
                total: memory.jsHeapSizeLimit,
                used: memory.usedJSHeapSize,
                percent: (memory.usedJSHeapSize / memory.jsHeapSizeLimit) * 100
            };
            
            // Автоматическая очистка при высоком использовании памяти
            if (browserState.performance.memory.percent > 80) {
                optimizeMemory();
            }
            
            // Обновление статуса
            const memoryMB = (memory.usedJSHeapSize / 1024 / 1024).toFixed(1);
            const status = document.getElementById('statusText');
            if (status && browserState.performance.memory.percent > 70) {
                status.textContent = `Память: ${memoryMB}MB (${browserState.performance.memory.percent.toFixed(0)}%)`;
            }
        }, 10000);
    }
    
    // Регулярная оптимизация
    setInterval(optimizeMemory, 30000);
}

function optimizeMemory() {
    const now = Date.now();
    const fiveMinutes = 5 * 60 * 1000;
    
    // Очищаем старые неактивные вкладки
    browserState.tabs.forEach(tab => {
        if (tab.id !== browserState.currentTabId && 
            now - tab.lastActive > fiveMinutes &&
            !tab.isLoading) {
            optimizeTabMemory(tab.id);
        }
    });
    
    // Принудительный сбор мусора (если доступен)
    if (window.gc) {
        window.gc();
    }
    
    browserState.performance.lastCleanup = now;
}

function optimizeTabMemory(tabId) {
    if (!isElectron) return;
    
    const webview = document.getElementById(`webview-${tabId}`);
    if (!webview) return;
    
    try {
        // Очистка кэша и освобождение памяти
        webview.executeJavaScript(`
            // Очистка неиспользуемых ресурсов
            if (window.requestIdleCallback) {
                window.requestIdleCallback(() => {
                    // Очистка таймеров
                    const maxId = setTimeout(() => {}, 0);
                    for (let i = 1; i < maxId; i++) {
                        clearTimeout(i);
                        clearInterval(i);
                    }
                    
                    // Сбор мусора (если доступен)
                    if (window.gc) {
                        window.gc();
                    }
                    
                    // Очистка обработчиков событий
                    const elements = document.querySelectorAll('*');
                    elements.forEach(el => {
                        if (el._kernelListeners) {
                            el._kernelListeners.forEach(listener => {
                                el.removeEventListener(listener.type, listener.handler);
                            });
                            delete el._kernelListeners;
                        }
                    });
                });
            }
        `).catch(() => {});
    } catch (e) {
        console.warn('Ошибка оптимизации вкладки:', e);
    }
}

function showErrorPage(tabId, url, error = '') {
    const webview = document.getElementById(`webview-${tabId}`);
    if (!webview) return;
    
    const errorHtml = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
                body {
                    font-family: 'Segoe UI', system-ui, sans-serif;
                    padding: 40px;
                    text-align: center;
                    background: linear-gradient(135deg, #1a1a2e, #0a0a1a);
                    margin: 0;
                    height: 100vh;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: white;
                }
                .error-box {
                    background: rgba(255, 255, 255, 0.05);
                    padding: 40px;
                    border-radius: 20px;
                    border: 2px solid rgba(255, 68, 68, 0.3);
                    max-width: 600px;
                    backdrop-filter: blur(10px);
                }
                h1 { 
                    color: #ff4444; 
                    margin-bottom: 20px;
                    font-size: 32px;
                }
                h2 {
                    color: #ff6b6b;
                    margin-bottom: 20px;
                }
                .url { 
                    background: rgba(255, 255, 255, 0.1); 
                    padding: 15px; 
                    border-radius: 10px; 
                    margin: 20px 0;
                    word-break: break-all;
                    font-family: monospace;
                    color: #a0a0ff;
                }
                .error-details {
                    background: rgba(255, 68, 68, 0.1);
                    padding: 15px;
                    border-radius: 10px;
                    margin: 20px 0;
                    text-align: left;
                    font-family: monospace;
                    font-size: 14px;
                    color: #ff9999;
                    max-height: 200px;
                    overflow-y: auto;
                }
                .btn-container {
                    display: flex;
                    gap: 10px;
                    justify-content: center;
                    flex-wrap: wrap;
                    margin-top: 30px;
                }
                .btn {
                    background: linear-gradient(135deg, #0066ff, #00ccff);
                    color: white;
                    padding: 12px 24px;
                    border-radius: 10px;
                    text-decoration: none;
                    border: none;
                    cursor: pointer;
                    font-size: 16px;
                    font-weight: bold;
                    transition: all 0.3s;
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                }
                .btn:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 5px 20px rgba(0, 102, 255, 0.3);
                }
                .btn-secondary {
                    background: rgba(255, 255, 255, 0.1);
                    border: 1px solid rgba(255, 255, 255, 0.3);
                }
                .kernel-icon {
                    font-size: 48px;
                    margin-bottom: 20px;
                    color: #00ccff;
                }
            </style>
        </head>
        <body>
            <div class="error-box">
                <div class="kernel-icon">
                    <i class="fas fa-bolt"></i>
                </div>
                <h1>⚠️ Ошибка загрузки</h1>
                <h2>Не удалось загрузить страницу</h2>
                
                <div class="url">${url}</div>
                
                ${error ? `
                <div class="error-details">
                    <strong>Детали ошибки:</strong><br>
                    ${error}
                </div>
                ` : ''}
                
                <div class="btn-container">
                    <button class="btn" onclick="window.location.reload()">
                        <i class="fas fa-redo"></i> Перезагрузить
                    </button>
                    <button class="btn btn-secondary" onclick="window.history.back()">
                        <i class="fas fa-arrow-left"></i> Назад
                    </button>
                    <button class="btn btn-secondary" onclick="window.open('${url}', '_blank')">
                        <i class="fas fa-external-link-alt"></i> Открыть в другом браузере
                    </button>
                </div>
                
                <p style="margin-top: 30px; color: #a0a0ff; font-size: 14px;">
                    <i class="fas fa-info-circle"></i> Kernel Browser 2.0 • Powered by Ubuway
                </p>
            </div>
        </body>
        </html>
    `;
    
    webview.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(errorHtml)}`);
}

function showTabContextMenu(tabElement, x, y) {
    const tabId = tabElement.dataset.tabId;
    const tab = browserState.tabs.find(t => t.id == tabId);
    if (!tab) return;
    
    // Создаем контекстное меню
    const menu = document.createElement('div');
    menu.className = 'context-menu';
    menu.style.cssText = `
        position: fixed;
        left: ${x}px;
        top: ${y}px;
        background: #1a1a2e;
        border: 1px solid rgba(0, 102, 255, 0.3);
        border-radius: 8px;
        padding: 8px 0;
        min-width: 200px;
        z-index: 10000;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
        backdrop-filter: blur(10px);
    `;
    
    const menuItems = [
        { 
            label: 'Обновить вкладку', 
            icon: 'fas fa-redo',
            action: () => reloadCurrentTab(),
            condition: !tab.isStartPage
        },
        { 
            label: 'Дублировать вкладку', 
            icon: 'fas fa-copy',
            action: () => createNewTab(tab.url, `Копия: ${tab.title}`)
        },
        { 
            label: 'Закрыть другие вкладки', 
            icon: 'fas fa-times-circle',
            action: () => closeOtherTabs(tabId)
        },
        { 
            label: 'Закрыть вкладки справа', 
            icon: 'fas fa-arrow-right',
            action: () => closeTabsToRight(tabId)
        },
        { type: 'separator' },
        { 
            label: 'Добавить в закладки', 
            icon: 'fas fa-bookmark',
            action: () => addToBookmarks(tab)
        },
        { 
            label: 'Закрыть', 
            icon: 'fas fa-times',
            action: () => closeTab(tabId)
        }
    ];
    
    menuItems.forEach(item => {
        if (item.type === 'separator') {
            const separator = document.createElement('div');
            separator.style.cssText = `
                height: 1px;
                background: rgba(255, 255, 255, 0.1);
                margin: 8px 0;
            `;
            menu.appendChild(separator);
        } else if (!item.condition || item.condition) {
            const menuItem = document.createElement('div');
            menuItem.className = 'context-menu-item';
            menuItem.style.cssText = `
                padding: 10px 16px;
                color: white;
                cursor: pointer;
                display: flex;
                align-items: center;
                gap: 10px;
                transition: background 0.2s;
            `;
            menuItem.innerHTML = `
                <i class="${item.icon}" style="width: 20px; text-align: center;"></i>
                <span>${item.label}</span>
            `;
            
            menuItem.addEventListener('click', () => {
                item.action();
                document.body.removeChild(menu);
            });
            
            menuItem.addEventListener('mouseenter', () => {
                menuItem.style.background = 'rgba(0, 102, 255, 0.2)';
            });
            
            menuItem.addEventListener('mouseleave', () => {
                menuItem.style.background = 'transparent';
            });
            
            menu.appendChild(menuItem);
        }
    });
    
    document.body.appendChild(menu);
    
    // Закрываем меню при клике вне его
    const closeMenu = (e) => {
        if (!menu.contains(e.target)) {
            document.body.removeChild(menu);
            document.removeEventListener('click', closeMenu);
        }
    };
    
    setTimeout(() => {
        document.addEventListener('click', closeMenu);
    }, 100);
}

function closeOtherTabs(keepTabId) {
    const tabsToClose = browserState.tabs.filter(tab => tab.id != keepTabId);
    tabsToClose.forEach(tab => closeTab(tab.id));
}

function closeTabsToRight(tabId) {
    const tabIndex = browserState.tabs.findIndex(t => t.id == tabId);
    if (tabIndex === -1) return;
    
    const tabsToClose = browserState.tabs.slice(tabIndex + 1);
    tabsToClose.forEach(tab => closeTab(tab.id));
}

function addToBookmarks(tab) {
    if (!tab.url || tab.isStartPage) {
        alert('Нельзя добавить стартовую страницу в закладки');
        return;
    }
    
    if (isElectron && window.kernelAPI) {
        window.kernelAPI.addBookmark({
            url: tab.url,
            title: tab.title,
            favicon: tab.favicon,
            date: new Date().toISOString()
        }).then(() => {
            updateStatus('Добавлено в закладки');
        });
    } else {
        // Fallback для веб-версии
        const bookmarks = JSON.parse(localStorage.getItem('kernel-bookmarks') || '[]');
        bookmarks.push({
            id: Date.now(),
            url: tab.url,
            title: tab.title,
            favicon: tab.favicon,
            date: new Date().toISOString()
        });
        localStorage.setItem('kernel-bookmarks', JSON.stringify(bookmarks));
        updateStatus('Добавлено в закладки');
    }
}

// Управление окном (для Electron)
function minimize() {
    if (isElectron && window.kernelAPI) {
        window.kernelAPI.minimizeWindow();
    } else {
        updateStatus('Минимизировано (веб-версия)');
    }
}

function maximize() {
    if (isElectron && window.kernelAPI) {
        window.kernelAPI.maximizeWindow();
    } else {
        updateStatus('Максимизировано (веб-версия)');
    }
}

function closeApp() {
    if (isElectron && window.kernelAPI) {
        window.kernelAPI.closeWindow();
    } else {
        if (confirm('Закрыть Kernel Browser?')) {
            document.body.innerHTML = `
                <div style="
                    display: flex; 
                    justify-content: center; 
                    align-items: center; 
                    height: 100vh; 
                    background: #0a0a1a; 
                    color: white;
                    flex-direction: column;
                    gap: 20px;
                ">
                    <h1 style="color: #00ccff;">
                        <i class="fas fa-bolt"></i> Kernel Browser закрыт
                    </h1>
                    <p>Обновите страницу чтобы перезапустить</p>
                </div>
            `;
        }
    }
}

// PWA функции (оставлены для совместимости)
function showInstallOverlay() {
    if (window.showInstallOverlay) {
        window.showInstallOverlay();
    } else {
        alert('Установка доступна в PWA режиме');
    }
}

// Экспорт функций для глобального использования
window.createNewTab = createNewTab;
window.closeTab = closeTab;
window.navigateCurrentTab = navigateCurrentTab;
window.searchCurrent = searchCurrent;
window.goBack = goBack;
window.goForward = goForward;
window.reloadCurrentTab = reloadCurrentTab;
window.hardReloadCurrentTab = hardReloadCurrentTab;
window.goHome = goHome;
window.changeSearchEngine = changeSearchEngine;
window.minimize = minimize;
window.maximize = maximize;
window.closeApp = closeApp;
window.switchToNextTab = switchToNextTab;
window.switchToPrevTab = switchToPrevTab;
window.closeCurrentTab = closeCurrentTab;
window.searchInTab = searchInTab;
window.navigateInTab = navigateInTab;