#!/usr/bin/env python3
"""Validate skill frontmatter and manifest versions.

Repository-internal CI check (not part of the distributable scripts/ folder).

Checks:
  1. Every skills/*/SKILL.md starts with a YAML frontmatter block that parses
     as a mapping with string fields `name`, `description` and `version`.
  2. `name` matches the skill's directory name.
  3. `version` is MAJOR.MINOR.PATCH.
  4. Each manifest carries a MAJOR.MINOR.PATCH version, identical in
     .claude-plugin/plugin.json, .claude-plugin/marketplace.json,
     .codex-plugin/plugin.json, installer/package.json and both version
     fields of installer/package-lock.json.
  5. CHANGELOG.md has a `## [<version>]` heading for that version, so a
     release never ships without its changelog entry.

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


def check_manifest_versions() -> str | None:
    """Returns the agreed version, or None after reporting a problem."""
    # Each entry: (file, label shown in messages, version found).
    found: list[tuple[Path, str, object]] = []

    def record(rel: str, label: str, getter) -> None:
        path = ROOT / rel
        data = load_json(path)
        if data is not None:
            found.append((path, label, getter(data)))

    record(".claude-plugin/plugin.json", ".claude-plugin/plugin.json", lambda d: d.get("version"))
    record(".codex-plugin/plugin.json", ".codex-plugin/plugin.json", lambda d: d.get("version"))
    record("installer/package.json", "installer/package.json", lambda d: d.get("version"))
    record("installer/package-lock.json", "installer/package-lock.json", lambda d: d.get("version"))
    record(
        "installer/package-lock.json",
        'installer/package-lock.json packages[""]',
        lambda d: d.get("packages", {}).get("", {}).get("version"),
    )

    market = ROOT / ".claude-plugin/marketplace.json"
    data = load_json(market)
    if data is not None:
        entries = [p for p in data.get("plugins", []) if p.get("name") == "arc42-toolkit"]
        if not entries:
            error(market, "no 'arc42-toolkit' entry in plugins[]")
        else:
            found.append((market, ".claude-plugin/marketplace.json", entries[0].get("version")))

    valid = []
    for path, label, version in found:
        if not isinstance(version, str) or not SEMVER.match(version):
            error(path, f"{label}: version {version!r} is missing or not MAJOR.MINOR.PATCH")
        else:
            valid.append((path, label, version))

    if len({v for _, _, v in valid}) > 1:
        detail = ", ".join(f"{label}={v}" for _, label, v in valid)
        for path in dict.fromkeys(p for p, _, _ in valid):
            error(path, f"versions differ across manifests ({detail})")
        return None
    return valid[0][2] if len(valid) == len(found) and valid else None


def check_changelog(version: str) -> None:
    changelog = ROOT / "CHANGELOG.md"
    try:
        text = changelog.read_text(encoding="utf-8")
    except OSError as exc:
        error(changelog, f"cannot read: {exc}")
        return
    if not re.search(rf"^## \[{re.escape(version)}\]", text, re.MULTILINE):
        error(changelog, f"no '## [{version}]' heading for the manifest version; rename '## [Unreleased]' when releasing")


def main() -> int:
    skills = sorted((ROOT / "skills").glob("*/SKILL.md"))
    if not skills:
        print("::error::no skills/*/SKILL.md files found")
        return 1
    for skill_md in skills:
        check_skill(skill_md)
    version = check_manifest_versions()
    if version is not None:
        check_changelog(version)

    if errors:
        print(f"\n{len(errors)} problem(s) found.")
        return 1
    print(f"OK: {len(skills)} skills have valid frontmatter; manifest versions agree ({version}) and CHANGELOG.md has its heading.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
