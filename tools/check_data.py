"""Проверка данных: python tools/check_data.py [--md docs/data-audit.md]
Ошибки (код выхода 1): битые или отсутствующие иконки, ссылки на несуществующие иконки,
пустые и неперекрытые имена RU/EN, разные имена одной сущности, билды со ссылками на то,
чего нет в данных. Предупреждения: сомнительное, но не ломающее (одно имя у разных сущностей,
сущности без иконки по устройству данных, лишние файлы иконок).
Сеть не нужна: читаются только data/, builds/ и app/src/core/gloss.js."""
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

from check_endgame import check_endgame
from check_world import check_world

ROOT = Path(__file__).resolve().parents[1]
DATA, ICONS, BUILDS = ROOT / "data", ROOT / "data" / "icons", ROOT / "builds"
CYR = re.compile("[А-Яа-яЁё]")
LAT = re.compile("[A-Za-z]")
MIXED = re.compile(r"[A-Za-z][А-Яа-яЁё]|[А-Яа-яЁё][A-Za-z]")  # латиница и кириллица в одном слове
ODD_SPACE = re.compile(r"^\s|\s$|\s{2,}|[\u00a0\u200b\ufeff]")
BAD_TEXT = re.compile("[\ufffd\u0000]|Ð|Ñ")  # следы битой кодировки
RE_GLOSS = re.compile(r"const GLOSS=\{(.*?)\};", re.S)
UI_ICONS = {"uncutskillgem", "uncutsupportgem", "uncutskillgembuff"}  # их берёт сам интерфейс (core/gems.js, core/catalog.js)
RE_PAIR = re.compile(r"'((?:[^'\\]|\\.)*)':'((?:[^'\\]|\\.)*)'")


class Report:
    def __init__(self):
        self.errors, self.warnings, self.info = [], [], []

    def err(self, area, msg):
        self.errors.append((area, msg))

    def warn(self, area, msg):
        self.warnings.append((area, msg))

    def note(self, area, msg):
        self.info.append((area, msg))


def load(name):
    return json.loads((DATA / f"{name}.json").read_text(encoding="utf-8"))


def gloss():
    text = (ROOT / "app" / "src" / "core" / "gloss.js").read_text(encoding="utf-8")
    m = RE_GLOSS.search(text)
    return {a.replace("\\'", "'"): b.replace("\\'", "'") for a, b in RE_PAIR.findall(m.group(1))} if m else {}


def webp_ok(path):
    try:
        head = path.read_bytes()[:12]
    except OSError:
        return False
    return len(head) == 12 and head[:4] == b"RIFF" and head[8:12] == b"WEBP"


def icon_refs(d, builds):
    """(область, владелец, имя файла без расширения) для каждой ссылки на иконку."""
    for k, v in d["items"].items():
        yield "items", k, v
    for k, v in d["skills"].items():
        yield "skills", k, v.get("i")
    for k, v in d["tree"]["info"].items():
        yield "tree.info", f"{k} {v.get('n')}", v.get("i")
    for k, v in d["tree"]["pass"].items():
        yield "tree.pass", k, v.get("i")
    for g in d["pro"]["gems"]:
        yield "pro.gems", g["en"], g.get("i")
    for bid, b in builds.items():
        a = b.get("ascendancy") or {}
        yield "builds", f"{bid}: ascendancy", a.get("icon")
        for i, n in enumerate(b.get("notes", [])):
            yield "builds", f"{bid}: note {i + 1}", n.get("icon")


