"""A PoB2 save made from a bundled build, for the importer tests. Not a real export: it holds the parts the importer reads."""
import base64
import zlib
from xml.sax.saxutils import quoteattr

JUNK_NODE = 999999  # not in the tree, like an ascendancy node


def gem_tag(name, by_name, support=False):
    gem = by_name.get(name)
    effect = gem["effect"] if gem else ("Support" if support else "") + name.replace(" ", "") + "Player"
    ident = gem["id"] if gem else "SkillGem" + name.replace(" ", "")
    return ('<Gem nameSpec=%s skillId=%s gemId="Metadata/Items/Gems/%s" level="20" quality="0" enabled="true" count="1"/>'
            % (quoteattr(name), quoteattr(effect), ident))


def make_pob(build, gems, tree):
    by_name = {g["name"]: g for g in gems}
    groups = []
    for skill in build["skills"]:
        inner = gem_tag(skill["id"], by_name) + "".join(gem_tag(s, by_name, True) for s in skill.get("supports", []))
        groups.append('<Skill label="" enabled="true" mainActiveSkill="1">%s</Skill>' % inner)
    snipe = gem_tag("Snipe", by_name)
    groups.append('<Skill enabled="true"><Gem nameSpec="Item Skill" skillId="ItemSkillPlayer" gemId="" level="1" enabled="true"/></Skill>')
    route = sorted({n for goal in build["passives"] for n in goal["path"]})
    nodes = sorted(route + [tree["starts"][build["class"]], JUNK_NODE], reverse=True)  # PoB gives no useful order
    xml = ('<?xml version="1.0" encoding="UTF-8"?>\n<PathOfBuilding2>'
           '<Build level="60" className="%s" ascendClassName="%s" mainSocketGroup="1"/>'
           '<Skills activeSkillSet="1"><SkillSet id="1">%s</SkillSet></Skills>'
           '<Tree activeSpec="1"><Spec title="x" classId="1" ascendClassId="1" nodes="%s"/></Tree>'
           '<Notes>x</Notes></PathOfBuilding2>'
           % (build["class"], build["ascendancy"]["id"], "".join(groups), ",".join(map(str, nodes))))
    code = base64.urlsafe_b64encode(zlib.compress(xml.encode("utf-8"))).decode("ascii")
    return {"xml": xml, "code": code, "route": route, "nodes": nodes, "snipe": snipe,
            "linked": {s["id"]: s.get("supports", []) for s in build["skills"]}}
