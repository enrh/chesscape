import json
import unittest
from pathlib import Path

from playwright.sync_api import expect
from browser_harness import browser_app
from test_agents_game_browser import action, snapshot, visit, human, KEY, ROSTER, RESULT

# The response stays open even after the terminal line until the test releases it.
STREAM = """() => {
  const network = window.fetch;
  window.posts = 0;
  window.fetch = (url,init) => {
    if (!String(url).endsWith('/move')) return network(url,init);
    posts++;
    const body = new ReadableStream({start(c){window.channel=c}});
    return Promise.resolve(new Response(body,{headers:{'Content-Type':'application/x-ndjson'}}));
  };
  window.send = s=>channel.enqueue(new TextEncoder().encode(s));
}"""


def pending(page):
    visit(page)
    action(page,'start').click()
    page.evaluate(STREAM)
    human(page)
    expect(page.get_by_text('Pip is thinking…')).to_be_visible()
    page.evaluate('channel.close()')
    expect(action(page,'retry')).to_be_visible()


def second_page(page):
    other = page.context.new_page()
    other.route('**/agents',lambda r:r.fulfill(json=ROSTER))
    other.goto(page.url)
    action(other,'resume').click()
    other.evaluate(STREAM)
    return other


def raw(page):
    return page.evaluate('key=>localStorage.getItem(key)',KEY)


