#!/usr/bin/env python3
"""Generates the release notes of a version from the commits of the release range.

The commits between the previous release tag and the new one are grouped by
their conventional commit type, so the notes read like the changelog of a
maintained project instead of a flat list of commit subjects.
"""

import argparse
import re
import subprocess
import sys

# The section every commit type belongs to, in the order the notes show them.
SECTIONS = {
    "feat": "新增",
    "fix": "修复",
    "perf": "性能",
    "refactor": "重构",
    "docs": "文档",
    "test": "测试",
    "build": "构建与 CI",
    "ci": "构建与 CI",
    "chore": "杂项",
    "revert": "回滚",
}

OTHER_SECTION = "其它"
BREAKING_SECTION = "破坏性变更"

# The order the sections show up in the notes.
ORDER = ["新增", "修复", "性能", "重构", "文档", "测试", "构建与 CI", "杂项", "回滚", OTHER_SECTION]

CONVENTIONAL = re.compile(r"^(?P<type>[a-zA-Z]+)(?:\((?P<scope>[^)]*)\))?(?P<breaking>!)?:\s*(?P<subject>.+)$")
REVERT = re.compile(r"^Revert \"(?P<subject>.+)\"$")
BREAKING = re.compile(r"^BREAKING[ -]CHANGE:\s*(?P<detail>.+)$", re.MULTILINE)
RELEASE_COMMIT = re.compile(r"^chore\(release\):", re.IGNORECASE)

FIELD = "\x1f"
RECORD = "\x1e"


class Commit:
    """One commit of the release range."""

    def __init__(self, subject, body, sha):
        self.subject = subject
        self.body = body
        self.sha = sha
        match = CONVENTIONAL.match(subject)
        revert = REVERT.match(subject)
        self.type = match.group("type").lower() if match else ""
        self.scope = match.group("scope") or "" if match else ""
        self.breaking = bool(match and match.group("breaking"))
        if match:
            self.summary = match.group("subject").strip()
        elif revert:
            self.type = "revert"
            self.summary = revert.group("subject").strip()
        else:
            self.summary = subject
        detail = BREAKING.search(body)
        if detail:
            self.breaking = True
            self.detail = detail.group("detail").strip()
        else:
            self.detail = ""

    def label(self):
        if not self.type:
            return ""
        if self.scope:
            return f"{self.type}({self.scope})"
        return self.type


def read_commits(previous, current):
    """Returns the commits of the range, newest first."""
    revision = f"{previous}..{current}" if previous else current
    raw = subprocess.run(
        ["git", "log", "--no-merges", f"--pretty=format:%s{FIELD}%b{FIELD}%h{RECORD}", revision],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=True,
    ).stdout
    commits = []
    for record in raw.split(RECORD):
        record = record.strip("\n")
        if not record:
            continue
        parts = record.split(FIELD)
        if len(parts) < 3:
            continue
        subject, body, sha = parts[0], parts[1], parts[2]
        if RELEASE_COMMIT.match(subject):
            continue
        commits.append(Commit(subject, body, sha))
    return commits


def render_commit(commit, repository):
    link = f"[{commit.sha[:7]}]({repository}/commit/{commit.sha})"
    if commit.label():
        return f"- **{commit.label()}**: {commit.summary} ({link})"
    return f"- {commit.summary} ({link})"


def render_sections(commits, repository):
    """Returns the markdown of the grouped commits, the breaking ones first."""
    breaking = [commit for commit in commits if commit.breaking]
    grouped = {}
    for commit in commits:
        if commit.breaking:
            continue
        section = SECTIONS.get(commit.type, OTHER_SECTION)
        grouped.setdefault(section, []).append(commit)

    blocks = []
    if breaking:
        lines = [f"### {BREAKING_SECTION}", ""]
        for commit in breaking:
            lines.append(render_commit(commit, repository))
            if commit.detail:
                lines.append(f"  > {commit.detail}")
        blocks.append("\n".join(lines))
    for section in ORDER:
        group = grouped.get(section)
        if not group:
            continue
        lines = [f"### {section}", ""]
        for commit in group:
            lines.append(render_commit(commit, repository))
        blocks.append("\n".join(lines))
    return "\n\n".join(blocks)


def render_notes(version, previous, commits, repository, image):
    """Returns the body of the release."""
    lines = [f"## cbctf {version}", ""]
    if previous:
        lines.append(f"本版本包含自 `{previous}` 以来的变更。")
        lines.append("")
        lines.append(f"[完整变更对比]({repository}/compare/{previous}...cbctf-{version})")
    else:
        lines.append("本版本是仓库的第一个发布。")
    lines.append("")
    sections = render_sections(commits, repository)
    lines.append(sections if sections else "本次发布没有提交记录。")
    lines.append("")
    lines.append("---")
    lines.append("")
    lines.append(f"**镜像**：`{image}`")
    lines.append("")
    lines.append(f"**Chart**：`cbctf-{version}`")
    lines.append("")
    lines.append("升级到本版本：")
    lines.append("")
    lines.append("```bash")
    lines.append("helm repo update")
    lines.append(f"helm upgrade cbctf cbctf/cbctf -n cbctf -f values.yaml --version {version}")
    lines.append("```")
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--version", required=True, help="the released version")
    parser.add_argument("--current", required=True, help="the tag of the release")
    parser.add_argument("--previous", default="", help="the tag of the previous release")
    parser.add_argument("--repository", required=True, help="the repository in owner/name form")
    parser.add_argument("--image", required=True, help="the image of the release")
    parser.add_argument("--output", default="", help="the file to write, the standard output by default")
    args = parser.parse_args()

    commits = read_commits(args.previous, args.current)
    notes = render_notes(args.version, args.previous, commits, f"https://github.com/{args.repository}", args.image)
    if args.output:
        with open(args.output, "w", encoding="utf-8", newline="\n") as handle:
            handle.write(notes + "\n")
    else:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stdout.write(notes + "\n")


if __name__ == "__main__":
    main()
