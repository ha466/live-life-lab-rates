const { app, BrowserWindow, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

function resolveEntry() {
  const bundled = path.join(__dirname, "..", "www", "index.html");
  if (fs.existsSync(bundled)) return bundled;
  return path.join(__dirname, "..", "index.html");
}

function createWindow() {
  const win = new BrowserWindow({
    width: 520,
    height: 840,
    minWidth: 360,
    minHeight: 580,
    title: "Live Life Lab Rates — Udumalpet",
    backgroundColor: "#0B2C21",
    icon: path.join(__dirname, "..", "icons", "icon-512.png"),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.loadFile(resolveEntry());

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^(https?:|tel:|mailto:)/i.test(url)) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: "deny" };
  });

  win.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith("file://")) {
      event.preventDefault();
      if (/^(https?:|tel:|mailto:)/i.test(url)) {
        shell.openExternal(url).catch(() => {});
      }
    }
  });
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
