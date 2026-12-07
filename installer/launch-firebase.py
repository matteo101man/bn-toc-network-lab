"""Start the installed Firebase Hosting emulator."""

import argparse
from http.client import HTTPException
import os
from pathlib import Path
import socket
import subprocess
import time
from urllib.error import URLError
from urllib.request import urlopen
import webbrowser


APP_DIR = Path(__file__).resolve().parent
HOST = '127.0.0.1'
PORT = 5000
ADDRESS = f'http://{HOST}:{PORT}/'


def launch(open_browser):
    cli = APP_DIR / '.firebase-tools/node_modules/firebase-tools/lib/bin/firebase.js'
    if not cli.is_file():
        raise RuntimeError('Firebase Hosting tools are missing. Run the lab installer again.')
    with socket.socket() as probe:
        if probe.connect_ex((HOST, PORT)) == 0:
            raise RuntimeError('Port 5000 is already in use. Close the other local server and try again.')

    env = dict(os.environ, CI='true', XDG_CONFIG_HOME=str(APP_DIR / '.firebase-tools/config'))
    env.pop('FIREBASE_TOKEN', None)
    env.pop('GOOGLE_APPLICATION_CREDENTIALS', None)
    command = ['node', str(cli), 'emulators:start', '--only', 'hosting',
               '--project', 'demo-bn-toc-network-lab', '--non-interactive']
    try:
        emulator = subprocess.Popen(command, cwd=APP_DIR, env=env)
    except FileNotFoundError as error:
        raise RuntimeError('Node.js is missing. Run the lab installer again.') from error

    try:
        deadline = time.monotonic() + 45
        while emulator.poll() is None and time.monotonic() < deadline:
            try:
                with urlopen(ADDRESS, timeout=1) as response:
                    if response.status == 200:
                        break
            except (URLError, HTTPException, TimeoutError):
                pass
            time.sleep(0.2)
        else:
            raise RuntimeError('Firebase Hosting did not start. Check the emulator messages above.')

        print(f'Open {ADDRESS} in your browser. Press Ctrl+C to stop.', flush=True)
        if open_browser:
            webbrowser.open(ADDRESS)
        return emulator.wait()
    except KeyboardInterrupt:
        return 0
    finally:
        if emulator.poll() is None:
            emulator.terminate()
            emulator.wait()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--no-browser', action='store_true', help='start without opening a browser tab')
    options = parser.parse_args()
    try:
        raise SystemExit(launch(not options.no_browser))
    except RuntimeError as error:
        print(error, flush=True)
        if not options.no_browser:
            input('Press Enter to close this window.')
        raise SystemExit(1)
