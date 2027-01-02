"""Checks the page in a real browser. Skipped where there is no Chrome. Run with: python3 tests/test_browser.py"""
import unittest

from browser import CHROME, Browser

SEARCH = """const E = document.querySelector('#search-form').elements;
for (const [name, value] of [['corridor', 'INR'], ['school', SCHOOL]]) { E[name].value = value; E[name].dispatchEvent(new Event('change', { bubbles: true })); }
document.querySelector('#search-form').requestSubmit();"""
SHOWN = """return [document.title.split(':')[0], document.querySelector('#school').value, document.querySelector('[name=dest]:checked').value,
  document.querySelector('#results').hidden ? '' : document.querySelector('#results-summary').textContent]"""


@unittest.skipUnless(CHROME, "Chrome is not installed")
class Page(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.page = Browser()

    @classmethod
    def tearDownClass(cls):
        cls.page.close()

    def go(self, hash):
        self.page.run(f"location.hash = '{hash}'; await new Promise((done) => setTimeout(done, 60))")
        return self.page.run(SHOWN)

    def step(self, by):
        self.page.run(f"history.go({by}); await new Promise((done) => setTimeout(done, 150))")
        return self.page.run(SHOWN)

    def test_a_new_school_link_switches_the_form(self):
        self.page.open("#laurier")
        self.assertEqual(self.page.run(SHOWN), ["Wilfrid Laurier University", "laurier", "CAD", ""])
        self.assertEqual(self.go("#uoft"), ["University of Toronto", "uoft", "CAD", ""])
        self.assertEqual(self.go("#nyu"), ["New York University (NYU)", "nyu", "USD", ""])
        self.assertEqual(self.step(-2), ["Wilfrid Laurier University", "laurier", "CAD", ""])
        self.assertEqual(self.step(1), ["University of Toronto", "uoft", "CAD", ""])

    def test_a_new_school_link_switches_the_results(self):
        self.page.open("#laurier")
        self.page.run(SEARCH.replace("SCHOOL", "'laurier'"))
        laurier = ["Wilfrid Laurier University", "laurier", "CAD", "CA$10,000 from India to Wilfrid Laurier University"]
        toronto = ["University of Toronto", "uoft", "CAD", "CA$10,000 from India to University of Toronto"]
        self.assertEqual(self.page.run(SHOWN), laurier)
        self.assertEqual(self.go("#uoft"), toronto)
        self.assertEqual(self.go("#nyu")[1:3], ["nyu", "USD"])
        self.assertIn("US$10,000 from India to New York University", self.page.run(SHOWN)[3])
        self.assertEqual(self.step(-1), toronto)
        self.assertEqual(self.step(-1), laurier)
        self.assertEqual(self.step(-1), [*laurier[:3], ""])  # the form
        self.assertEqual(self.step(1), laurier)
        self.assertEqual(self.step(1), toronto)
        self.page.run("document.querySelector('#edit-search').click()")
        self.assertEqual(self.page.run(SHOWN), [*toronto[:3], ""])  # not back to Laurier

    def test_an_unknown_school_never_keeps_the_last_one(self):
        self.page.open("#laurier")
        self.assertEqual(self.go("#notaschool"), ["Clorne", "", "CAD", ""])
        self.assertFalse(self.page.run("return document.querySelector('#no-school').hidden"))

    def test_the_amount_is_never_cut_off(self):
        for width in (320, 375, 768, 1000, 1280):
            self.page.open(width=width)
            # Fonts are not equally wide, and only some browsers size a field to its text by themselves.
            self.page.run("document.body.style.fontFamily = 'Verdana'; document.querySelector('#amount').style.fieldSizing = 'fixed'")
            for amount in ("10,000", "100,000", "1,000,000", "1,000,000.50"):
                room, text = self.page.run(f"""const input = document.querySelector('#amount');
                    input.value = '{amount}'; input.dispatchEvent(new Event('input', {{ bubbles: true }}));
                    const copy = document.createElement('span'); copy.textContent = input.value;
                    copy.style.cssText = 'position: absolute; white-space: pre';
                    for (const name of ['fontFamily', 'fontSize', 'fontWeight', 'letterSpacing', 'fontVariantNumeric']) copy.style[name] = getComputedStyle(input)[name];
                    document.body.append(copy);
                    const text = copy.getBoundingClientRect().width; copy.remove();
                    return [input.clientWidth, text];""")
                self.assertGreater(text, 20)
                self.assertGreaterEqual(room, text, f"{amount} at {width}px")

    def test_the_button_under_the_headline_goes_to_the_form(self):
        self.page.open(width=375)
        self.page.run("document.querySelector('#to-form').click()")
        self.page.wait("Math.abs(document.querySelector('#form-title').getBoundingClientRect().top - 113) < 2")
        self.assertEqual(self.page.run("return [document.activeElement.id, location.hash]"), ["form-title", ""])
        self.page.open(width=1280)
        self.assertEqual(self.page.run("return document.querySelector('#to-form').offsetHeight"), 0)

    def test_the_table_heading_is_on_one_line(self):
        self.page.open("#laurier", 1280)
        self.page.run(SEARCH.replace("SCHOOL", "'laurier'"))
        for room, text in self.page.run("return [...document.querySelectorAll('#columns span')].map((s) => [s.clientWidth, s.scrollWidth])"):
            self.assertLessEqual(text, room)
        self.assertLess(self.page.run("return document.querySelector('#columns').clientHeight"), 44)

    def test_nothing_is_wider_than_the_screen(self):
        for width in (320, 375, 768, 800, 850, 900, 1000, 1280):
            for page in ("", "#receipt", "#about"):
                self.page.open(page, width)
                self.page.run("document.body.style.paddingRight = innerWidth < 768 ? '' : '17px'")  # a scrollbar that takes up room, as on Windows
                self.assertEqual(self.page.run("return document.documentElement.scrollWidth - document.documentElement.clientWidth"), 0, f"{page} at {width}px")
                self.assertLessEqual(self.page.run("const t = document.querySelector('.tabs'); return innerWidth < 768 ? 0 : t.scrollWidth - t.clientWidth"), 0, f"tabs at {width}px")


if __name__ == "__main__":
    unittest.main()
