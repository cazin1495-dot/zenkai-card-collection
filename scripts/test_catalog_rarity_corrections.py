import json
import unittest
from catalog_rarity_guard import check_corrections, read_corrections


def correction(card="chifuyu", old="legendaire", new="mythique"):
    return {"id": card, "from": old, "to": new, "reason": "Correction admin"}


class CatalogCorrectionTests(unittest.TestCase):
    def setUp(self):
        self.before = {"chifuyu": "legendaire", "goku": "mythique"}
        self.after = {**self.before, "chifuyu": "mythique"}
        self.log = [correction()]

    def test_exact_correction(self):
        self.assertEqual(check_corrections(self.before, self.after, [], self.log), (0, 1))

    def test_new_card_still_allowed(self):
        self.assertEqual(check_corrections(self.before, {**self.after, "new": "rare"}, [], self.log), (1, 1))

    def test_unrelated_change_rejected(self):
        with self.assertRaises(ValueError):
            check_corrections(self.before, {**self.after, "goku": "rare"}, [], self.log)

    def test_deletion_rejected(self):
        with self.assertRaises(ValueError):
            check_corrections(self.before, {"chifuyu": "mythique"}, [], self.log)

    def test_wrong_start_rejected(self):
        with self.assertRaises(ValueError):
            check_corrections(self.before, self.after, [], [correction(old="rare")])

    def test_missing_correction_rejected(self):
        with self.assertRaises(ValueError):
            check_corrections(self.before, self.after, [], [])

    def test_committed_correction_preserved(self):
        self.assertEqual(check_corrections(self.after, self.after, self.log, self.log), (0, 0))

    def test_accidental_reversal_rejected(self):
        with self.assertRaises(ValueError):
            check_corrections(self.after, self.before, self.log, self.log)

    def test_journal_removal_rejected(self):
        with self.assertRaises(ValueError):
            check_corrections(self.after, self.before, self.log, [])

    def test_journal_rewrite_rejected(self):
        with self.assertRaises(ValueError):
            check_corrections(self.after, self.after, self.log, [{**self.log[0], "reason": "Rewritten"}])

    def test_second_explicit_correction(self):
        log = read_corrections(json.dumps(self.log + [correction(old="mythique", new="epique")]))
        current = {**self.after, "chifuyu": "epique"}
        self.assertEqual(check_corrections(self.after, current, self.log, log), (0, 1))
        self.assertEqual(check_corrections(self.before, current, [], log), (0, 1))

    def test_new_since_old_base(self):
        self.assertEqual(check_corrections({"goku": "mythique"}, self.after, [], self.log), (1, 0))

    def test_bad_journal_rejected(self):
        for log in ([correction(new="duo")], [correction(old="transcendance")],
                    [correction(new="legendaire")], [correction(), correction()],
                    [{**correction(), "reason": ""}], [{}], {}):
            with self.subTest(log=log), self.assertRaises(ValueError):
                read_corrections(json.dumps(log))


if __name__ == "__main__":
    unittest.main()
