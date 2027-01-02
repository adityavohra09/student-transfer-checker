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

    def test_spacing_uses_one_scale(self):
        scale = {0, 4, 8, 12, 16, 24, 32, 48, 64}
        kept = {
            "2px": "the thin frame around a segmented control, from DESIGN.md",
            "1px": "hidden text for screen readers",
            "37px": "room for the chevron at the end of a picker",
            "20px": "the size of a checkbox",
            "44px": "the smallest touch target", "52px": "a row or the main button",
            "18px": "an icon", "-9px": "half a dot, so it sits on its value",
            "80px": "where a link stops below the name at the top of the details",
        }
        css = re.sub(r"/\*.*?\*/", "", STYLE, flags=re.S)
        for prop, value in re.findall(r"[\s{;](margin[\w-]*|padding[\w-]*|gap|column-gap|row-gap|min-height): ([^;}]+)", css):
            plain = re.sub(r"(?:calc|max|min|env)\((?:[^()]|\([^()]*\))*\)", "", value)
            for number in re.findall(r"-?[\d.]+(?:px|r?em)?", plain):
                if number in kept:
                    continue
                self.assertIn(number.removesuffix("px").lstrip("-"), {str(n) for n in scale}, f"{prop}: {value}")

    def test_text_uses_one_scale(self):
        sizes = set(re.findall(r"font-size: (?:min\(|clamp\()?(\d+)px", STYLE)) | set(re.findall(r"font: (\d+)px", STYLE))
        self.assertLessEqual(sizes, {"13", "15", "17", "22", "28", "34", "48", "60", "52", "64", "26", "30"})

    def test_sharing_details_are_in_the_page(self):
        page = (ROOT / "index.html").read_text()
        home = "https://adityavohra09.github.io/student-transfer-checker/"
        self.assertIn(f'<link rel="canonical" href="{home}">', page)
        self.assertIn(f'<meta property="og:image" content="{home}images/share.png">', page)
        for picture in re.findall(r'images/[\w-]+\.png', page):
            self.assertTrue((ROOT / picture).exists(), picture)
        self.assertRegex((ROOT / ".github/workflows/site.yml").read_text(), r"cp -r .*\bimages\b.* _site/")

    def test_light_mode_no_web_fonts_and_no_transition_all(self):
        page = (ROOT / "index.html").read_text()
        for banned in ("prefers-color-scheme", "@import", "@font-face", "transition: all"):
            self.assertNotIn(banned, STYLE)
        self.assertNotIn("fonts.g", page)
        self.assertIn("prefers-reduced-motion: reduce", STYLE)


if __name__ == "__main__":
    unittest.main()
