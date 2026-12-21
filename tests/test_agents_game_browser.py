import json
import unittest
from pathlib import Path

from playwright.sync_api import expect
from browser_harness import browser_app

PROFILES = json.loads((Path(__file__).resolve().parents[1] / 'docs/design/assets/agents.json').read_text())
ROSTER = [{k: p[k] for k in ('id', 'name', 'about', 'elo', 'intro')} for p in PROFILES]
KEY = 'chesscape:/chesscape/:agents'
RESULT = {'event': 'result', 'move': 'e7e5', 'about': '<b>My pawn!</b>'}


def snapshot(page):
    return page.evaluate('(key)=>JSON.parse(localStorage.getItem(key)).data', KEY)


def visit(page):
    page.route('**/agents', lambda r: r.fulfill(json=ROSTER[::-1]))
    page.locator('nav a[href="#agents"]').click()
    expect(page.locator('.card')).to_have_count(12)


def action(page, key):
    return page.locator(f'[data-action="{key}"]')


def human(page):
    for square in ('e2', 'e4'):
        page.locator(f'[data-square="{square}"]').click()


class AgentGameBrowser(unittest.TestCase):
    def test_mobile_roster_and_success(self):
        with browser_app(mobile=True) as page:
            posts = []
            def answer(route):
                posts.append(route.request.post_data_json)
                route.fulfill(content_type='application/x-ndjson', body=json.dumps(RESULT)+'\n')
            page.route('**/agent/*/move', answer)
            visit(page)
            for p in ROSTER:
                card = page.locator(f'[data-agent="{p["id"]}"]')
                card.click()
                expect(card).to_contain_text(str(p['elo']))
                expect(page.locator('.character-preview img')).to_have_attribute('src',f'assets/agents/{p["id"]}-body.png')
            action(page,'start').click()
            human(page)
            expect(page.locator('blockquote')).to_have_text(RESULT['about'])
            self.assertEqual(posts,[{'moves':['e2e4']}])
            saved = snapshot(page)
            self.assertEqual(saved['moves'],['e2e4','e7e5'])
            action(page,'commentary').click()
            expect(page.locator('blockquote')).to_have_count(0)
            expect(action(page,'tools')).to_have_attribute('aria-checked','true')
            action(page,'back').click()
            page.locator('[data-agent="pip"]').click()
            action(page,'start').click()  # Playwright dismisses the replacement prompt.
            self.assertEqual(snapshot(page)['gameId'], saved['gameId'])
            page.reload()
            action(page,'resume').click()
            self.assertEqual(len(posts),1)
            self.assertFalse(snapshot(page)['commentary'])

    def test_failed_turns_and_explicit_resume(self):
        with browser_app() as page:
            visit(page)
            action(page,'start').click()
            # A controlled browser stream lets the test inspect the live board before EOF.
            page.evaluate("""() => {
              const original = window.fetch;
              window.posts = [];
              window.fetch = (url,init) => {
                if (!String(url).includes('/move')) return original(url,init);
                posts.push(JSON.parse(init.body));
                window.before = localStorage.getItem('chesscape:/chesscape/:agents');
                const body = new ReadableStream({start(c){window.channel=c}});
                return Promise.resolve(new Response(body,{headers:{'Content-Type':'application/x-ndjson'}}));
              };
              window.line = obj=>channel.enqueue(new TextEncoder().encode(JSON.stringify(obj)+'\\n'));
            }""")
            human(page)
            page.wait_for_function('window.posts.length===1')
            page.evaluate("line({event:'tool',tool:'stockfish',status:'started'})")
            expect(page.get_by_text('stockfish · started')).to_be_visible()
            page.evaluate("line({event:'tool',tool:'stockfish',status:'complete'})")
            for failure in ('duplicate','interrupt','save','illegal','stale'):
                if failure != 'duplicate':
                    action(page,'retry').click()
                    expect(page.get_by_text('Pip is thinking…')).to_be_visible()
                page.evaluate('r=>line(r)',dict(RESULT,move='e2e4') if failure=='illegal' else RESULT)
                if failure=='duplicate':
                    page.evaluate('r=>line(r)',RESULT)
                if failure=='save':
                    page.evaluate('() => {window.originalSet=Storage.prototype.setItem; Storage.prototype.setItem=()=>{throw Error()}}')
                if failure=='stale':
                    page.evaluate("""key=>{const r=JSON.parse(localStorage.getItem(key));r.data.gameId='replacement';localStorage.setItem(key,JSON.stringify(r))}""",KEY)
                if failure != 'duplicate':
                    page.evaluate("channel.error(Error())" if failure=='interrupt' else 'channel.close()')
                expect(action(page,'retry')).to_be_visible()
                before = page.evaluate('JSON.parse(window.before).data')
                after = snapshot(page)
                self.assertEqual(before['moves'],after['moves'])
                self.assertEqual(before['observation'],after['observation'])
                if failure!='stale':
                    self.assertTrue(page.evaluate('key=>localStorage.getItem(key)===window.before',KEY))
                expect(page.locator('[data-square="e7"]')).to_have_accessible_name('e7, black pawn')
                if failure=='save':
                    expect(page.locator('#activity').get_by_role('status')).to_have_text('Could not save the reply on this device. Retry may incur a new charge.')
                    page.evaluate('() => {Storage.prototype.setItem=window.originalSet}')
            posts = []
            page.route('**/agent/*/move',lambda r: (posts.append(True),r.abort()))
            page.reload()
            action(page,'resume').click()
            expect(action(page,'retry')).to_be_visible()
            self.assertEqual(posts,[])

    def test_locks_and_pre_request_save_failure(self):
        with browser_app() as page:
            visit(page)
            page.evaluate("""async key => {
              await new Promise(ready=>navigator.locks.request(key,()=>new Promise(release=>{window.release=release;ready()})))
            }""", KEY)
            action(page,'start').click()
            expect(page.locator('#activity').get_by_role('status')).to_contain_text('Another tab')
            self.assertIsNone(page.evaluate('key=>localStorage.getItem(key)',KEY))
            page.evaluate('release()')
            page.wait_for_function("async ()=>!(await navigator.locks.query()).held.length")
            action(page,'start').click()
            posts = []
            page.route('**/agent/*/move',lambda r:(posts.append(True),r.abort()))
            expect(page.locator('.board')).to_be_visible()
            page.evaluate('() => {Storage.prototype.setItem=()=>{throw Error()}}')
            human(page)
            expect(page.locator('#activity').get_by_role('status')).to_contain_text('could not be saved')
            self.assertEqual(snapshot(page)['moves'],[])
            self.assertEqual(posts,[])
            page.add_init_script("Object.defineProperty(navigator,'locks',{value:undefined})")
            page.reload()
            expect(page.locator('#activity').get_by_role('status')).to_contain_text('HTTPS or localhost')
            expect(action(page,'start')).to_have_count(0)
            self.assertEqual(snapshot(page)['moves'],[])

    def test_incompatible_and_unreachable_rosters(self):
        with browser_app() as page:
            visit(page)
            action(page,'start').click()
            expect(page.locator('.board')).to_be_visible()
            before = snapshot(page)
            for answer in (
                lambda r:r.fulfill(content_type='text/html',body='<html></html>'),
                lambda r:r.fulfill(json=[*ROSTER[:-1],ROSTER[0]]),
                lambda r:r.fulfill(status=503,json=ROSTER),
                lambda r:r.abort(),
            ):
                page.unroute('**/agents')
                page.route('**/agents',answer)
                page.reload()
                expect(page.get_by_text('API unavailable')).to_be_visible()
                expect(page.locator('.card')).to_have_count(12)
                page.locator('[data-agent="patch"]').click()
                expect(page.locator('.character-preview img')).to_have_attribute('src','assets/agents/patch-body.png')
                expect(page.locator('.board')).to_have_count(0)
                expect(action(page,'resume')).to_have_count(0)
                expect(action(page,'start')).to_have_count(0)
                self.assertEqual(snapshot(page),before)

    def test_promotion_and_terminal_save(self):
        with browser_app() as page:
            visit(page)
            action(page,'start').click()
            posts = []
            def decline(route):
                posts.append(route.request.post_data_json)
                route.fulfill(content_type='application/x-ndjson',body='{"event":"error","category":"configuration"}\n')
            page.route('**/agent/*/move',decline)
            expect(page.locator('.board')).to_be_visible()
            saved = snapshot(page)
            for moves,side,src,dst in (
                ('a2a4 h7h5 a4a5 h5h4 a5a6 h4h3 a6b7 h3g2','white','b7','a8'),
                ('f2f3 e7e5 g2g4','black','d8','h4'),
            ):
                record = dict(saved,moves=moves.split(),side=side)
                page.evaluate('([key,data])=>localStorage.setItem(key,JSON.stringify({version:1,data}))',[KEY,record])
                page.reload()
                action(page,'resume').click()
                for square in (src,dst):
                    page.locator(f'[data-square="{square}"]').click()
                if src=='b7':
                    page.get_by_role('button',name='Knight',exact=True).click()
                    expect(action(page,'retry')).to_be_visible()
                    self.assertEqual(posts,[{'moves':record['moves']+['b7a8n']}])
                else:
                    expect(page.get_by_role('heading',name='Checkmate')).to_be_visible()
                    self.assertEqual(len(posts),1)
                    expect(action(page,'retry')).to_have_count(0)

    def test_preferences_reset_and_clear(self):
        with browser_app(mobile=True) as page:
            visit(page)
            action(page,'start').click()
            page.locator('summary').click()
            for name in ('coordinates','evaluation','flip'):
                action(page,name).click()
            expect(page.locator('.sq').first).to_have_attribute('data-square','h1')
            expect(page.locator('.sq small')).to_have_count(0)
            saved = snapshot(page)
            self.assertFalse(saved['evaluation'])
            page.on('dialog',lambda dialog:dialog.accept())
            action(page,'reset').click()
            self.assertEqual(snapshot(page)['orientation'],'black')
            action(page,'clear').click()
            expect(action(page,'start')).to_be_visible()
            self.assertIsNone(page.evaluate('key=>localStorage.getItem(key)',KEY))
            expect(action(page,'resume')).to_have_count(0)

    def test_probe_timeout(self):
        with browser_app() as page:
            page.clock.install()
            page.route('**/agents',lambda r:None)
            with page.expect_request('**/agents'):
                page.locator('nav a[href="#agents"]').click()
            expect(page.locator('.card')).to_have_count(12)
            expect(action(page,'start')).to_have_count(0)
            page.clock.fast_forward(5100)
            expect(page.get_by_text('API unavailable')).to_be_visible()
            expect(page.locator('.board')).to_have_count(0)

    def test_corrupt_save_clear(self):
        with browser_app() as page:
            page.evaluate("key=>localStorage.setItem(key,'corrupt')",KEY)
            visit(page)
            expect(action(page,'start')).to_have_count(0)
            page.on('dialog',lambda dialog:dialog.accept())
            action(page,'clear').click()
            expect(action(page,'start')).to_be_visible()
            self.assertIsNone(page.evaluate('key=>localStorage.getItem(key)',KEY))

    def test_clear_black_and_confirm_replacement(self):
        with browser_app() as page:
            posts = []
            def opening(route):
                posts.append(route.request.post_data_json)
                reply = dict(RESULT,move='e2e4')
                route.fulfill(content_type='application/x-ndjson',body=json.dumps(reply)+'\n')
            page.route('**/agent/*/move',opening)
            visit(page)
            page.get_by_label('Play as').select_option('black')
            action(page,'start').click()
            expect(page.locator('blockquote')).to_have_text(RESULT['about'])
            page.locator('summary').click()
            page.once('dialog',lambda dialog:dialog.accept())
            action(page,'clear').click()
            expect(page.get_by_label('Play as')).to_have_value('white')
            action(page,'start').click()
            expect(page.get_by_role('heading',name='White to move')).to_be_visible()
            self.assertEqual(posts,[{'moves':[]}])
            action(page,'back').click()
            page.locator('[data-agent="cipher"]').click()
            prompts = []
            def dismiss(dialog):
                prompts.append(dialog.message)
                dialog.dismiss()
            page.once('dialog',dismiss)
            action(page,'start').click()
            self.assertIn('Pip',prompts[0])
            self.assertIn('Cipher',prompts[0])
            self.assertEqual(snapshot(page)['agentId'],'pip')
