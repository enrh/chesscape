"""Run from the repository root. Only --live authorizes the billable probe."""

import argparse
import asyncio
import contextlib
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


class Failure(Exception):
    """Only safe, locally authored messages may be displayed."""


def command(*args, env=None):
    try:
        return subprocess.run(
            args, env=env, capture_output=True, text=True, check=True, timeout=30
        ).stdout
    except (OSError, subprocess.SubprocessError) as exc:
        raise Failure(f"{' '.join(args)} failed ({type(exc).__name__})") from None


def check_ports(ports):
    if len(set(ports)) != len(ports) or any(not 1 <= p <= 65535 for p in ports):
        raise Failure("web and API require distinct ports in 1–65535")
    for port in ports:
        for family, address in ((socket.AF_INET, "0.0.0.0"), (socket.AF_INET6, "::")):
            try:
                with socket.socket(family) as sock:
                    sock.bind((address, port))
            except OSError as exc:
                if family == socket.AF_INET6 and exc.errno == errno.EAFNOSUPPORT:
                    continue
                raise Failure(f"host port {port} unavailable ({exc.strerror})") from None


def check_docker(project, ports):
    command("docker", "info", "--format", "{{.ServerVersion}}")
    command("docker", "compose", "version")
    label = f"label=com.docker.compose.project={project}"
    # Also catch stopped containers and orphaned networks or volumes.
    for resource, flags in (("container", "-aq"), ("network", "-q"), ("volume", "-q")):
        if command("docker", resource, "ls", flags, "--filter", label).strip():
            raise Failure(f"Compose project {project} already owns a Docker {resource}")
    if not ports:
        return
    # Published ports can bypass bind checks when Docker uses NAT.
    for line in command("docker", "ps", "--format", "{{.Ports}}").splitlines():
        for start, end in re.findall(r":(\d+)(?:-(\d+))?->[\d-]+/tcp", line):
            for port in ports:
                if int(start) <= port <= int(end or start):
                    raise Failure(f"host port {port} already published by Docker")


def check_compose(project, ports, model=None, effort=None):
    if not os.getenv("COMPOSE_FILE") and not any(
        Path(f"{stem}.{ext}").is_file()
        for stem in ("compose", "docker-compose") for ext in ("yaml", "yml")
    ):
        return "no Compose file yet"
    web, api = ports
    env = dict(os.environ, COMPOSE_PROJECT_NAME=project, WEB_PORT=str(web), API_PORT=str(api))
    config = json.loads(command("docker", "compose", "-p", project, "config", "--format", "json", env=env))
    if config.get("name") != project:
        raise Failure(f"rendered Compose config must use project {project}")
    services = config["services"]
    api_env = services.get("api", {}).get("environment", {})
    configured_model = api_env.get("CHESSCAPE_MODEL") or ""
    if model and configured_model != model:
        raise Failure("rendered API model does not match the preflight model")
    if (api_env.get("CHESSCAPE_EFFORT") or None) != effort:
        raise Failure("rendered API effort does not match the preflight effort")
    selected = configured_model.partition(":")[0]
    for provider in ("openai", "anthropic"):
        key = f"{provider.upper()}_API_KEY"
        if key in services.get("web", {}).get("environment", {}):
            raise Failure("provider credentials must be confined to the API")
        if provider != selected and api_env.get(key):
            raise Failure("unset the unselected provider credential before startup")
    expected = {"api": api}
    if "web" in services:
        expected["web"] = web
    for name, host in expected.items():
        bindings = services.get(name, {}).get("ports", [])
        published = [(str(p.get("published")), p.get("protocol", "tcp")) for p in bindings]
        if published != [(str(host), "tcp")]:
            raise Failure(f"Compose service {name} must publish only TCP host port {host}")
        target = 8000 if name == "api" else 80
        if bindings[0].get("host_ip") != "127.0.0.1" or str(bindings[0].get("target")) != str(target):
            raise Failure(f"Compose service {name} must bind loopback to container port {target}")
    for name, service in services.items():
        if name not in expected and service.get("ports"):
            raise Failure("unexpected published ports outside Compose services api and web")
    return "Compose config validated"


