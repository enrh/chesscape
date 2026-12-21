"""Run from the repository root with .venv/bin/python preflight.py --help."""

import argparse
from contextlib import redirect_stderr, redirect_stdout
import errno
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
    """Only include diagnostics safe for the run log."""


def command(*args, env=None):
    try:
        return subprocess.run(
            args, env=env, check=True, capture_output=True, text=True, timeout=30
        ).stdout
    except (OSError, subprocess.SubprocessError) as exc:
        # Rendered Compose output and diagnostics can contain environment values.
        raise CheckFailed(f"{' '.join(args)} failed ({type(exc).__name__})") from None


def check_port(role, port, published):
    if not 1 <= port <= 65535:
        raise CheckFailed(f"invalid {role} port {port}")
    for start, end in re.findall(r":(\d+)(?:-(\d+))?->", published):
        if int(start) <= port <= int(end or start):
            raise CheckFailed(f"{role} port {port} already published by Docker")
    for family, host in [(socket.AF_INET, "0.0.0.0"), (socket.AF_INET6, "::")]:
        try:
            with socket.socket(family) as sock:
                sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
                sock.bind((host, port))
                sock.listen(1)
        except OSError as exc:
            if family == socket.AF_INET6 and exc.errno in (errno.EAFNOSUPPORT, errno.EADDRNOTAVAIL):
                continue
            raise CheckFailed(f"{role} port {port} unavailable on {host} ({exc.strerror})") from None


def check_compose(args):
    project = args.project
    if not re.fullmatch("[a-z0-9][a-z0-9_-]*", project):
        raise CheckFailed("invalid Compose project name")
    projects = json.loads(command("docker", "compose", "ls", "--all", "--format", "json"))
    if any(item["Name"] == project for item in projects):
        raise CheckFailed(f"Compose project {project} already exists")
    for resource in ("network", "volume"):
        label = f"label=com.docker.compose.project={project}"
        if command("docker", resource, "ls", "-q", "--filter", label).strip():
            raise CheckFailed(f"Compose project {project} already owns a {resource}")

    frontend, api = args.frontend_port, args.api_port
    env = dict(os.environ, COMPOSE_PROJECT_NAME=project)
    if args.internal_only:
        if not project.startswith("chesscape-agent-play-") or frontend is not None or api is not None:
            raise CheckFailed("--internal-only requires a portless chesscape-agent-play-<run-id> project")
        base = Path("prototypes/agent-play/compose.yaml").resolve()
        override = base.with_name("compose.override.yaml")
        files = [base, override] if override.is_file() else [base]
        env["COMPOSE_FILE"] = os.pathsep.join(map(str, files))
        print(f"Available project {project}, internal bridge only")
    else:
        if frontend is None or api is None:
            raise CheckFailed("both --frontend-port and --api-port are required")
        if frontend == api:
            raise CheckFailed(f"frontend and API both use port {api}")
        published = command("docker", "ps", "--format", "{{.Ports}}")
        check_port("frontend", frontend, published)
        check_port("API", api, published)
        env.update(FRONTEND_PORT=str(frontend), API_PORT=str(api))
        print(f"Available project {project}, frontend {frontend}, API {api}")

    if not env.get("COMPOSE_FILE") and not any(
        Path(name + suffix).is_file()
        for name in ("compose", "docker-compose") for suffix in (".yaml", ".yml")
    ):
        print("Compose rendering not run (no Compose file yet)")
        return
    config = json.loads(command("docker", "compose", "config", "--format", "json", env=env))
    if config["name"] != project:
        raise CheckFailed("rendered Compose project differs from the requested project")
    if args.internal_only:
        services = config["services"]
        if set(services) != {"api", "smoke"}:
            raise CheckFailed("expected only the prototype API and smoke services")
        if any(s.get("ports") or set(s.get("networks", {})) != {"default"} for s in services.values()):
            raise CheckFailed("prototype requires the default bridge without published ports")
        if services["smoke"].get("environment"):
            raise CheckFailed("smoke must not receive provider settings")
        settings = services["api"].get("environment", {})
        if (settings.get("CHESSCAPE_MODEL"), settings.get("CHESSCAPE_EFFORT") or None) != (args.model, args.effort):
            raise CheckFailed("rendered API model or effort differs from preflight")
        print("Rendered prototype Compose configuration passed")
        return
    seen = set()
    for service in config["services"].values():
        for binding in service.get("ports", []):
            port = str(binding.get("published", ""))
            if port not in (str(frontend), str(api)) or port in seen:
                raise CheckFailed("unassigned or duplicate published port in Compose configuration")
            seen.add(port)
    if str(api) not in seen:
        raise CheckFailed(f"Compose configuration does not publish API port {api}")
    print("Rendered Compose configuration passed")


