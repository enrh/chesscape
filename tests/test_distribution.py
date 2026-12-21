"""Run with the generated CHESSCAPE_DIST. Optionally set CHESSCAPE_WEB_URL for Compose."""
import hashlib
import os
from pathlib import Path
import unittest
from urllib.parse import urljoin

from browser_harness import browser_app
from playwright.sync_api import expect


class Distribution(unittest.TestCase):
    def exercise(self, page, base, api=False):
        page.goto(base)
        expect(page.locator('#offline-state')).to_have_text('Available offline', timeout=30000)
        page.wait_for_function('navigator.serviceWorker.controller !== null')
        directory = Path(os.environ.get('CHESSCAPE_DIST', 'dist'))
        for file in sorted(directory.rglob('*')):
            if not file.is_file() or file.name.startswith('.'):
                continue
            relative = file.relative_to(directory).as_posix()
            response = page.request.get(urljoin(base, relative))
            self.assertEqual(response.status, 200, relative)
            self.assertEqual(hashlib.sha256(response.body()).digest(),
                             hashlib.sha256(file.read_bytes()).digest(), relative)
            if relative.endswith('.wasm'):
                self.assertEqual(response.headers['content-type'], 'application/wasm')
        page.reload()
        page.locator('a[href="#agents"]').click()
        expect(page.locator('.card')).to_have_count(12)
        if api:
            expect(page.locator('[data-action=start]')).to_be_visible()
        else:
            expect(page.locator('[data-action=start]')).to_have_count(0)
        page.context.set_offline(True)
        page.reload()
        expect(page.locator('.card')).to_have_count(12)
        expect(page.locator('[data-action=start]')).to_have_count(0)
        for link, selector in [('vision','.target'), ('puzzles','.destination'), ('open','[data-square=e2]')]:
            page.locator(f'nav a[href="#{link}"]').click()
            page.locator(selector).first.wait_for()
        for sq in ('a2','a3'):
            page.locator(f'[data-square={sq}]').click()
        page.locator('[data-square=a3] .badge').wait_for(timeout=35000)
        page.reload()
        expect(page.locator('[data-square=a3] img')).to_have_count(1)
        page.get_by_role('link', name='Third-party notices').click()
        expect(page.locator('main')).to_contain_text('Stockfish')

    def test_failed_and_waiting_upgrades(self):
        import shutil
        import tempfile
        with tempfile.TemporaryDirectory() as temp:
            directory = Path(temp)
            shutil.copytree(os.environ.get('CHESSCAPE_DIST','dist'), directory, dirs_exist_ok=True)
            worker = directory/'sw.js'
            original = worker.read_text()
            with browser_app(directory=directory) as page:
                page.wait_for_function('!!navigator.serviceWorker.controller')
                base = page.url
                old = page.evaluate('(async () => (await caches.keys())[0])()')
                foreign = 'chesscape:foreign:keep'
                page.evaluate('key => caches.open(key).then(() => true)', foreign)
                page.evaluate("localStorage.setItem('upgrade-save','retained')")
                def update(text):
                    stamp = int(worker.stat().st_mtime)+5
                    worker.write_text(text)
                    # Ensure the test HTTP server sees a newer If-Modified-Since timestamp.
                    os.utime(worker,(stamp,stamp))
                    return page.evaluate("""async () => {
                        const reg = await navigator.serviceWorker.getRegistration();
                        const result = new Promise(resolve => reg.addEventListener('updatefound', () => {
                            const next = reg.installing;
                            next.addEventListener('statechange', () => {
                                if (['redundant','installed'].includes(next.state)) resolve(next.state);
                            });
                        }, {once:true}));
                        await reg.update();
                        return await result;
                    }""")
                # Both changes stand in for a release produced by another build.
                broken = original.replace("const current = prefix + '","const current = prefix + 'broken-")
                self.assertEqual(update(broken.replace('["index.html",','["absent.html",')), 'redundant')
                self.assertEqual(set(page.evaluate('caches.keys()')), {old, foreign})
                fixed = original.replace("const current = prefix + '","const current = prefix + 'next-")
                self.assertEqual(update(fixed), 'installed')
                self.assertIn(old,page.evaluate('caches.keys()'))
                other = page.context.new_page()
                page.close()
                other.goto(base)
                other.wait_for_function('async key => !(await caches.keys()).includes(key)', arg=old)
                self.assertIn(foreign,other.evaluate('caches.keys()'))
                self.assertEqual(other.evaluate("localStorage.getItem('upgrade-save')"),'retained')

    def test_partial_cache_repair_and_status(self):
        with browser_app() as page:
            state = page.locator('#offline-state')
            expect(state).to_have_text('Available offline')
            page.wait_for_function('!!navigator.serviceWorker.controller')
            remove = """async () => {
                const cache = await caches.open((await caches.keys())[0]);
                return cache.delete(new URL('./puzzles.json',location.href));
            }"""
            self.assertTrue(page.evaluate(remove))
            self.assertEqual(page.evaluate("async () => (await (await fetch('./puzzles.json')).json()).length"),5000)
            self.assertTrue(page.evaluate(remove))
            page.context.set_offline(True)
            page.reload()
            expect(state).to_have_text('Offline download incomplete')
            page.context.set_offline(False)
            page.reload()
            expect(state).to_have_text('Available offline')
            self.assertTrue(page.evaluate(remove))

    def test_pages(self):
        with browser_app() as page:
            self.exercise(page, page.url)

    @unittest.skipUnless(os.getenv('CHESSCAPE_WEB_URL'), 'production web URL not set')
    def test_compose(self):
        with browser_app() as page:
            self.exercise(page, os.environ['CHESSCAPE_WEB_URL'], api=True)
