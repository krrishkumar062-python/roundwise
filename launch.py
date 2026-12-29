"""Run Roundwise using only the Python standard library. No package installation."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import subprocess
import sys
import threading
import urllib.request
import webbrowser

ROOT = Path(__file__).resolve().parent / 'dist'


class Static(SimpleHTTPRequestHandler):
    extensions_map = dict(SimpleHTTPRequestHandler.extensions_map,
                          **{'.js': 'text/javascript', '.css': 'text/css',
                             '.woff2': 'font/woff2', '.svg': 'image/svg+xml'})

    def list_directory(self, path):
        self.send_error(404)

    def log_message(self, *args):
        pass


def browse(url):
    browsers = [Path(os.environ.get(key, '')) / 'Google/Chrome/Application/chrome.exe'
                for key in ('PROGRAMFILES', 'PROGRAMFILES(X86)', 'LOCALAPPDATA') if os.environ.get(key)]
    chrome = next((str(p) for p in browsers if p.is_file()), shutil.which('google-chrome'))
    if chrome:
        try:
            subprocess.Popen([chrome, url])
            return
        except OSError:
            pass
    webbrowser.open(url)


def check(url):
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    files = sorted(p for p in ROOT.iterdir() if p.is_file())
    assert (ROOT/'index.html').is_file() and (ROOT/'app.js').is_file()
    for file in files:
        with opener.open(url+file.name, timeout=4) as resp:
            if resp.status != 200 or file.read_bytes() != resp.read():
                raise RuntimeError('Local serving failed for '+file.name)
            if file.suffix == '.js' and 'javascript' not in resp.headers.get_content_type():
                raise RuntimeError('Incorrect MIME type')
    print('PASS - all',len(files),'local app files served correctly over loopback.')


def main():
    test = '--check' in sys.argv
    handler = partial(Static, directory=str(ROOT))
    try:
        httpd = ThreadingHTTPServer(('127.0.0.1', 0 if test else 8765), handler)
    except OSError:
        httpd = ThreadingHTTPServer(('127.0.0.1', 0), handler)
    url = 'http://127.0.0.1:%d/' % httpd.server_port
    with httpd:
        if test:
            thread = threading.Thread(target=httpd.serve_forever, daemon=True)
            thread.start()
            try:
                check(url)
            finally:
                httpd.shutdown()
        else:
            print('Roundwise is running at',url)
            print('Keep this window open while practising. Press Ctrl+C to stop.')
            threading.Timer(0.35,browse,(url,)).start()
            try:
                httpd.serve_forever()
            except KeyboardInterrupt:
                pass


if __name__ == '__main__':
    main()
