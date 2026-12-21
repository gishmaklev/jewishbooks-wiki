
import { app, BrowserWindow, ipcMain } from 'electron';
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
      backgroundThrottling: false,
      nodeIntegration: true,
      nodeIntegrationInWorker: true,
      enableRemoteModule: true,
    },
  });

  registerKeyboardShortcuts(mainWindow);
  mainWindow.loadURL(winURL);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// קיצורי מקשים שפועלים רק בתוך חלון התוכנה, ולא תופסים אותם מתוכנות אחרות
function registerKeyboardShortcuts(window) {
  window.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    let script = null;
    if ((input.control || input.meta) && input.code === 'KeyF') {
      script = "window.dispatchEvent(new Event('open-search'))";
    } else if (input.alt && input.code === 'ArrowLeft') {
      script = 'window.history.back()';
    } else if (input.alt && input.code === 'ArrowRight') {
      script = 'window.history.forward()';
    }
    if (script) {
      event.preventDefault();
      window.webContents.executeJavaScript(script);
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