def check_local(args):
    import chess
    from backend import agent_model
    from pydantic_ai import Agent, UsageLimits

    if chess.Board().legal_moves.count() != 20:
        raise CheckFailed("python-chess starting position failed")
    print(f"Python {sys.version.split()[0]}, python-chess and PydanticAI adapters loaded")
    for tool in ("git", "make", "node", "npm"):
        print(tool, command(tool, "--version").splitlines()[0])
    command(sys.executable, "-m", "pip", "check")
    print("Docker daemon", command("docker", "version", "--format", "{{.Server.Version}}").strip())
    print(command("docker", "compose", "version").strip())
    check_compose(args)


def check_turn(model, args):
    import chess
    from pydantic import BaseModel, ConfigDict
    from pydantic_ai import Agent, UsageLimits

    class Reply(BaseModel):
        model_config = ConfigDict(extra="forbid")
        receipt: str
        move: str

    agent = Agent(model, output_type=Reply)
    receipt = None
    moves = [move.uci() for move in chess.Board().legal_moves]

    @agent.tool_plain
    async def legal_moves() -> dict:
        """Get legal UCI moves and a single-use receipt for the starting position."""
        nonlocal receipt
        # Keep check and assignment on the event loop without yielding to a second call.
        if receipt is not None:
            raise CheckFailed("legal_moves called more than once")
        receipt = secrets.token_hex(16)
        return {"receipt": receipt, "moves": moves}

    result = agent.run_sync(
        "Call legal_moves exactly once. Then copy its receipt and choose one UCI "
        "move from its list. Return both in the typed final response.",
        timeout=args.timeout,
        model_settings={
            "timeout": args.timeout,
            "max_tokens": args.max_output_tokens,
            "max_retries": 0,
        },
        usage_limits=UsageLimits(
            request_limit=args.max_requests, output_tokens_limit=args.max_output_tokens
        ),
    )
    if receipt is None or result.output.receipt != receipt:
        raise CheckFailed("missing legal_moves call or incorrect receipt")
    if result.output.move not in moves:
        raise CheckFailed("move absent from legal_moves result")


def diagnostic(exc):
    if isinstance(exc, CheckFailed):
        return str(exc)
    if isinstance(exc, ImportError):
        return f"cannot import dependency {exc.name}"
    status = getattr(exc, "status_code", None)
    return type(exc).__name__ + (f" (HTTP {status})" if isinstance(status, int) else "")


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--project", required=True)
    parser.add_argument("--frontend-port", type=int)
    parser.add_argument("--api-port", type=int)
    parser.add_argument("--internal-only", action="store_true", help="check the portless Agent play prototype")
    parser.add_argument("--model", required=True, metavar="PROVIDER:MODEL")
    parser.add_argument("--effort", help="provider reasoning effort, omitted by default")
    parser.add_argument("--live", action="store_true", help="authorize a billable provider turn")
    parser.add_argument("--timeout", type=int, default=300, help="turn timeout in seconds (300)")
    parser.add_argument("--max-requests", type=int, default=6, help="model requests (6)")
    parser.add_argument("--max-output-tokens", type=int, default=16384, help="output budget (16384)")
    args = parser.parse_args()
    provider, _, model = args.model.partition(":")
    adapters = {"openai": "OpenAIResponsesModel", "anthropic": "AnthropicModel"}
    if provider not in adapters or not model:
        parser.error("specify openai:MODEL or anthropic:MODEL")
    if min(args.timeout, args.max_requests, args.max_output_tokens) < 1:
        parser.error("limits must be positive")
    live = f"Live ({provider}, {model}, {adapters[provider]}, effort {args.effort or 'unset'})"
    try:
        check_local(args)
    except Exception as exc:
        print("Local failed -", diagnostic(exc))
        print(live, "not run - local prerequisites failed")
        return 1
    print("Local passed", flush=True)
    if not args.live:
        print(live, "not run - --live omitted")
        return 0
    variable = provider.upper() + "_API_KEY"
    if not os.getenv(variable, "").strip():
        print(live, f"not run - export {variable}")
        return 1
    logging.disable(logging.CRITICAL)
    try:
        from backend.agent_model import agent_model
        # Never relay provider diagnostics, including SDK warnings about requests.
        with open(os.devnull, "w") as sink, redirect_stdout(sink), redirect_stderr(sink):
            check_turn(agent_model(provider, model, args.effort), args)
    except Exception as exc:
        print(live, "failed -", diagnostic(exc))
        return 1
    print(live, "passed - one legal_moves call, matching receipt and legal UCI move")
    return 0


if __name__ == "__main__":
    sys.exit(main())
