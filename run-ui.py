#!/usr/bin/env python3
"""Start all shopping-cart-ui micro-frontends and shell-app in one terminal.

Usage:
    python3 run-ui.py            # build remotes + shell, then start all 4 apps
    python3 run-ui.py --no-build # skip build and start immediately
"""

from __future__ import annotations

import argparse
import os
import shutil
import signal
import socket
import subprocess
import sys
import threading
import time
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent

SERVICES = [
    ("catalog", 5171, ["pnpm", "preview:catalog"]),
    ("cart", 5172, ["pnpm", "preview:cart"]),
    ("orders", 5173, ["pnpm", "preview:orders"]),
    ("shell", 5170, ["pnpm", "dev:shell"]),
]

COLORS = {
    "catalog": "\033[38;5;173m",
    "cart": "\033[38;5;137m",
    "orders": "\033[38;5;65m",
    "shell": "\033[38;5;238m",
    "reset": "\033[0m",
}


def is_port_open(port: int, host: str = "127.0.0.1") -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(0.3)
        return sock.connect_ex((host, port)) == 0


def wait_for_port(port: int, timeout: float = 20.0) -> bool:
    deadline = time.time() + timeout
    while time.time() < deadline:
        if is_port_open(port):
            return True
        time.sleep(0.25)
    return False


def stream_output(name: str, pipe) -> None:
    color = COLORS.get(name, "")
    reset = COLORS["reset"]
    prefix = f"{color}[{name:<7}]{reset}"
    try:
        for line in iter(pipe.readline, ""):
            if line:
                print(f"{prefix} {line.rstrip()}", flush=True)
    finally:
        pipe.close()


def terminate_all(procs: list[tuple[str, subprocess.Popen[str]]]) -> None:
    if not procs:
        return
    print("\nStopping all UI servers...", flush=True)
    for _, proc in procs:
        if proc.poll() is None:
            try:
                os.killpg(os.getpgid(proc.pid), signal.SIGTERM)
            except ProcessLookupError:
                pass

    deadline = time.time() + 5.0
    for _, proc in procs:
        remaining = max(0.1, deadline - time.time())
        try:
            proc.wait(timeout=remaining)
        except subprocess.TimeoutExpired:
            try:
                os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
            except ProcessLookupError:
                pass
    print("All UI servers stopped.", flush=True)


def main() -> int:
    parser = argparse.ArgumentParser(description="Run shopping-cart-ui micro-frontends.")
    parser.add_argument(
        "--no-build",
        action="store_true",
        help="Skip pnpm build:all before starting servers.",
    )
    args = parser.parse_args()

    if shutil.which("pnpm") is None:
        print("Error: pnpm is not installed or not on PATH.", file=sys.stderr)
        return 1

    busy = [(name, port) for name, port, _ in SERVICES if is_port_open(port)]
    if busy:
        ports_str = ", ".join(f"{name}:{port}" for name, port in busy)
        print(
            f"Warning: ports already in use ({ports_str}). Stop existing processes first or press Ctrl+C.",
            file=sys.stderr,
        )

    if not args.no_build:
        print("Building remotes and shell (pnpm build:all)...", flush=True)
        result = subprocess.run(["pnpm", "build:all"], cwd=ROOT_DIR)
        if result.returncode != 0:
            print("Build failed. Fix errors above and retry.", file=sys.stderr)
            return result.returncode

    procs: list[tuple[str, subprocess.Popen[str]]] = []
    threads: list[threading.Thread] = []
    stop_event = threading.Event()

    def handle_signal(_signum, _frame) -> None:
        stop_event.set()

    signal.signal(signal.SIGINT, handle_signal)
    signal.signal(signal.SIGTERM, handle_signal)

    try:
        for name, port, cmd in SERVICES:
            if stop_event.is_set():
                break
            print(f"Starting {name} on http://localhost:{port} ...", flush=True)
            proc = subprocess.Popen(
                cmd,
                cwd=ROOT_DIR,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                bufsize=1,
                preexec_fn=os.setsid,
            )
            procs.append((name, proc))

            t = threading.Thread(target=stream_output, args=(name, proc.stdout), daemon=True)
            t.start()
            threads.append(t)

            if name != "shell":
                if not wait_for_port(port, timeout=20.0):
                    print(f"Warning: {name} did not open port {port} in time.", file=sys.stderr)
            else:
                wait_for_port(port, timeout=20.0)

        print("\n=== Shopping Cart UI is running ===", flush=True)
        print("  Main App (shell):   http://localhost:5170", flush=True)
        print("  Catalog remote:     http://localhost:5171", flush=True)
        print("  Cart remote:        http://localhost:5172", flush=True)
        print("  Orders remote:      http://localhost:5173", flush=True)
        print("Press Ctrl+C to stop all servers.\n", flush=True)

        while not stop_event.is_set():
            for name, proc in procs:
                code = proc.poll()
                if code is not None:
                    print(f"{name} exited unexpectedly with code {code}.", file=sys.stderr)
                    stop_event.set()
                    break
            time.sleep(0.4)
    finally:
        terminate_all(procs)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
