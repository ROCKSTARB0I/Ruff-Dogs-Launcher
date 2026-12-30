#!/usr/bin/env python3
"""Builds the store catalog for the Ruff Dogs Launcher from games.json and each game's GitHub repo.

For every game it asks GitHub for the newest commit and its file list, and writes
  ui/catalog.json               the store: titles, art, sizes, what changed, newest commit per game
  ui/manifests/<id>.json        every file of that game (path -> git blob sha) and where to download it
It also copies each game's art from its local folder into ui/art/<id>/ and makes a Windows icon (game.ico).

Installed launchers read the catalog on start, so after a game is pushed to GitHub:
  python3 tools/sync.py         then   python3 tools/publish.py
Public repos only need no token. Unchanged games reuse their old manifest (saves GitHub's 60-calls-an-hour limit).
"""
import re, json, os, shutil, struct, subprocess, sys, time, urllib.error, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ATLAS = os.path.dirname(ROOT)
UI = os.path.join(ROOT, 'ui')
SKIP = ('.git', '.github/', 'README.md', '.DS_Store')

TOKEN_FILE = os.environ.get('RD_TOKEN_FILE') or os.path.join(ATLAS, 'server-manager', 'github-token.txt')

def get(url, accept='application/vnd.github+json'):
    h = {'Accept': accept, 'User-Agent': 'ruff-dogs-launcher-sync'}
    try: h['Authorization'] = 'Bearer ' + open(TOKEN_FILE).read().strip()   # 5000 requests an hour instead of 60
    except OSError: pass
    req = urllib.request.Request(url, headers=h)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)

def art_for(g):
    """Copies the best art we have for a game into ui/art/<id>/ and returns {kind: relative path}."""
    src = os.path.join(ATLAS, g.get('folder', ''))
    out = os.path.join(UI, 'art', g['id']); os.makedirs(out, exist_ok=True)
    found = {}
    choices = {
        'cover': ['../overdrive-steam/library/library_capsule.jpg'],                 # tall 2:3 box art
        'header': ['../overdrive-steam/library/library_header.jpg', 'cover.jpg'],     # wide share card
        'hero': ['../overdrive-steam/library/library_hero.jpg', 'launcher/hero.jpg'],
        'logo': ['../overdrive-steam/library/library_logo.png'],
        'icon': ['../overdrive-steam/library/icon_256.png', 'icon-512.png', 'icon-192.png', 'apple-touch-icon.png'],
    }
    if g['id'] != 'overdrive':
        choices = {k: [p for p in v if not p.startswith('../overdrive-steam')] for k, v in choices.items()}
        choices['hero'] = []
    choices.setdefault('logo', [])
    made = os.path.join(ROOT, 'art', g['id'])           # store art made for the launcher (art/<id>/cover.jpg ...) comes first
    for kind, paths in choices.items():
        mine = [os.path.join(made, kind + e) for e in ('.jpg', '.png') if os.path.isfile(os.path.join(made, kind + e))]
        for p in mine + paths:
            f = os.path.normpath(os.path.join(src, p))
            if os.path.isfile(f):
                ext = os.path.splitext(f)[1].lower()
                dst = os.path.join(out, kind + ext)
                if not os.path.isfile(dst) or os.path.getmtime(dst) < os.path.getmtime(f): shutil.copyfile(f, dst)
                found[kind] = f'art/{g["id"]}/{kind}{ext}'; break
    for f in sorted(os.listdir(made)) if os.path.isdir(made) else []:     # screenshots for the community page
        kind, ext = os.path.splitext(f)
        if re.fullmatch(r'shot\d', kind) and ext in ('.jpg', '.png'):
            dst = os.path.join(out, f); shutil.copyfile(os.path.join(made, f), dst); found[kind] = f'art/{g["id"]}/{f}'
    # hand-made art dropped straight into ui/art/<id>/ always wins
    for f in sorted(os.listdir(out)):
        kind, ext = os.path.splitext(f)
        if kind in ('cover', 'header', 'hero', 'logo', 'icon', 'shot1', 'shot2', 'shot3', 'shot4') and ext in ('.jpg', '.png', '.webp'):
            found.setdefault(kind, f'art/{g["id"]}/{f}')
    if 'icon' in found: make_ico(os.path.join(UI, found['icon']), os.path.join(out, 'game.ico')); found['ico'] = f'art/{g["id"]}/game.ico'
    return found

