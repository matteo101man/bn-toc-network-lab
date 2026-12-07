"""Serve the web app on this computer using the Python standard library."""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class LabRequestHandler(SimpleHTTPRequestHandler):
    # Windows can associate .mjs with a media type that browsers reject.
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=8000, help='local port (default: 8000)')
    options = parser.parse_args()
    public = Path(__file__).resolve().parent / 'public'
    handler = partial(LabRequestHandler, directory=public)
    with ThreadingHTTPServer(('127.0.0.1', options.port), handler) as server:
        print(f'Open http://127.0.0.1:{server.server_port}/ in your browser.', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
