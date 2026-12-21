"""Run local prerequisites and, only with --live, one billed Agent play turn."""

import argparse
import asyncio
import json
import logging
import os
from pathlib import Path
import re
import socket
import subprocess
import sys

PROVIDERS = {
    "openai": ("OPENAI_API_KEY", "OpenAIResponsesModel"),
    "anthropic": ("ANTHROPIC_API_KEY", "AnthropicModel"),
}


class CheckFailed(Exception):
    """Only safe, locally authored diagnostics belong here."""


def command(*args, env=None):
    try:
        return subprocess.run(
            args, capture_output=True, text=True, check=True, timeout=30, env=env
        ).stdout.strip()
    except (OSError, subprocess.SubprocessError):
        # Neither Docker nor pip output is safe to print verbatim.
        raise CheckFailed(f"command failed or timed out: {' '.join(args)}") from None


def check_port(port):
    for family, host in ((socket.AF_INET, "0.0.0.0"), (socket.AF_INET6, "::")):
        if family == socket.AF_INET6 and not socket.has_ipv6:
            continue
        try:
            with socket.socket(family, socket.SOCK_STREAM) as sock:
                # Recently closed test connections can remain in TIME_WAIT.
                sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
                sock.bind((host, port))
                sock.listen(1)
        except OSError:
            raise CheckFailed(f"host TCP port {port} in use or unavailable") from None


def check_compose(project, web_port, api_port, model=None):
    if web_port == api_port or not all(1 <= p <= 65535 for p in (web_port, api_port)):
        raise CheckFailed("web and API ports must be distinct and in 1..65535")
    if not re.fullmatch(r"[a-z0-9][a-z0-9_-]*", project):
        raise CheckFailed("invalid Compose project name")

    command("docker", "version", "--format", "{{.Server.Version}}")
    command("docker", "compose", "version")
    projects = json.loads(command("docker", "compose", "ls", "--all", "--format", "json"))
    if any(entry["Name"] == project for entry in projects):
        raise CheckFailed(f"Compose project {project} in use")
    for resource in ("network", "volume"):
        label = f"label=com.docker.compose.project={project}"
        if command("docker", resource, "ls", "--filter", label, "--quiet"):
            raise CheckFailed(f"Compose project {project} already owns a {resource}")

    # Docker can publish via NAT without holding an open listening socket.
    published = command("docker", "container", "ls", "--format", "{{.Ports}}")
    ranges = re.findall(r":(\d+)(?:-(\d+))?->[^,\s]+/tcp", published)
    for port in (web_port, api_port):
        if any(int(start) <= port <= int(end or start) for start, end in ranges):
            raise CheckFailed(f"host TCP port {port} already published by Docker")
        check_port(port)
    print(f"  Docker and Compose ready. Available project={project} web={web_port} api={api_port}")

    if not os.getenv("COMPOSE_FILE") and not any(
        Path(f"{name}.{ext}").is_file()
        for name in ("compose", "docker-compose") for ext in ("yaml", "yml")
    ):
        print("  Compose configuration not run (no Compose file yet)")
        return
    env = dict(os.environ, WEB_PORT=str(web_port), API_PORT=str(api_port))
    if model:
        env["CHESSCAPE_MODEL"] = model
    primary = os.environ.get("COMPOSE_FILE", "").split(os.pathsep)[0]
    prototype_file = Path(__file__).resolve().parent / "prototypes/agent-play/compose.yaml"
    prototype = Path(primary).resolve() == prototype_file or (
        not primary and Path("compose.yaml").resolve() == prototype_file
    )
    cli = ["docker", "compose"] if prototype else [
        "sh", str(Path(__file__).resolve().parent / "scripts/compose.sh")
    ]
    config = json.loads(command(*cli, "-p", project, "config", "--format", "json", env=env))
    services = config["services"]
    ports = [
        (service, port.get("host_ip"), port.get("protocol", "tcp"),
         port.get("target"), str(port.get("published")))
        for service, definition in services.items() for port in definition.get("ports", [])
    ]
    if prototype and set(services) != {"api", "smoke"}:
        raise CheckFailed("rendered prototype services do not match run")
    expected = [] if prototype else [
        ("api", "127.0.0.1", "tcp", 8000, str(api_port)),
        ("web", "127.0.0.1", "tcp", 80, str(web_port)),
    ]
    if config["name"] != project or len(ports) != len(expected) or set(ports) != set(expected):
        raise CheckFailed("rendered Compose project or published ports do not match run")
    print("  Rendered Compose configuration passed")


