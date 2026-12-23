"""Строки лога, одинаковые во всех локалях."""
import re

RE_SCENE = re.compile(r"\[SCENE\] Set Source \[([^\]]+)\]")
RE_SKIP_SCENE = re.compile(r"^\((?:null|unknown)\)$|^(?:Акт|Act) \d+$", re.I)
RE_AREA = re.compile(r'Generating level (\d+) area "([^"]+)"(?: with seed (\d+))?')
RE_SESSION = re.compile(r"\*{5} LOG FILE OPENING")
RE_ALLOC = re.compile(r"Successfully (un|de)?-?allocated passive skill id: ([^,\s]+)")
OLD_KEYS = ["allocated passive", "Generating level", "LOG FILE OPENING"]
