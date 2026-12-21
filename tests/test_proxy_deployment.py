"""Opt-in on the dedicated, running Compose test project with provider keys unset."""
import os
import subprocess
import unittest
from pathlib import Path
from time import monotonic, sleep
from urllib.error import HTTPError
from urllib.request import urlopen

from browser_harness import browser_app
from qualify_juno import play
from playwright.sync_api import expect

ROOT = Path(__file__).resolve().parents[1]


def docker(*args):
    cli = ['sh', 'scripts/compose.sh', *args[1:]] if args[0] == 'compose' else ['docker', *args]
    return subprocess.check_output(cli, cwd=ROOT, text=True).strip()


@unittest.skipUnless(os.environ.get('CHESSCAPE_PROXY_TEST') == '1', 'requires isolated Compose deployment')
class ProxyDeployment(unittest.TestCase):
    def test_disconnect_outage_replacement(self):
        for name in ('OPENAI_API_KEY', 'ANTHROPIC_API_KEY'):
            self.assertFalse(os.environ.get(name))
        project = os.environ['COMPOSE_PROJECT_NAME']
        base = f'http://127.0.0.1:{int(os.environ["WEB_PORT"])}/'
        service = docker('compose','ps','-q','api')
        self.assertEqual(docker('compose','port','web','80'),f'127.0.0.1:{os.environ["WEB_PORT"]}')
        docker('exec',service,'sh','-ec','test -z "${OPENAI_API_KEY:-}" && test -z "${ANTHROPIC_API_KEY:-}"')
        image = docker('inspect','-f','{{.Image}}', service)
        fixture = project+'-proxy-test'
        network = project+'_default'

        def ready():
            deadline = monotonic()+20
            while monotonic()<deadline:
                try:
                    with urlopen(base+'agents',timeout=1) as response:
                        if response.status == 200:
                            return
                except HTTPError as exc:
                    exc.close()
                    sleep(.2)
                except OSError:
                    sleep(.2)
            self.fail('upstream did not become ready')

        ready()
        with browser_app() as page:
            page.goto(base+'#agents')
            start = page.locator('[data-action=start]')
            start.click()
            for square in ('e2','e4'):
                page.locator(f'[data-square={square}]').click()
            expect(page.get_by_text('The server is missing a provider key.', exact=False)).to_be_visible()
            saved = page.evaluate("localStorage.getItem('chesscape:/:agents')")
            self.assertIsNotNone(saved)
            # Allocate the replacement while the original address is still reserved.
            docker('run','--rm','--detach','--name',fixture,'--network',network,
                   '--network-alias','api','-e','PYTHONPATH=/app',
                   '-v',f'{ROOT}/tests/fixtures/proxy_api.py:/fixture/proxy_api.py:ro',
                   image,'sh','-ec','while [ ! -f /tmp/start ]; do sleep .1; done; '
                   'exec python -m uvicorn proxy_api:app --app-dir /fixture --host 0.0.0.0 --no-access-log')
            try:
                ip = '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}'
                self.assertNotEqual(docker('inspect','-f',ip,fixture),docker('inspect','-f',ip,service))
                docker('compose','stop','api')
                page.reload()
                expect(page.get_by_text('API unavailable')).to_be_visible(timeout=12000)
                expect(page.locator('.card')).to_have_count(12)
                expect(start).to_have_count(0)
                docker('exec',fixture,'touch','/tmp/start')
                ready()
                page.reload()
                page.locator('[data-action=resume]').click()
                page.locator('[data-action=retry]').click()
                expect(page.get_by_text('stockfish · complete',exact=True)).to_be_visible(timeout=5000)
                page.goto(base+'#vision')
                deadline = monotonic()+6
                while monotonic()<deadline:
                    if subprocess.run(['docker','exec',fixture,'test','-f','/tmp/turn-cancelled']).returncode == 0:
                        break
                    sleep(.1)
                else:
                    self.fail('client disconnect did not cancel the upstream turn')
                self.assertEqual(saved,page.evaluate("localStorage.getItem('chesscape:/:agents')"))
                docker('network','disconnect',network,fixture)
                page.goto(base+'#agents')
                expect(page.get_by_text('API unavailable')).to_be_visible(timeout=12000)
                expect(page.locator('.card')).to_have_count(12)
                for mode,selector in [('open','[data-square=e2]'),('vision','.target'),('puzzles','.destination')]:
                    page.locator(f'nav a[href=\"#{mode}\"]').click()
                    page.locator(selector).first.wait_for()
                docker('network','connect','--alias','api',network,fixture)
                ready()
                posts = []
                page.on('request',lambda r: posts.append(r.url) if r.method=='POST' else None)
                page.goto(base+'#agents')
                page.locator('[data-action=resume]').click()
                expect(page.locator('[data-action=retry]')).to_be_visible()
                self.assertEqual(posts,[])
                self.assertEqual(saved,page.evaluate("localStorage.getItem('chesscape:/:agents')"))
                page.locator('[data-action=retry]').click()
                page.wait_for_function("JSON.parse(localStorage['chesscape:/:agents']).data.moves.length===2")
                fresh = page.context.browser.new_context(service_workers='block')
                try:
                    play(fresh.new_page(),base)
                finally:
                    fresh.close()
            finally:
                docker('rm','-f',fixture)
                docker('compose','up','-d','--no-build','api')
                ready()
            page.reload()
            expect(page.locator('[data-action=resume]')).to_be_visible()
            self.assertEqual(len(posts),1)
