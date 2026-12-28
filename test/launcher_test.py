"""Simulate selection without opening a native window or reading a video."""
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import sys
import os

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
import desktop


class Start(unittest.TestCase):
    def test_select(self):
        before = os.getcwd()
        self.addCleanup(os.chdir,before)
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp)
            saved = path/"Korner-Detay.html"
            saved.write_text("original")
            video = path/"recording with spaces.mov"
            with patch.object(desktop,"install"), patch.object(desktop,"choose") as picker, \
                 patch.object(desktop.subprocess,"run") as call, patch.object(desktop.sys,"platform","test"), \
                 patch.object(desktop.os,"startfile",create=True):
                picker.return_value = None
                desktop.start()
                call.assert_not_called()
                picker.return_value = (video, path, True, 2.75, True)
                call.return_value.returncode = 0
                desktop.start()
                cmd = call.call_args.args[0]
                self.assertIn(path/"Korner-Detay-2.html",cmd)
                self.assertEqual(saved.read_text(),"original")
                for arg in (video,"--frames","144","--mirror","--beard","2.75","--self"):
                    self.assertIn(arg,cmd)


if __name__ == "__main__":
    unittest.main()