def check_prototype(args):
    model = f"{args.provider}:{args.model}"
    env = dict(os.environ, COMPOSE_PROJECT_NAME=args.project, CHESSCAPE_MODEL=model)
    if args.effort:
        env["CHESSCAPE_EFFORT"] = args.effort
    files = () if env.get("COMPOSE_FILE") else ("-f", "prototypes/agent-play/compose.yaml")
    config = json.loads(command(
        "docker", "compose", *files,
        "-p", args.project, "--profile", "live", "config", "--format", "json", env=env,
    ))
    services = config["services"]
    if config.get("name") != args.project or set(services) != {"api", "smoke"}:
        raise Failure("prototype must use the specified project with only api and smoke")
    network = config.get("networks", {}).get("default", {})
    if (network.get("name") != f"{args.project}_default" or network.get("external")
            or network.get("internal") or network.get("driver", "bridge") != "bridge"):
        raise Failure("prototype requires the project default bridge with outbound access")
    for service in services.values():
        if service.get("ports") or service.get("network_mode") or set(service.get("networks", {})) != {"default"}:
            raise Failure("prototype services must use only the default network without published ports")

    api = services["api"].get("environment", {})
    if api.get("CHESSCAPE_MODEL") != model or (args.effort and api.get("CHESSCAPE_EFFORT") != args.effort):
        raise Failure("prototype API model or effort mismatch")
    key = f"{args.provider.upper()}_API_KEY"
    if not (api.get(key) or "").strip():
        raise Failure(f"prototype API missing {key}")
    smoke = services["smoke"]
    keys = ("OPENAI_API_KEY", "ANTHROPIC_API_KEY")
    if (smoke.get("secrets") or set(keys).intersection(smoke.get("environment", {}))
            or any(api.get(k) and json.dumps(api[k]) in json.dumps(smoke) for k in keys)):
        raise Failure("provider credentials must be confined to the prototype API")
    return "prototype Compose config validated"


def local(args):
    try:
        import chess
        from chesscape.provider import ADAPTERS
    except ImportError as exc:
        raise Failure(f"could not import {exc.name}") from None

    if args.provider not in ADAPTERS or chess.Board().legal_moves.count() != 20:
        raise Failure("provider adapter or python-chess unavailable")
    for tool in ("git", "make", "node", "npm"):
        command(tool, "--version")
    command(sys.executable, "-m", "pip", "check")
    if args.prototype:
        check_docker(args.project, ())
        return check_prototype(args)
    ports = (args.web_port, args.api_port)
    check_ports(ports)
    check_docker(args.project, ports)
    return check_compose(args.project, ports, f"{args.provider}:{args.model}", args.effort)


async def probe(model, args):
    import chess
    from pydantic import BaseModel, ConfigDict
    from pydantic_ai import Agent, RunContext
    from pydantic_ai.messages import ToolCallPart
    from pydantic_ai.usage import UsageLimits

    class Reply(BaseModel):
        model_config = ConfigDict(extra="forbid", strict=True)
        receipt: str
        move: str

    receipt = None
    moves = [move.uci() for move in chess.Board().legal_moves]

    async def legal_moves() -> dict:
        """Return legal UCI moves and a receipt required in the final answer."""
        nonlocal receipt
        if receipt is not None:
            raise Failure("repeated legal_moves call")
        receipt = secrets.token_hex(16)
        return {"moves": moves, "receipt": receipt}

    def budget(ctx: RunContext):
        remaining = args.output_tokens - ctx.usage.output_tokens
        if remaining <= 0:
            raise Failure("output token budget exhausted")
        return {"max_tokens": remaining}

    agent = Agent(model, tools=[legal_moves], output_type=Reply, model_settings=budget)
    result = await agent.run(
        "Call legal_moves exactly once. Then return its exact receipt and one UCI move from its list.",
        usage_limits=UsageLimits(request_limit=args.requests, output_tokens_limit=args.output_tokens),
    )
    calls = sum(
        isinstance(part, ToolCallPart) and part.tool_name == "legal_moves"
        for message in result.new_messages() for part in message.parts
    )
    if calls != 1 or receipt is None:
        raise Failure("expected exactly one legal_moves call")
    if result.output.receipt != receipt:
        raise Failure("tool receipt mismatch")
    if result.output.move not in moves:
        raise Failure("illegal UCI move")
    return result.usage


