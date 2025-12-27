const { app, BrowserWindow, ipcMain, session, Menu, Tray, nativeTheme } = require('electron');
const path = require('path');
const url = require('url');
const Store = require('electron-store');

const store = new Store({
  defaults: {
    settings: {
      theme: 'gamer',
      searchEngine: 'bing',
      homepage: 'about:home',
      adblock: true,
      hardwareAcceleration: true,
      autoUpdate: true,
      startup: true,
      webgl: true,
      smoothScrolling: true,
      lowPowerMode: false
    },
    themes: {
      office: {
        name: 'Офисная',
        colors: {
          primary: '#0066ff',
          secondary: '#1a1a2e',
          accent: '#00ccff',
          background: '#ffffff',
          text: '#000000'
        }
      },
      home: {
        name: 'Домашняя',
        colors: {
          primary: '#4CAF50',
          secondary: '#2E7D32',
          accent: '#8BC34A',
          background: '#f5f5f5',
          text: '#333333'
        }
      },
      gamer: {
        name: 'Геймерская',
        colors: {
          primary: '#FF1B6B',
          secondary: '#45CAFF',
          accent: '#00FF88',
          background: '#0a0a1a',
          text: '#ffffff'
        }
      },
      dark: {
        name: 'Темная',
        colors: {
          primary: '#0066ff',
          secondary: '#1a1a2e',
          accent: '#00ccff',
          background: '#0a0a1a',
          text: '#ffffff'
        }
      },
      light: {
        name: 'Светлая',
        colors: {
          primary: '#0066ff',
          secondary: '#f0f0f0',
          accent: '#00aaff',
          background: '#ffffff',
          text: '#000000'
        }
      }
    },
    quickLinks: [
      { name: 'YouTube', url: 'https://youtube.com', icon: 'fab fa-youtube', category: 'entertainment' },
      { name: 'Twitch', url: 'https://twitch.tv', icon: 'fab fa-twitch', category: 'gaming' },
      { name: 'Discord', url: 'https://discord.com', icon: 'fab fa-discord', category: 'social' },
      { name: 'Steam', url: 'https://store.steampowered.com', icon: 'fab fa-steam', category: 'gaming' },
      { name: 'GitHub', url: 'https://github.com', icon: 'fab fa-github', category: 'development' },
      { name: 'Google Drive', url: 'https://drive.google.com', icon: 'fab fa-google-drive', category: 'office' },
      { name: 'Gmail', url: 'https://gmail.com', icon: 'fas fa-envelope', category: 'office' },
      { name: 'Spotify', url: 'https://spotify.com', icon: 'fab fa-spotify', category: 'entertainment' }
    ],
    bookmarks: [],
    history: [],
    sessions: {}
  }
});

let mainWindow = null;
let tray = null;

function createWindow() {
  // Оптимизация производительности
  app.commandLine.appendSwitch('enable-accelerated-2d-canvas', 'true');
  app.commandLine.appendSwitch('enable-gpu-rasterization', 'true');
  app.commandLine.appendSwitch('enable-zero-copy', 'true');
  app.commandLine.appendSwitch('disable-gpu-driver-bug-workarounds', 'true');
  app.commandLine.appendSwitch('ignore-gpu-blocklist', 'true');
  app.commandLine.appendSwitch('enable-native-gpu-memory-buffers', 'true');
  app.commandLine.appendSwitch('max-active-webgl-contexts', '16');
  app.commandLine.appendSwitch('enable-features', 'VaapiVideoDecoder,CanvasOopRasterization,UseSkiaRenderer');
  
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    show: false,
    frame: false,
    titleBarStyle: 'hidden',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webviewTag: true,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: true,
      allowRunningInsecureContent: false,
      experimentalFeatures: true,
      enableBlinkFeatures: 'WebGPU,WebXR,WebXRHandInput,WebXRHitTest',
      scrollBounce: true
    },
    icon: path.join(__dirname, 'assets/icons/icon.png'),
    backgroundColor: '#0a0a1a',
    title: 'Kernel Browser - Powered by Ubuway',
    transparent: false,
    hasShadow: true,
    thickFrame: true,
    autoHideMenuBar: true
  });

  // Настройка сессии
  const ses = session.fromPartition('persist:kernel-main');
  ses.setPermissionRequestHandler((webContents, permission, callback) => {
    const permissions = ['media', 'geolocation', 'notifications', 'midiSysex'];
    callback(permissions.includes(permission));
  });

  mainWindow.loadURL(url.format({
    pathname: path.join(__dirname, 'index.html'),
    protocol: 'file:',
    slashes: true
  }));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    
    // Автоматически открываем DevTools в режиме разработки
    if (process.env.NODE_ENV === 'development') {
      mainWindow.webContents.openDevTools({ mode: 'detach' });
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Оптимизация памяти
  mainWindow.on('focus', () => {
    mainWindow.webContents.setBackgroundThrottling(false);
  });

  mainWindow.on('blur', () => {
    mainWindow.webContents.setBackgroundThrottling(true);
  });
}

function createTray() {
  const iconPath = path.join(__dirname, 'assets/icons/icon.png');
  tray = new Tray(iconPath);
  
  const contextMenu = Menu.buildFromTemplate([
    { label: 'Открыть Kernel', click: () => mainWindow.show() },
    { type: 'separator' },
    { label: 'Новая вкладка', accelerator: 'Ctrl+T', click: () => sendToRenderer('new-tab') },
    { label: 'Новое окно', click: createWindow },
    { type: 'separator' },
    { label: 'Инкогнито', click: () => sendToRenderer('new-incognito-tab') },
    { label: 'Настройки', click: () => sendToRenderer('open-settings') },
    { type: 'separator' },
    { label: 'Диспетчер задач', click: () => sendToRenderer('open-task-manager') },
    { type: 'separator' },
    { label: 'Выход', role: 'quit' }
  ]);

  tray.setToolTip('Kernel Browser');
  tray.setContextMenu(contextMenu);

  tray.on('click', () => {
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
    }
  });
}