def check_icons(d, builds, rep):
    files = {p.stem: p for p in ICONS.glob("*.webp")}
    used, no_icon = set(UI_ICONS), defaultdict(list)
    for area, owner, ref in icon_refs(d, builds):
        if not ref:
            no_icon[area].append(owner)
            continue
        used.add(ref)
        if ref not in files:
            rep.err("иконки", f"{area}: «{owner}» ссылается на {ref}.webp, файла нет в data/icons")
    for stem, p in sorted(files.items()):
        if p.stat().st_size < 100 or not webp_ok(p):
            rep.err("иконки", f"{p.name}: пустой или не webp ({p.stat().st_size} байт)")
    gem_en = {g["name"] for g in d["gems"]}
    for area in ("items", "skills", "tree.info", "tree.pass"):
        for o in no_icon.get(area, []):
            if area == "skills" and o not in gem_en:  # класс или испытание: иконки нет по устройству данных
                rep.note("иконки", f"skills: «{o}» не гем, иконки нет")
            else:
                rep.err("иконки", f"{area}: «{o}» без иконки")
    n_gems = len(d["pro"]["gems"])
    rep.note("иконки", f"у гемов нет иконок: {len(no_icon.get('pro.gems', []))} из {n_gems} (в данных их нет, UI показывает гем без картинки)")
    unused = sorted(set(files) - used)
    if unused:
        rep.warn("иконки", f"файлов иконок без ссылок из данных и билдов: {len(unused)} (например {', '.join(unused[:5])})")
    rep.note("иконки", f"файлов: {len(files)}, использовано: {len(used & set(files))}")


def text_problems(area, owner, s, rep, need_cyr=None):
    if not isinstance(s, str) or not s.strip():
        rep.err(area, f"{owner}: пустое имя")
        return
    if ODD_SPACE.search(s):
        rep.err(area, f"{owner}: лишние или невидимые пробелы: {s!r}")
    if BAD_TEXT.search(s):
        rep.err(area, f"{owner}: битая кодировка: {s!r}")
    if need_cyr is True and not CYR.search(s):
        rep.warn(area, f"{owner}: нет кириллицы, возможно не переведено: {s!r}")
    if need_cyr is False and CYR.search(s):
        rep.err(area, f"{owner}: кириллица в английском имени: {s!r}")
    if CYR.search(s) and any(MIXED.search(w) for w in re.split(r"[\s\-–']", s)):
        rep.err(area, f"{owner}: латиница и кириллица в одном слове (похожие буквы?): {s!r}")


def check_gems(d, rep):
    gems, pro = d["gems"], d["pro"]["gems"]
    by_name = defaultdict(list)
    for g in gems:
        text_problems("гемы EN", g["id"], g["name"], rep, need_cyr=False)
        by_name[g["name"]].append(g)
    for name, lst in sorted(by_name.items()):
        if len(lst) > 1:
            kinds = ", ".join(f"{g['id']} ({'саппорт' if g['support'] else g['type']})" for g in lst)
            has_sup = len({g["support"] for g in lst}) > 1
            rep.warn("имена", ("умение и саппорт: " if has_sup else "") + f"гемы: одно имя «{name}» у разных сущностей: {kinds}")
    en_names = set(by_name)
    seen_ru, untr = defaultdict(list), []
    for g in pro:
        text_problems("гемы EN", g["en"], g["en"], rep, need_cyr=False)
        text_problems("гемы RU", g["en"], g.get("ru"), rep, need_cyr=None)
        if g["en"] not in en_names:
            rep.err("имена", f"pro.json: «{g['en']}» нет в gems.json")
        if g.get("ru") == g["en"]:
            untr.append(g["en"])
        seen_ru[g.get("ru")].append(g["en"])
    for ru, lst in sorted(seen_ru.items(), key=lambda x: str(x[0])):
        if ru and len(lst) > 1:
            rep.warn("имена", f"RU «{ru}» у разных гемов: {', '.join(lst)}")
    if untr:
        rep.note("имена", f"RU совпадает с EN (английское имя оставлено намеренно): {', '.join(untr)}")
    pro_names = {g["en"] for g in pro}
    miss = sorted(en_names - pro_names)
    if miss:
        rep.note("имена", f"гемов из gems.json без RU-имени в pro.json: {len(miss)} (pro.json покрывает только часть, например {', '.join(miss[:4])})")
    return {g["en"]: g.get("ru") for g in pro}


