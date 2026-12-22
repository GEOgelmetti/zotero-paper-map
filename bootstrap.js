var registration;
var maps = new Map();

function startup({ rootURI }) {
  const manager = Components.classes["@mozilla.org/addons/addon-manager-startup;1"]
    .getService(Components.interfaces.amIAddonManagerStartup);
  registration = manager.registerChrome(Services.io.newURI(rootURI + "manifest.json"),
    [["content", "papermap", rootURI + "content/"]]);
  for (const window of Zotero.getMainWindows()) onMainWindowLoad({ window });
}

function onMainWindowLoad({ window }) {
  const doc = window.document;
  const menu = doc.getElementById("menu_ToolsPopup");
  if (!menu || doc.getElementById("paper-map-command")) return;
  const entry = doc.createXULElement("menuitem");
  entry.id = "paper-map-command";
  entry.setAttribute("label", "Paper Map");
  entry.addEventListener("command", () => {
    const previous = maps.get(window);
    if (previous && !previous.closed) {
      previous.focus();
      previous.reloadMap?.();
      return;
    }
    const map = window.openDialog("chrome://papermap/content/map.html", "_blank",
      "chrome,dialog=no,resizable,centerscreen,width=1190,height=760", Zotero, window);
    maps.set(window, map);
  });
  menu.appendChild(entry);
}

function onMainWindowUnload({ window }) {
  window.document.getElementById("paper-map-command")?.remove();
  maps.get(window)?.close();
  maps.delete(window);
}

function shutdown(data, reason) {
  if (reason === APP_SHUTDOWN) return;
  for (const window of Zotero.getMainWindows()) onMainWindowUnload({ window });
  registration?.destruct();
  registration = null;
}
function install() {}
function uninstall() {}
