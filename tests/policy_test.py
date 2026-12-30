"""Focused policy checks. Deliberately limited to reviewable static sources."""
import re
import unittest
from pathlib import Path
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
OFFLINE = ROOT / 'offline'


class Policy(unittest.TestCase):
    def test_entry_point(self):
        html = (OFFLINE / 'index.html').read_text()
        for rule in ["default-src 'none'", "base-uri 'none'", "form-action 'none'",
                     "connect-src 'none'", "script-src 'self'", "style-src 'self'"]:
            self.assertIn(rule, html)
        self.assertLess(html.index('Content-Security-Policy'), html.index('<script'))
        self.assertNotRegex(html, r'unsafe-|\son\w+=|<iframe|<base|<form')
        self.assertEqual(sorted(re.findall(r'(?:src|href)="([^"]+)"', html)),
                         sorted(['crest.svg']*2 + ['orders.js','guides.js','team.js','digits.js','reader.js','session.js','app.js','style.css']))
        ids = re.findall(r'\bid="([^"]+)"', html)
        self.assertEqual(len(ids), len(set(ids)))
        used = set(re.findall(r'\bui\.(\w+)', (OFFLINE / 'app.js').read_text()))
        self.assertFalse(used.difference(ids))

    def test_no_network_or_html_interpretation(self):
        for path in OFFLINE.iterdir():
            src = path.read_text().replace('http://www.w3.org/2000/svg', '')
            with self.subTest(path=path):
                self.assertNotRegex(src, r'(?i:https?:|edge:/{2}|chrome:/{2}|@import)|\b(?:fetch|eval|Function|importScripts)\s*\(')
                self.assertNotRegex(src, r'innerHTML|outerHTML|insertAdjacentHTML|createContextualFragment|'
                                         r'document\.write|WebSocket|XMLHttpRequest|sendBeacon|serviceWorker|'
                                         r'EventSource|RTCPeerConnection|\.srcdoc|window\.open|\blocation\.')
                if path.suffix == '.svg':
                    ElementTree.fromstring(path.read_bytes())
                    self.assertNotRegex(src, r'<script|foreignObject|\son\w+=|href="[^#]')
                if path.suffix == '.css':
                    self.assertEqual(set(re.findall(r'url\(([^)]+)\)', src)), {'landscape.svg'})

    def test_no_runtime_dependency_manifests(self):
        self.assertEqual({x.name for x in OFFLINE.iterdir()},
                         {'index.html','app.js','orders.js','session.js','guides.js','team.js','digits.js','reader.js',
                          'crest.svg','landscape.svg','style.css'})

    def test_common_credential_patterns(self):
        markers = re.compile(rb'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|'
                             rb'gh[pousr]_[A-Za-z0-9]{36}|github_pat_[\w]{60,}|AKIA[A-Z0-9]{16}')
        for file in ROOT.rglob('*'):
            if any(part in {'.git','dist','.venv','__pycache__','browser-results'} for part in file.relative_to(ROOT).parts):
                continue
            if not file.is_symlink() and file.is_file() and file.suffix not in {'.webp','.gif','.ico'}:
                if markers.search(file.read_bytes()):
                    self.fail('Review possible credential in ' + str(file.relative_to(ROOT)))

