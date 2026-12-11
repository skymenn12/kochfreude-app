const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');

let mainWindow;
const dataFile = path.join(app.getPath('userData'), 'kochfreude-data.json');

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 650,
    backgroundColor: '#e8dfd0',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));
}

app.whenReady().then(() => {
  createWindow();
  if (app.isPackaged) autoUpdater.checkForUpdatesAndNotify().catch(() => {});
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

ipcMain.handle('app-version', () => app.getVersion());
ipcMain.handle('load-data', () => {
  try { return JSON.parse(fs.readFileSync(dataFile, 'utf8')); } catch { return null; }
});
ipcMain.handle('save-data', (_event, data) => {
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2), 'utf8');
  return true;
});
ipcMain.handle('check-for-updates', async () => {
  if (!app.isPackaged) return { status: 'development' };
  const result = await autoUpdater.checkForUpdates();
  return { status: 'checked', version: result?.updateInfo?.version || null };
});
ipcMain.handle('open-external', (_event, url) => shell.openExternal(url));

autoUpdater.on('update-available', () => mainWindow?.webContents.send('update-status', { status: 'available' }));
autoUpdater.on('update-downloaded', () => mainWindow?.webContents.send('update-status', { status: 'downloaded' }));
autoUpdater.on('error', () => mainWindow?.webContents.send('update-status', { status: 'error' }));
