#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
La Hemeroteca Blaugrana - servidor local.

- Sirve la web.
- /api/feed?url=<RSS>   -> descarga cualquier feed de diario (con foto).
- /api/feed?q=<texto>   -> búsqueda en Google Noticias.

Así las noticias llegan siempre, sin depender de servicios de terceros.

Uso:  doble clic en "Iniciar Hemeroteca.bat"
      o:  python server.py     (http://localhost:8000)
"""

import os
import ssl
import sys
import gzip
import webbrowser
import urllib.parse
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PORT = 8000
ROOT = os.path.dirname(os.path.abspath(__file__))

try:
    SSL_CTX = ssl.create_default_context()
except Exception:
    SSL_CTX = ssl._create_unverified_context()

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/124.0 Safari/537.36")


def http_get(url):
    req = urllib.request.Request(url, headers={
        "User-Agent": UA,
        "Accept": "application/rss+xml, application/xml, text/xml, */*",
        "Accept-Encoding": "gzip",
    })
    try:
        resp = urllib.request.urlopen(req, timeout=20, context=SSL_CTX)
    except ssl.SSLError:
        resp = urllib.request.urlopen(req, timeout=20,
                                      context=ssl._create_unverified_context())
    data = resp.read()
    if resp.headers.get("Content-Encoding") == "gzip":
        try:
            data = gzip.decompress(data)
        except Exception:
            pass
    return data


def google_news_url(query, lang="es", region="ES"):
    ceid = "%s:%s" % (region, lang)
    return ("https://news.google.com/rss/search?q=%s&hl=%s&gl=%s&ceid=%s" % (
        urllib.parse.quote(query), lang, region, urllib.parse.quote(ceid)))


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def log_message(self, *args):
        pass

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/feed":
            self.handle_feed(parsed)
            return
        super().do_GET()

    def handle_feed(self, parsed):
        params = urllib.parse.parse_qs(parsed.query)
        url = (params.get("url") or [""])[0]
        query = (params.get("q") or [""])[0]
        lang = (params.get("lang") or ["es"])[0]
        region = (params.get("region") or ["ES"])[0]

        if query and not url:
            url = google_news_url(query, lang, region)
        if not url or not url.startswith(("http://", "https://")):
            self.send_error(400, "Falta 'url' o 'q'")
            return
        try:
            data = http_get(url)
        except Exception as e:
            self.send_error(502, "No se pudo obtener el feed: %s" % e)
            return
        self.send_response(200)
        self.send_header("Content-Type", "application/rss+xml; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)


def main():
    os.chdir(ROOT)
    try:
        httpd = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    except OSError as e:
        print("No se pudo iniciar en el puerto %d: %s" % (PORT, e))
        print("Quiza ya esta abierto. Abre http://localhost:%d" % PORT)
        sys.exit(1)
    url = "http://localhost:%d/" % PORT
    print("=" * 54)
    print("  La Hemeroteca Blaugrana esta en marcha")
    print("  Abre:  %s" % url)
    print("  (Para cerrar: Ctrl+C o cierra esta ventana)")
    print("=" * 54)
    try:
        webbrowser.open(url)
    except Exception:
        pass
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nServidor detenido. Visca el Barca!")


if __name__ == "__main__":
    main()
