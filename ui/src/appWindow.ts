/** The window's title says which port its server listens on. The app window (opened with #app) also holds a connection
    open, whose end tells the server the window was closed. */
export function appWindow(location: {port: string; hash: string}, page: {title: string}, Source: new (url: string) => unknown) {
  page.title = location.port ? `Map2Lap (${location.port})` : "Map2Lap";
  if (location.hash === "#app") new Source("/api/alive");
}
