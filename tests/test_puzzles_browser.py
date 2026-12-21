import unittest

from browser_harness import browser_app


KEY = "chesscape:/chesscape/:puzzles"


def square(page, name):
    return page.locator(f'[data-square="{name}"]')


def saved(page):
    return page.evaluate("key => JSON.parse(localStorage.getItem(key))?.data", KEY)


class Puzzles(unittest.TestCase):
    def test_keyboard_puzzle_grade_next_and_clear(self):
        with browser_app() as page:
            page.get_by_role("link", name="Puzzles").click()
            page.get_by_role("heading", name="Mate in one").wait_for()
            self.assertEqual(page.locator(".destination").get_attribute("data-square"), "d5")
            next_puzzle = page.get_by_role("button", name="Next puzzle")
            self.assertTrue(next_puzzle.is_disabled())
            page.get_by_text("Solution rules", exact=True).click()
            self.assertIn("legal immediate mate", page.locator("details[open]").inner_text())
            for target in ["d4", "c3"]:
                square(page, target).press("Enter")
            self.assertIn("Try again", page.locator(".feedback").inner_text())
            self.assertIn("queen", square(page, "d4").get_attribute("aria-label"))
            for target in ["d4", "g7"]:
                square(page, target).press("Enter")
            self.assertEqual(saved(page)["accepted"], ["d4g7"])
            page.locator('[data-square="g7"] .badge').wait_for(timeout=35000)
            self.assertIn(page.locator(".destination .badge").get_attribute("aria-label"),
                          page.locator(".rating").inner_text())
            page.reload()
            page.get_by_role("heading", name="Checkmate").wait_for()
            self.assertEqual(saved(page)["id"], "haGiN")
            next_puzzle.click()
            self.assertNotEqual(saved(page)["id"], "haGiN")
            page.get_by_label("Difficulty").select_option("2000")
            self.assertEqual(saved(page)["difficulty"], 2000)
            page.evaluate("localStorage.setItem('chesscape:/chesscape/:vision','other')")
            page.get_by_text("Board options", exact=True).click()
            page.get_by_role("button", name="Clear saved activity").click()
            self.assertIsNone(saved(page))
            self.assertEqual(page.evaluate("localStorage.getItem('chesscape:/chesscape/:vision')"), "other")
            page.get_by_role("heading", name="Mate in one").wait_for()

    def test_mobile_black_replies_restore_restart_and_preferences(self):
        with browser_app(mobile=True) as page:
            state = dict(id="CyQ6i", accepted=[], solved=False, difficulty=500,
                         orientation="black", coordinates=True, evaluation=False)
            page.evaluate("([k,data])=>localStorage.setItem(k,JSON.stringify({version:1,data}))",
                          [KEY, state])
            page.get_by_role("link", name="Puzzles").tap()
            page.get_by_role("heading", name="Mate in three").wait_for()
            self.assertEqual(page.locator(".sq").first.get_attribute("data-square"), "h1")
            page.get_by_text("Board options", exact=True).tap()
            page.get_by_role("button", name="Flip board").tap()
            page.get_by_role("switch", name="Coordinates").tap()
            for target in ["a3", "c1"]:
                square(page, target).tap()
            self.assertEqual(saved(page)["accepted"], ["a3c1", "d2d1"])
            page.reload()
            page.locator('[data-square="d1"].destination').wait_for()
            self.assertEqual(page.locator(".sq").first.get_attribute("data-square"), "a8")
            self.assertEqual(page.locator(".sq small").count(), 0)
            page.get_by_role("heading", name="Mate in two").wait_for()
            for target in ["c1", "d1"]:
                square(page, target).tap()
            page.locator('[data-square="e1"].destination').wait_for()
            page.get_by_role("heading", name="Mate in one").wait_for()
            for target in ["d1", "e1"]:
                square(page, target).tap()
            self.assertTrue(saved(page)["solved"])
            self.assertEqual(page.locator("aside code").inner_text(), "30... Qxe1#")
            page.get_by_text("Solved in three moves.", exact=True).wait_for()
            page.get_by_role("button", name="Restart puzzle").tap()
            self.assertEqual(saved(page)["accepted"], [])
            self.assertEqual(page.locator(".destination").get_attribute("data-square"), "d5")
            self.assertEqual(saved(page)["orientation"], "white")
            self.assertFalse(saved(page)["evaluation"])
            self.assertTrue(page.evaluate("document.body.scrollWidth <= innerWidth"))

    def test_promotion_choice_and_alternate_mate(self):
        with browser_app() as page:
            for puzzle, origin, destination, promotion in [
                    ("iRnlW", "e7", "e8", True), ("5VimD", "e1", "e8", False)]:
                state = dict(id=puzzle, difficulty=500, accepted=[], solved=False,
                             orientation="white", coordinates=True, evaluation=False)
                page.evaluate("([k,data])=>localStorage.setItem(k,JSON.stringify({version:1,data}))",
                              [KEY, state])
                page.get_by_role("link", name="Puzzles").click()
                square(page, origin).click()
                square(page, destination).click()
                if promotion:
                    self.assertEqual(saved(page)["accepted"], [])
                    page.get_by_role("button", name="queen", exact=True).press("Enter")
                self.assertTrue(saved(page)["solved"])
                self.assertEqual(saved(page)["accepted"],
                                 [origin + destination + ("q" if promotion else "")])
                page.reload()
                page.get_by_role("heading", name="Checkmate").wait_for()
                page.get_by_role("link", name="Open Board").click()

    def test_automatic_response_animation_and_interruption(self):
        with browser_app() as page:
            state = dict(id="CyQ6i", accepted=[], solved=False, difficulty=500,
                         orientation="black", coordinates=True, evaluation=False)
            page.evaluate("([k,data])=>localStorage.setItem(k,JSON.stringify({version:1,data}))",
                          [KEY, state])
            page.get_by_role("link", name="Puzzles").click()
            page.get_by_role("heading", name="Mate in three").wait_for()
            # Inspect and interrupt synchronously, before the response animation starts.
            def play(interrupt=""):
                return page.evaluate('''(action)=>{
                    const click=s=>document.querySelector('[data-square="'+s+'"]').click();
                    click('a3'); click('c1');
                    const first=document.querySelector('.destination').dataset.square;
                    click('c1'); click('d1');
                    if(action==='restart') document.querySelector('[data-action=restart]').click();
                    return first;
                }''', interrupt)
            self.assertEqual(play("restart"), "c1")
            page.wait_for_timeout(250)
            self.assertEqual(page.locator(".destination").get_attribute("data-square"), "d5")
            self.assertEqual(saved(page)["accepted"], [])
            self.assertEqual(play(), "c1")
            self.assertEqual(saved(page)["accepted"], ["a3c1", "d2d1"])
            page.reload()
            page.locator('[data-square="d1"].destination').wait_for()
            page.get_by_role("button", name="Restart puzzle").click()
            page.emulate_media(reduced_motion="reduce")
            self.assertEqual(play(), "d1")
