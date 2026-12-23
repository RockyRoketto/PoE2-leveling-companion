"""Проверка data/endgame.json для check_data.py: у каждой карты есть id и английское имя, шаги цепочки ведут к картам."""


def check_endgame(d, rep, text_problems):
    e = d["endgame"]
    maps = e.get("maps") or {}
    if not maps:
        rep.err("эндгейм", "карт нет")
    for mid, m in maps.items():
        if not mid.startswith("Map"):
            rep.err("эндгейм", f"карта «{mid}»: id не похож на карту")
        text_problems("карты EN", mid, m.get("en"), rep, need_cyr=False)
        if "ru" in m:
            text_problems("карты RU", mid, m["ru"], rep, need_cyr=True)
        if len(m.get("bossRu", [])) not in (0, len(m.get("boss", []))):
            rep.err("эндгейм", f"{mid}: русских боссов не столько, сколько английских")
    keys = [s["k"] for s in e.get("chain", [])]
    if len(set(keys)) != len(keys) or not keys:
        rep.err("эндгейм", "шаги цепочки пустые или повторяются")
    for s in e.get("chain", []):
        lost = [i for i in s.get("ids", []) if i not in maps]
        if lost:
            rep.err("эндгейм", f"шаг {s['k']}: нет карт {', '.join(lost)}")
    for t in e.get("trials", []):
        if not t.get("ids") or not t.get("en"):
            rep.err("эндгейм", "у испытания нет id или имени")
