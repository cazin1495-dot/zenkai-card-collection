import io
import json
import tempfile
import unittest

from pathlib import Path
from unittest.mock import patch
from contextlib import redirect_stdout

import catalogue_sync_guard as guard


class CatalogueSyncTests(unittest.TestCase):

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)

        self.root = Path(self.temp.name)
        path = self.root / guard.REGISTRY
        path.parent.mkdir(parents=True)

        path.write_text(json.dumps({
            "standard": "rare",
            "duo-test": "duo",
            "trans-test": "transcendance",
            "c5-emma-tr": "commune",
        }), encoding="utf-8")

        self.valid = (
            "standard,rare,f,f\n"
            "duo-test,duo,f,f\n"
            "trans-test,transcendance,t,t\n"
            "c5-emma-tr,commune,t,f\n"
        )

    def run_guard(self, content):
        output = io.StringIO()

        with patch.object(guard, "ROOT", self.root):
            with patch("sys.stdin", io.StringIO(content)):
                with redirect_stdout(output):
                    guard.main()

        return output.getvalue()

    def test_exact_sync(self):
        self.assertIn(
            "SYNCHRONISATION : OK",
            self.run_guard(self.valid),
        )

    def test_missing_card(self):
        with self.assertRaises(SystemExit):
            self.run_guard(self.valid.replace(
                "standard,rare,f,f\n", ""
            ))

    def test_extra_card(self):
        with self.assertRaises(SystemExit):
            self.run_guard(
                self.valid + "extra,rare,f,f\n"
            )

    def test_changed_rarity(self):
        with self.assertRaises(SystemExit):
            self.run_guard(self.valid.replace(
                "standard,rare", "standard,mythique"
            ))

    def test_false_transcendance(self):
        with self.assertRaises(SystemExit):
            self.run_guard(self.valid.replace(
                "standard,rare,f,f",
                "standard,rare,t,f"
            ))

    def test_emma_identity(self):
        with self.assertRaises(SystemExit):
            self.run_guard(self.valid.replace(
                "c5-emma-tr,commune,t,f",
                "c5-emma-tr,commune,f,f"
            ))

    def test_duplicate_id(self):
        with self.assertRaises(ValueError):
            self.run_guard(
                self.valid + "standard,rare,f,f\n"
            )

    def test_invalid_identity(self):
        with self.assertRaises(ValueError):
            self.run_guard(self.valid.replace(
                "standard,rare,f,f",
                "standard,rare,x,f"
            ))


if __name__ == "__main__":
    unittest.main()
