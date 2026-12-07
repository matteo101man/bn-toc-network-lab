"""Serve the web app on this computer using the Python standard library."""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser


class LabRequestHandler(SimpleHTTPRequestHandler):
    # Windows can associate .mjs with a media type that browsers reject.
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=8000, help='local port (default: 8000)')
    parser.add_argument('--open-browser', action='store_true', help='open the lab after the server starts')
    options = parser.parse_args()
    public = Path(__file__).resolve().parent / 'public'
    handler = partial(LabRequestHandler, directory=public)
    with ThreadingHTTPServer(('127.0.0.1', options.port), handler) as server:
        address = f'http://127.0.0.1:{server.server_port}/'
        print(f'Open {address} in your browser. Press Ctrl+C to stop.', flush=True)
        if options.open_browser:
            webbrowser.open(address)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
