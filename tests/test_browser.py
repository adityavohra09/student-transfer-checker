"""Checks the page in a real browser. Skipped where there is no Chrome. Run with: python3 tests/test_browser.py"""
import json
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

    def test_the_globe_stops_drawing_once_the_sheet_covers_it(self):
        self.page.open(width=390, height=844)
        self.page.wait("document.querySelector('#globe').ariaLabel")
        self.page.run("await new Promise((done) => setTimeout(done, 300))")
        seen = self.page.run("""const P = CanvasRenderingContext2D.prototype, real = P.fillText; const seen = [];
            P.fillText = function (text, ...rest) { if (/ of /.test(text)) seen.push(parseInt(text)); return real.call(this, text, ...rest); };
            scrollTo({ top: 250, behavior: 'instant' }); await new Promise((done) => setTimeout(done, 150));
            const before = seen.at(-1);
            scrollTo({ top: 1100, behavior: 'instant' }); await new Promise((done) => setTimeout(done, 200));
            return [before, seen.at(-1)];""")
        self.assertEqual(seen, [0, 22])

    def test_the_globe_is_never_slower_going_back_up(self):
        # How long the globe keeps moving after a flick has stopped, in milliseconds: [down, back up].
        flick = """const P = CanvasRenderingContext2D.prototype, clear = P.clearRect; let last = 0;
            P.clearRect = function () { if (this.canvas.id === 'globe') last = performance.now(); return clear.apply(this, arguments); };
            const flick = async (to) => {
              const from = scrollY;
              for (let i = 1; i <= 10; i++) { scrollTo({ top: from + (to - from) * i / 10, behavior: 'instant' }); await new Promise(requestAnimationFrame); }
              const end = performance.now();
              await new Promise((done) => setTimeout(done, 2900));
              return Math.max(0, last - end);
            };
            return [await flick(DISTANCE), await flick(0)];"""
        for width, height in ((390, 844), (1280, 800)):
            self.page.open(width=width, height=height)
            self.page.wait("document.querySelector('#globe').ariaLabel")
            down, up = self.page.run(flick.replace("DISTANCE", "330"))  # the globe stays in view
            self.assertGreater(down, 1000, width)  # the gentle follow
            self.assertGreater(up, 100, width)  # it still eases, without a jump
            self.assertLessEqual(up, down, width)
        self.page.open(width=390, height=844)
        self.page.wait("document.querySelector('#globe').ariaLabel")
        down, up = self.page.run(flick.replace("DISTANCE", "1100"))
        self.assertLess(down, 200)  # the sheet covers the globe, so it is finished at once
        self.assertLess(up, 1400)  # nobody can see that, but they do see this

    def test_the_country_count_stays_in_view_on_a_phone(self):
        for width, height in ((320, 568), (375, 667), (390, 844), (430, 932), (1280, 800)):
            self.page.open(width=width, height=height)
            self.page.wait("document.querySelector('#globe').ariaLabel")
            count, at, globe, sheet = self.page.run("""const P = CanvasRenderingContext2D.prototype, text = P.fillText, arc = P.arc; let count, at, globe;
                P.fillText = function (words, x, y) { if (/ of /.test(words)) [count, at] = [words, y]; return text.apply(this, arguments); };
                P.arc = function (x, y, r) { if (r > 50) globe = [y - r, y + r]; return arc.apply(this, arguments); };
                scrollTo({ top: innerWidth < 768 ? document.querySelector('#hero').offsetHeight + 24 : 700, behavior: 'instant' });
                await new Promise((done) => setTimeout(done, 1800));
                const top = document.querySelector('#globe').getBoundingClientRect().top;
                return [count, at, globe, document.querySelector('.sheet').getBoundingClientRect().top - top];""")
            self.assertEqual(count, "22 of 22 countries")
            if width < 768:
                self.assertGreaterEqual(at, 26, width)  # clear of the button and the tabs above it
                self.assertLess(globe[1], sheet, width)
                self.assertLess(at, globe[0] - 0.2 * (globe[1] - globe[0]) / 2, width)  # above the globe and its lines
                self.assertLess(at, sheet, width)
            else:
                self.assertGreater(at, globe[1])

    FILL = """const E = document.querySelector('#search-form').elements;
        for (const [name, value] of Object.entries(VALUES)) { E[name].value = value; (E[name][0] ?? E[name]).dispatchEvent(new Event('change', { bubbles: true })); }
        document.querySelector('#search-form').requestSubmit();
        const rows = [...document.querySelectorAll('#cards .row')].map((row) => [row.querySelector('b').textContent, row.querySelector('.pay').textContent]);
        return { rows, note: document.querySelector('#only-portals').hidden ? '' : document.querySelector('#only-portals').textContent, error: document.activeElement.id };"""

    def fill(self, **values):
        return self.page.run(self.FILL.replace("VALUES", json.dumps(values)))

    def test_a_bank_quote_adds_a_row_next_to_the_portals(self):
        for school, country, name in (("laurier", "NGN", "GTBank"), ("nyu", "PKR", "")):
            self.page.open(f"#{school}")
            before = self.fill(corridor=country)
            self.assertIn("We haven't priced other routes", before["note"])
            self.assertIn("Have a quote from your bank? Add it to compare.", before["note"])
            self.page.run("document.querySelector('#only-portals [data-ask]').click()")
            self.assertEqual(self.page.run("return [document.activeElement.id, document.querySelector('#bank-row').open, document.querySelector('#results').hidden]"), ["bank-total", True, True])
            after = self.fill(bankName=name, bankTotal="9,000,000")
            self.assertNotIn("Have a quote", after["note"])
            self.assertEqual(len(after["rows"]), len(before["rows"]) + 1)
            self.assertEqual([row for row in after["rows"] if row not in before["rows"]][0][0], f"{name or 'Your bank'}'s quote")
            # The name and the price stay in the page: not in the address, and nothing is saved.
            self.assertEqual(self.page.run("return [location.hash, localStorage.length, sessionStorage.length, document.cookie]"), [f"#{school}", 0, 0, ""])

    def test_a_bank_quote_can_be_a_rate_and_a_fee(self):
        self.page.open("#laurier")
        bad = self.fill(corridor="NGN", bankQuoteType="rate", bankFee="abc")
        self.assertEqual([bad["rows"], bad["error"]], [[], "bank-rate"])
        good = self.fill(bankRate="1100", bankFee="5000")
        self.assertIn("Your bank's quote", [name for name, _ in good["rows"]])

    def test_a_guide_has_its_own_page_listed_on_how_it_works(self):
        self.page.open("#about", 390, 844)
        for name in ("nigeria", "pakistan", "algeria", "cameroon"):
            page = f"pay-from-{name}"
            self.page.run("location.hash = '#about'; await new Promise((done) => setTimeout(done, 60))")
            shown = self.page.run(f"""document.querySelector('#about a[href="#{page}"]').click(); await new Promise((done) => setTimeout(done, 60));
                return [[...document.querySelectorAll('.tab-page:not([hidden])')].map((s) => s.id).join(), document.querySelector('#search').hidden, document.activeElement.id,
                  document.querySelector('.tabs [aria-current]').dataset.view, document.querySelector('#{page}').textContent.includes('Checked Jan'), document.documentElement.scrollWidth <= innerWidth]""")
            self.assertEqual(shown, [page, True, f"{page}-title", "about", True, True])
            self.page.open(f"#{page}", 390, 844)
            self.assertEqual(self.page.run("return [document.querySelector('.tab-page:not([hidden])').id, document.querySelector('#no-school').hidden]"), [page, True])
        # Its link opens the bank quote box with the country filled in.
        self.page.run("document.querySelector('#pay-from-cameroon [data-bank-quote]').click(); await new Promise((done) => setTimeout(done, 100))")
        self.assertEqual(self.page.run("return [document.querySelector('#search').hidden, document.querySelector('#corridor').value, document.activeElement.id]"), [False, "XAF", "bank-total"])

    def test_a_guide_shows_in_the_results_for_its_country(self):
        for country, name in (("NGN", "Nigeria"), ("PKR", "Pakistan"), ("DZD", "Algeria"), ("XAF", "Cameroon")):
            self.page.open("#laurier")
            self.fill(corridor=country)
            words = self.page.run("return document.querySelector('#country-note').textContent")
            for part in (f"Sending from {name}", "Documents to bring", "What is your CAD selling rate", "Enter their answer above", "Checked Jan 2, 2027"):
                self.assertIn(part, words)
            self.page.run("document.querySelector('#country-note [data-bank-quote]').click()")
            self.assertEqual(self.page.run("return document.activeElement.id"), "bank-total")
        self.page.open("#laurier")
        self.fill(corridor="INR")
        self.assertNotIn("Documents to bring", self.page.run("return document.querySelector('#country-note').textContent"))

    def test_the_table_heading_is_on_one_line(self):
        self.page.open("#laurier", 1280)
        self.page.run(SEARCH.replace("SCHOOL", "'laurier'"))
        self.page.run("document.body.style.fontFamily = 'Verdana, DejaVu Sans'")  # a wide font, as on some computers
        for room, text in self.page.run("return [...document.querySelectorAll('#columns span')].map((s) => [s.clientWidth, s.scrollWidth])"):
            self.assertLessEqual(text, room)
        self.assertLess(self.page.run("return document.querySelector('#columns').clientHeight"), 44)

    def combo(self, select):
        """What one dropdown shows now: [its text, the chosen value, open or not, the rows, the highlighted row]."""
        return self.page.run(f"""const name = (row) => row.textContent.replace(/\\s+/g, ' ').replace(/ ,/g, ',').trim(); const field = document.querySelector('#{select}-combo');
            const box = document.querySelector('#picker[open]') ?? document.querySelector('#combo-panel:not([hidden])');
            return [field.value, document.querySelector('#{select}').value, Boolean(box) && !box.matches('#picker:not(.on)'),
              box ? [...box.querySelectorAll('[role=option]')].map(name) : [],
              box?.querySelector('[role=option].on') ? name(box.querySelector('[role=option].on')) : null];""")

    def tap(self, selector):
        x, y = self.page.run(f"""const e = document.querySelector("{selector}"); const r = e.getBoundingClientRect();
            return [r.left + r.width / 2, r.top + r.height / 2];""")
        for kind in ("mousePressed", "mouseReleased"):
            self.page.send("Input.dispatchMouseEvent", type=kind, x=x, y=y, button="left", clickCount=1)

    def test_a_dropdown_works_with_the_keyboard(self):
        self.page.open()
        self.page.run("document.querySelector('#corridor-combo').focus(); window.changes = 0; document.querySelector('#corridor').addEventListener('change', () => { window.changes += 1; })")
        self.assertFalse(self.combo("corridor")[2])  # passing by with Tab opens nothing
        self.page.key("ArrowDown")
        text, value, is_open, rows, active = self.combo("corridor")
        self.assertEqual([text, value, is_open, active], ["", "", True, rows[0]])
        self.assertGreater(len(rows), 15)
        self.page.key("End")
        self.assertEqual(self.combo("corridor")[4], rows[-1])
        self.page.key("ArrowDown")
        self.assertEqual(self.combo("corridor")[4], rows[0])
        self.page.key("Home")
        self.page.type("nr")
        self.assertEqual(self.combo("corridor")[3:], [["India, INR"], "India, INR"])
        about = self.page.run("""const f = document.querySelector('#corridor-combo'); const row = document.getElementById(f.getAttribute('aria-activedescendant'));
            return [f.getAttribute('role'), f.ariaExpanded, document.getElementById(f.getAttribute('aria-controls')).getAttribute('role'), row.ariaPosInSet, row.ariaSetSize, f.labels[0].textContent]""")
        self.assertEqual(about, ["combobox", "true", "listbox", "1", "1", "Paying from"])
        tree = self.page.send("Accessibility.getFullAXTree")["nodes"]  # what a screen reader gets
        self.assertEqual([n["name"]["value"] for n in tree if n.get("role", {}).get("value") == "option" and not n["ignored"]], ["India, INR"])
        self.page.key("Enter", "\r")
        self.assertEqual(self.combo("corridor")[:3], ["India", "INR", False])
        self.assertEqual(self.page.run("return [window.changes, document.activeElement.id, document.querySelector('#results').hidden]"), [1, "corridor-combo", True])
        self.page.key("ArrowDown")
        self.page.type("zz")
        self.page.key("Escape")
        self.assertEqual(self.combo("corridor")[:3], ["India", "INR", False])
        self.assertEqual(self.page.run("return document.activeElement.id"), "corridor-combo")

    def test_a_dropdown_works_with_the_mouse(self):
        self.page.open("#methods")
        self.tap("#card-school-combo")
        self.page.type("montreal")
        self.assertIn("Université de Montréal, QC", self.combo("card-school")[3])
        self.tap("#combo-panel [role=option].on")
        self.assertEqual(self.combo("card-school")[:3], ["Université de Montréal", "umontreal", False])
        self.assertIn("Montréal", self.page.run("return document.querySelector('#methods-result').textContent"))
        self.tap("#card-school-combo")
        self.assertEqual(self.combo("card-school")[4], "Université de Montréal, QC")
        self.tap("#methods-title")
        self.assertEqual(self.combo("card-school")[:3], ["Université de Montréal", "umontreal", False])

    def test_the_panel_is_never_under_the_header_or_off_the_screen(self):
        for height in (500, 800):
            for block in ("start", "center", "end"):
                self.page.open("#laurier", height=height)
                self.page.run(f"document.querySelector('#school-combo').scrollIntoView({{ block: '{block}' }})")
                self.page.run("const f = document.querySelector('#school-combo'); f.focus({ preventScroll: true }); f.click()")
                top, bottom, field, header = self.page.run("""const r = document.querySelector('#combo-panel').getBoundingClientRect();
                    const f = document.querySelector('#school-combo').closest('.field').getBoundingClientRect();
                    return [r.top, r.bottom, [f.top, f.bottom], document.querySelector('.site-header').getBoundingClientRect().bottom];""")
                self.assertGreater(top, header, f"{height} {block}")
                self.assertLess(bottom, height, f"{height} {block}")
                self.assertTrue(top > field[1] or bottom < field[0], f"{height} {block}")

    def test_a_dropdown_says_when_nothing_matches(self):
        self.page.open()
        self.tap("#school-combo")
        self.page.type("xyz")
        self.assertEqual(self.page.run("return document.querySelector('#combo-panel [role=status]').textContent"), "No school matches 'xyz'. See every school")
        self.page.key("Tab")
        self.page.key("Enter", "\r")
        self.page.wait("!document.querySelector('#schools').hidden")
        self.assertFalse(self.combo("school")[2])

    def test_a_phone_opens_a_sheet_with_the_search_box_at_the_top(self):
        self.page.open(width=375, height=700)
        self.page.run("document.querySelector('#school-combo').scrollIntoView({ block: 'center' })")
        self.tap("#school-combo")
        self.page.wait("document.querySelector('#picker.on')?.getBoundingClientRect().top < 100")
        self.assertEqual(self.page.run("return document.activeElement.closest('dialog')?.id"), "picker")
        self.assertLess(self.page.run("return document.activeElement.getBoundingClientRect().bottom"), 220)
        self.page.type("uoft")
        self.assertEqual(self.combo("school")[3], ["University of Toronto, ON"])
        self.tap("#picker [role=option]")
        self.page.wait("!document.querySelector('#picker').open")
        self.assertEqual(self.combo("school")[:3], ["University of Toronto", "uoft", False])
        self.assertEqual(self.page.run("return document.activeElement.id"), "school-combo")

    def test_the_dropdowns_follow_links_the_country_switch_and_errors(self):
        self.page.open("#laurier")
        self.assertEqual(self.combo("school")[:2], ["Wilfrid Laurier University", "laurier"])
        self.page.run("document.querySelector('.go').click(); await new Promise((done) => setTimeout(done))")
        self.assertEqual(self.page.run("const f = document.activeElement; return [f.id, f.getAttribute('aria-invalid')]"), ["corridor-combo", "true"])
        self.page.run("document.querySelector('[name=dest][value=USD]').click()")
        self.assertEqual(self.combo("school")[:2], ["", ""])
        self.tap("#school-combo")
        self.page.type("harvard")
        self.assertEqual(self.combo("school")[3], ["Harvard University, MA"])
        self.assertEqual(self.page.run("return ['corridor', 'school', 'receipt-currency', 'receipt-provider', 'card-school'].filter((id) => !document.querySelector(`#${id}-combo`))"), [])

    def test_nothing_is_wider_than_the_screen(self):
        for width in (320, 375, 768, 800, 850, 900, 1000, 1280):
            for page in ("", "#receipt", "#about"):
                self.page.open(page, width)
                self.page.run("document.body.style.paddingRight = innerWidth < 768 ? '' : '17px'")  # a scrollbar that takes up room, as on Windows
                # The tabs all fit in an ordinary font. In a very wide one they scroll by themselves, and the page still doesn't.
                for font in ("Verdana, DejaVu Sans", "Arial, Liberation Sans"):
                    self.page.run(f"document.body.style.fontFamily = '{font}'")
                    self.assertEqual(self.page.run("return document.documentElement.scrollWidth - document.documentElement.clientWidth"), 0, f"{page} at {width}px in {font}")
                self.assertLessEqual(self.page.run("const t = document.querySelector('.tabs'); return innerWidth < 768 ? 0 : t.scrollWidth - t.clientWidth"), 0, f"tabs at {width}px")


if __name__ == "__main__":
    unittest.main()
