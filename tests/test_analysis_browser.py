import hashlib
import unittest
from urllib.parse import urljoin

from browser_harness import browser_app


class LocalAnalysis(unittest.TestCase):
    def test_real_worker_and_open_board(self):
        with browser_app() as page:
            wasm = page.request.get(urljoin(page.url, "engine/stockfish-19-lite-single.wasm"))
            self.assertEqual(wasm.headers["content-type"], "application/wasm")
            for sq in ["a2", "a3"]:
                page.locator(f'[data-square="{sq}"]').click()
            badge = page.locator('[data-square="a3"] .badge')
            badge.wait_for(timeout=35000)
            self.assertIn(badge.get_attribute("aria-label"), page.locator(".rating").inner_text())
            page.get_by_role("switch", name="Move evaluation").click()
            self.assertEqual(page.locator(".badge").count(), 0)
            page.get_by_role("switch", name="Move evaluation").click()
            page.get_by_role("switch", name="Move validation").click()
            self.assertEqual(page.locator(".badge").count(), 0)
            page.get_by_role("link", name="Vision", exact=True).click()
            page.locator('a[href="#vision"][aria-current="page"]').wait_for()
            self.assertEqual(page.locator(".badge").count(), 0)

    def test_black_can_deliver_or_miss_mate(self):
        with browser_app() as page:
            grades = page.evaluate("""async () => {
                const {analyze} = await import('./analysis/index.js');
                const history = ['f2f3','e7e5','g2g4'];
                return [await analyze(null,[...history,'d8h4']),
                        await analyze(null,[...history,'a7a6'])];
            }""")
            self.assertEqual(grades, ["Excellent", "Blunder"])

    def test_puzzle_and_agent_service_inputs(self):
        with browser_app() as page:
            grades = page.evaluate("""async () => {
                const {analyze} = await import('./analysis/index.js');
                const [puzzle] = await (await fetch('./puzzles.json')).json();
                return [await analyze(puzzle.fen,puzzle.moves.slice(0,2)),
                        await analyze(null,['e2e4','c7c5'])];
            }""")
            for grade in grades:
                self.assertIn(grade, ["Excellent", "Good", "Inaccuracy", "Mistake", "Blunder"])

    def test_navigating_away_terminates_an_unready_worker(self):
        with browser_app() as page:
            page.evaluate("""() => {
                globalThis.Worker = class {
                    postMessage(command) { window.lastCommand = command; }
                    terminate() { window.terminated = true; }
                };
            }""")
            for sq in ["a2", "a3"]:
                page.locator(f'[data-square="{sq}"]').click()
            page.wait_for_function("window.lastCommand === 'uci'")
            page.get_by_role("link", name="Vision", exact=True).click()
            page.wait_for_function("window.terminated === true")
            self.assertEqual(page.locator(".badge").count(), 0)

    def test_offered_source_and_binary_downloads(self):
        with browser_app(mobile=True) as page:
            page.get_by_role("link", name="Third-party notices").click()
            self.assertTrue(page.locator("main a").evaluate_all("""links => links.every(link =>
                getComputedStyle(link).textDecorationLine.includes('underline') &&
                getComputedStyle(link).color !== getComputedStyle(link.parentElement).color)"""))
            manifest = page.request.get(urljoin(page.url, "engine/SHA256SUMS")).text()
            for line in manifest.splitlines():
                expected, name = line.split()
                response = page.request.get(urljoin(page.url, "engine/" + name))
                self.assertTrue(response.ok)
                self.assertEqual(hashlib.sha256(response.body()).hexdigest(), expected)
            for href in page.locator('a[href]').evaluate_all("(links)=>links.map(a=>a.getAttribute('href'))"):
                if not href.startswith("https:"):
                    self.assertTrue(page.request.get(urljoin(page.url, href)).ok, href)