def check_names(d, ru_gems, rep):
    gl = gloss()
    gem_en = {g["name"] for g in d["gems"]}
    ranks = {a for a in ("Pathfinder", "Lich", "Infernalist")}
    for en, ru in gl.items():
        text_problems("глоссарий RU", en, ru, rep, need_cyr=True)
        if en in ru_gems and ru_gems[en] and ru_gems[en] != ru:
            rep.err("имена", f"глоссарий: «{en}» = «{ru}», а в pro.json «{ru_gems[en]}»")
        if en in d["skills"] and d["skills"][en]["ru"] != ru:
            rep.err("имена", f"глоссарий: «{en}» = «{ru}», а в skills.json «{d['skills'][en]['ru']}»")
        if en not in gem_en and en not in d["skills"] and en not in d["tree"]["pass"] and en not in ranks \
                and en not in d["tree"]["starts"] and not any(en == v[0] for v in d["tree"]["en"].values()):
            rep.note("имена", f"глоссарий: «{en}» не гем и не узел (класс, восхождение или испытание)")
    for en, s in d["skills"].items():
        text_problems("умения RU", en, s["ru"], rep, need_cyr=True)
        if en not in gem_en:
            rep.note("имена", f"skills.json: «{en}» не гем (класс, восхождение, испытание или узел)")
        if en in ru_gems and ru_gems[en] and ru_gems[en] != s["ru"]:
            rep.err("имена", f"«{en}»: skills.json «{s['ru']}», pro.json «{ru_gems[en]}»")
    en_notables = {v[0] for v in d["tree"]["en"].values()}
    for en, p in d["tree"]["pass"].items():
        text_problems("пассивки RU", en, p["ru"], rep, need_cyr=True)
        if en not in en_notables:
            rep.note("имена", f"tree.pass: «{en}» нет в tree.en (узел восхождения, в общем дереве его нет)")
    for nid, v in d["tree"]["info"].items():
        text_problems("пассивки RU", f"узел {nid}", v.get("n"), rep, need_cyr=True)
        if nid not in d["tree"]["en"] and d["tree"]["same"].get(nid) is None:
            rep.warn("имена", f"узел {nid} «{v.get('n')}»: нет английского имени")
    for nid, v in d["tree"]["en"].items():
        text_problems("пассивки EN", f"узел {nid}", v[0], rep, need_cyr=False)
    seen = defaultdict(set)
    for nid, v in d["tree"]["info"].items():
        seen[v["n"]].add(v.get("i"))
    ru_by_en = defaultdict(set)
    for en, p in d["tree"]["pass"].items():
        ru_by_en[p["ru"]].add(en)
    for ru, ens in sorted(ru_by_en.items()):
        if len(ens) > 1:
            rep.warn("имена", f"пассивки: RU «{ru}» у разных узлов: {', '.join(sorted(ens))}")
    gem_ru = {}
    for en, ru in ru_gems.items():
        gem_ru.setdefault(ru, []).append(en)
    for en, p in d["tree"]["pass"].items():
        if p["ru"] in gem_ru:
            rep.warn("имена", f"RU «{p['ru']}»: пассивка «{en}» и гем «{gem_ru[p['ru']][0]}» называются одинаково")
    for ru, ic in d["items"].items():
        text_problems("предметы RU", ru, ru, rep, need_cyr=None)