BORING = re.compile(r'^(add files via upload|add initial readme.*|v\d+|load v\d+.*|cache tags? v\d+|.*index cache tag|v\d+: index.*|.*\bversion \d+|.*server address|start .*|merge .*|update [\w./-]+|build \d+|voice bank.*|load the new version|.*cache tags? v\d+.*)$', re.I)

def clean(msg):
    m = msg.split('\n')[0].strip()
    m = re.sub(r'^[A-Z0-9 ]+:\s+', '', m)                 # "OVERDRIVE: fix ..." -> "fix ..."
    m = re.sub(r'^v\d+:\s*', '', m)
    m = re.sub(r'\s*\((v\d+|version \d+)[^)]*\)\s*$', '', m)
    return m[:1].upper() + m[1:] if m else m

def notes_for(g, owner, hand):
    """Update notes for What's new, newest first: hand-written ones from notes.json, and for days without one,
    the game's commit messages (skipping uploads, version bumps and cache tags)."""
    out = [dict(n) for n in hand]
    have = {n['date'] for n in hand}
    try: commits = get(f'https://api.github.com/repos/{owner}/{g["repo"]}/commits?sha={g.get("branch", "main")}&per_page=40')
    except urllib.error.HTTPError: commits = []
    days = {}
    for c in commits:
        day = c['commit']['committer']['date'][:10]
        msg = c['commit']['message'].split('\n')[0].strip()
        d = days.setdefault(day, [])
        m = clean(msg)
        if not BORING.match(msg) and not BORING.match(m):
            if m and m not in d: d.append(m)
    newest = max(have) if have else ''
    for day in sorted(days, reverse=True):              # only updates newer than the newest written note
        if day <= newest: break
        out.append({'date': day, 'title': 'Update', 'items': days[day][:6] or ['Fixes and improvements.']})
    out.sort(key=lambda n: n['date'], reverse=True)
    return out[:6]

def make_ico(png, ico):
    """A Windows .ico holding one 256px PNG (Windows Vista and later read PNG icons)."""
    if os.path.isfile(ico) and os.path.getmtime(ico) > os.path.getmtime(png): return
    tmp = ico + '.png'
    subprocess.run(['sips', '-s', 'format', 'png', '-z', '256', '256', png, '--out', tmp], check=True, capture_output=True)
    data = open(tmp, 'rb').read(); os.remove(tmp)
    with open(ico, 'wb') as f:
        f.write(struct.pack('<HHH', 0, 1, 1) + struct.pack('<BBBBHHII', 0, 0, 0, 0, 1, 32, len(data), 22) + data)

LAUNCHER_REPO = 'ROCKSTARB0I/Ruff-Dogs-Launcher'

