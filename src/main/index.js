
import { app, BrowserWindow, ipcMain, globalShortcut, dialog } from 'electron';
// import store from '../renderer/store'

/**
 * Set `__static` path to static files in production
 */
if (process.env.NODE_ENV !== 'development') {
  global.__static = require('path')
    .join(__dirname, '/static')
    .replace(/\\/g, '\\\\');
}

let mainWindow;
const winURL = process.env.NODE_ENV === 'development'
  ? `http://localhost:9080`
  : `file://${__dirname}/index.html`;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 950,
    useContentSize: true,
    backgroundColor: '#e2e8f0',
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      devTools: true,
      nodeIntegration: true,
      nodeIntegrationInWorker: true,
      enableRemoteModule: true,
    },
  });

  mainWindow.loadURL(winURL);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerKeyboardShortcuts() {
  globalShortcut.register('CommandOrControl+Left', () => {
    const window = BrowserWindow.getFocusedWindow();
    if (window) {
      window.webContents.executeJavaScript('window.history.back()');
    }
  });

  globalShortcut.register('CommandOrControl+Right', () => {
    const window = BrowserWindow.getFocusedWindow();
    if (window) {
      window.webContents.executeJavaScript('window.history.forward()');
    }
  });

  globalShortcut.register('CommandOrControl+F', () => {
    const window = BrowserWindow.getFocusedWindow();
    if (window) {
      window.webContents.executeJavaScript(`
        window.dispatchEvent(new Event('open-search'))
      `);
    }
  });
}

// broadcast Vuex mutations
ipcMain.on('login', (event, user) => {
  BrowserWindow.getAllWindows().forEach(window => {
    window.webContents.send('login', user);
  });
});

app.on('ready', () => {
  createWindow();
  registerKeyboardShortcuts();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  // sequelize.close()
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

/*
import { autoUpdater } from 'electron-updater'

autoUpdater.on('update-downloaded', () => {
  autoUpdater.quitAndInstall()
})

app.on('ready', () => {
  if (process.env.NODE_ENV === 'production') autoUpdater.checkForUpdates()
})
*/
