#!/usr/bin/env python3
"""Watcher Windows sem dependências externas; fila SQLite e JWT de utilizador, nunca service_role."""
import json
import logging
from logging.handlers import RotatingFileHandler
import math
import os
from pathlib import Path
import re
import sqlite3
import sys
import time
import urllib.request
import urllib.error

ROOT = Path(os.environ.get('VPHUB_WATCHER_DATA', str(Path(__file__).parent / '.watcher')))
DEFAULT_STATS_DIR = os.environ.get('KOVAAKS_STATS_DIR', r'C:\Program Files (x86)\Steam\steamapps\common\FPSAimTrainer\FPSAimTrainer\stats')
SUPABASE_URL = os.environ.get('SUPABASE_URL', '').rstrip('/')
SUPABASE_ANON_KEY = os.environ.get('SUPABASE_ANON_KEY', '')
SUPABASE_USER_ID = os.environ.get('SUPABASE_USER_ID', '')
POLL_SECONDS = max(3, int(os.environ.get('POLL_SECONDS', '15')))
LOG = logging.getLogger('vphub')

def parse_kovaaks_csv(path: Path) -> dict | None:
    try:
        if path.stat().st_size > 5_000_000:
            return None
        content = path.read_text(encoding='utf-8-sig')
        fields = {}
        for line in content.splitlines():
            match = re.match(r'^([^:,]+):\s*,?\s*(.*)$', line.strip())
            if match:
                fields[match[1].strip().lower()] = match[2].strip().strip('"')
        name = re.match(r'^(.*?)\s*-\s*Challenge\s*-\s*(\d{4})\.(\d{2})\.(\d{2})-(\d{2})\.(\d{2})\.(\d{2})', path.name, re.I)
        scenario = (fields.get('scenario') or (name[1] if name else '')).strip()
        score = float(fields['score'].replace(',', '.'))
        if not scenario or not math.isfinite(score) or score < 0:
            return None
        def number(*keys):
            value = float(next((fields[k].replace(',', '.') for k in keys if fields.get(k)), '0'))
            if not math.isfinite(value) or value < 0:
                raise ValueError('Número inválido')
            return value
        hits, misses, kills = int(number('hit count', 'hits')), int(number('miss count', 'misses')), int(number('kills'))
        damage, possible = number('damage done'), number('damage possible')
        acc = hits / (hits + misses) * 100 if hits + misses else damage / possible * 100 if possible else 0
        played = f'{name[2]}-{name[3]}-{name[4]} {name[5]}:{name[6]}:{name[7]}' if name else fields.get('challenge start', '')
        if not re.match(r'^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}', played):
            return None
        duration = number('challenge duration', 'duration') or None
        run_id = re.sub(r'[^a-zA-Z0-9_-]', '_', f'kv_{scenario}_{played}_{score:.15g}')
        return dict(id=run_id, scenario=scenario, score=score, accuracy_pct=round(acc, 1), hits=hits, misses=misses, kills=kills,
                    avg_ttk=number('avg ttk') if fields.get('avg ttk') else None, played_at=played, source='csv', duration_seconds=duration)
    except (OSError, UnicodeError, ValueError, KeyError, OverflowError):
        return None

def open_queue(path: Path):
    db = sqlite3.connect(path)
    db.execute('pragma journal_mode=WAL')
    db.execute('create table if not exists queue (id text primary key, payload text not null)')
    db.execute('create table if not exists seen (path text primary key, fingerprint text not null)')
    db.execute('create table if not exists auth (id integer primary key check(id=1), payload text not null)')
    return db

def enqueue(db, path: Path, fingerprint: str, run: dict):
    # Both operations commit together: a crash never loses an acknowledged file.
    with db:
        db.execute('insert or ignore into queue values (?,?)', (run['id'], json.dumps(run, allow_nan=False)))
        db.execute('insert or replace into seen values (?,?)', (str(path), fingerprint))

