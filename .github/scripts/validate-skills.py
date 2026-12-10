#!/usr/bin/env python3
"""Validate skill frontmatter and plugin manifest versions.

Repository-internal CI check (not part of the distributable scripts/ folder).

Checks:
  1. Every skills/*/SKILL.md starts with a YAML frontmatter block that parses
     as a mapping with string fields `name`, `description` and `version`.
  2. `name` matches the skill's directory name.
  3. `version` is MAJOR.MINOR.PATCH.
  4. Each plugin manifest carries a MAJOR.MINOR.PATCH version, identical in .claude-plugin/plugin.json,
     .claude-plugin/marketplace.json and .codex-plugin/plugin.json.

Requires PyYAML (pip install pyyaml). Exits 1 on any failure.
"""

import json
import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
SEMVER = re.compile(r"^\d+\.\d+\.\d+$")
REQUIRED = ("name", "description", "version")

errors: list[str] = []


def error(path: Path, msg: str) -> None:
    rel = path.relative_to(ROOT)
    errors.append(f"{rel}: {msg}")
    # GitHub Actions annotation
    print(f"::error file={rel}::{msg}")


def check_skill(skill_md: Path) -> None:
    text = skill_md.read_text(encoding="utf-8")
    lines = text.splitlines()
    if not lines or lines[0].strip() != "---":
        error(skill_md, "file must start with a '---' frontmatter delimiter")
        return
    try:
        end = next(i for i, line in enumerate(lines[1:], 1) if line.strip() == "---")
    except StopIteration:
        error(skill_md, "frontmatter has no closing '---' delimiter")
        return

    try:
        data = yaml.safe_load("\n".join(lines[1:end]))
    except yaml.YAMLError as exc:
        error(skill_md, f"frontmatter is not valid YAML: {' '.join(str(exc).split())}")
        return
    if not isinstance(data, dict):
        error(skill_md, "frontmatter must be a YAML mapping")
        return

    for key in REQUIRED:
        value = data.get(key)
        if not isinstance(value, str) or not value.strip():
            error(skill_md, f"frontmatter field '{key}' is missing or not a non-empty string")

    name = data.get("name")
    if isinstance(name, str) and name != skill_md.parent.name:
        error(skill_md, f"name '{name}' does not match directory '{skill_md.parent.name}'")

    version = data.get("version")
    if isinstance(version, str) and not SEMVER.match(version):
        error(skill_md, f"version '{version}' is not MAJOR.MINOR.PATCH")


def load_json(path: Path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        error(path, f"cannot read JSON: {exc}")
        return None


def check_manifest_versions() -> None:
    versions: dict[Path, object] = {}

    for rel in (".claude-plugin/plugin.json", ".codex-plugin/plugin.json"):
        path = ROOT / rel
        data = load_json(path)
        if data is not None:
            versions[path] = data.get("version")

    market = ROOT / ".claude-plugin/marketplace.json"
    data = load_json(market)
    if data is not None:
        entries = [p for p in data.get("plugins", []) if p.get("name") == "arc42-toolkit"]
        if not entries:
            error(market, "no 'arc42-toolkit' entry in plugins[]")
        else:
            versions[market] = entries[0].get("version")

    for path, version in list(versions.items()):
        if not isinstance(version, str) or not SEMVER.match(version):
            error(path, f"plugin version {version!r} is missing or not MAJOR.MINOR.PATCH")
            del versions[path]

    distinct = set(versions.values())
    if len(distinct) > 1:
        detail = ", ".join(f"{p.relative_to(ROOT)}={v}" for p, v in versions.items())
        for path in versions:
            error(path, f"plugin versions differ across manifests ({detail})")


def main() -> int:
    skills = sorted((ROOT / "skills").glob("*/SKILL.md"))
    if not skills:
        print("::error::no skills/*/SKILL.md files found")
        return 1
    for skill_md in skills:
        check_skill(skill_md)
    check_manifest_versions()

    if errors:
        print(f"\n{len(errors)} problem(s) found.")
        return 1
    print(f"OK: {len(skills)} skills have valid frontmatter; manifest versions agree.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
