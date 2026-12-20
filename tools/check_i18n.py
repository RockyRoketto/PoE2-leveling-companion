"""Проверка локалей: python tools/check_i18n.py
Ошибки (код выхода 1): ключи ru/en не совпадают, разные подстановки или формы множественного числа,
кириллица в en.json, ключ из кода отсутствует в словаре, у парсеров лога разный набор имён.
Предупреждения: ключи словаря, которых нет в коде."""
import ast
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
I18N = ROOT / "app" / "src" / "i18n"
LANGS = ("ru", "en")
PLURAL_FORMS = {"ru": 3, "en": 2}
PARSER_NAMES = ("RE_ZONE", "RE_DEATH", "OLD_KEYS")  # плюс хотя бы один RE_LEVEL*
CYR = re.compile("[А-Яа-яЁё]")
PLACEHOLDER = re.compile(r"\{(\w+)\}")
RE_USE = re.compile(r"""\btt\(\s*(['"])([^'"]+)\1\s*(\+)?""")
RE_HAS = re.compile(r"""\btHas\(\s*(['"])([^'"]+)\1\s*(\+)?""")
RE_LITERAL = re.compile(r"""['"`]([A-Za-z][\w.]*)['"`]""")
RE_ATTR = re.compile(r"""data-i(?:-(?:aria|ph|title))?=["']([^"']+)["']""")


def load():
    return {l: json.loads((I18N / f"{l}.json").read_text(encoding="utf-8")) for l in LANGS}


def forms(v):
    return v if isinstance(v, list) else [v]


def check_dicts(d, errors):
    ru, en = d["ru"], d["en"]
    for k in sorted(set(ru) ^ set(en)):
        errors.append(f"ключ только в {'ru' if k in ru else 'en'}.json: {k}")
    for k in sorted(set(ru) & set(en)):
        a, b = ru[k], en[k]
        if isinstance(a, list) != isinstance(b, list):
            errors.append(f"{k}: в одном словаре массив форм, в другом строка")
            continue
        if isinstance(a, list):
            for l, v in (("ru", a), ("en", b)):
                if len(v) != PLURAL_FORMS[l]:
                    errors.append(f"{k}: в {l}.json форм {len(v)}, нужно {PLURAL_FORMS[l]}")
        pa = [set(PLACEHOLDER.findall(x)) for x in forms(a)]
        pb = [set(PLACEHOLDER.findall(x)) for x in forms(b)]
        if set().union(*pa) != set().union(*pb):
            errors.append(f"{k}: подстановки отличаются: {sorted(set().union(*pa))} и {sorted(set().union(*pb))}")
        for v in forms(b):
            if CYR.search(v) and not k.startswith("lang."):  # названия языков пишутся на самом языке
                errors.append(f"{k}: кириллица в en.json: {v[:40]}")
        for l in LANGS:
            for v in forms(d[l][k]):
                if not isinstance(v, str) or v == "":
                    errors.append(f"{k}: пустое или не строка в {l}.json")


def source_files():
    yield from sorted((ROOT / "app" / "src").rglob("*.js"))
    yield ROOT / "app" / "index.html"


def check_usage(d, errors, warnings):
    keys = set(d["ru"])
    used, prefixes = set(), set()
    for f in source_files():
        text = f.read_text(encoding="utf-8")
        rel = f.relative_to(ROOT).as_posix()
        for rx in (RE_USE, RE_HAS):
            for m in rx.finditer(text):
                key, dynamic = m.group(2), bool(m.group(3))
                (prefixes if dynamic else used).add(key)
                if not dynamic and key not in keys and rx is RE_USE:
                    errors.append(f"{rel}: нет ключа {key}")
        used.update(m.group(1) for m in RE_LITERAL.finditer(text) if m.group(1) in keys)  # ключи в тернарниках и таблицах
        for m in RE_ATTR.finditer(text):
            used.add(m.group(1))
            if m.group(1) not in keys:
                errors.append(f"{rel}: нет ключа {m.group(1)} (атрибут)")
    for k in sorted(keys - used):
        if not any(k.startswith(p) for p in prefixes):
            warnings.append(f"ключ не используется в коде: {k}")
    for p in sorted(prefixes):
        if not any(k.startswith(p) for k in keys):
            errors.append(f"нет ни одного ключа с префиксом {p}")


def parser_names(path):
    tree = ast.parse(path.read_text(encoding="utf-8"))
    return {t.id for n in tree.body if isinstance(n, ast.Assign) for t in n.targets if isinstance(t, ast.Name)}


def check_parsers(errors):
    for l in LANGS:
        p = ROOT / "helper" / "parsers" / f"{l}.py"
        if not p.exists():
            errors.append(f"нет парсера лога {p.relative_to(ROOT).as_posix()}")
            continue
        names = parser_names(p)
        for n in PARSER_NAMES:
            if n not in names:
                errors.append(f"{p.name}: нет {n}")
        if not any(n.startswith("RE_LEVEL") for n in names):
            errors.append(f"{p.name}: нет RE_LEVEL*")


def main():
    errors, warnings = [], []
    d = load()
    check_dicts(d, errors)
    check_usage(d, errors, warnings)
    check_parsers(errors)
    for w in warnings:
        print("warn:", w)
    for e in errors:
        print("ERROR:", e)
    print(f"ключей: {len(d['ru'])}, ошибок: {len(errors)}, предупреждений: {len(warnings)}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
