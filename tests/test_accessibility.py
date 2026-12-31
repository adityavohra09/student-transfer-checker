"""Checks text contrast and page structure. Run with: python3 tests/test_accessibility.py"""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).parent.parent
COLOURS = dict(re.findall(r"--([\w-]+): (#[0-9a-f]{6});", (ROOT / "style.css").read_text()))


def contrast(first, second):
    def light(colour):
        parts = [int(colour[i : i + 2], 16) / 255 for i in (1, 3, 5)]
        r, g, b = [p / 12.92 if p <= 0.04045 else ((p + 0.055) / 1.055) ** 2.4 for p in parts]
        return 0.2126 * r + 0.7152 * g + 0.0722 * b

    high, low = sorted((light(first), light(second)), reverse=True)
    return (high + 0.05) / (low + 0.05)


class Accessibility(unittest.TestCase):
    def test_text_contrast_is_at_least_4_5(self):
        pairs = [(text, back) for text in ("ink", "muted", "link", "bad", "good") for back in ("page", "card")]
        pairs += [("good", "good-bg"), ("warn", "warn-bg"), ("bad", "bad-bg"), ("card", "brand")]
        for text, back in pairs:
            with self.subTest(f"{text} on {back}"):
                self.assertGreaterEqual(contrast(COLOURS[text], COLOURS[back]), 4.5)

    def test_control_borders_and_focus_ring_are_at_least_3(self):
        self.assertGreaterEqual(contrast(COLOURS["control-line"], COLOURS["card"]), 3)
        self.assertGreaterEqual(contrast("#b45f00", COLOURS["card"]), 3)

    def test_page_structure(self):
        page = (ROOT / "index.html").read_text()
        self.assertIn('<html lang="en">', page)
        self.assertEqual(page.count("<h1"), 1)
        self.assertNotIn("<!-- slot", page)
        ids = re.findall(r'\sid="([^"]+)"', page)
        self.assertEqual(len(ids), len(set(ids)))
        for target in re.findall(r'(?:for|aria-labelledby)="([^"]+)"', page):
            self.assertIn(target, ids)


if __name__ == "__main__":
    unittest.main()
