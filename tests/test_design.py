"""Checks the Clorne look against design/DESIGN.md. Run with: python3 tests/test_design.py"""
import re
import unittest
from pathlib import Path

from test_accessibility import contrast

ROOT = Path(__file__).parent.parent
STYLE = (ROOT / "style.css").read_text()
TOKENS = dict(re.findall(r"--([\w-]+): (#[0-9a-f]{6});", STYLE))


class Design(unittest.TestCase):
    def test_the_colours_are_the_ones_in_the_spec(self):
        spec = dict(re.findall(r"\| `--([\w-]+)` \| `(#[0-9A-F]{6})`", (ROOT / "design/DESIGN.md").read_text()))
        self.assertGreater(len(spec), 7)
        for name, colour in spec.items():
            self.assertEqual(TOKENS[name], colour.lower(), name)

    def test_text_contrast(self):
        pairs = [(text, back) for text in ("label", "sec", "accent-text", "warn") for back in ("bg", "card")]
        pairs += [("bg", "accent"), ("bg", "label"), ("warn", "warn-bg"), ("accent-text", "good-bg")]
        for text, back in pairs:
            with self.subTest(f"{text} on {back}"):
                self.assertGreaterEqual(contrast(TOKENS[text], TOKENS[back]), 4.5)

    def test_older_colour_names_match_the_new_ones(self):
        same = {"ink": "label", "muted": "sec", "link": "accent-text", "page": "bg", "brand": "label", "good": "accent-text", "bad": "warn", "bad-bg": "warn-bg"}
        for old, new in same.items():
            self.assertEqual(TOKENS[old], TOKENS[new], old)

    def test_coral_is_only_for_the_wordmark(self):
        self.assertEqual(STYLE.count("var(--coral)"), 1)

    def test_the_header_has_the_wordmark_and_all_six_tabs(self):
        page = (ROOT / "index.html").read_text()
        self.assertIn('Clo<span class="r">r</span>ne', page)
        self.assertIn("fill='%23ff6f61'", page)
        self.assertEqual(re.findall(r'href="(#\w*)" data-view="\w+">([^<]+)<', page), [
            ("#", "Compare"), ("#receipt", "Check a receipt"), ("#methods", "Card or bank"),
            ("#year", "Full year"), ("#schools", "Schools"), ("#about", "How it works"),
        ])

    def test_the_site_is_called_clorne(self):
        page = (ROOT / "index.html").read_text()
        self.assertIn("<title>Clorne", page)
        self.assertIn('property="og:title" content="Clorne', page)
        for name in ("index.html", "README.md", "CLAUDE.md"):
            self.assertNotRegex((ROOT / name).read_text(), "Student Transfer Cost Checker|SaveMyTuition")

    def test_light_mode_no_web_fonts_and_no_transition_all(self):
        page = (ROOT / "index.html").read_text()
        for banned in ("prefers-color-scheme", "@import", "@font-face", "transition: all"):
            self.assertNotIn(banned, STYLE)
        self.assertNotIn("fonts.g", page)
        self.assertIn("prefers-reduced-motion: reduce", STYLE)


if __name__ == "__main__":
    unittest.main()
