# Dead CSS: lists (or with --write removes) selectors whose class no JS or HTML file mentions.
# Usage: python3 tools/check-css.py . [--write]   (classes starting ct-g- are built in code and kept)
import re, glob, sys, os
repo = sys.argv[1]; write = '--write' in sys.argv
os.chdir(repo)
src = ''.join(open(f).read() for f in glob.glob('js/**/*.js', recursive=True)) + open('index.html').read()
def dead(cls): return cls not in src and not cls.startswith('ct-g-')
def strip_comments(s): return s
def parse(s, i=0, depth=0):
    """returns list of nodes: ('rule', sel, body) | ('at', prelude, children|body) | ('text', txt)"""
    nodes = []; buf = ''
    while i < len(s):
        c = s[i]
        if s.startswith('/*', i):
            j = s.index('*/', i) + 2; buf += s[i:j]; i = j; continue
        if c == '{':
            pre = buf; buf = ''
            m = re.match(r'(\s*)(.*)$', pre, re.S)
            lead, head = m.group(1), m.group(2)
            # split off leading comments/whitespace from the selector
            if head.strip().startswith('@') and re.match(r'\s*@(media|supports|container|layer)', head):
                kids, i = parse(s, i + 1, depth + 1)
                nodes.append(('at', lead, head, kids))
            else:
                j = i + 1; d = 1
                while d:
                    if s.startswith('/*', j): j = s.index('*/', j) + 2; continue
                    if s[j] == '{': d += 1
                    elif s[j] == '}': d -= 1
                    j += 1
                nodes.append(('rule', lead, head, s[i + 1:j - 1]))
                i = j
            continue
        if c == '}' and depth:
            nodes.append(('text', buf)); return nodes, i + 1
        buf += c; i += 1
    nodes.append(('text', buf)); return nodes, i

def split_top(sel):
    out, d, cur = [], 0, ''
    for ch in sel:
        if ch == '(': d += 1
        elif ch == ')': d -= 1
        if ch == ',' and d == 0: out.append(cur); cur = ''; continue
        cur += ch
    out.append(cur); return out
def clean(part):
    """None when the selector can never match (a dead class outside :not); :is/:where lists lose dead items."""
    res, i = '', 0
    while i < len(part):
        m = re.match(r':(is|where|has|not)\(', part[i:])
        if m:
            j = i + len(m.group(0)); d = 1; k = j
            while d:
                if part[k] == '(': d += 1
                elif part[k] == ')': d -= 1
                k += 1
            inner = part[j:k - 1]
            if m.group(1) in ('is', 'where'):
                items = [q for q in (clean(x) for x in split_top(inner)) if q is not None]
                if not items: return None
                res += ':' + m.group(1) + '(' + ','.join(items) + ')'
            elif m.group(1) == 'has':
                if clean(inner) is None: return None
                res += part[i:k]
            else: res += part[i:k]
            i = k; continue
        res += part[i]; i += 1
    outside = re.sub(r':(?:is|where|has|not)\([^()]*(?:\([^()]*\)[^()]*)*\)', '', res)
    if any(dead(c) for c in re.findall(r'\.([a-zA-Z][\w-]*)', outside)): return None
    return res
removed = []
def emit(nodes):
    out = ''
    for n in nodes:
        if n[0] == 'text': out += n[1]; continue
        if n[0] == 'at':
            inner = emit(n[3])
            if not re.sub(r'/\*.*?\*/', '', inner, flags=re.S).strip(): removed.append('@empty ' + n[2].strip()[:50]); continue
            out += n[1] + n[2] + '{' + inner + '}'; continue
        _, lead, head, body = n
        if head.strip().startswith('@') or re.match(r'\s*(from|to|\d+%)', head.split('/*')[-1].strip() or 'x') :
            out += lead + head + '{' + body + '}'; continue
        # keep comments that precede the selector
        cm = re.match(r'((?:\s*/\*.*?\*/)*\s*)(.*)$', head, re.S)
        com, sel = cm.group(1), cm.group(2)
        parts = split_top(sel)
        keep = [q for q in (clean(p) for p in parts) if q is not None]
        if not keep:
            removed.append(sel.strip().replace('\n', ' ')[:90]); 
            # drop the comment too only if it directly precedes (keep it otherwise? drop)
            out += lead; continue
        if len(keep) != len(parts): removed.append('(part) ' + ' | '.join(p.strip() for p in parts if p not in keep)[:90])
        newsel = ','.join(keep)
        if not newsel.startswith(('\n', ' ')) and len(keep) != len(parts): newsel = newsel.lstrip()
        out += lead + com + newsel + '{' + body + '}'
    return out
tot = 0
for f in sorted(glob.glob('css/*.css')):
    s = open(f).read(); removed.clear()
    nodes, _ = parse(s)
    out = emit(nodes)
    out = re.sub(r'\n{3,}', '\n\n', out)
    if removed:
        print(f'== {f}: {len(removed)} removals, {len(s.splitlines())} -> {len(out.splitlines())} lines')
        for r in removed: print('   ', r)
        tot += len(removed)
        if write: open(f, 'w').write(out)
print('total', tot)
