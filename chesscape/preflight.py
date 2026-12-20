"""Run local prerequisites or an explicitly requested, billable Agent play turn."""

import argparse
import json
import logging
import os
from pathlib import Path
import re
import socket
import subprocess
import sys

ADAPTERS = {"openai": "OpenAIResponsesModel", "anthropic": "AnthropicModel"}


class CheckFailed(Exception):
    """A diagnostic safe to print without disclosing command or provider output."""


def command(*args: str) -> str:
    try:
        return subprocess.run(
            args, check=True, capture_output=True, text=True, timeout=30
        ).stdout
    except (OSError, subprocess.SubprocessError) as exc:
        raise CheckFailed(f"{' '.join(args)} failed ({type(exc).__name__})") from None


def check_ports(ports: tuple[int, int]) -> None:
    if ports[0] == ports[1]:
        raise CheckFailed(f"API and frontend both use host port {ports[0]}")
    # Docker can publish a port through NAT without a listening host socket.
    published = command("docker", "ps", "--format", "{{.Ports}}")
    ranges = re.findall(r":(\d+)(?:-(\d+))?->", published)
    for port in ports:
        if any(int(first) <= port <= int(last or first) for first, last in ranges):
            raise CheckFailed(f"host port {port} is published by Docker")
        try:
            dual = socket.has_dualstack_ipv6()
            with socket.socket(socket.AF_INET6 if dual else socket.AF_INET) as probe:
                if dual:
                    probe.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0)
                probe.bind(("", port))
        except OSError as exc:
            raise CheckFailed(f"host port {port} unavailable ({exc.strerror})") from None


def check_compose(project: str, ports: tuple[int, int]) -> None:
    files = ("compose.yaml", "compose.yml", "docker-compose.yaml", "docker-compose.yml")
    if not os.getenv("COMPOSE_FILE") and not any(Path(name).exists() for name in files):
        print("Rendered Compose configuration not run (no Compose file yet)")
        return
    rendered = command("docker", "compose", "-p", project, "config", "--format", "json")
    allowed = {str(port) for port in ports}
    seen = set()
    services = json.loads(rendered)["services"]
    for service in services.values():
        for mapping in service.get("ports", []):
            port = str(mapping.get("published"))
            if port not in allowed:
                raise CheckFailed("rendered Compose host port missing or outside run ports")
            if port in seen:
                raise CheckFailed(f"rendered Compose repeats host port {port}")
            seen.add(port)
    prototype = Path(__file__).resolve().parents[1] / "prototypes/agent-play/compose.yaml"
    if Path(os.getenv("COMPOSE_FILE", "")).resolve() == prototype:
        if set(services) != {"api", "smoke"} or seen:
            raise CheckFailed("expected isolated prototype api and smoke services without published ports")
    else:
        for name, target, published in (("api", 8000, ports[0]), ("frontend", 80, ports[1])):
            mappings = services.get(name, {}).get("ports", [])
            if len(mappings) != 1 or (mappings[0].get("host_ip"), mappings[0].get("target"),
                                      str(mappings[0].get("published"))) != ("127.0.0.1", target, str(published)):
                raise CheckFailed(f"expected a loopback-only {name} mapping")
    credential_names = {"OPENAI_API_KEY", "ANTHROPIC_API_KEY"}
    for name, service in services.items():
        if name != "api" and credential_names.intersection(service.get("environment", {})):
            raise CheckFailed("provider credentials outside API service")
        if credential_names.intersection(service.get("build", {}).get("args", {})):
            raise CheckFailed("provider credentials in build arguments")
    print("Rendered Compose configuration passed")


def check_local(project: str, ports: tuple[int, int]) -> None:
    if not re.fullmatch(r"[a-z0-9][a-z0-9_-]*", project):
        raise CheckFailed("invalid Compose project name")
    for tool in ("git", "make", "node", "npm", "docker"):
        command(tool, "--version")
    command(sys.executable, "-m", "pip", "check")
    command(
        sys.executable, "-c",
        "import venv, chess, chesscape.providers; chess.Board().legal_moves.count()",
    )
    command("docker", "info")
    command("docker", "compose", "version")
    projects = json.loads(command("docker", "compose", "ls", "--all", "--format", "json"))
    if any(row["Name"] == project for row in projects):
        raise CheckFailed(f"Compose project {project} is already in use")
    check_ports(ports)
    check_compose(project, ports)


