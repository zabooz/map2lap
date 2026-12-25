"""The page in a window of its own: Chrome, Edge or Brave in app mode (no tabs, no address bar), with a profile of
Map2Lap's. The 3D view then has the graphics card: in the user's own browser hardware acceleration may be off, and the
Editor draws on the processor at a few frames a second."""
import os
import subprocess
import webbrowser

BROWSERS = (r"Google\Chrome\Application\chrome.exe", r"Microsoft\Edge\Application\msedge.exe",
            r"BraveSoftware\Brave-Browser\Application\brave.exe")
ROOTS = ("ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA")


def command(url, env=os.environ, exists=os.path.isfile):
    """The command that opens url as an app window, None without such a browser (or off Windows). Pure."""
    data = env.get("LOCALAPPDATA")
    for browser in BROWSERS:
        for root in ROOTS:
            exe = os.path.join(env.get(root, ""), browser)
            if data and env.get(root) and exists(exe):
                return [exe, f"--app={url}", f"--user-data-dir={os.path.join(data, 'Map2Lap', 'window')}",
                        "--no-first-run", "--no-default-browser-check", "--start-maximized"]
    return None


def show(url):
    """Open the page: its own window, else the default browser."""
    cmd = command(url)
    try:
        if cmd:
            subprocess.Popen(cmd)
            return
    except OSError:
        pass
    webbrowser.open(url)