def bundled(g, prev, hand):
    """A game with no GitHub repo of its own: its files are mirrored into games/<id>/ here and published inside the
    launcher's repo. Installed launchers download them from there, checked by git hash like any other game."""
    import hashlib
    src = os.path.join(ATLAS, g['folder']); dst = os.path.join(ROOT, 'games', g['id'])
    if not os.path.isfile(os.path.join(src, 'index.html')): print(f'  {g["title"]}: no index.html in {src}, left out'); return None
    ex = tuple(g.get('exclude', []))
    files, sizes, keep = {}, {}, set()
    for d, dirs, fs in os.walk(src):
        dirs[:] = sorted(x for x in dirs if not x.startswith('.'))
        for f in sorted(fs):
            rel = os.path.relpath(os.path.join(d, f), src).replace(os.sep, '/')
            if f.startswith('.') or rel.startswith(SKIP) or f in SKIP or (ex and rel.startswith(ex)): continue
            data = open(os.path.join(d, f), 'rb').read()
            files[rel] = hashlib.sha1(b'blob %d\0' % len(data) + data).hexdigest(); sizes[rel] = len(data); keep.add(rel)
            out = os.path.join(dst, rel); os.makedirs(os.path.dirname(out), exist_ok=True)
            if not os.path.isfile(out) or open(out, 'rb').read() != data: open(out, 'wb').write(data)
    for d, _, fs in os.walk(dst):                       # files the game no longer has
        for f in fs:
            rel = os.path.relpath(os.path.join(d, f), dst).replace(os.sep, '/')
            if rel not in keep: os.remove(os.path.join(d, f))
    sha = hashlib.sha1(json.dumps(files, sort_keys=True).encode()).hexdigest()
    man = {'id': g['id'], 'commit': sha, 'base': f'https://raw.githubusercontent.com/{LAUNCHER_REPO}/main/games/{g["id"]}/', 'files': files, 'sizes': sizes}
    json.dump(man, open(os.path.join(UI, 'manifests', g['id'] + '.json'), 'w'), indent=0, separators=(',', ':'))
    changed = not prev or prev.get('commit') != sha
    notes = [dict(n) for n in hand]
    entry = {k: v for k, v in g.items() if k not in ('exclude', 'folder', 'source')}
    entry.update({'commit': sha, 'updated': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()) if changed else prev['updated'], 'notes': notes,
                  'news': (notes[0]['title'] if notes else 'New game')[:140], 'size': sum(sizes.values()), 'files': len(files),
                  'web': '', 'art': art_for(g), 'cast': cast_for(g), 'added': (prev or {}).get('added') or time.strftime('%Y-%m-%d')})
    print(f'  {g["title"]:<18} bundled  {len(files):>4} files  {entry["size"] / 1048576:6.1f} MB  {entry["news"][:50]}')
    return entry

def cast_for(g):
    """Character art for a game's store page: art/<id>/cast/cast.json lists each character (name, role, group, pieces)
    and the pictures beside it are copied into ui/art/<id>/cast/. Returns the list with paths the page can load."""
    src = os.path.join(ROOT, 'art', g['id'], 'cast'); spec = os.path.join(src, 'cast.json')
    if not os.path.isfile(spec): return []
    out = os.path.join(UI, 'art', g['id'], 'cast'); os.makedirs(out, exist_ok=True)
    people, keep = [], set()
    for c in json.load(open(spec)):
        pieces = []
        for f in c.get('pieces', []):
            s = os.path.join(src, f)
            if not os.path.isfile(s): continue
            dst = os.path.join(out, f)
            if not os.path.isfile(dst) or open(dst, 'rb').read() != open(s, 'rb').read(): shutil.copyfile(s, dst)
            pieces.append(f'art/{g["id"]}/cast/{f}'); keep.add(f)
        if pieces: people.append({**{k: v for k, v in c.items() if k != 'pieces'}, 'pieces': pieces})
    for f in os.listdir(out):                             # pictures no longer listed
        if f not in keep: os.remove(os.path.join(out, f))
    return people

def soon(g, prev, hand):
    """A game that isn't out yet: a store page with art and a COMING SOON label, nothing to download."""
    notes = [dict(n) for n in hand]
    entry = {k: v for k, v in g.items() if k not in ('exclude', 'folder', 'source', 'repo')}
    entry.update({'soon': True, 'commit': '', 'notes': notes, 'news': (notes[0]['title'] if notes else 'Coming soon')[:140],
                  'updated': (prev or {}).get('updated') or time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
                  'size': 0, 'files': 0, 'web': '', 'art': art_for(g), 'cast': cast_for(g),
                  'added': (prev or {}).get('added') or time.strftime('%Y-%m-%d')})
    print(f'  {g["title"]:<18} coming soon  {sum(len(c["pieces"]) for c in entry["cast"])} character pictures')
    return entry