def check_turn(model, timeout: int, max_requests: int, max_output_tokens: int) -> None:
    import secrets

    import chess
    from pydantic import BaseModel
    from pydantic_ai import Agent
    from pydantic_ai.usage import UsageLimits

    class Reply(BaseModel, extra="forbid"):
        receipt: str
        move: str

    # Detect a second tool call even when it accompanies a valid final result.
    agent = Agent(model, output_type=Reply, retries=0, end_strategy="exhaustive")
    moves = [move.uci() for move in chess.Board().legal_moves]
    receipt = None

    @agent.tool_plain
    async def legal_moves() -> dict[str, str | list[str]]:
        """Return legal UCI moves for the starting position and a one-use receipt."""
        nonlocal receipt
        if receipt is not None:
            raise CheckFailed("legal_moves called more than once")
        receipt = secrets.token_hex(16)
        return {"receipt": receipt, "moves": moves}

    result = agent.run_sync(
        "Call legal_moves exactly once. Return its receipt unchanged and one listed "
        "UCI move in the typed response.",
        timeout=timeout,
        model_settings={"timeout": timeout, "max_tokens": max_output_tokens, "max_retries": 0},
        usage_limits=UsageLimits(request_limit=max_requests, output_tokens_limit=max_output_tokens),
    )
    if receipt is None:
        raise CheckFailed("legal_moves was never called")
    if result.output.receipt != receipt:
        raise CheckFailed("receipt does not match legal_moves")
    if result.output.move not in moves:
        raise CheckFailed("move is not a legal UCI move from legal_moves")


def check_live(args: argparse.Namespace) -> None:
    from pydantic_ai.exceptions import ModelHTTPError
    from .providers import agent_model

    try:
        model = agent_model(args.provider, args.model, args.effort)
        check_turn(model, args.timeout, args.max_requests, args.max_output_tokens)
    except ModelHTTPError as exc:
        # Never propagate response bodies, headers, or arbitrary provider error codes.
        reason = exc.provider_error_code
        if reason not in (
            "model_not_found", "invalid_api_key", "rate_limit_exceeded",
            "insufficient_quota", "unsupported_parameter", "unsupported_value",
        ):
            reason = "provider request failed"
        raise CheckFailed(f"HTTP {exc.status_code:d}, {reason}") from None


def positive(value: str) -> int:
    if int(value) < 1:
        raise argparse.ArgumentTypeError("must be positive")
    return int(value)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("local", "live"))
    parser.add_argument("--provider", required=True, choices=ADAPTERS)
    parser.add_argument("--model", required=True)
    parser.add_argument("--effort")
    parser.add_argument("--project")
    parser.add_argument("--api-port", type=positive)
    parser.add_argument("--frontend-port", type=positive)
    parser.add_argument("--timeout", type=positive, default=300, help="whole turn in seconds")
    parser.add_argument("--max-requests", type=positive, default=8)
    parser.add_argument("--max-output-tokens", type=positive, default=16384)
    args = parser.parse_args(argv)
    local = args.mode == "local"
    live = (f"Live ({args.provider}, {args.model}, {ADAPTERS[args.provider]}, "
            f"effort={args.effort or 'unset'})")
    if local:
        ports = args.api_port, args.frontend_port
        if not args.project or not all(ports) or max(ports) > 65535:
            parser.error("local requires --project, --api-port and --frontend-port in 1..65535")
        print(f"{live} not run (local check only)")
        label = f"Local ({args.project}, API {ports[0]}, frontend {ports[1]})"
    else:
        print("Local not run (separate check)")
        label = live
        key = f"{args.provider.upper()}_API_KEY"
        if not os.getenv(key, "").strip():
            print(f"{live} not run ({key} is missing)")
            return 2

    try:
        if local:
            check_local(args.project, ports)
        else:
            check_live(args)
    except CheckFailed as exc:
        print(f"{label} failed ({exc})")
        return 1
    except Exception as exc:
        # A provider exception may contain request headers or a partial key.
        print(f"{label} failed ({type(exc).__name__})")
        return 1
    print(f"{label} passed")
    return 0


if __name__ == "__main__":
    os.environ["PYDANTIC_AI_NO_BANNER"] = "1"
    logging.disable(logging.CRITICAL)
    raise SystemExit(main())
