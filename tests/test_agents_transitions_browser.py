import json
import unittest
from unittest.mock import patch

from playwright.sync_api import expect

from browser_harness import Handler, browser_app
from test_agents_game_browser import RESULT, ROSTER, action, human, snapshot, visit


class AgentTransitions(unittest.TestCase):
    def test_mobile_start_back_and_resume(self):
        for width, height in ((320, 568), (390, 844)):
            with self.subTest(width=width), browser_app(mobile=True) as page:
                page.set_viewport_size({'width': width, 'height': height})
                visit(page)
                for key in ('start', 'resume'):
                    action(page, key).tap()
                    board = page.locator('.board')
                    expect(board).to_be_visible()
                    bounds = board.bounding_box()
                    header = page.locator('header').bounding_box()
                    self.assertGreaterEqual(bounds['y'], header['y'] + header['height'])
                    self.assertLessEqual(bounds['y'] + bounds['height'], height)
                    # Updating a preference while reading the panel keeps it in view.
                    action(page, 'tools').tap()
                    expect(action(page, 'tools')).to_be_in_viewport()
                    action(page, 'back').tap()
                    expect(page.get_by_text('Opponent roster')).to_be_in_viewport()
                    self.assertEqual(page.evaluate('scrollY'), 0)

    def test_move_redirect_preserves_pending_game_until_retry(self):
        posts = []
        def post(handler):
            length = int(handler.headers['Content-Length'])
            posts.append((handler.path, json.loads(handler.rfile.read(length))))
            if len(posts) == 1:
                handler.send_response(307)
                handler.send_header('Location', '/chesscape/agent/juno/move')
                handler.end_headers()
            else:
                handler.send_response(200)
                handler.send_header('Content-Type', 'application/x-ndjson')
                handler.end_headers()
                handler.wfile.write((json.dumps(RESULT) + '\n').encode())

        with patch.object(Handler, 'do_POST', post, create=True), browser_app(service_workers='block') as page:
            visit(page)
            action(page, 'start').click()
            expect(page.locator(".board")).to_be_visible()
            initial = snapshot(page)
            human(page)
            expect(action(page, 'retry')).to_be_visible()
            pending = dict(initial, moves=['e2e4'])
            self.assertEqual(snapshot(page), pending)
            request = ('/chesscape/agent/pip/move', {'moves': ['e2e4']})
            self.assertEqual(posts, [request])
            action(page, 'retry').click()
            expect(page.locator('blockquote')).to_have_text(RESULT['about'])
            self.assertEqual(posts, [request, request])
            self.assertEqual(snapshot(page), dict(pending, moves=['e2e4', 'e7e5'], observation=RESULT['about']))

    def test_roster_redirect_leaves_play_unavailable(self):
        original = Handler.do_GET
        paths = []
        def get(handler):
            if handler.path == '/chesscape/agents':
                paths.append(handler.path)
                handler.send_response(308)
                handler.send_header('Location', '/chesscape/other-roster')
                handler.end_headers()
            elif handler.path == '/chesscape/other-roster':
                paths.append(handler.path)
                handler.send_response(200)
                handler.send_header('Content-Type', 'application/json')
                handler.end_headers()
                handler.wfile.write(json.dumps(ROSTER).encode())
            else:
                original(handler)

        with patch.object(Handler, 'do_GET', get), browser_app(service_workers='block') as page:
            page.locator('nav a[href="#agents"]').click()
            expect(page.get_by_text('API unavailable')).to_be_visible()
            expect(action(page, 'start')).to_have_count(0)
            self.assertEqual(paths, ['/chesscape/agents'])