async def live(args):
    from chesscape.provider import play_model

    async with play_model(args.provider, args.model, args.effort) as model:
        return await probe(model, args)


def positive(value):
    number = int(value)
    if number < 1:
        raise argparse.ArgumentTypeError("must be positive")
    return number


def parse(argv):
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--project", required=True)
    parser.add_argument("--web-port", type=positive)
    parser.add_argument("--api-port", type=positive)
    parser.add_argument("--model", required=True, metavar="PROVIDER:MODEL")
    parser.add_argument("--effort", choices=("none", "minimal", "low", "medium", "high", "xhigh", "max"))
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--live", action="store_true", help="authorize one billable provider turn")
    mode.add_argument("--prototype", action="store_true", help="validate the portless Agent play prototype locally")
    parser.add_argument("--timeout", type=positive, default=180, help="seconds per turn")
    parser.add_argument("--requests", type=positive, default=6, help="maximum model requests")
    parser.add_argument("--output-tokens", type=positive, default=16384, help="maximum per turn")
    args = parser.parse_args(argv)
    if not re.fullmatch(r"[a-z0-9][a-z0-9_-]*", args.project):
        parser.error("invalid Compose project name")
    if args.prototype:
        if not re.fullmatch(r"chesscape-agent-play-.+", args.project):
            parser.error("prototype project must be chesscape-agent-play- followed by a run ID")
        if args.web_port or args.api_port:
            parser.error("--prototype does not accept host ports")
    elif not (args.web_port and args.api_port):
        parser.error("--web-port and --api-port are required outside --prototype")
    if not re.fullmatch(r"(openai|anthropic):[\w.:-]+", args.model):
        parser.error("expected openai:MODEL or anthropic:MODEL")
    args.provider, args.model = args.model.split(":", 1)
    return args


def main(argv=None):
    args = parse(argv)
    adapter = "OpenAIResponsesModel" if args.provider == "openai" else "AnthropicModel"
    label = f"live ({args.provider}:{args.model}, {adapter}, effort={args.effort or 'unset'})"
    try:
        details = local(args)
    except Exception as exc:
        reason = str(exc) if isinstance(exc, Failure) else type(exc).__name__
        print(f"local failed — {reason}")
        print(f"{label} not run — local prerequisites failed")
        return 1
    ports = "" if args.prototype else f"web {args.web_port}, API {args.api_port}, "
    print(f"local passed — {args.project}, {ports}{details}", flush=True)
    if not args.live:
        print(f"{label} not run — --live was not requested")
        return 0
    key = f"{args.provider.upper()}_API_KEY"
    if not os.getenv(key, "").strip():
        print(f"{label} not run — missing {key}")
        return 1
    # SDK diagnostics and exception bodies can contain credentials.
    previous = logging.root.manager.disable
    try:
        logging.disable(logging.CRITICAL)
        with open(os.devnull, "w") as sink, contextlib.redirect_stdout(sink), contextlib.redirect_stderr(sink):
            usage = asyncio.run(asyncio.wait_for(live(args), timeout=args.timeout))
    except Exception as exc:
        reason = str(exc) if isinstance(exc, Failure) else type(exc).__name__
        print(f"{label} failed — {reason}")
        return 1
    finally:
        logging.disable(previous)
    print(f"{label} passed — {usage.requests} requests, {usage.output_tokens} output tokens")
    return 0


if __name__ == "__main__":
    sys.exit(main())
