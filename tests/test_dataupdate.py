"""Data package: validation, packing, install and fallback. Run: python -m unittest discover tests"""
import hashlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
import zipfile

ROOT = os.path.join(os.path.dirname(__file__), "..")
sys.path.insert(0, os.path.join(ROOT, "helper"))

import datacheck  # noqa: E402
import dataupdate  # noqa: E402


def make_pack(src, mutate=None, version="2999.01.01"):
    files, buf = {}, io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        for n in datacheck.SPEC:
            if n in datacheck.OPTIONAL and not os.path.exists(os.path.join(src, n)):
                continue
            raw = open(os.path.join(src, n), "rb").read()
            if mutate and n == mutate[0]:
                raw = mutate[1](raw)
            files[n] = {"size": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
            z.writestr(n, raw)
    raw = buf.getvalue()
    return raw, {"schema": dataupdate.SCHEMA, "version": version, "date": "2999-01-01", "files": files,
                 "zip": {"name": "data-pack.zip", "size": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}}


class DataTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.old = (dataupdate.CACHE, dict(dataupdate.ACTIVE), dataupdate.say)
        dataupdate.CACHE = os.path.join(self.tmp, "cache")
        dataupdate.say = lambda m: None

    def tearDown(self):
        dataupdate.CACHE, dataupdate.ACTIVE, dataupdate.say = self.old
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_bundled_data_is_valid(self):
        self.assertEqual(datacheck.validate(dataupdate.DATA), [])

    def test_pack_without_the_endgame_file_installs(self):
        src = os.path.join(self.tmp, "old")
        os.makedirs(src)
        for n in datacheck.SPEC:
            if n not in datacheck.OPTIONAL:
                shutil.copyfile(os.path.join(dataupdate.DATA, n), os.path.join(src, n))
        self.assertEqual(datacheck.validate(src, datacheck.counts(datacheck.load_all(dataupdate.DATA)[0])), [])
        raw, m = make_pack(src)
        dataupdate.install(raw, m)
        self.assertFalse(os.path.exists(os.path.join(dataupdate.CACHE, "endgame.json")))

    def test_sharp_drop_is_rejected(self):
        prev = {n: c * 2 for n, c in datacheck.counts(datacheck.load_all(dataupdate.DATA)[0]).items()}
        self.assertTrue(any("упало" in e for e in datacheck.validate(dataupdate.DATA, prev)))

    def test_missing_field_is_rejected(self):
        def cut(raw):
            g = json.loads(raw)
            g[0].pop("name")
            return json.dumps(g).encode()
        raw, m = make_pack(dataupdate.DATA, ("gems.json", cut))
        with self.assertRaises(ValueError):
            dataupdate.install(raw, m)
        self.assertFalse(os.path.exists(dataupdate.CACHE))

    def test_broken_tree_is_rejected(self):
        tree = datacheck.load_all(dataupdate.DATA)[0]["tree.json"]
        self.assertEqual(datacheck._tree(tree), [])
        self.assertTrue(datacheck._tree(dict(tree, starts={"Ranger": 50459})))
        self.assertTrue(datacheck._tree(dict(tree, edges=tree["edges"][:-200])))
        self.assertTrue(datacheck._tree(dict(tree, edges=tree["edges"] + [[1, 2]])))
        self.assertTrue(datacheck._tree(dict(tree, en={})))

    def test_bad_hash_is_rejected(self):
        raw, m = make_pack(dataupdate.DATA)
        m["zip"]["sha256"] = "0" * 64
        with self.assertRaises(ValueError):
            dataupdate.install(raw, m)

    def test_extra_file_is_rejected(self):
        raw, m = make_pack(dataupdate.DATA)
        buf = io.BytesIO(raw)
        with zipfile.ZipFile(buf, "a") as z:
            z.writestr("../evil.json", "{}")
        m["zip"]["sha256"] = hashlib.sha256(buf.getvalue()).hexdigest()
        with self.assertRaises(ValueError):
            dataupdate.install(buf.getvalue(), m)

    def test_install_and_pick(self):
        self.assertEqual(dataupdate.pick(), dataupdate.DATA)
        raw, m = make_pack(dataupdate.DATA)
        dataupdate.install(raw, m)
        self.assertEqual(dataupdate.pick(), dataupdate.CACHE)
        self.assertEqual(dataupdate.info()["source"], "downloaded")

    def test_older_cache_is_ignored(self):
        raw, m = make_pack(dataupdate.DATA, version="2000.01.01")
        dataupdate.install(raw, m)
        self.assertEqual(dataupdate.pick(), dataupdate.DATA)

    def test_broken_cache_falls_back(self):
        raw, m = make_pack(dataupdate.DATA)
        dataupdate.install(raw, m)
        open(os.path.join(dataupdate.CACHE, "gems.json"), "w").write("{oops")
        self.assertEqual(dataupdate.pick(), dataupdate.DATA)

    def test_no_network_keeps_working(self):
        dataupdate.BASE = "http://127.0.0.1:9/"
        self.assertFalse(dataupdate.check_update())
        self.assertEqual(dataupdate.pick(), dataupdate.DATA)

    def test_pack_script(self):
        out = os.path.join(self.tmp, "out")
        subprocess.run([sys.executable, os.path.join(ROOT, "tools", "data_pack.py"), out], check=True, capture_output=True)
        m = json.load(open(os.path.join(out, "manifest.json"), encoding="utf-8"))
        raw = open(os.path.join(out, "data-pack.zip"), "rb").read()
        dataupdate.install(raw, m)
        self.assertEqual(datacheck.validate(dataupdate.CACHE), [])


if __name__ == "__main__":
    unittest.main()
