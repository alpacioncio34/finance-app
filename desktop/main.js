// The desktop app: a window that shows the web build (mobile/dist), read from the disk. It never uses the network.
const { app, BrowserWindow, Menu, net, protocol, session } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

// The user's data belongs to this address and lives in this folder. Changing either one makes their data disappear.
const SCHEME = 'finance';
const HOME = `${SCHEME}://app/`;
app.setPath('userData', path.join(app.getPath('appData'), 'finance-app'));

const resources = app.isPackaged ? process.resourcesPath : null;
const WEB = resources ? path.join(resources, 'web') : path.join(__dirname, '../mobile/dist');
const ICON = resources ? path.join(resources, 'icon.png') : path.join(__dirname, 'build/icon.png');

protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

/** A file of the web build. Any other address is a screen of the app, and all screens are the same page. */
function serve(request) {
  const file = path.join(WEB, decodeURIComponent(new URL(request.url).pathname));
  const exists = file.startsWith(WEB + path.sep) && fs.statSync(file, { throwIfNoEntry: false })?.isFile();
  return net.fetch(pathToFileURL(exists ? file : path.join(WEB, 'index.html')).href);
}

const boundsFile = () => path.join(app.getPath('userData'), 'window.json');

function savedBounds() {
  try {
    const { width, height } = JSON.parse(fs.readFileSync(boundsFile(), 'utf8'));
    if (width >= 380 && height >= 500) return { width, height };
  } catch {
    // First run, or an unreadable file: use the default size
  }
  return { width: 1200, height: 820 };
}

let win = null;

function openWindow() {
  win = new BrowserWindow({
    ...savedBounds(),
    minWidth: 380,
    minHeight: 500,
    title: 'Finance',
    icon: ICON,
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  // Stay inside the app
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(HOME)) event.preventDefault();
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  // Changes reach the disk a few seconds late. Don't wait when the user moves on to something else
  win.on('blur', () => session.defaultSession.flushStorageData());
  win.on('close', () => {
    session.defaultSession.flushStorageData();
    try {
      fs.writeFileSync(boundsFile(), JSON.stringify(win.getNormalBounds()));
    } catch {
      // Only the window size is lost
    }
  });
  win.on('closed', () => (win = null));
  win.loadURL(HOME);
}

// Two copies running at once could overwrite each other's data: a second launch shows the first window instead
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return openWindow();
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
  app.on('activate', () => {
    if (!win) openWindow();
  });
  app.whenReady().then(() => {
    protocol.handle(SCHEME, serve);
    session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) => callback(permission === 'persistent-storage'));
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : [{ label: 'File', submenu: [{ role: 'quit' }] }]),
        { role: 'editMenu' },
        { label: 'View', submenu: [{ role: 'reload' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
      ]),
    );
    openWindow();
  });
}
