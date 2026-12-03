"""Pack local .env / .env.local files and a placement README into a gitignored zip archive."""

from __future__ import annotations

import argparse
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

REPO_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUT_PATH = REPO_ROOT / "ccs-env-bundle.zip"

STATIC_MAPPINGS: tuple[tuple[str, str], ...] = (
    (".env", "root.env"),
    ("apps/backend/.env", "backend.env"),
    ("apps/portal/.env.local", "portal.env.local"),
    ("apps/admin/.env.local", "admin.env.local"),
)


def collect_env_mappings() -> list[tuple[str, str]]:
    mappings = list(STATIC_MAPPINGS)
    seen = {src for src, _ in mappings}

    for path in sorted(REPO_ROOT.iterdir()):
        name = path.name
        if not path.is_file() or not name.startswith(".env.") or name.endswith(".example") or name in seen:
            continue
        suffix = name.removeprefix(".env.")
        if suffix:
            mappings.append((name, f"root.env.{suffix}"))
            seen.add(name)

    return [(src, arc) for src, arc in mappings if (REPO_ROOT / src).is_file()]


def build_bundle_readme(included: list[tuple[str, str]]) -> str:
    table_rows = "\n".join(f"  - {arc:<20} -> {src}" for src, arc in included)
    ps_cmds = "\n".join(
        f'Copy-Item -Path ".\\{arc}" -Destination ".\\{src.replace("/", "\\")}" -Force'
        for src, arc in included
    )
    bash_cmds = "\n".join(f'cp "./{arc}" "./{src}"' for src, arc in included)

    return f"""Citizen Complaint System — Local Environment Bundle
=====================================================

SECURITY NOTICE:
  This archive contains local credentials and API keys.
  Do NOT commit any unpacked .env / .env.local files or this .zip to Git,
  and do NOT share it in public channels.

1. Where to place and rename each file (from the repo root):
{table_rows}

2. PowerShell commands (run inside the repo root after extracting here):
{ps_cmds}

3. Bash / macOS / Linux commands (run inside the repo root after extracting here):
{bash_cmds}

4. Next steps after placing the files:
  - Start Supabase Local:  bunx supabase start --agent no
  - Run DB migrations:     uv --directory apps/backend run alembic upgrade head
  - Seed demo accounts:    bun run seed -- --profile=demo
  - Start backend API:     uv --directory apps/backend run uvicorn app.main:app --host 127.0.0.1 --port 8000
  - Start frontends:       bun run dev
"""


def main() -> int:
    parser = argparse.ArgumentParser(description="Bundle local .env files into a zip archive.")
    parser.add_argument("--out", default=str(DEFAULT_OUT_PATH), help="Output zip file path")
    args = parser.parse_args()

    included = collect_env_mappings()
    if not included:
        raise SystemExit("No .env or .env.local files found in repository.")

    out_path = Path(args.out)
    if not out_path.is_absolute():
        out_path = REPO_ROOT / out_path

    with ZipFile(out_path, "w", compression=ZIP_DEFLATED) as zf:
        for src_rel, arc_name in included:
            zf.write(REPO_ROOT / src_rel, arcname=arc_name)
        zf.writestr("README.txt", build_bundle_readme(included))

    print(f"Created {out_path} ({out_path.stat().st_size} bytes) with {len(included)} env file(s) + README.txt:")
    for src_rel, arc_name in included:
        print(f"  - {arc_name} <- {src_rel}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

