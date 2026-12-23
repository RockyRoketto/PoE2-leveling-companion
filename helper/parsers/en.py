"""Английский клиент. Сверено с живым логом: уровень, смерть, пассивки; названия локаций приходят строкой [SCENE]."""
import re

RE_LEVEL = re.compile(r"\] : (.+?) \(([^()]+)\) is now level (\d+)")
RE_ZONE = re.compile(r"\] : You have entered (.+?)\.?\s*$")
RE_DEATH = re.compile(r"\] : (.+?) has been slain\.")
OLD_KEYS = ["is now level", "has been slain"]
