"""Command-line interface for the Persian TF-IDF search engine.

Commands:
    python cli.py build [--corpus PATH] [--index DIR]
"""

from __future__ import annotations

import argparse
import ctypes
import sys
from pathlib import Path

from engine.indexer import build_index

DEFAULT_CORPUS_PATH = Path("data/HAM2-corpus-all.txt")
DEFAULT_INDEX_DIR = Path("index")


def _configure_stdio() -> None:
    """Ensure UTF-8 output on Windows terminals for Persian text."""
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")


def _get_process_memory_mb() -> tuple[float, float] | None:
    """Return (current_rss_mb, peak_rss_mb) with zero runtime overhead."""
    if sys.platform == "win32":
        from ctypes import wintypes

        class PROCESS_MEMORY_COUNTERS(ctypes.Structure):
            _fields_ = [
                ("cb", wintypes.DWORD),
                ("PageFaultCount", wintypes.DWORD),
                ("PeakWorkingSetSize", ctypes.c_size_t),
                ("WorkingSetSize", ctypes.c_size_t),
                ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
                ("QuotaPagedPoolUsage", ctypes.c_size_t),
                ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
                ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
                ("PagefileUsage", ctypes.c_size_t),
                ("PeakPagefileUsage", ctypes.c_size_t),
            ]

        kernel32 = ctypes.windll.kernel32
        psapi = ctypes.windll.psapi
        kernel32.GetCurrentProcess.restype = wintypes.HANDLE
        psapi.GetProcessMemoryInfo.argtypes = [
            wintypes.HANDLE,
            ctypes.POINTER(PROCESS_MEMORY_COUNTERS),
            wintypes.DWORD,
        ]
        psapi.GetProcessMemoryInfo.restype = wintypes.BOOL

        counters = PROCESS_MEMORY_COUNTERS()
        counters.cb = ctypes.sizeof(counters)
        handle = kernel32.GetCurrentProcess()
        if psapi.GetProcessMemoryInfo(handle, ctypes.byref(counters), counters.cb):
            mb = 1024 * 1024
            return counters.WorkingSetSize / mb, counters.PeakWorkingSetSize / mb
    return None


def _cmd_build(args: argparse.Namespace) -> int:
    corpus_path = Path(args.corpus)
    index_dir = Path(args.index)

    if not corpus_path.is_file():
        print(f"Error: Corpus file not found: {corpus_path}", file=sys.stderr)
        return 1

    index_data = build_index(corpus_path=corpus_path, index_dir=index_dir)
    mem_info = _get_process_memory_mb()

    print("Index built successfully.")
    print(f"  Corpus       : {index_data.corpus_path}")
    print(f"  Index dir    : {index_dir.resolve()}")
    print(f"  Documents (N): {index_data.n_docs:,}")
    print(f"  Vocabulary   : {index_data.vocab_size:,} terms")
    print(f"  Build time   : {index_data.build_time_seconds:.2f} s")
    if mem_info is not None:
        current_mb, peak_mb = mem_info
        print(f"  Memory usage : current={current_mb:.1f} MB, peak={peak_mb:.1f} MB")
    return 0


def build_parser() -> argparse.ArgumentParser:
    """Create the CLI argument parser."""
    parser = argparse.ArgumentParser(
        prog="cli.py",
        description="Persian TF-IDF Search Engine CLI",
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    p_build = subparsers.add_parser("build", help="Build the inverted index from a corpus file.")
    p_build.add_argument(
        "--corpus",
        type=str,
        default=str(DEFAULT_CORPUS_PATH),
        help="Path to the UTF-8 corpus file (default: data/HAM2-corpus-all.txt).",
    )
    p_build.add_argument(
        "--index",
        type=str,
        default=str(DEFAULT_INDEX_DIR),
        help="Output directory for index files (default: index).",
    )

    return parser


def main(argv: list[str] | None = None) -> int:
    _configure_stdio()
    args = build_parser().parse_args(argv)
    match args.command:
        case "build":
            return _cmd_build(args)
        case _:
            return 2


if __name__ == "__main__":
    raise SystemExit(main())