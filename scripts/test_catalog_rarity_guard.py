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


if __name__ == "__main__":
    unittest.main()
