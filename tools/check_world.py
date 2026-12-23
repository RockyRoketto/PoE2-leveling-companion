"""Проверка английских полей зон (их пишет world_en.py). Вызывается из check_data.py."""


def check_world(d, rep, text_problems):
    """Английские поля зон: столько же записей, сколько русских, и без кириллицы."""
    lost = 0
    for zid, z in d["world"]["zones"].items():
        pairs = [("боссы", z["b"], z.get("be"))] + [(o["n"], o["r"], o.get("re")) for o in z["o"]]
        for what, ru, en in pairs:
            if en is not None and len(ru) != len(en):
                rep.err("зоны", f"{zid}: {what}: английских {len(en)}, русских {len(ru)}")
            lost += bool(ru) and en is None
        for s in [o["e"] for o in z["o"] if "e" in o] + [x for _, _, en in pairs for x in en or []]:
            text_problems("зоны EN", zid, s, rep, need_cyr=False)
        lost += sum("e" not in o for o in z["o"])
    rep.note("зоны", f"без английского имени или награды: {lost}")
