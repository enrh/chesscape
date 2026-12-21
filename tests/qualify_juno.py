"""Host-driven qualification against an explicitly selected loopback deployment."""
import argparse
import json
import os
import subprocess
import sys
from time import monotonic
from typing import get_args

import chess
from playwright.sync_api import expect
from browser_harness import browser_app

from chesscape.observations import Focus, observe


def play(page, base):
    if not __debug__:
        raise RuntimeError('Qualification requires assertions enabled')
    board = chess.Board()
    posts = []
    expected_history = []
    def limit(route):
        req = route.request
        if req.method != "POST":
            route.continue_()
        elif (req.url == base+"agent/juno/move" and req.post_data_json == {"moves": expected_history}
              and len(expected_history) == 2 * len(posts) + 1 and len(posts) < 3):
            posts.append(expected_history.copy())
            route.continue_()
        else:
            route.abort()
            raise AssertionError("Unexpected POST")
    page.context.route("**/*", limit)
    page.add_init_script("""(() => {
        const fetch = window.fetch;
        window.fetch = async (...args) => {
            const response = await fetch(...args);
            if (new URL(response.url).pathname === '/agent/juno/move' && response.body) {
                window.publicStream = '';
                const decode = new TextDecoder('utf-8', {fatal:true});
                const getReader = response.body.getReader.bind(response.body);
                response.body.getReader = (...opts) => {
                    const reader = getReader(...opts);
                    const read = reader.read.bind(reader);
                    reader.read = async (...opts) => {
                        const chunk = await read(...opts);
                        window.publicStream += decode.decode(chunk.value,{stream:!chunk.done});
                        return chunk;
                    };
                    return reader;
                };
            }
            return response;
        };
    })()""")
    page.goto(base+"#agents")
    page.locator("[data-agent=juno]").click()
    page.locator("[data-action=start]").click()
    page.locator(".agent-board").wait_for()
    key = "chesscape:/:agents"
    game = page.evaluate("k=>JSON.parse(localStorage[k]).data.gameId", key)
    for i in range(3):
        human = next(m for m in board.legal_moves if not m.promotion)
        expected_history.append(human.uci())
        board.push(human)
        page.evaluate('''([key, length]) => {
            window.toolTimes = {};
            window.toolObserver?.disconnect();
            const start = performance.now();
            window.toolObserver = new MutationObserver(() => {
                if (JSON.parse(localStorage[key]).data.moves.length!==length) return;
                for (const p of document.querySelectorAll('aside p')) {
                    if (/^(legal_moves|stockfish) · (started|complete)$/.test(p.textContent))
                        window.toolTimes[p.textContent] ??= Math.round(performance.now()-start);
                }
            });
            window.toolObserver.observe(document.querySelector('aside'),{childList:true,subtree:true});
        }''', [key,len(expected_history)])
        start = monotonic()
        with page.expect_response(lambda r: r.url == base+"agent/juno/move", timeout=301000) as incoming:
            for square in (human.from_square, human.to_square):
                page.locator(f"[data-square={chess.square_name(square)}]").click()
        assert incoming.value.status == 200
        # Observe the first rendered tool while the move is still outstanding.
        page.wait_for_function("""([k,n])=>/legal_moves ·|stockfish ·/.test(document.querySelector('aside').innerText)
            && JSON.parse(localStorage[k]).data.moves.length===n || !!document.querySelector('[data-action=retry]')""", arg=[key, len(expected_history)], timeout=300000,
            polling=10)
        if page.locator('[data-action=retry]').count():
            raise RuntimeError('Turn stopped: '+page.locator('aside [role=status]').inner_text())
        first = monotonic()-start
        page.wait_for_function("""([k,n])=>JSON.parse(localStorage[k]).data.moves.length===n
            || !!document.querySelector('[data-action=retry]')""", arg=[key,len(expected_history)+1],
            timeout=max(100, int((301-first)*1000)))
        events = [json.loads(line) for line in page.evaluate('window.publicStream').splitlines()]
        if events[-1].get('event') == 'error':
            raise RuntimeError('Turn stopped: '+events[-1]['category'])
        actions = events[:-1]
        for event in actions:
            assert set(event) == {'event','tool','status'} and event['event']=='tool'
        for tool in ('legal_moves','stockfish'):
            assert [e['status'] for e in actions if e['tool']==tool] == ['started','complete']
        assert len(actions)==4
        result = events[-1]
        assert set(result)=={'event','move','about'} and result['event']=='result'
        move = chess.Move.from_uci(result['move'])
        assert move in board.legal_moves
        assert result['about'] in {observe('juno', board, move, f) for f in get_args(Focus)}
        expected_history.append(move.uci())
        board.push(move)
        state = page.evaluate("k=>JSON.parse(localStorage[k]).data",key)
        assert (state['gameId'],state['agentId'],state['moves'],state['observation']) == (
            game,'juno',expected_history,result['about'])
        rendered = page.locator('.board .sq').evaluate_all(
            "els=>Object.fromEntries(els.map(e=>[e.dataset.square,e.querySelector('img')?.alt||'']))")
        assert rendered == {chess.square_name(s):
            chess.COLOR_NAMES[board.color_at(s)]+' '+chess.piece_name(board.piece_type_at(s))
            if board.piece_at(s) else '' for s in chess.SQUARES}
        san = chess.Board()
        assert page.locator('.history li span').all_text_contents() == [
            san.san_and_push(chess.Move.from_uci(uci)) for uci in expected_history]
        expect(page.locator('blockquote')).to_have_text(result['about'])
        times = page.evaluate('window.toolTimes')
        assert len(times)==4
        print('UCI', ' '.join(expected_history), 'tool display ms', times)
        print(f"Juno reply {i+1} {move.uci()} first tool {first:.3f}s completed {monotonic()-start:.3f}s {result['about']}",flush=True)
    assert len(posts)==3


def main():
    parser = argparse.ArgumentParser(allow_abbrev=False)
    parser.add_argument('--authorize-stage15-juno-3x300s-8requests-8192tokens',action='store_true',dest='authorized')
    args = parser.parse_args()
    if not __debug__:
        sys.exit('Qualification requires assertions enabled')
    if not args.authorized:
        print('Dry run. Three Juno turns, 300s/8 requests/8192 output tokens per turn. No browser or POST.')
        return
    if not os.getenv('OPENAI_API_KEY') or os.getenv('CHESSCAPE_MODEL')!='openai:gpt-6-luna' or os.getenv('CHESSCAPE_EFFORT')!='low':
        sys.exit('Export the approved OpenAI configuration.')
    compose = ['sh','scripts/compose.sh']
    port = subprocess.check_output(compose+['port','web','80'],text=True).strip()
    assert port == '127.0.0.1:'+str(int(os.environ['WEB_PORT']))
    subprocess.run(compose+['exec','-T','api','sh','-ec',
        'test "$CHESSCAPE_MODEL" = openai:gpt-6-luna && test "$CHESSCAPE_EFFORT" = low && test -n "$OPENAI_API_KEY" && test -z "${ANTHROPIC_API_KEY:-}"'],check=True)
    subprocess.run(compose+['exec','-T','api','python','-c',
        'from chesscape.turn import SECONDS, REQUESTS, TOKENS; import sys; sys.exit((SECONDS, REQUESTS, TOKENS)!=(300,8,8192))'],check=True)
    with browser_app(service_workers='block') as page:
        play(page,'http://'+port+'/')


if __name__ == '__main__':
    main()
