"""Run from the repository root. Only the live subcommand can contact a model."""

import argparse
import asyncio
import json
import logging
import os
from pathlib import Path
import re
import secrets
import socket
import subprocess
import sys


class CheckFailed(Exception):
    """Safe to display. Never include command output or provider errors."""


def command(*args, env=None):
    try:
        return subprocess.run(
            args, check=True, capture_output=True, text=True, timeout=30, env=env
        ).stdout
    except (OSError, subprocess.SubprocessError) as exc:
        raise CheckFailed(f"{' '.join(args)} ({type(exc).__name__})") from None


def check_compose(project, frontend, api):
    if project in command("docker", "compose", "ls", "--all", "--quiet").splitlines():
        raise CheckFailed(f"Compose project {project} already exists")

    if frontend == api:
        raise CheckFailed(f"frontend and API both use port {api}")
    # Docker can publish via NAT alone, without a listening socket on the host.
    mappings = command("docker", "ps", "--format", "{{.Ports}}")
    ranges = re.findall(r":(\d+)(?:-(\d+))?->", mappings)
    for port in (frontend, api):
        if any(int(start) <= port <= int(end or start) for start, end in ranges):
            raise CheckFailed(f"host port {port} already published by Docker")
        try:
            with socket.create_server(("0.0.0.0", port)):
                pass
            if socket.has_ipv6:
                with socket.create_server(("::", port), family=socket.AF_INET6):
                    pass
        except OSError as exc:
            raise CheckFailed(f"host port {port} unavailable ({exc.strerror})") from None

    if not os.getenv("COMPOSE_FILE") and not any(
        Path(f"{base}.{ext}").is_file()
        for base in ("compose", "docker-compose") for ext in ("yaml", "yml")
    ):
        return "no Compose file yet"

    env = dict(os.environ, COMPOSE_PROJECT_NAME=project,
               FRONTEND_PORT=str(frontend), API_PORT=str(api))
    config = json.loads(command("docker", "compose", "-p", project,
                                "config", "--format", "json", env=env))
    if config.get("name") != project or not config.get("services"):
        raise CheckFailed("invalid rendered Compose project or services")
    published = [
        str(port.get("published", ""))
        for service in config["services"].values() for port in service.get("ports", [])
    ]
    if len(set(published)) != len(published) or set(published) - {str(frontend), str(api)}:
        raise CheckFailed("Compose publishes duplicate or unassigned host ports")
    return "Compose config validated"


def local(args):
    command(sys.executable, "-m", "pip", "check")
    try:
        import chess
        from backend import provider
        from pydantic_ai import Agent
        from pydantic_ai.usage import UsageLimits
    except ImportError as exc:
        raise CheckFailed(f"Python dependency import failed ({exc.name})") from None
    if chess.Board().legal_moves.count() != 20:
        raise CheckFailed("python-chess starting position")
    for tool in ("git", "make", "node", "npm", "docker"):
        command(tool, "--version")
    command("docker", "compose", "version")
    command("docker", "info", "--format", "{{.ServerVersion}}")
    config = check_compose(args.project, args.frontend_port, args.api_port)
    return (f"Python dependencies, Git, Make, Node, npm, Docker daemon and Compose, "
            f"{args.project}, ports {args.frontend_port}/{args.api_port}, {config}")


async def probe(model, args):
    import chess
    from pydantic import BaseModel, ConfigDict
    from pydantic_ai import Agent
    from pydantic_ai.messages import ToolCallPart
    from pydantic_ai.usage import UsageLimits

    class Reply(BaseModel):
        model_config = ConfigDict(extra="forbid", strict=True)
        receipt: str
        move: str

    evidence = None
    agent = Agent(model, output_type=Reply, model_settings={
        "timeout": args.timeout, "max_tokens": args.max_output_tokens, "max_retries": 0,
    })

    @agent.tool_plain
    async def legal_moves() -> dict:
        """Return legal UCI moves from the starting position and a fresh receipt."""
        nonlocal evidence
        evidence = {
            "receipt": secrets.token_hex(16),
            "moves": [move.uci() for move in chess.Board().legal_moves],
        }
        return evidence

    limits = UsageLimits(request_limit=args.max_requests, tool_calls_limit=1,
                         output_tokens_limit=args.max_output_tokens)
    async with asyncio.timeout(args.timeout):
        result = await agent.run(
            "Call legal_moves exactly once. Return its exact receipt and one UCI "
            "move from the returned list in the typed response.",
            usage_limits=limits,
        )
    calls = sum(
        isinstance(part, ToolCallPart) and part.tool_name == "legal_moves"
        for message in result.new_messages() for part in message.parts
    )
    if calls != 1 or evidence is None:
        raise CheckFailed("expected exactly one legal_moves call")
    if result.output.receipt != evidence["receipt"]:
        raise CheckFailed("receipt mismatch")
    if result.output.move not in evidence["moves"]:
        raise CheckFailed("illegal UCI move")
    return "one legal_moves call, verified receipt and legal UCI move"


def live(args):
    from backend.provider import agent_model
    from pydantic_ai.exceptions import ModelHTTPError

    try:
        model = agent_model(args.provider, args.name, args.effort)
        return asyncio.run(probe(model, args))
    except ModelHTTPError as exc:
        raise CheckFailed(f"provider HTTP {exc.status_code}") from None


def positive(value):
    if int(value) < 1:
        raise argparse.ArgumentTypeError("must be positive")
    return int(value)


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--model", required=True, metavar="PROVIDER:MODEL")
    parser.add_argument("--effort")
    modes = parser.add_subparsers(dest="mode", required=True)
    offline = modes.add_parser("local")
    offline.add_argument("--project", required=True)
    offline.add_argument("--frontend-port", required=True, type=positive)
    offline.add_argument("--api-port", required=True, type=positive)
    online = modes.add_parser("live", help="requires authorization, may incur charges")
    online.add_argument("--timeout", type=positive, default=300, help="seconds per turn")
    online.add_argument("--max-requests", type=positive, default=8)
    online.add_argument("--max-output-tokens", type=positive, default=32768)
    args = parser.parse_args()
    args.provider, _, args.name = args.model.partition(":")
    adapters = {"openai": "OpenAIResponsesModel", "anthropic": "AnthropicModel"}
    if args.provider not in adapters or not re.fullmatch(r"[\w.:-]+", args.name):
        parser.error("expected openai:MODEL or anthropic:MODEL")
    if args.effort is not None and not re.fullmatch(r"[\w-]+", args.effort):
        parser.error("invalid effort")

    target = f"Live ({args.model}, {adapters[args.provider]}, effort={args.effort or 'unset'})"
    if args.mode == "local":
        if not re.fullmatch(r"[a-z0-9][a-z0-9_-]*", args.project):
            parser.error("invalid Compose project name")
        if max(args.api_port, args.frontend_port) > 65535:
            parser.error("invalid host port")
        print(f"{target} not run (local only)")
        label, check = "Local", local
    else:
        print("Local not run (live only)")
        key = f"{args.provider.upper()}_API_KEY"
        if not os.getenv(key, "").strip():
            print(f"{target} not run (missing {key})")
            return 2
        label, check = target, live

    try:
        detail = check(args)
    except Exception as exc:
        # Provider SDKs and Compose may include secrets in exception messages.
        reason = str(exc) if isinstance(exc, CheckFailed) else type(exc).__name__
        print(f"{label} failed ({reason})")
        return 1
    print(f"{label} passed ({detail})")
    return 0


if __name__ == "__main__":
    logging.disable(logging.CRITICAL)
    sys.exit(main())
