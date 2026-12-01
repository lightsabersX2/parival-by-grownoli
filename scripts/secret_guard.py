#!/usr/bin/env python3
"""Stop secret values before they land in a prompt, tool call, routine, note or commit.

Modes:
  claude-hook   Claude Code PreToolUse / UserPromptSubmit hook (JSON on stdin, exit 2 blocks)
  staged        git pre-commit: scan lines added in the staged diff
  scan PATH...  scan files and print masked findings (exit 1 when any)
  history       scan every blob, commit message and tag message reachable from any ref of the repo in the
                current folder (exit 1 on a finding or an unreadable object); used by public-repo CI
  json          read {"items": [{"id", "text"}]} on stdin, print {"findings", "allowed"} with masked values;
                used by ~/.agents/bin/release-integrity public
A line containing "secret-guard: allow" is skipped (test fixtures, docs).
"""
import base64
import hashlib
import json
import re
import subprocess
import sys

PATTERNS = [
    ("Stripe live key", r"\b[sr]k_live_[0-9A-Za-z]{20,}"),
    ("Stripe webhook secret", r"\bwhsec_[0-9A-Za-z+/=]{20,}"),
    ("Anthropic key", r"\bsk-ant-[A-Za-z0-9_\-]{20,}"),
    ("OpenAI key", r"\bsk-(?:proj|svcacct|admin)-[A-Za-z0-9_\-]{20,}"),
    ("OpenRouter key", r"\bsk-or-v1-[0-9a-f]{40,}"),
    ("ElevenLabs key", r"\bsk_[0-9a-f]{48}\b"),
    ("GitHub token", r"\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})"),
    ("Slack token", r"\bxox[abprs]-[0-9A-Za-z\-]{20,}"),
    ("AWS access key", r"\bAKIA[0-9A-Z]{16}\b"),
    ("Hugging Face token", r"\bhf_[A-Za-z0-9]{30,}"),
    ("Resend key", r"\bre_[A-Za-z0-9]{8}_[A-Za-z0-9]{16,}"),
    ("Cloudflare token", r"\bcf[a-z]t_[A-Za-z0-9_\-]{30,}"),
    ("Supabase secret key", r"\bsb_secret_[A-Za-z0-9_\-]{20,}"),
    ("Grok relay key", r"\b[a-z]{4,6}_[0-9a-f]{64}\b"),
    ("Private key", r"-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----"),
    ("Google service account key", r"\"private_key_id\"\s*:\s*\"[0-9a-f]{40}\""),
    ("Supabase service_role JWT", r"\beyJ[A-Za-z0-9_\-]{10,}\.(eyJ[A-Za-z0-9_\-]{20,})\.[A-Za-z0-9_\-]{20,}"),
]
COMPILED = [(n, re.compile(p)) for n, p in PATTERNS]
PLACEHOLDER = re.compile(r"EXAMPLE|xxxx|XXXX|your[_-]|<[A-Za-z_]+>|\.\.\.")


def _jwt_is_service_role(part):
    try:
        payload = base64.urlsafe_b64decode(part + "=" * (-len(part) % 4))
        return b"service_role" in payload
    except Exception:
        return False


def allowed_lines(text):
    return sum(1 for line in text.splitlines() if "secret-guard: allow" in line)


def find(text):
    out = []
    for line in text.splitlines():
        if "secret-guard: allow" in line:
            continue
        for name, rx in COMPILED:
            for m in rx.finditer(line):
                value = m.group(0)
                if PLACEHOLDER.search(value):
                    continue
                if name == "Supabase service_role JWT" and not _jwt_is_service_role(m.group(1)):
                    continue
                out.append((name, value))
    return out


def mask(value):
    return f"{value[:6]}... ({len(value)} chars, fp {hashlib.sha256(value.encode()).hexdigest()[:8]})"


HOW = ("Keep secret values out of prompts, commands, routines, notes and commits. "
       "Put them in Keychain (security add-generic-password -s <name> -a $USER -w), a git-ignored .env.local, "
       "the hosting provider's environment settings or a routine environment's network secret, "
       "and refer to them by name or as $VARIABLE.")