def main():
    spec = json.load(open(os.path.join(ROOT, 'games.json')))
    try: hand = json.load(open(os.path.join(ROOT, 'notes.json')))
    except (OSError, ValueError): hand = {}
    owner = spec['owner']
    os.makedirs(os.path.join(UI, 'manifests'), exist_ok=True)
    try: old = {g['id']: g for g in json.load(open(os.path.join(UI, 'catalog.json')))['games']}
    except (OSError, ValueError, KeyError): old = {}
    only = set(sys.argv[1:])                              # python3 tools/sync.py <id> ...  refreshes just those games
    games = []
    for g in spec['games']:
        if only and g['id'] not in only and g['id'] in old: games.append(old[g['id']]); continue
        if g.get('source') == 'soon':
            games.append(soon(g, old.get(g['id']), hand.get(g['id'], []))); continue
        if g.get('source') == 'bundled':
            e = bundled(g, old.get(g['id']), hand.get(g['id'], []))
            if e: games.append(e)
            continue
        repo, branch = g['repo'], g.get('branch', 'main')
        mpath = os.path.join(UI, 'manifests', g['id'] + '.json')
        try:
            c = get(f'https://api.github.com/repos/{owner}/{repo}/commits/{branch}')
        except urllib.error.HTTPError as e:
            if g['id'] in old and os.path.isfile(mpath):
                print(f'  {g["title"]}: GitHub said {e.code}, keeping the last catalog entry'); games.append({**old[g['id']], **{k: v for k, v in g.items() if k not in ('exclude', 'folder')}}); continue
            print(f'  {g["title"]}: GitHub said {e.code}, left out'); continue
        sha = c['sha']
        prev = old.get(g['id'])
        if prev and prev.get('commit') == sha and os.path.isfile(mpath):
            man = json.load(open(mpath))
        else:
            tree = get(f'https://api.github.com/repos/{owner}/{repo}/git/trees/{sha}?recursive=1')
            ex = tuple(g.get('exclude', []))
            files, sizes = {}, {}
            for e in tree['tree']:
                p = e['path']
                if e['type'] != 'blob' or p.startswith(SKIP) or os.path.basename(p) in SKIP or (ex and p.startswith(ex)): continue
                files[p] = e['sha']; sizes[p] = e.get('size', 0)
            if 'index.html' not in files: print(f'  {g["title"]}: no index.html in the repo, left out'); continue
            man = {'id': g['id'], 'commit': sha, 'base': f'https://raw.githubusercontent.com/{owner}/{repo}/{sha}/',
                   'files': files, 'sizes': sizes}
            json.dump(man, open(mpath, 'w'), indent=0, separators=(',', ':'))
        info = c['commit']
        entry = {k: v for k, v in g.items() if k not in ('exclude', 'folder')}
        notes = notes_for(g, owner, hand.get(g['id'], []))
        entry.update({
            'commit': sha, 'updated': info['committer']['date'], 'notes': notes,
            'news': notes[0]['title'] if notes and notes[0]['title'] != 'Update' else (notes[0]['items'][0] if notes else clean(info['message']))[:140],
            'size': sum(man['sizes'].values()), 'files': len(man['files']),
            'web': f'https://{owner.lower()}.github.io/{repo}/', 'art': art_for(g),
            'added': (prev or {}).get('added') or time.strftime('%Y-%m-%d'),
        })
        games.append(entry)
        print(f'  {g["title"]:<18} {sha[:7]}  {len(man["files"]):>4} files  {entry["size"] / 1048576:6.1f} MB  {entry["news"][:50]}')
    cat = {'version': int(time.time()), 'generated': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'games': games}
    json.dump(cat, open(os.path.join(UI, 'catalog.json'), 'w'), indent=1)
    for f in os.listdir(os.path.join(UI, 'manifests')):     # games removed from the store
        if f[:-5] not in {g['id'] for g in games}: os.remove(os.path.join(UI, 'manifests', f))
    print(f'catalog: {len(games)} games')

if __name__ == '__main__':
    main()