class RecoveryBrowser(unittest.TestCase):
    def test_concurrent_retry_and_owner_preferences(self):
        with browser_app() as owner:
            pending(owner)
            other = second_page(owner)
            action(owner,'retry').click()
            for cmd in ('retry','commentary','clear','start'):
                if cmd == 'clear':
                    other.locator('summary').click()
                    other.once('dialog',lambda d:d.accept())
                elif cmd == 'start':
                    action(other,'back').click()
                    other.once('dialog',lambda d:d.accept())
                before = raw(owner)
                action(other,cmd).click()
                expect(other.locator('#activity').get_by_role('status')).to_contain_text('Another tab')
                if cmd != 'start':
                    expect(other.locator('#activity').get_by_role('status')).to_contain_text('Retry may incur a new charge.')
                self.assertEqual(raw(owner),before)
                self.assertEqual(other.evaluate('posts'),0)
            action(owner,'commentary').click()
            self.assertFalse(snapshot(other)['commentary'])
            owner.evaluate('s=>{send(s);channel.close()}',json.dumps(RESULT)+'\n')
            expect(owner.get_by_role('heading',name='White to move')).to_be_visible()
            self.assertEqual(snapshot(other)['moves'],['e2e4','e7e5'])
            self.assertFalse(snapshot(other)['commentary'])
            self.assertEqual(owner.evaluate('posts'),2)

    def test_close_owner_and_cleanup_before_reset_clear(self):
        with browser_app() as owner:
            pending(owner)
            other = second_page(owner)
            before = raw(owner)
            action(owner,'retry').click()
            expect(owner.get_by_text('Pip is thinking…')).to_be_visible()
            owner.close()
            other.wait_for_function("async ()=>!(await navigator.locks.query()).held.length")
            self.assertEqual(raw(other),before)
            self.assertEqual(other.evaluate('posts'),0)
            action(other,'retry').click()
            expect(other.get_by_text('Pip is thinking…')).to_be_visible()
            other.locator('summary').click()
            other.on('dialog',lambda d:d.accept())
            action(other,'reset').click()
            expect(other.get_by_role('heading',name='White to move')).to_be_visible()
            self.assertEqual(snapshot(other)['moves'],[])
            human(other)
            action(other,'clear').click()
            expect(action(other,'start')).to_be_visible()
            self.assertIsNone(raw(other))

    def test_failure_bytes_and_board(self):
        fixtures = json.loads((Path(__file__).parent/'fixtures/streams.json').read_text())
        with browser_app() as page:
            page.clock.install()
            pending(page)
            before = raw(page)
            def pieces():
                return page.locator('.sq').evaluate_all("cells=>cells.map(c=>[c.dataset.square,c.getAttribute('aria-label'),c.className])")
            board = pieces()
            for stream in [f['stream'] for f in fixtures if not f['valid'] or f['name']=='interrupted tool'] + [
                'encoding','deadline','interruption',json.dumps(dict(RESULT,move='a1a8'))+'\n',
                '{"event":"error","category":"missing_provider_key"}\n'
            ]:
                with self.subTest(stream=stream):
                    action(page,'retry').click()
                    expect(page.get_by_text('Pip is thinking…')).to_be_visible()
                    if stream == 'encoding':
                        page.evaluate('channel.enqueue(Uint8Array.of(255))')
                    elif stream == 'deadline':
                        page.clock.fast_forward(315001)
                    elif stream == 'interruption':
                        page.evaluate('s=>send(s)',json.dumps(RESULT)+'\n')
                        page.evaluate("channel.error(Error('raw secret'))")
                    else:
                        page.evaluate('s=>{send(s);channel.close()}',stream)
                    expect(action(page,'retry')).to_be_visible()
                    expect(page.locator('#activity').get_by_role('status')).to_contain_text('charge')
                    if 'missing_provider_key' in stream:
                        expect(page.locator('#activity').get_by_role('status')).to_contain_text('missing a provider key')
                    self.assertEqual(raw(page),before)
                    self.assertEqual(pieces(),board)

    def test_outage_and_obsolete_probes(self):
        with browser_app() as page:
            page.clock.install()
            pending(page)
            before = raw(page)
            page.evaluate("""() => {
              const previous=window.fetch;
              window.probes=[];
              window.fetch=(url,init)=>String(url)==='./agents'
                ? new Promise(resolve=>probes.push(resolve)) : previous(url,init);
              window.respond=(index,roster)=>probes[index](Response.json(roster));
            }""")
            action(page,'retry').click()
            expect(page.get_by_text('Pip is thinking…')).to_be_visible()
            page.evaluate("channel.error(Error('transport'))")
            page.wait_for_function('probes.length===1')
            page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
            page.wait_for_function('probes.length===2')
            page.evaluate('rows=>respond(1,rows)',ROSTER)
            page.evaluate('respond(0,[])')
            expect(action(page,'retry')).to_be_visible()
            page.evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:true})")
            page.clock.fast_forward(30001)
            self.assertEqual(page.evaluate('probes.length'),2)
            page.evaluate('delete document.hidden')
            page.clock.fast_forward(30001)
            page.wait_for_function('probes.length===3')
            action(page,'retry').click()
            expect(page.get_by_text('Pip is thinking…')).to_be_visible()
            page.evaluate('respond(2,[])')
            expect(page.get_by_text('API unavailable')).to_be_visible()
            expect(page.locator('.card')).to_have_count(12)
            expect(page.locator('.board')).to_have_count(0)
            page.context.set_offline(True)
            page.context.set_offline(False)
            page.wait_for_function('probes.length===4')
            page.evaluate('rows=>respond(3,rows)',ROSTER)
            expect(action(page,'start')).to_be_visible()
            action(page,'resume').click()
            expect(action(page,'retry')).to_be_visible()
            self.assertEqual(raw(page),before)
            self.assertEqual(page.evaluate('posts'),3)
            page.context.set_offline(True)
            expect(page.get_by_text('API unavailable')).to_be_visible()
            expect(action(page,'resume')).to_have_count(0)
            page.context.set_offline(False)

    def test_stale_action_denied_lock_and_open_mode(self):
        with browser_app() as page:
            pending(page)
            page.evaluate("""key=>{
              const r=JSON.parse(localStorage.getItem(key));
              r.data.gameId='different';
              localStorage.setItem(key,JSON.stringify(r));
            }""",KEY)
            action(page,'retry').click()
            expect(page.locator('#activity').get_by_role('status')).to_contain_text('saved game changed')
            expect(page.locator('#activity').get_by_role('status')).to_contain_text('Retry may incur a new charge.')
            self.assertEqual(page.evaluate('posts'),1)
            page.evaluate("() => {navigator.locks.request=()=>Promise.reject(Error('raw secret'))}")
            before = raw(page)
            action(page,'retry').click()
            expect(page.locator('#activity').get_by_role('status')).to_contain_text('HTTPS or localhost')
            expect(page.locator('.card')).to_have_count(12)
            self.assertEqual(raw(page),before)
            for mode,control in [('open','validation'),('vision','new'),('puzzles','restart')]:
                page.locator(f'nav a[href="#{mode}"]').click()
                expect(page.locator('.board')).to_be_visible()
                action(page,control).click()
                self.assertEqual(raw(page),before)

    def test_navigation_and_external_storage_cancel_after_result(self):
        with browser_app() as page:
            pending(page)
            before = raw(page)
            for cause in ('storage','navigation'):
                action(page,'retry').click()
                expect(page.get_by_text('Pip is thinking…')).to_be_visible()
                page.evaluate('s=>send(s)',json.dumps(RESULT)+'\n')
                if cause == 'navigation':
                    page.locator('nav a[href="#open"]').click()
                    page.locator('nav a[href="#agents"]').click()
                    action(page,'resume').click()
                else:
                    other = second_page(page)
                    # An external storage change invalidates even a buffered terminal.
                    other.evaluate('key=>{const v=localStorage.getItem(key);localStorage.setItem(key,v+" ")}',KEY)
                    before += ' '
                expect(action(page,'retry')).to_be_visible()
                self.assertEqual(raw(page),before)
                self.assertEqual(page.evaluate('posts'),2 if cause=='storage' else 3)

    def test_delayed_lock_keeps_confirmed_start_and_invalidates_navigation(self):
        with browser_app() as page:
            visit(page)
            action(page,'start').click()
            action(page,'back').click()
            page.on('dialog',lambda d:d.accept())
            page.evaluate(STREAM)
            page.evaluate("""() => {
              const acquire = navigator.locks.request.bind(navigator.locks);
              navigator.locks.request = (key,options,callback)=>acquire(key,options,async lock=>{
                await new Promise(resolve=>window.grant=resolve);
                window.grant=null;
                return callback(lock);
              });
            }""")
            action(page,'start').click()
            page.wait_for_function('!!window.grant')
            page.locator('[data-agent="cipher"]').click()
            page.get_by_label('Play as').select_option('black')
            page.evaluate('grant()')
            expect(page.get_by_role('heading',name='White to move')).to_be_visible()
            saved = snapshot(page)
            self.assertEqual((saved['agentId'],saved['side'],saved['orientation']),('pip','white','white'))
            self.assertEqual(page.evaluate('posts'),0)

            action(page,'back').click()
            action(page,'start').click()  # Black against Cipher would owe an opening.
            page.wait_for_function('!!window.grant')
            action(page,'resume').click()
            page.evaluate('grant()')
            page.wait_for_function("async ()=>!(await navigator.locks.query()).held.length")
            self.assertEqual(snapshot(page),saved)
            self.assertEqual(page.evaluate('posts'),0)

            human(page)
            page.wait_for_function('!!window.grant')
            action(page,'back').click()
            page.evaluate('grant()')
            page.wait_for_function("async ()=>!(await navigator.locks.query()).held.length")
            self.assertEqual(snapshot(page),saved)
            self.assertEqual(page.evaluate('posts'),0)

    def test_lock_storage_error_uses_fixed_feedback_with_charge_guidance(self):
        with browser_app() as page:
            pending(page)
            before = raw(page)
            page.evaluate("""() => {
              window.originalGet=Storage.prototype.getItem;
              Storage.prototype.getItem=()=>{throw Error('UNTRUSTED_STORAGE_SENTINEL')};
            }""")
            action(page,'retry').click()
            expect(page.locator('#activity').get_by_role('status')).to_have_text(
                'Could not access the saved game on this device. Retry may incur a new charge.')
            expect(page.get_by_text('UNTRUSTED_STORAGE_SENTINEL')).to_have_count(0)
            page.evaluate("() => {Storage.prototype.getItem=window.originalGet}")
            self.assertEqual(raw(page),before)
            self.assertEqual(page.evaluate('posts'),1)