def check_builds(d, builds, rep):
    gem_en = {g["name"] for g in d["gems"]}
    nodes = d["tree"]["nodes"]
    starts = d["tree"]["starts"]
    for bid, b in sorted(builds.items()):
        w = f"билд {bid}"
        if b.get("class") not in starts:
            rep.err("билды", f"{w}: класса «{b.get('class')}» нет в tree.starts")
        ids = {s["id"] for s in b.get("skills", [])}
        for s in b.get("skills", []):
            if s["id"] not in gem_en and s["id"] not in d["skills"]:
                rep.err("билды", f"{w}: умения «{s['id']}» нет в данных")
            for sup in s.get("supports") or []:
                if sup not in gem_en:
                    rep.err("билды", f"{w}: саппорта «{sup}» (в «{s['id']}») нет в данных")
            if s.get("until") and s["until"] not in ids:
                rep.err("билды", f"{w}: until «{s['until']}» не из умений билда")
        wp = (b.get("weapon") or {}).get("until")
        if wp and wp not in ids:
            rep.err("билды", f"{w}: weapon.until «{wp}» не из умений билда")
        for i, n in enumerate(b.get("notes", [])):
            for s in n.get("skills") or []:
                if s not in ids:
                    rep.err("билды", f"{w}: шаг {i + 1} ссылается на умение «{s}», которого нет в билде")
            sk = (n.get("done") or {}).get("skill")
            if sk and sk not in ids:
                rep.err("билды", f"{w}: шаг {i + 1}: done.skill «{sk}» нет в билде")
        for i, p in enumerate(b.get("passives", [])):
            for nid in [p["to"], *p.get("path", [])]:
                if str(nid) not in nodes:
                    rep.err("билды", f"{w}: passives[{i}]: узла {nid} нет в tree.nodes")
            if p.get("path") and p["path"][-1] != p["to"]:
                rep.err("билды", f"{w}: passives[{i}]: path не заканчивается целью {p['to']}")
        asc = b.get("ascendancy")
        if asc and asc.get("id") not in gloss() and asc.get("id") not in d["tree"]["pass"]:
            rep.note("билды", f"{w}: восхождение «{asc['id']}» нет в глоссарии (RU название не подставится)")


def check_manifest(d, rep):
    man = d["manifest"]
    for f, n in man["counts"].items():
        data = load(f[:-5])
        got = len(data) if f != "tree.json" else len(data["nodes"])
        if f == "pro.json":
            got = len(data["gems"])
        if f in ("world.json", "endgame.json"):
            got = len(data["zones" if f == "world.json" else "maps"])
        if got != n:
            rep.err("пакет", f"manifest: {f} {n} записей, в файле {got}")


def load_all():
    d = {n: load(n) for n in ("gems", "items", "skills", "tree", "world", "pro", "manifest", "endgame")}
    builds = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in sorted(BUILDS.glob("*.json"))}
    return d, builds


def run():
    rep = Report()
    d, builds = load_all()
    check_icons(d, builds, rep)
    ru_gems = check_gems(d, rep)
    check_names(d, ru_gems, rep)
    check_world(d, rep, text_problems)
    check_endgame(d, rep, text_problems)
    check_builds(d, builds, rep)
    check_manifest(d, rep)
    return rep, d, builds


def markdown(rep, d, builds):
    out = ["# Data audit", "", f"`python tools/check_data.py`: errors {len(rep.errors)}, warnings {len(rep.warnings)}.", ""]
    for title, items in (("Errors", rep.errors), ("Warnings", rep.warnings), ("Notes", rep.info)):
        out += [f"## {title} ({len(items)})", ""]
        out += [f"- **{a}**: {m}" for a, m in items] or ["none"]
        out.append("")
    return "\n".join(out)


def main(argv):
    rep, d, builds = run()
    for title, items in (("ERROR", rep.errors), ("warn", rep.warnings), ("info", rep.info)):
        for a, m in items:
            print(f"{title}: [{a}] {m}")
    print(f"гемов: {len(d['gems'])}, предметов: {len(d['items'])}, пассивок: {len(d['tree']['pass'])}, узлов: {len(d['tree']['nodes'])}, "
          f"билдов: {len(builds)}; ошибок: {len(rep.errors)}, предупреждений: {len(rep.warnings)}")
    if "--md" in argv:
        out = Path(argv[argv.index("--md") + 1])
        out.write_text(markdown(rep, d, builds), encoding="utf-8")
    return 1 if rep.errors else 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main(sys.argv[1:]))
