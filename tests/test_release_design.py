"""Compare live layouts and shipped artwork with the approved design specimens."""
import os
from pathlib import Path
import unittest

from browser_harness import browser_app
from playwright.sync_api import expect
from test_agents_game_browser import ROSTER

DESIGN = Path(__file__).resolve().parents[1]/'docs/design'
STYLE = """el=>{const s=getComputedStyle(el);return [s.display,s.backgroundColor,
    s.color,s.fontFamily,s.columnGap,s.gridTemplateColumns.split(' ').length]}"""


class ReleaseDesign(unittest.TestCase):
    def test_artwork_and_tokens(self):
        dist = Path(os.environ.get('CHESSCAPE_DIST','dist'))
        files = [Path('tokens.css'), *[p.relative_to(DESIGN) for folder,glob in
                 [('agents','*.png'),('pieces','*.svg')] for p in (DESIGN/'assets'/folder).glob(glob)]]
        self.assertEqual(len(files),37)
        for path in files:
            self.assertEqual((dist/path).read_bytes(),(DESIGN/path).read_bytes(),path)

    def test_desktop_and_mobile(self):
        for mobile in (False,True):
            with self.subTest(mobile=mobile), browser_app(mobile) as page:
                ref = page.context.new_page()
                ref.goto((DESIGN/'mockups.html').as_uri())
                for mode,container in [('open','.board'),('vision','.board'),('puzzles','.board'),
                                       ('agents','.cards'),('connected','.cards'),('game','.board')]:
                    if mode=='connected':
                        page.route('**/agents',lambda route:route.fulfill(json=ROSTER))
                        page.reload()
                    elif mode=='game':
                        page.locator('[data-action=start]').click()
                    elif mode!='open':
                        page.locator(f'nav a[href="#{mode}"]').click()
                    marker = {'open':'[data-square=e2]', 'vision':'.vision .target',
                              'puzzles':'.puzzles .puzzle-id', 'agents':'.profile',
                              'connected':'[data-action=start]', 'game':'.agent-board'}[mode]
                    page.locator('#activity '+marker).wait_for()
                    if mode=='agents':
                        expect(page.get_by_text('API unavailable')).to_be_visible(timeout=12000)
                    actual = page.locator('#activity '+container)
                    reference = ref.locator('#'+mode+' '+container)
                    actual.wait_for()
                    self.assertEqual(actual.evaluate(STYLE),reference.evaluate(STYLE),mode)
                    if container=='.board':
                        self.assertEqual(actual.locator('.sq').count(),64)
                        self.assertAlmostEqual(actual.bounding_box()['width'],
                                               reference.bounding_box()['width'],delta=2)
                    else:
                        expect(actual.locator('.card')).to_have_count(12)
                    self.assertTrue(page.evaluate('document.documentElement.scrollWidth===innerWidth'))
                grades = ref.locator('.quality .badge').evaluate_all('els=>els.map(e=>e.getAttribute("aria-label"))')
                self.assertEqual(len(grades),6)
                production = page.evaluate("""async names=>{
                    const {badge}=await import('./board.js');
                    return names.map(n=>{const temp=document.createElement('div');temp.innerHTML=badge(n);
                        return temp.firstChild.getAttribute('aria-label')});
                }""",grades)
                self.assertEqual(production,grades)
                expected_colors = ref.locator('.quality .badge').evaluate_all(
                    'els=>els.map(el=>getComputedStyle(el).backgroundColor)')
                actual_colors = page.evaluate('''async names=>{
                    const {badge}=await import('./board.js');
                    const host=document.createElement('div'); document.body.append(host);
                    host.innerHTML=names.map(badge).join('');
                    const colors=[...host.children].map(el=>getComputedStyle(el).backgroundColor);
                    host.remove(); return colors;
                }''',grades)
                self.assertEqual(actual_colors,expected_colors)