class Uploader:
    def __init__(self, db):
        self.db = db
        row = db.execute('select payload from auth where id=1').fetchone()
        self.auth = json.loads(row[0]) if row else {'access_token': os.environ.get('SUPABASE_USER_TOKEN', ''), 'refresh_token': os.environ.get('SUPABASE_REFRESH_TOKEN', '')}
    def request(self, route, body=None, token=True, method=None):
        headers = {'apikey': SUPABASE_ANON_KEY, 'Content-Type': 'application/json'}
        if token:
            headers['Authorization'] = 'Bearer ' + self.auth.get('access_token', '')
        if route.startswith('/rest/'):
            headers['Prefer'] = 'resolution=merge-duplicates'
        req = urllib.request.Request(SUPABASE_URL + route, headers=headers, data=json.dumps(body).encode() if body is not None else None, method=method)
        with urllib.request.urlopen(req, timeout=20) as res:
            content = res.read()
            return json.loads(content) if content else None
    def refresh(self):
        if not self.auth.get('refresh_token'):
            raise ValueError('JWT expirado: fornece um refresh token de utilizador.')
        self.auth = self.request('/auth/v1/token?grant_type=refresh_token', {'refresh_token': self.auth['refresh_token']}, token=False)
        with self.db:
            self.db.execute('insert or replace into auth values (1,?)', (json.dumps(self.auth),))
    def upload(self, runs):
        try:
            user = self.request('/auth/v1/user')
        except urllib.error.HTTPError as error:
            if error.code != 401:
                raise
            self.refresh()
            user = self.request('/auth/v1/user')
        if SUPABASE_USER_ID and user.get('id') != SUPABASE_USER_ID:
            raise ValueError('O utilizador do token não corresponde ao UUID configurado.')
        if not user.get('id'):
            raise ValueError('Token de utilizador inválido.')
        self.request('/rest/v1/kovaaks_runs?on_conflict=id,user_id', [{**run, 'user_id': user['id']} for run in runs], method='POST')

def main():
    stats = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(DEFAULT_STATS_DIR)
    if not stats.is_dir() or not SUPABASE_URL.startswith('https://') or not SUPABASE_ANON_KEY:
        sys.exit('Configura a pasta stats, SUPABASE_URL HTTPS, SUPABASE_ANON_KEY e os tokens de utilizador.')
    ROOT.mkdir(parents=True, exist_ok=True)
    logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s', handlers=[logging.StreamHandler(), RotatingFileHandler(ROOT / 'watcher.log', maxBytes=1_000_000, backupCount=2, encoding='utf-8')])
    db, previous, delay, retry_at = open_queue(ROOT / 'queue.sqlite3'), {}, 15, 0
    legacy_file = Path(__file__).with_name('.uploaded_runs.json')
    try:
        legacy = set(json.loads(legacy_file.read_text(encoding='utf-8'))) if legacy_file.exists() else set()
    except (ValueError, OSError):
        legacy = set()
    uploader = Uploader(db)
    LOG.info('A vigiar %s; fila persistente em %s', stats, ROOT)
    while True:
        for path in sorted(stats.glob('*.csv')):
            try:
                stat = path.stat()
                signature = f'{stat.st_size}:{stat.st_mtime_ns}'
                if path.name in legacy:
                    with db:
                        db.execute('insert or ignore into seen values (?,?)', (str(path), signature))
                    legacy.discard(path.name)
                row = db.execute('select fingerprint from seen where path=?', (str(path),)).fetchone()
                if row and row[0] == signature:
                    continue
                stable = previous.get(str(path)) == signature and time.time() - stat.st_mtime >= POLL_SECONDS
                previous[str(path)] = signature
                if not stable:
                    continue
                parsed = parse_kovaaks_csv(path)
                if parsed:
                    enqueue(db, path, signature, parsed)
                else:
                    LOG.warning('CSV inválido: %s', path.name)
            except OSError:
                continue
        rows = db.execute('select id,payload from queue limit 100').fetchall()
        if rows and time.monotonic() >= retry_at:
            try:
                uploader.upload([json.loads(payload) for _, payload in rows])
                with db:
                    db.executemany('delete from queue where id=?', [(key,) for key, _ in rows])
                LOG.info('Enviados %d resultados', len(rows))
                delay = 15
            except Exception as error:
                # Never log HTTP bodies, tokens, or request headers.
                LOG.warning('Envio pendente (%s); nova tentativa em %ds', type(error).__name__, delay)
                retry_at, delay = time.monotonic() + delay, min(delay * 2, 300)
        time.sleep(POLL_SECONDS)

if __name__ == '__main__':
    try:
        main()
    except KeyboardInterrupt:
        LOG.info('Watcher terminado; fila preservada.')
