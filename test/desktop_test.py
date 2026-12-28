"""Desktop contract and geometry tests. Uses only synthetic heads."""
import json
import os
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "desktop"))
import engine
import panel
import quality
import studio


class Contract(unittest.TestCase):
    def test_video_only(self):
        for facts in [dict(w=2160, h=3840, n=840, fps=30), dict(w=1080, h=1920, n=360, fps=30)]:
            engine.validate(facts)
            for bad in [dict(n=1), dict(n=4000), dict(fps=0), dict(w=9999), dict(h=20)]:
                with self.assertRaises(ValueError):
                    engine.validate(facts | bad)

    def test_privacy(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp)
            video = path/"video.mp4"
            video.write_bytes(b"bad")
            with self.assertRaises(ValueError):
                studio.run(video, path/"model.html", False, 0)
            video.write_bytes(b"0000ftyp0000")
            dest = path/"model.html"
            dest.write_text("original")
            with self.assertRaises(ValueError):
                studio.run(video, dest, False, 0)
            self.assertEqual(dest.read_text(), "original")
            (path/".git").mkdir()
            with self.assertRaises(ValueError):
                studio.local(video)

    def test_single_orbit(self):
        check = {"clips":{"c1":{"seen":True, "role":"orbit"}},
                 "faults":[{"weight":2, "what":"no clip with expressions"}]}
        self.assertIsNone(quality.engel(check, 3))
        check["faults"].append({"weight":3,"what":"blurred"})
        self.assertIsNotNone(quality.engel(check, 3))
        box = lambda a, b: [SimpleNamespace(x=a, y=a), SimpleNamespace(x=b, y=b)]
        self.assertTrue(quality.distinct(box(.1,.4),box(.5,.8)))
        self.assertFalse(quality.distinct(box(.1,.7),box(.13,.69)))

    @classmethod
    def setUpClass(cls):
        os.environ["FACE3D_CACHE"] = str(studio.RUNTIME)
        engine.activate(studio.RUNTIME/"vendor", frames=144)

    def test_dense_matches(self):
        import ba
        self.assertEqual(ba.match.keywords["part"], 256)
        # Compare indices in both directions across a block boundary and ties.
        for seed in [7,11,23]:
            rng = np.random.default_rng(seed)
            a = rng.random((1573,128), dtype=np.float32)
            a /= np.linalg.norm(a, axis=1, keepdims=True)
            b = a[rng.permutation(len(a))[:1083]].copy()
            b[11] = b[88]
            for mask in [None, rng.random((len(a),len(b))) > .2]:
                expected = ba.match.func(a,b,near=mask)
                actual = ba.match(a,b,near=mask)
                self.assertGreater(len(actual[0]), 600)
                np.testing.assert_array_equal(actual,expected)

    def test_game_binding(self):
        import standin
        from project import Project
        grid = json.loads((ROOT/"src/template.json").read_text(encoding="utf-8"))["points"]
        with tempfile.TemporaryDirectory() as temp:
            base = Path(temp)
            (base/"project.json").write_text("{}")
            p = Project(temp)
            for seed in [7,11,23]:
                head = standin.person(p.ict(), seed)[1]
                np.savez(p.w("head.npz"), V=head)
                head.astype("<f4").tofile(base/"geo.bin")
                item = dict(buf="geo", type="f32", off=0, shape=list(head.shape))
                (base/"pack.json").write_text(json.dumps({"arrays":{"skin.pos":item}}))
                data = panel.bagla(p, base, grid)
                mesh = np.array(data["mesh"]).reshape(128,161,3)
                np.testing.assert_array_equal(mesh[:,0],mesh[:,-1])
                self.assertTrue((mesh[0] == mesh[0,0]).all())
                for axis in (0,1):
                    self.assertLess(np.linalg.norm(np.diff(mesh,axis=axis),axis=2).max(),4)
                for i,(x,y,_,_) in enumerate(data["eyes"]):
                    self.assertTrue(.37 <= x - i*.15 <= .48 and .38 <= y <= .53)


if __name__ == "__main__":
    unittest.main()
