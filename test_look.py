"""Two small design mistakes that must not come back."""
import re
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
CSS = (HERE / "web" / "theme.css").read_text(encoding="utf-8")


class Look(unittest.TestCase):
    def test_no_line_above_the_first_row(self):
        self.assertRegex(CSS, r"\.list li:first-child\s*\{[^}]*border-top:\s*0")

    def test_one_look_on_every_page(self):
        money = (HERE / "web" / "money.css").read_text(encoding="utf-8")
        for colour in ("#0c1411", "#131e1a", "#4ade80"):      # money.html is a page of its own, so it says them again
            self.assertIn(colour, CSS)
            self.assertIn(colour, money)

    def test_a_page_that_is_switched_off_leaves_the_menu(self):
        for part in ("body", "study", "money"):
            self.assertIn("[data-hide~=%s] .nav [data-i=%s]" % (part, part), CSS)


class Rows(unittest.TestCase):
    def test_today_rows_can_grow(self):
        for rule in re.findall(r"\.agenda li[^{]*\{[^}]*\}", CSS):
            self.assertNotIn("max-height:", rule.replace("max-height: calc-size(max-content, max(size,", ""), "a long task would spill over its neighbours")


if __name__ == "__main__":
    unittest.main()