def claude_hook():
    try:
        data = json.load(sys.stdin)
    except Exception:
        return 0
    if data.get("hook_event_name") == "UserPromptSubmit":
        text, where = data.get("prompt") or "", "Your message"
    else:
        text, where = json.dumps(data.get("tool_input") or {}, ensure_ascii=False), f"This {data.get('tool_name', 'tool')} call"
    hits = find(text)
    if not hits:
        return 0
    kinds = ", ".join(sorted({n for n, _ in hits}))
    print(f"secret-guard: {where} contains what looks like a secret ({kinds}) and was stopped, so the value "
          f"does not end up in transcripts, routines or approval rules. {HOW} "
          "If a real secret was already pasted somewhere, treat it as exposed and rotate it.", file=sys.stderr)
    return 2


def staged():
    diff = subprocess.run(["git", "diff", "--cached", "-U0", "--no-color", "--no-ext-diff"],
                          capture_output=True, text=True, errors="replace").stdout
    current, hits = None, []
    for line in diff.splitlines():
        if line.startswith("+++ "):
            current = line[6:] if line.startswith("+++ b/") else line[4:]
        elif line.startswith("+") and not line.startswith("+++"):
            for name, value in find(line[1:]):
                hits.append((current, name, value))
    if not hits:
        return 0
    print("secret-guard: commit stopped, staged changes contain what looks like a secret:", file=sys.stderr)
    for f, name, value in hits:
        print(f"  {f}: {name} {mask(value)}", file=sys.stderr)
    print(f"{HOW} Unstage it (git restore --staged <file>). For a fake test value, add the comment "
          "'secret-guard: allow' on that line. If it was ever committed or pushed, rotate it.", file=sys.stderr)
    return 1


def scan(paths):
    found = 0
    for p in paths:
        try:
            text = open(p, errors="ignore").read()
        except OSError:
            continue
        for name, value in find(text):
            print(f"{p}: {name} {mask(value)}")
            found += 1
    return 1 if found else 0


def history():
    listing = subprocess.run(["git", "rev-list", "--all", "--objects"], capture_output=True, text=True)
    if listing.returncode != 0:
        print(f"secret-guard: git rev-list failed: {listing.stderr.strip()}", file=sys.stderr)
        return 1
    paths = {}
    for line in listing.stdout.splitlines():
        oid, _, path = line.partition(" ")
        paths.setdefault(oid, path)
    tags = subprocess.run(["git", "for-each-ref", "--format=%(objectname) %(objecttype)", "refs/tags"], capture_output=True, text=True).stdout
    for line in tags.splitlines():
        oid, kind = line.split()
        if kind == "tag":
            paths.setdefault(oid, "(tag message)")
    batch = subprocess.Popen(["git", "cat-file", "--batch"], stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    hits, failed, allowed, scanned = [], [], 0, 0
    for oid, path in paths.items():
        batch.stdin.write(f"{oid}\n".encode())
        batch.stdin.flush()
        header = batch.stdout.readline().decode().split()
        if len(header) < 3:
            failed.append(oid)
            continue
        kind, size = header[1], int(header[2])
        body = batch.stdout.read(size)
        batch.stdout.read(1)
        if kind not in ("blob", "commit", "tag") or b"\0" in body[:8000]:
            continue
        text = body.decode("utf-8", errors="replace")
        scanned += 1
        allowed += allowed_lines(text)
        where = {"commit": "(commit message)", "tag": f"(tag message {path})".replace(" (tag message)", "")}.get(kind, path)
        for name, value in find(text):
            hits.append((oid, where, name, value))
    batch.stdin.close()
    batch.wait()
    for oid, where, name, value in hits:
        print(f"{oid[:12]} {where}: {name} {mask(value)}")
    for oid in failed:
        print(f"{oid[:12]}: could not be read", file=sys.stderr)
    print(f"secret-guard history: {scanned} objects scanned, {len(hits)} finding(s), {len(failed)} unreadable, "
          f"{allowed} line(s) marked secret-guard: allow.")
    return 1 if hits or failed else 0


def json_mode():
    data = json.load(sys.stdin)
    findings, allowed = [], []
    for item in data.get("items", []):
        text = item.get("text") or ""
        if allowed_lines(text):
            allowed.append(item.get("id"))
        for name, value in find(text):
            findings.append({"id": item.get("id"), "name": name, "masked": mask(value)})
    json.dump({"findings": findings, "allowed": allowed}, sys.stdout)
    return 0


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    if mode == "claude-hook":
        sys.exit(claude_hook())
    if mode == "staged":
        sys.exit(staged())
    if mode == "scan":
        sys.exit(scan(sys.argv[2:]))
    if mode == "history":
        sys.exit(history())
    if mode == "json":
        sys.exit(json_mode())
    print(__doc__)
    sys.exit(64)
