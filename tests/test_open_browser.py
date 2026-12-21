import unittest

from browser_harness import browser_app
from playwright.sync_api import expect


def square(page, name):
    return page.locator(f'[data-square="{name}"]')


def play(page, *moves):
    for move in moves:
        square(page, move[:2]).click()
        square(page, move[2:4]).click()


def action(page, name):
    return page.locator(f'[data-action="{name}"]')


def snapshot(page):
    return page.evaluate("JSON.parse(localStorage.getItem('chesscape:/chesscape/:open')).data")


class OpenBoardBrowser(unittest.TestCase):
    def test_desktop_board_and_restore(self):
        with browser_app() as p:
            board = p.locator(".board")
            self.assertLess(board.bounding_box()["x"] + board.bounding_box()["width"], p.locator("aside").bounding_box()["x"])
            expect(p.locator(".sq")).to_have_count(64)
            expect(square(p, "e2")).to_have_accessible_name("e2, white pawn")
            square(p, "e2").focus()
            p.keyboard.press("Enter")
            expect(p.locator(".selected")).to_have_attribute("data-square", "e2")
            expect(p.locator(".legal")).to_have_count(2)
            p.keyboard.press("ArrowUp")
            expect(square(p, "e3")).to_be_focused()
            self.assertTrue(square(p, "e3").evaluate("e => e.matches(':focus-visible')"))
            p.keyboard.press("ArrowUp")
            p.keyboard.press("Enter")
            expect(p.locator(".origin")).to_have_attribute("data-square", "e2")
            expect(p.locator(".destination")).to_have_attribute("data-square", "e4")
            play(p, "d7d5")
            square(p, "e4").click()
            expect(p.locator(".capture")).to_have_attribute("data-square", "d5")
            square(p, "d5").click()
            expect(square(p, "d5")).to_have_accessible_name("d5, white pawn")
            expect(p.locator(".latest")).to_have_text("exd5")
            action(p, "flip").click()
            expect(p.locator(".sq").first).to_have_attribute("data-square", "h1")
            action(p, "coordinates").click()
            expect(board.locator("small")).to_have_count(0)
            action(p, "validation").click()
            play(p, "h1h5", "a8a6")
            square(p, "h5").click()
            square(p, "h7").click()
            expect(square(p, "h7")).to_have_accessible_name("h7, black pawn")
            p.reload()
            expect(square(p, "h5")).to_have_accessible_name("h5, white rook")
            expect(p.locator(".destination")).to_have_attribute("data-square", "a6")
            action(p, "validation").click()
            action(p, "keep").click()
            expect(square(p, "a6")).to_have_accessible_name("a6, black rook")
            action(p, "validation").click()
            action(p, "restore").click()
            expect(square(p, "h1")).to_have_accessible_name("h1, white rook")
            expect(p.locator(".latest")).to_have_text("exd5")
            self.assertEqual(snapshot(p)["moves"], ["e2e4", "d7d5", "e4d5"])
            self.assertEqual(p.evaluate("""async()=> (await import('./rules.js')).replay(null,
                JSON.parse(localStorage.getItem('chesscape:/chesscape/:open')).data.moves).fen.split(' ')[2]"""), "KQkq")
            action(p, "reset").click()
            self.assertEqual(snapshot(p)["moves"], [])
            expect(p.locator(".sq").first).to_have_attribute("data-square", "h1")
            action(p, "clear").click()
            self.assertEqual(p.evaluate("localStorage.length"), 0)
            expect(p.locator(".sq").first).to_have_attribute("data-square", "a8")

    def test_mobile_touch_and_routes(self):
        with browser_app(mobile=True) as p:
            self.assertEqual(p.request.get(p.url.replace("/chesscape/", "/app.js")).status, 404)
            board = p.locator(".board").bounding_box()
            self.assertLess(board["y"] + board["height"], p.locator("aside").bounding_box()["y"])
            square(p, "e2").tap()
            square(p, "e4").tap()
            expect(p.locator(".latest")).to_have_text("e4")
            for mode in ["vision", "puzzles", "agents", "open"]:
                p.locator(f'nav [href="#{mode}"]').tap()
                expect(p.locator(f'link[href="./modes/{mode}/style.css"]')).to_have_count(1)
                expect(p.locator('link[href^="./modes/"]')).to_have_count(1)
                expect(p.locator("h1")).to_have_text("Open Board" if mode=="open" else mode.capitalize())
            expect(p.locator(".latest")).to_have_text("e4")

    def test_analysis_invalidations(self):
        with browser_app(service_workers="block") as p:
            p.route("**/analysis/index.js", lambda route: route.fulfill(content_type="text/javascript", body="""
                export function analyze(start,moves,signal){
                  return new Promise(resolve=>(window.requests??=[]).push({moves,signal,resolve}));
                }"""))
            p.reload()
            play(p, "e2e4", "e7e5")
            p.wait_for_function("window.requests?.length === 2")
            self.assertTrue(p.evaluate("requests[0].signal.aborted"))
            p.evaluate("requests[0].resolve('Mistake'); requests[1].resolve('Book')")
            expect(p.locator(".destination .badge")).to_have_text("B")
            expect(p.locator(".rating")).to_contain_text("Book")
            action(p, "evaluation").click()
            expect(p.locator(".badge")).to_have_count(0)
            action(p, "evaluation").click()
            p.evaluate("requests.at(-1).resolve(null)")
            expect(p.locator("aside").get_by_role("status")).to_have_text("Move evaluation unavailable.")
            play(p, "g1f3")
            p.locator('nav [href="#vision"]').click()
            p.wait_for_function("window.requests.at(-1).signal.aborted")

    def test_blocked_write_corruption_and_external_change(self):
        with browser_app() as p:
            p.evaluate("""localStorage.setItem('chesscape:/chesscape/:open','{')""")
            p.reload()
            expect(p.get_by_role("alert")).to_contain_text("could not be restored")
            play(p, "d2d4")
            self.assertEqual(p.evaluate("localStorage.getItem('chesscape:/chesscape/:open')"), "{")
            action(p, "clear").click()
            p.evaluate("Storage.prototype.setItem = ()=>{throw new DOMException('denied','SecurityError')}; void 0")
            play(p, "b2b4")
            expect(p.get_by_role("alert")).to_contain_text("Could not save")
            expect(square(p, "b4")).to_have_accessible_name("b4, white pawn")
            other = p.context.new_page()
            other.goto(p.url)
            play(other, "f2f4")
            expect(p.locator(".latest")).to_have_text("f4")

    def test_immediate_grade_preserves_slide_and_independent_board_marks(self):
        with browser_app(service_workers="block") as p:
            p.route("**/analysis/index.js", lambda route: route.fulfill(
                content_type="text/javascript",body="export async function analyze(){return 'Book'}"))
            p.reload()
            p.evaluate("""const original=Element.prototype.animate;
                Element.prototype.animate=function(...args){
                    window.slidingPiece=this;return original.apply(this,args)
                };void 0""")
            play(p,"e2e4","d7d5")
            expect(p.locator(".destination .badge")).to_have_text("B")
            self.assertTrue(square(p,"d5").evaluate("(e)=>e.querySelector('img')===window.slidingPiece"))
            square(p,"e4").click()
            def mark_ratio(cell, selector):
                return cell.evaluate("""(e,sel)=>{
                    const layer=sel?e.querySelector(sel):e;
                    return parseFloat(getComputedStyle(layer,'::before').width)/e.clientWidth;
                }""",selector)
            self.assertGreater(mark_ratio(square(p,"d5"),None),.65)
            self.assertLess(mark_ratio(square(p,"d5"),".square-marks"),.25)
            action(p,"validation").click()
            play(p,"d5d3")
            square(p,"d3").click()
            self.assertGreater(mark_ratio(square(p,"d3"),None),.78)
            self.assertLess(mark_ratio(square(p,"d3"),".square-marks"),.25)

    def test_promotion_and_free_pawn(self):
        with browser_app() as p:
            play(p, "a2a4", "h7h5", "a4a5", "h5h4", "a5a6", "h4h3", "a6b7", "h3g2")
            play(p, "b7a8")
            expect(p.get_by_role("heading",name="Choose promotion")).to_be_visible()
            for name in ["Queen","Rook","Bishop","Knight"]:
                expect(p.get_by_role("button",name=name,exact=True)).to_be_visible()
            expect(square(p,"b7")).to_have_accessible_name("b7, white pawn")
            p.get_by_role("button",name="Knight",exact=True).click()
            expect(square(p,"a8")).to_have_accessible_name("a8, white knight")
            expect(p.locator(".latest")).to_have_text("bxa8=N")
            action(p, "validation").click()
            play(p, "a8a5", "c2a8")
            expect(square(p,"a8")).to_have_accessible_name("a8, white pawn")
            expect(p.locator(".badge")).to_have_count(0)

    def test_invalid_history_and_path_isolation(self):
        with browser_app() as p:
            play(p,"e2e4")
            p.evaluate("""const key='chesscape:/chesscape/:open'; let r=JSON.parse(localStorage[key]);
                localStorage.setItem('chesscape:/other/:open',localStorage[key]);
                r.data.moves=['e2e5']; localStorage.setItem(key,JSON.stringify(r))""")
            p.reload()
            expect(p.get_by_role("alert")).to_contain_text("could not be restored")
            expect(square(p,"e2")).to_have_accessible_name("e2, white pawn")
            action(p, "clear").click()
            self.assertEqual(p.evaluate("Object.keys(localStorage)"), ["chesscape:/other/:open"])

    def test_castling_motion_en_passant_and_mate(self):
        with browser_app() as p:
            p.evaluate("""window.slides=[]; const animate=Element.prototype.animate;
                Element.prototype.animate=function(...args){slides.push(this.parentNode.dataset.square);
                return animate.apply(this,args)}; void 0""")
            play(p, "e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "f8c5", "e1g1")
            self.assertEqual(set(p.evaluate("slides.slice(-2)")), {"f1","g1"})
            action(p, "reset").click()
            action(p, "validation").click()
            play(p,"g1g4")
            p.evaluate("slides.length=0")
            play(p,"e1g1")
            self.assertEqual(p.evaluate("slides"), ["g1"])
            expect(p.locator(".screen-reader")).to_contain_text("e1 to g1")
            action(p, "reset").click()
            p.emulate_media(reduced_motion="reduce")
            p.evaluate("slides.length=0")
            play(p,"e2e4","a7a6","e4e5","d7d5","e5d6")
            expect(square(p,"d5")).to_have_accessible_name("d5, empty")
            self.assertEqual(p.evaluate("slides"), [])
            action(p, "reset").click()
            play(p,"f2f3","e7e5","g2g4","d8h4")
            expect(p.locator("aside h3")).to_have_text("Checkmate")
            play(p,"a2a3")
            self.assertEqual(len(snapshot(p)["moves"]),4)


if __name__ == "__main__":
    unittest.main()