def check_local(args):
    import venv
    import chess
    import pydantic_ai
    from chesscape import provider

    if sys.prefix == sys.base_prefix:
        raise CheckFailed("use .venv/bin/python")
    command("git", "--version")
    if "GNU Make" not in command("make", "--version"):
        raise CheckFailed("GNU Make required")
    if args.node_image:
        command("docker", "run", "--rm", "--pull=never", "--network=none",
                args.node_image, "sh", "-c", "node --version && npm --version")
    else:
        command("node", "--version")
        command("npm", "--version")
    command(sys.executable, "-m", "pip", "--no-cache-dir", "check")
    if chess.Board().legal_moves.count() != 20:
        raise CheckFailed("python-chess starting position")
    print(f"  Git, GNU Make, Node and npm ({args.node_image or 'host'}), "
          f"Python {sys.version.split()[0]}, venv, pip, "
          f"python-chess and PydanticAI {pydantic_ai.__version__} adapters passed")
    check_compose(args.project, args.web_port, args.api_port, args.model)


async def verify_turn(model, timeout, max_requests, max_output_tokens):
    import secrets

    import chess
    from pydantic import BaseModel, ConfigDict
    from pydantic_ai import Agent
    from pydantic_ai.usage import UsageLimits

    class Reply(BaseModel):
        model_config = ConfigDict(extra="forbid", strict=True)
        receipt: str
        move: str

    board = chess.Board()
    result = None

    async def legal_moves() -> dict:
        """Get the legal UCI moves for this position and a one-time receipt."""
        nonlocal result
        if result is not None:
            raise CheckFailed("legal_moves called more than once")
        result = {
            "moves": [move.uci() for move in board.legal_moves],
            "receipt": secrets.token_hex(16),
        }
        return result

    agent = Agent(model, output_type=Reply, tools=[legal_moves], retries=0)
    turn = await agent.run(
        "White to play from the standard initial position. Call legal_moves exactly "
        "once, then return its receipt verbatim and one move from its list in UCI.",
        timeout=timeout,
        model_settings={"max_tokens": max_output_tokens, "timeout": timeout, "max_retries": 0},
        usage_limits=UsageLimits(request_limit=max_requests, output_tokens_limit=max_output_tokens),
    )
    if result is None:
        raise CheckFailed("legal_moves was not called")
    if turn.output.receipt != result["receipt"]:
        raise CheckFailed("receipt mismatch")
    if turn.output.move not in result["moves"]:
        raise CheckFailed("move was not in legal_moves result")
    return turn.usage


def diagnostic(exc):
    # Provider errors may include keys, request bodies or snippets of responses.
    if isinstance(exc, CheckFailed):
        return str(exc)
    if isinstance(exc, ImportError):
        return f"dependency import failed ({exc.name})"
    status = getattr(exc, "status_code", None)
    return type(exc).__name__ + (f" HTTP {status}" if isinstance(status, int) else "")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", required=True)
    parser.add_argument("--web-port", type=int, required=True)
    parser.add_argument("--api-port", type=int, required=True)
    parser.add_argument("--node-image", help="check Node and npm using this cached Docker image")
    parser.add_argument("--model", required=True, metavar="PROVIDER:MODEL")
    parser.add_argument("--effort", choices=("none", "minimal", "low", "medium", "high", "xhigh", "max"))
    parser.add_argument("--live", action="store_true", help="authorize a billed provider turn")
    parser.add_argument("--timeout", type=int, default=300, help="turn timeout in seconds")
    parser.add_argument("--max-requests", type=int, default=8)
    parser.add_argument("--max-output-tokens", type=int, default=32768)
    args = parser.parse_args(argv)
    provider, _, model = args.model.partition(":")
    if provider not in PROVIDERS or not model:
        parser.error("expected openai:MODEL or anthropic:MODEL")
    if min(args.timeout, args.max_requests, args.max_output_tokens) < 1:
        parser.error("all limits must be positive")
    key, adapter = PROVIDERS[provider]
    live = f"Live ({provider}:{model} adapter={adapter} effort={args.effort or 'unset'})"
    try:
        check_local(args)
    except Exception as exc:
        print(f"Local failed ({diagnostic(exc)})")
        print(f"{live} not run (local prerequisites failed)")
        return 1
    print("Local passed")
    if not args.live:
        print(f"{live} not run (--live not requested)")
        return 0
    if not os.environ.get(key, "").strip():
        print(f"{live} not run ({key} missing)")
        return 1

    from chesscape.provider import create_model

    try:
        selected = create_model(provider, model, args.effort)
        usage = asyncio.run(verify_turn(
            selected, args.timeout, args.max_requests, args.max_output_tokens
        ))
    except Exception as exc:
        print(f"{live} failed ({diagnostic(exc)})")
        return 1
    print(f"{live} passed (legal_moves once, receipt and UCI verified, "
          f"requests={usage.requests} output_tokens={usage.output_tokens})")
    return 0


if __name__ == "__main__":
    os.environ["PYDANTIC_AI_NO_BANNER"] = "1"
    logging.disable(logging.CRITICAL)
    sys.exit(main())
