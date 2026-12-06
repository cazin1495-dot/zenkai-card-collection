import unittest

from catalog_rarity_guard import (
    check_append_only,
    read_registry,
)


class CatalogRarityGuardTests(unittest.TestCase):

    def setUp(self):
        self.before = {
            "goku": "mythique",
            "test-rare": "rare",
            "test-duo": "duo",
        }

    def test_existing_registry_is_preserved(self):
        self.assertEqual(
            check_append_only(self.before, dict(self.before)), 0
        )

    def test_new_characters_are_allowed(self):
        current = {
            **self.before,
            "new-character": "epique",
            "new-character-2": "commune",
        }

        self.assertEqual(
            check_append_only(self.before, current), 2
        )

    def test_existing_rarity_cannot_change(self):
        current = {**self.before, "goku": "commune"}

        with self.assertRaises(ValueError):
            check_append_only(self.before, current)

    def test_existing_reference_cannot_disappear(self):
        current = dict(self.before)
        del current["test-rare"]

        with self.assertRaises(ValueError):
            check_append_only(self.before, current)

    def test_duplicate_identifier_is_rejected(self):
        with self.assertRaises(ValueError):
            read_registry('{"goku":"rare","goku":"mythique"}')

    def test_invalid_rarity_is_rejected(self):
        with self.assertRaises(ValueError):
            read_registry('{"goku":"invalid"}')

    def test_empty_registry_is_rejected(self):
        with self.assertRaises(ValueError):
            read_registry('{}')


    def test_transcendance_is_a_valid_rarity(self):
        self.assertEqual(
            read_registry('{"new-tr":"transcendance"}'),
            {"new-tr": "transcendance"}
        )

    def test_new_transcendance_is_allowed(self):
        current = {
            **self.before,
            "future-tr": "transcendance",
        }

        self.assertEqual(
            check_append_only(self.before, current), 1
        )

    def test_existing_transcendance_cannot_change(self):
        before = {
            **self.before,
            "existing-tr": "transcendance",
        }

        current = {
            **before,
            "existing-tr": "mythique",
        }

        with self.assertRaises(ValueError):
            check_append_only(before, current)

    def test_existing_transcendance_cannot_disappear(self):
        before = {
            **self.before,
            "existing-tr": "transcendance",
        }

        with self.assertRaises(ValueError):
            check_append_only(before, self.before)

    def test_all_eight_rarities_are_allowed(self):
        registry = {
            "card-1": "commune",
            "card-2": "non_commune",
            "card-3": "rare",
            "card-4": "epique",
            "card-5": "legendaire",
            "card-6": "mythique",
            "card-7": "duo",
            "card-8": "transcendance",
        }

        import json

        self.assertEqual(
            read_registry(json.dumps(registry)),
            registry
        )



class CatalogImportTests(unittest.TestCase):

    def setUp(self):
        import json
        import runpy
        import tempfile
        from pathlib import Path

        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)

        self.registry = Path(self.temp.name) / "registry.json"
        self.audit = Path(self.temp.name) / "audit.json"

        self.registry.write_text(
            json.dumps({"historique": "mythique"}),
            encoding="utf-8",
        )

        self.original = self.registry.read_bytes()

        self.update = runpy.run_path(
            str(Path(__file__).with_name(
                "update-catalog-rarities.py"
            ))
        )["update_registry"]

    def incoming(self, entries):
        import json

        self.audit.write_text(
            json.dumps({
                "catalogue": [
                    {"id": card_id, "rarete_actuelle": rarity}
                    for card_id, rarity in entries
                ]
            }),
            encoding="utf-8",
        )

    def test_import_dry_run_does_not_write(self):
        self.incoming([("nouvelle", "rare")])

        result = self.update(
            self.registry, self.audit, dry_run=True
        )

        self.assertEqual(result["added"], 1)
        self.assertEqual(result["total"], 2)
        self.assertEqual(self.registry.read_bytes(), self.original)

    def test_import_accepts_all_eight_rarities(self):
        from catalog_rarity_guard import ALLOWED

        entries = [
            (f"nouvelle-{rarity}", rarity)
            for rarity in sorted(ALLOWED)
        ]

        self.incoming(entries)

        result = self.update(self.registry, self.audit)

        self.assertEqual(result["added"], 8)
        self.assertEqual(result["total"], 9)

        current = read_registry(
            self.registry.read_text(encoding="utf-8")
        )

        self.assertEqual(
            current,
            {"historique": "mythique", **dict(entries)},
        )

    def test_import_can_be_repeated_without_changes(self):
        self.incoming([("nouvelle", "duo")])

        self.update(self.registry, self.audit)
        original = self.registry.read_bytes()

        result = self.update(self.registry, self.audit)

        self.assertEqual(result["added"], 0)
        self.assertEqual(self.registry.read_bytes(), original)

    def test_import_rejects_conflicts_by_default(self):
        self.incoming([
            ("historique", "commune"),
            ("nouvelle", "rare"),
        ])

        with self.assertRaises(ValueError):
            self.update(self.registry, self.audit)

        self.assertEqual(self.registry.read_bytes(), self.original)

    def test_import_explicit_conflict_mode_preserves_history(self):
        self.incoming([
            ("historique", "commune"),
            ("nouvelle", "transcendance"),
        ])

        result = self.update(
            self.registry,
            self.audit,
            ignore_conflicts=True,
        )

        self.assertEqual(result["conflicts"], 1)
        self.assertEqual(result["added"], 1)

        self.assertEqual(
            read_registry(self.registry.read_text()),
            {
                "historique": "mythique",
                "nouvelle": "transcendance",
            },
        )

    def test_import_rejects_duplicate_ids(self):
        self.incoming([
            ("nouvelle", "rare"),
            ("nouvelle", "epique"),
        ])

        with self.assertRaises(ValueError):
            self.update(self.registry, self.audit)

        self.assertEqual(self.registry.read_bytes(), self.original)

    def test_import_rejects_invalid_entries(self):
        for entries in [
            [("nouvelle", "invalid")],
            [("", "rare")],
            [(" nouvelle ", "rare")],
            [(None, "rare")],
            [("nouvelle", None)],
            [],
        ]:
            with self.subTest(entries=entries):
                self.incoming(entries)

                with self.assertRaises(ValueError):
                    self.update(self.registry, self.audit)

                self.assertEqual(
                    self.registry.read_bytes(), self.original
                )

    def test_import_rejects_duplicate_json_keys(self):
        self.audit.write_text(
            '{"catalogue":[{"id":"a","id":"b",'
            '"rarete_actuelle":"rare"}]}',
            encoding="utf-8",
        )

        with self.assertRaises(ValueError):
            self.update(self.registry, self.audit)

        self.assertEqual(self.registry.read_bytes(), self.original)


if __name__ == "__main__":
    unittest.main()