function sendToRenderer(channel, data) {
  if (mainWindow) {
    mainWindow.webContents.send(channel, data);
  }
}

function setupIPC() {
  // Настройки
  ipcMain.handle('get-settings', () => store.get('settings'));
  ipcMain.handle('save-settings', (event, settings) => {
    store.set('settings', settings);
    
    // Применяем настройки производительности
    if (mainWindow) {
      mainWindow.webContents.setBackgroundThrottling(settings.lowPowerMode);
    }
    
    return { success: true };
  });
  
  // Темы
  ipcMain.handle('get-themes', () => store.get('themes'));
  ipcMain.handle('set-theme', (event, themeName) => {
    const settings = store.get('settings');
    settings.theme = themeName;
    store.set('settings', settings);
    sendToRenderer('theme-changed', themeName);
    return { success: true };
  });
  
  // Быстрые ссылки
  ipcMain.handle('get-quick-links', () => store.get('quickLinks'));
  ipcMain.handle('add-quick-link', (event, link) => {
    const links = store.get('quickLinks');
    links.push(link);
    store.set('quickLinks', links);
    return { success: true };
  });
  
  // Закладки
  ipcMain.handle('get-bookmarks', () => store.get('bookmarks'));
  ipcMain.handle('add-bookmark', (event, bookmark) => {
    const bookmarks = store.get('bookmarks');
    bookmarks.push(bookmark);
    store.set('bookmarks', bookmarks);
    return { success: true };
  });
  
  // История
  ipcMain.handle('get-history', () => store.get('history'));
  ipcMain.handle('add-history', (event, entry) => {
    const history = store.get('history');
    history.unshift({
      ...entry,
      timestamp: new Date().toISOString(),
      id: Date.now()
    });
    
    if (history.length > 1000) history.length = 1000;
    store.set('history', history);
    return { success: true };
  });
  
  // Сессии вкладок
  ipcMain.handle('save-tab-session', (event, sessionData) => {
    const sessions = store.get('sessions') || {};
    sessions[sessionData.tabId] = sessionData;
    store.set('sessions', sessions);
    return { success: true };
  });
  
  ipcMain.handle('get-tab-session', (event, tabId) => {
    const sessions = store.get('sessions') || {};
    return sessions[tabId] || null;
  });
  
  // Управление окном
  ipcMain.on('window-minimize', () => mainWindow.minimize());
  ipcMain.on('window-maximize', () => {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  });
  ipcMain.on('window-close', () => mainWindow.close());
  ipcMain.on('window-fullscreen', () => {
    mainWindow.setFullScreen(!mainWindow.isFullScreen());
  });
  
  // Навигация
  ipcMain.on('navigate-to', (event, url) => {
    sendToRenderer('navigate', url);
  });
  
  // Управление WebView
  ipcMain.handle('webview-execute-javascript', (event, tabId, code) => {
    const webview = mainWindow.webContents.executeJavaScript(`
      document.querySelector('#webview-${tabId}')?.executeJavaScript(\`${code.replace(/`/g, '\\`')}\`)
    `);
    return webview;
  });
  
  ipcMain.handle('webview-go-back', async (event, tabId) => {
    const result = await mainWindow.webContents.executeJavaScript(`
      const webview = document.querySelector('#webview-${tabId}');
      if (webview && webview.canGoBack()) {
        webview.goBack();
        true;
      } else {
        false;
      }
    `);
    return result;
  });
  
  ipcMain.handle('webview-go-forward', async (event, tabId) => {
    const result = await mainWindow.webContents.executeJavaScript(`
      const webview = document.querySelector('#webview-${tabId}');
      if (webview && webview.canGoForward()) {
        webview.goForward();
        true;
      } else {
        false;
      }
    `);
    return result;
  });
  
  ipcMain.handle('webview-reload', async (event, tabId) => {
    const result = await mainWindow.webContents.executeJavaScript(`
      const webview = document.querySelector('#webview-${tabId}');
      if (webview) {
        webview.reload();
        true;
      } else {
        false;
      }
    `);
    return result;
  });
  
  ipcMain.handle('webview-stop', async (event, tabId) => {
    const result = await mainWindow.webContents.executeJavaScript(`
      const webview = document.querySelector('#webview-${tabId}');
      if (webview) {
        webview.stop();
        true;
      } else {
        false;
      }
    `);
    return result;
  });
  
  // Системная информация
  ipcMain.handle('get-system-info', () => {
    return {
      platform: process.platform,
      arch: process.arch,
      version: process.versions,
      memory: process.getSystemMemoryInfo(),
      cpu: process.getCPUUsage()
    };
  });
  
  // Оптимизация памяти
  ipcMain.handle('optimize-memory', () => {
    if (mainWindow) {
      mainWindow.webContents.forcefullyCrashRenderer();
      return { success: true };
    }
    return { success: false };
  });
}

// Запуск с высоким приоритетом
app.setUserTasks([]);
if (process.platform === 'win32') {
  app.setAppUserModelId('com.ubuway.kernel');
}

app.whenReady().then(() => {
  createWindow();
  createTray();
  setupIPC();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    // Сохраняем состояние
    store.set('lastSession', {
      timestamp: new Date().toISOString(),
      windowState: mainWindow?.getBounds()
    });
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) createWindow();
});

// Обработка ошибок
process.on('uncaughtException', (error) => {
  console.error('Необработанная ошибка:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Необработанный промис:', reason);
});