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

    def test_notes_inside_the_dark_banner_keep_their_own_text_colour(self):
        self.assertRegex((ROOT / "style.css").read_text(), r"\.hero \.note, \.hero \.note a \{ color: var\(--warn\);")

    def test_page_structure(self):
        page = (ROOT / "index.html").read_text()
        self.assertIn('<html lang="en">', page)
        views = re.split(r'<(?:section|div) id="(home|results|methods|receipt|year|schools|about|pay-from-[a-z]+)"', page)
        for name, part in zip(views[1::2], views[2::2]):
            self.assertEqual(part.count("<h1"), 1, name)  # one page is shown at a time, each with its own main heading
        self.assertNotIn("<!-- slot", page)
        ids = re.findall(r'\sid="([^"]+)"', page)
        self.assertEqual(len(ids), len(set(ids)))
        ids.append("school-info-title")  # comes with the school's rules, from ui/school-card.js
        for target in re.findall(r'(?:for|aria-labelledby)="([^"]+)"', page):
            self.assertIn(target, ids)


class StaticForm(unittest.TestCase):
    """The form has to make sense before the data loads, or if a script fails."""
    page = (ROOT / "index.html").read_text()

    def test_every_common_amount_is_in_the_page(self):
        box = self.page.split('id="presets"')[1].split("</div>")[0]
        found = re.findall(r"id: '(\w+)', label: '([^']+)'", (ROOT / "presets.js").read_text())
        self.assertGreater(len(found), 3)
        for value, label in found:
            self.assertIn(f'value="{value}"', box)
            self.assertIn(f"<span>{label}</span>", box)

    def test_the_page_uses_one_name_for_the_real_rate(self):
        self.assertEqual(self.page.count("mid-market"), 1)  # the definition on How it works
        for old in ("true cost", "hidden cost", "\u2014", "recommended"):
            self.assertNotIn(old, self.page.lower())

    def test_the_quote_box_is_clearly_optional(self):
        self.assertIn("Got a quote from your school's portal? Enter it to compare against your exact price.", self.page)
        self.assertNotIn(" required", self.page.split('id="search-form"')[1].split("</form>")[0])

    def test_quote_labels_never_show_empty_brackets(self):
        self.assertNotIn("<span data-currency></span>", self.page)


if __name__ == "__main__":
    unittest.main()
