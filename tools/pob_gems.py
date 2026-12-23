# Builds data/gems.json from Path of Building PoE2 data (MIT, see vendor/pob/LICENSE.md).
# Usage: python tools/pob_gems.py   (expects vendor/pob/*.lua)
import re, json, os, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
v = os.path.join(root, 'vendor', 'pob')
rd = lambda n: open(os.path.join(v, n), encoding='utf8').read()

def block(s, start):
    """text of the {...} table starting at index of first '{' at/after start"""
    i = s.index('{', start); d = 0
    for j in range(i, len(s)):
        c = s[j]
        if c == '{': d += 1
        elif c == '}':
            d -= 1
            if d == 0: return s[i:j+1]
    return s[i:]

# skills: id -> info
skills = {}
for f in ['act_dex','act_int','act_str','sup_dex','sup_int','sup_str','other']:
    s = rd(f + '.lua')
    for m in re.finditer(r'^skills\["([^"]+)"\] = \{', s, re.M):
        b = block(s, m.end() - 1)
        head = b.split('levels = {')[0]
        name = re.search(r'\bname = "([^"]*)"', head)
        desc = re.search(r'\bdescription = "([^"]*)"', head)
        lv = re.search(r'\n\tlevels = \{(.*?)\n\t\},', b, re.S)
        reqs = [int(x) for x in re.findall(r'levelRequirement = (\d+)', lv.group(1))] if lv else []
        ct = re.search(r'\bcastTime = ([\d.]+)', head)
        req = re.search(r'requireSkillTypes = \{([^}]*)\}', head)
        skills[m.group(1)] = dict(
            name=name.group(1) if name else m.group(1),
            desc=desc.group(1) if desc else '',
            support='support = true' in head,
            lvlReq=reqs,
            cast=float(ct.group(1)) if ct else None,
            supports=re.findall(r'SkillType\.(\w+)', req.group(1)) if req else [],
        )

g = rd('Gems.lua'); gems = []
for m in re.finditer(r'^\t\["([^"]+)"\] = \{', g, re.M):
    b = block(g, m.end() - 1)
    gv = lambda k: (re.search(r'\b' + k + r' = "([^"]*)"', b) or [None, None])[1]
    gn = lambda k: int((re.search(r'\b' + k + r' = (\d+)', b) or [None, 0])[1])
    eff = gv('grantedEffectId'); sk = skills.get(eff, {})
    gems.append(dict(
        id=m.group(1).split('/')[-1], name=gv('name'), effect=eff, type=gv('gemType'),
        tags=gv('tagString'), str=gn('reqStr'), dex=gn('reqDex'), int=gn('reqInt'),
        tier=gn('Tier'), maxLvl=gn('naturalMaxLevel'), weapons=gv('weaponRequirements'),
        support=sk.get('support', False), game=gv('gameId'), lvlReq=sk.get('lvlReq', []),
        cast=sk.get('cast'), needs=sk.get('supports', []), desc=sk.get('desc', ''),
    ))
out = os.path.join(root, 'data', 'gems.json')
json.dump(gems, open(out, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print(len(gems), 'gems,', sum(1 for x in gems if x['support']), 'supports ->', out, os.path.getsize(out)//1024, 'KB')
