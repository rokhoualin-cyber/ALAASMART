#!/usr/bin/env python3
"""Static PostgREST embed check for frontend `.from(...).select(...)` chains.

Extracts the source table, embedded targets, alias, foreign-key hint and target
columns from TypeScript/JavaScript sources, reads tables, columns and foreign
keys from the live database catalog, then validates every chain against the
schema (unknown table/column, missing or mismatched FK hint, missing relation,
and PGRST300 ambiguity when several relationships exist).

Python 3.9+, standard library only. Read-only: no migrations, no DDL/DML.
Exit: 0 no blocking findings, 1 blocking findings, 2 incomplete execution.
"""

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path

VERSION = 1
SOURCE_SUFFIXES = (".ts", ".tsx", ".js", ".jsx", ".mts", ".cts")
SKIP_DIRS = {
    "node_modules", "dist", "build", ".git", ".skills", "tasks", "supabase",
    "coverage", ".vite", ".turbo", ".next", ".nuxt", ".output", ".svelte-kit",
    ".cache", "public",
}
JOIN_MODIFIERS = {"inner", "left", "right", "full", "left_inner", "inner_left", "right_inner"}
TABLE_NAME = re.compile(r"[A-Za-z0-9_]+")
IDENTIFIER = re.compile(r"[A-Za-z0-9_]+")
AGGREGATES = {"count", "sum", "avg", "min", "max"}

LIMITATIONS = [
    "Static scan of literal `.from('table').select('...')` chains and write-only "
    "insert/update/upsert/delete chains; dynamic table names, variable-held select strings "
    "and template literals with substitutions are skipped and counted.",
    "Frontend column checks cover plain select items; computed aliases, casts and JSON paths are not verified.",
    "The catalog reflects the deployed database, not pending migrations.",
    "A passing report does not replace real-session query and RLS testing.",
]


class SelectParser:
    """Parse PostgREST embedded-resource select strings."""

    def __init__(self, text):
        self.text = text
        self.pos = 0
        self.length = len(text)

    def parse(self):
        """Parse the whole select string into a list of items."""
        items = []
        while True:
            self._whitespace()
            if self.pos >= self.length:
                break
            item = self._item()
            if item is not None:
                items.append(item)
            self._whitespace()
            if self.pos < self.length and self.text[self.pos] == ",":
                self.pos += 1
                continue
            break
        return items

    def _whitespace(self):
        while self.pos < self.length and self.text[self.pos] in " \t\r\n":
            self.pos += 1

    def _identifier(self):
        self._whitespace()
        if self.text.startswith("...", self.pos):
            self.pos += 3
        match = IDENTIFIER.match(self.text, self.pos)
        if not match:
            return None
        self.pos = match.end()
        return match.group(0)

    def _item(self):
        self._whitespace()
        if self.pos >= self.length:
            return None
        if self.text[self.pos] == "*":
            self.pos += 1
            return {"kind": "star", "name": "*", "alias": None, "hints": [], "children": []}
        start = self.pos
        name = self._identifier()
        if name is None:
            self.pos += 1
            return None
        alias = None
        if (self.pos < self.length and self.text[self.pos] == ":"
                and not self.text.startswith("::", self.pos)):
            self.pos += 1
            alias = name
            name = self._identifier() or ""
        hints = []
        while self.pos < self.length and self.text[self.pos] == "!":
            self.pos += 1
            hint = self._identifier()
            if hint is None:
                break
            hints.append(hint)
        children = None
        if self.pos < self.length and self.text[self.pos] == "(":
            self.pos += 1
            if name in AGGREGATES:
                depth = 1
                while self.pos < self.length and depth:
                    if self.text[self.pos] == "(":
                        depth += 1
                    elif self.text[self.pos] == ")":
                        depth -= 1
                    self.pos += 1
                children = []
            else:
                children = self.parse()
                self._whitespace()
                if self.pos < self.length and self.text[self.pos] == ")":
                    self.pos += 1
        if self.text.startswith("::", self.pos):
            self.pos += 2
            self._identifier()
        if self.text.startswith("->", self.pos):
            while self.pos < self.length and self.text[self.pos] not in ",)":
                self.pos += 1
        kind = "column" if children is not None and name in AGGREGATES else (
            "embed" if children is not None else "column"
        )
        return {
            "kind": kind,
            "name": name,
            "alias": alias,
            "hints": hints,
            "children": children or [],
            "raw": self.text[start:self.pos],
        }


def parse_select(text):
    """Parse a PostgREST select string into embed items."""
    return SelectParser(text).parse()


def read_string_literal(text, quote_pos):
    """Return (value, end_position) for a quoted literal, or (None, end) if dynamic."""
    quote = text[quote_pos]
    index = quote_pos + 1
    buffer = []
    while index < len(text):
        char = text[index]
        if char == "\\":
            if index + 1 < len(text):
                buffer.append(text[index + 1])
            index += 2
            continue
        if char == quote:
            return "".join(buffer), index + 1
        if quote == "`" and text.startswith("${", index):
            return None, index
        buffer.append(char)
        index += 1
    return None, index


# Login scaffold shipped with every template; it queries `profiles` before any table exists.
SCAFFOLD_AUTH = re.compile(r"(?:^|/)(?:contexts?/AuthContext|components/(?:common/)?RouteGuard)\.[jt]sx?$")
SCAFFOLD_IMPORT = re.compile(r"""["'][^"'\n]*(?:contexts?/AuthContext|RouteGuard)["']""")
SOURCE_COMMENTS = re.compile(r"/\*[\s\S]*?\*/|(?<![:\"'`])//[^\n]*")


def _source_files(root, directories):
    for directory in directories:
        base = (root / directory).resolve()
        if not base.is_dir():
            continue
        for path in sorted(base.rglob("*")):
            if not path.is_file() or path.suffix not in SOURCE_SUFFIXES:
                continue
            parts = {part.lower() for part in path.relative_to(base).parts[:-1]}
            if parts & SKIP_DIRS:
                continue
            yield path


def unused_scaffold_auth(root, directories):
    """Scaffold AuthContext/RouteGuard files that no other source file imports (comments ignored).

    Apps without login leave them in place; checking their `profiles` query would only report a table
    the app never needs."""
    paths = list(dict.fromkeys(p.resolve() for p in _source_files(root, directories)))
    scaffold = {p for p in paths if SCAFFOLD_AUTH.search(p.as_posix())}
    if not scaffold:
        return set()
    for path in paths:
        if path in scaffold:
            continue
        try:
            text = SOURCE_COMMENTS.sub("", path.read_text(encoding="utf-8", errors="replace"))
        except OSError:
            continue
        if SCAFFOLD_IMPORT.search(text):
            return set()
    return scaffold


STORAGE_FROM = re.compile(r"\bstorage\s*\.\s*from\s*\(\s*$")
WRITE_CHAIN = re.compile(r"\.(insert|update|upsert|delete)\s*\(")


def iter_source_files(root, directories):
    """Yield every frontend source file under the given directories."""
    skipped = unused_scaffold_auth(root, directories)
    for path in _source_files(root, directories):
        if path.resolve() not in skipped:
            yield path


def scan_frontend(root, directories=("src",)):
    """Collect literal `.from('table').select('...')` chains and write-only write chains.

    Write-only `.from('table').insert/update/upsert/delete()` chains are collected for table
    existence checks only.
    """
    started = time.perf_counter()
    files = 0
    chains = []
    seen_files = set()
    skipped_dynamic = 0
    scanned = 0
    for path in iter_source_files(root, directories):
        resolved = path.resolve()
        if resolved in seen_files:
            continue
        seen_files.add(resolved)
        files += 1
        try:
            text = path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        if ".from" not in text:
            continue
        scanned += 1
        try:
            relative = str(path.relative_to(root))
        except ValueError:
            relative = os.path.relpath(path, root)
        constants = {}
        for const in re.finditer(r"""\bconst\s+([A-Za-z_$][\w$]*)\s*(?::\s*string\s*)?=\s*(["'`])""", text):
            value, _ = read_string_literal(text, const.end() - 1)
            if value is not None:
                constants[const.group(1)] = value
        for match in re.finditer(r"""\.from\s*\(\s*(["'`])""", text):
            value, end = read_string_literal(text, match.end() - 1)
            if value is None or not TABLE_NAME.fullmatch(value):
                skipped_dynamic += 1
                continue
            if STORAGE_FROM.search(text[max(0, match.start() - 40):match.end() - 1]):
                continue
            window = text[end:end + 4000]
            line = text.count("\n", 0, match.start()) + 1
            select_match = re.search(r"""\.select\s*\(\s*(["'`]|[A-Za-z_$][\w$]*\s*[,)])""", window)
            prefix = window[:select_match.start()] if select_match else ""
            if not select_match or ";" in prefix or re.search(r"\.from\s*\(", prefix):
                # Write-only chains still need the target table to exist (404 / 42P01 otherwise).
                write = WRITE_CHAIN.search(window)
                head = window[:write.start()]
                if write and ";" not in head and not re.search(r"\.from\s*\(", head):
                    chains.append({"file": relative, "line": line, "table": value,
                                   "select": f".{write.group(1)}()", "items": []})
                continue
            if select_match.group(1)[0] in "\"'`":
                select_text, _ = read_string_literal(window, select_match.end() - 1)
            else:
                select_text = constants.get(select_match.group(1).rstrip(",) \t"))
            if select_text is None:
                skipped_dynamic += 1
                continue
            try:
                items = parse_select(select_text)
            except RecursionError:
                skipped_dynamic += 1
                continue
            chains.append({
                "file": relative,
                "line": line,
                "table": value,
                "select": select_text,
                "items": items,
            })
    elapsed = (time.perf_counter() - started) * 1000.0
    metrics = {
        "files": files,
        "files_with_queries": scanned,
        "chains": len(chains),
        "embeds": sum(count_embeds(chain["items"]) for chain in chains),
        "skipped_dynamic": skipped_dynamic,
        "skipped_unused_scaffold_auth": sorted(
            os.path.relpath(p, Path(root).resolve())
            for p in unused_scaffold_auth(Path(root).resolve(), directories)),
        "scan_ms": round(elapsed, 2),
    }
    return chains, metrics


def count_embeds(items):
    """Count embedded relations in a parsed select tree."""
    total = 0
    for item in items:
        if item["kind"] == "embed":
            total += 1 + count_embeds(item["children"])
    return total


def catalog_sql(schemas=("public",)):
    """Build the catalog SQL that feeds the embed checks."""
    scope = "ARRAY[" + ",".join("'" + s.replace("'", "''") + "'" for s in schemas) + "]::text[]"
    return f"""
SELECT jsonb_build_object(
  'tables', (
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'schema', n.nspname, 'name', c.relname, 'kind', c.relkind::text,
      'columns', (
        SELECT coalesce(jsonb_agg(a.attname ORDER BY a.attnum), '[]'::jsonb)
        FROM pg_attribute a
        WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
      )
    )), '[]'::jsonb)
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = ANY({scope}) AND c.relkind IN ('r','p','v','m')
  ),
  'foreign_keys', (
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'name', c.conname,
      'source_table', s.relname,
      'target_table', t.relname,
      'source_columns', (
        SELECT coalesce(jsonb_agg(a.attname ORDER BY k.pos), '[]'::jsonb)
        FROM unnest(c.conkey) WITH ORDINALITY k(num, pos)
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.num
      ),
      'target_columns', (
        SELECT coalesce(jsonb_agg(a.attname ORDER BY k.pos), '[]'::jsonb)
        FROM unnest(c.confkey) WITH ORDINALITY k(num, pos)
        JOIN pg_attribute a ON a.attrelid = c.confrelid AND a.attnum = k.num
      )
    )), '[]'::jsonb)
    FROM pg_constraint c
    JOIN pg_class s ON s.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = s.relnamespace
    JOIN pg_class t ON t.oid = c.confrelid
    WHERE c.contype = 'f' AND n.nspname = ANY({scope})
  )
) AS catalog;
"""


def json_values(text):
    """Yield every JSON object embedded in CLI output."""
    decoder = json.JSONDecoder()
    for offset, char in enumerate(text):
        if char in "[{":
            try:
                value, _ = decoder.raw_decode(text[offset:])
            except ValueError:
                continue
            yield value


def parse_catalog(stdout):
    """Parse the CLI catalog output into one catalog mapping."""
    for value in json_values(stdout):
        if isinstance(value, dict) and "tables" in value and "foreign_keys" in value:
            return value
        if isinstance(value, dict) and "catalog" in value:
            return value["catalog"]
        if isinstance(value, list) and value and isinstance(value[0], dict) and "catalog" in value[0]:
            return value[0]["catalog"]
    raise ValueError("Catalog payload not found in CLI output")


def catalog_from_snapshot(snapshot):
    """Build the embed-check catalog from db-lint-rls.py's catalog snapshot."""
    relations = {str(r["id"]): r for r in snapshot["relations"]}
    columns = {}
    for index, relation in relations.items():
        columns[index] = list(relation.get("columns") or [])
    for column in snapshot.get("columns", []):
        columns.setdefault(str(column["table_id"]), []).append(column["name"])
    tables = [
        {
            "schema": relation["schema"],
            "name": relation["name"],
            "kind": relation["kind"],
            "columns": sorted(set(columns.get(index, []))),
            "select_denied": sorted(relation.get("select_denied_authenticated") or []),
        }
        for index, relation in relations.items()
    ]
    foreign_keys = []
    for key in snapshot.get("foreign_keys", []):
        target_id = str(key.get("target_table_id") or "")
        target = relations.get(target_id)
        if not target:
            continue
        foreign_keys.append({
            "name": key["name"],
            "source_table": relations[str(key["table_id"])]["name"],
            "target_table": target["name"],
            "source_columns": list(key.get("column_names") or []),
            "target_columns": list(key.get("target_column_names") or []),
        })
    return {"tables": tables, "foreign_keys": foreign_keys}


def finding(code, severity, message, **evidence):
    """Build a single finding record."""
    item = {"severity": severity, "code": code, "message": message}
    item.update(evidence)
    return item


def index_catalog(catalog):
    """Index catalog rows by id and by schema-qualified name."""
    tables, denied = {}, {}
    for table in catalog.get("tables", []):
        if table.get("kind") not in ("r", "p", "v", "m"):
            continue
        tables.setdefault(table["name"], set()).update(table.get("columns") or [])
        denied.setdefault(table["name"], set()).update(table.get("select_denied") or [])
    return tables, [dict(key) for key in catalog.get("foreign_keys", [])], denied


def relations_between(foreign_keys, left, right):
    """Return the foreign keys linking two relations."""
    return [
        key for key in foreign_keys
        if (key["source_table"] == left and key["target_table"] == right)
        or (key["source_table"] == right and key["target_table"] == left)
    ]


def check_chains(chains, catalog):
    """Validate parsed chains against the catalog. Returns (findings, counters)."""
    tables, foreign_keys, denied = index_catalog(catalog)
    findings = []
    counters = {"columns_checked": 0, "embeds_checked": 0, "hints_checked": 0, "relations_checked": 0}

    def column_denied(table, chain, path, column, blocked):
        findings.append(finding(
            "COLUMN_SELECT_NOT_GRANTED", "error",
            f"Selecting {column} on '{table}' fails for logged-in users with 42501 \"permission denied for table "
            f"{table}\": authenticated has no SELECT grant on column(s) {', '.join(blocked)}. List only granted "
            f"columns instead of '*', or GRANT SELECT on them in a new migration if they are meant to be readable.",
            file=chain["file"], line=chain["line"], table=table, embed_path=path, columns=blocked,
            select=chain["select"],
        ))

    def check_columns(items, table, chain, path):
        blocked = denied.get(table) or set()
        if blocked and any(item["kind"] == "star" for item in items):
            column_denied(table, chain, path, "'*'", sorted(blocked))
        hit = [item["name"] for item in items if item["kind"] == "column" and item["name"] in blocked]
        if hit:
            label = "column" + ("s " if len(hit) > 1 else " ") + ", ".join(f"'{name}'" for name in hit)
            column_denied(table, chain, path, label, hit)
        for item in items:
            if item["kind"] != "column" or item["name"] == "*" or item["name"] in blocked:
                continue
            name = item["name"]
            counters["columns_checked"] += 1
            if name in AGGREGATES:
                continue
            if name not in tables.get(table, set()):
                findings.append(finding(
                    "PGRST_COLUMN_NOT_FOUND", "error",
                    f"Column '{name}' does not exist on table '{table}'",
                    file=chain["file"], line=chain["line"], table=table,
                    embed_path=path, column=name, select=chain["select"],
                ))

    def check_embed(item, parent, chain, path):
        counters["embeds_checked"] += 1
        target = item["name"]
        alias = item["alias"]
        embed_path = path + (f".{alias}" if alias else f".{target}")
        label = alias or target
        hints = [hint for hint in item["hints"] if hint not in JOIN_MODIFIERS]
        if hints:
            counters["hints_checked"] += 1
        resolved = None

        if target not in tables:
            suggestion = None
            if parent in tables and target in tables[parent]:
                candidates = [
                    key for key in foreign_keys
                    if key["source_table"] == parent and target in key["source_columns"]
                ]
                if len(candidates) == 1:
                    key = candidates[0]
                    suggestion = f"{label}:{key['target_table']}!{key['name']}(...)"
            findings.append(finding(
                "PGRST_TABLE_NOT_FOUND", "error",
                f"Embedded resource '{target}' is not a table/view visible to PostgREST",
                file=chain["file"], line=chain["line"], table=chain["table"],
                embed_path=embed_path, alias=alias, hint=hints[0] if hints else None,
                hint_exists=bool(hints) and any(key["name"] == hints[0] for key in foreign_keys),
                suggestion=suggestion,
                note="Use the related table name with an FK hint; PGRST200 otherwise.",
                select=chain["select"],
            ))
            return

        for hint in hints:
            named = [key for key in foreign_keys if key["name"] == hint]
            if named:
                key = named[0]
                if not (
                    (key["source_table"] == parent and key["target_table"] == target)
                    or (key["source_table"] == target and key["target_table"] == parent)
                ):
                    findings.append(finding(
                        "PGRST_FK_HINT_MISMATCH", "error",
                        f"FK '{hint}' does not connect '{parent}' and '{target}'",
                        file=chain["file"], line=chain["line"], table=chain["table"],
                        embed_path=embed_path, hint=hint,
                        constraint_connects=f"{key['source_table']} -> {key['target_table']}",
                        select=chain["select"],
                    ))
                elif key["source_table"] == key["target_table"]:
                    column = (key.get("source_columns") or ["<fk_column>"])[0]
                    findings.append(finding(
                        "PGRST_SELF_FK_NAME_HINT", "error",
                        f"Self-referencing embed '{label}' hinted by constraint name '{hint}' can return PGRST200; "
                        f"hint by the FK column instead: `{label}:{target}!{column}(...)`",
                        file=chain["file"], line=chain["line"], table=chain["table"],
                        embed_path=embed_path, hint=hint, select=chain["select"],
                    ))
                else:
                    resolved = key
                continue
            parent_has = parent in tables and hint in tables[parent]
            target_has = hint in tables.get(target, set())
            if parent_has or target_has:
                column_hints = [
                    key for key in relations_between(foreign_keys, parent, target)
                    if hint in (key["source_columns"] + key["target_columns"])
                ]
                if len(column_hints) > 1:
                    findings.append(finding(
                        "PGRST300", "error",
                        f"Ambiguous embed '{label}': column hint '{hint}' matches "
                        f"{len(column_hints)} foreign keys between '{parent}' and '{target}'",
                        file=chain["file"], line=chain["line"], table=chain["table"],
                        embed_path=embed_path, hint=hint,
                        foreign_keys=[key["name"] for key in column_hints],
                        select=chain["select"],
                    ))
                elif column_hints:
                    resolved = column_hints[0]
                continue
            findings.append(finding(
                "PGRST_FK_HINT_NOT_FOUND", "error",
                f"Foreign-key hint '{hint}' does not exist in the catalog",
                file=chain["file"], line=chain["line"], table=chain["table"],
                embed_path=embed_path, hint=hint,
                available=[key["name"] for key in relations_between(foreign_keys, parent, target)],
                select=chain["select"],
            ))

        if resolved is None and not hints:
            counters["relations_checked"] += 1
            related = relations_between(foreign_keys, parent, target)
            if not related:
                findings.append(finding(
                    "PGRST_NO_RELATIONSHIP", "error",
                    f"No foreign key between '{parent}' and '{target}'",
                    file=chain["file"], line=chain["line"], table=chain["table"],
                    embed_path=embed_path, note="PostgREST returns PGRST200 for this embed.",
                    select=chain["select"],
                ))
            elif len(related) > 1:
                findings.append(finding(
                    "PGRST300", "error",
                    f"Ambiguous embed '{label}': {len(related)} foreign keys between "
                    f"'{parent}' and '{target}' need an explicit hint",
                    file=chain["file"], line=chain["line"], table=chain["table"],
                    embed_path=embed_path,
                    foreign_keys=[key["name"] for key in related],
                    note="PostgREST returns PGRST300 until one relationship is hinted.",
                    select=chain["select"],
                ))

        check_columns(item["children"], target, chain, embed_path)
        for child in item["children"]:
            if child["kind"] == "embed":
                check_embed(child, target, chain, embed_path)

    for chain in chains:
        table = chain["table"]
        if table not in tables:
            findings.append(finding(
                "PGRST_TABLE_NOT_FOUND", "error",
                f"Source table '{table}' does not exist in the catalog",
                file=chain["file"], line=chain["line"], table=table, select=chain["select"],
            ))
            continue
        check_columns(chain["items"], table, chain, table)
        for item in chain["items"]:
            if item["kind"] == "embed":
                check_embed(item, table, chain, table)
    return findings, counters


def execute(binary, args, root, env, timeout):
    """Run one CLI command and capture its output."""
    return subprocess.run([binary] + args, cwd=root, env=env, capture_output=True,
                          text=True, timeout=timeout, check=False)


def fetch_catalog(root, binary, env, timeout, runner=execute, schemas=("public",)):
    """Fetch the live catalog used by the embed checks."""
    started = time.perf_counter()
    proc = runner(binary, ["db", "query", "--linked", catalog_sql(schemas), "--output", "json"],
                  root, env, timeout)
    if proc.returncode:
        raise ValueError((proc.stderr or proc.stdout or "Catalog query failed")[-6000:])
    catalog = parse_catalog(proc.stdout)
    return catalog, (time.perf_counter() - started) * 1000.0


def save_report(report, destination):
    """Write the report JSON to disk."""
    destination.parent.mkdir(parents=True, exist_ok=True)
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w", encoding="utf-8", dir=destination.parent,
            prefix=destination.name + ".", suffix=".tmp", delete=False,
        ) as handle:
            temporary = Path(handle.name)
            json.dump(report, handle, ensure_ascii=False, indent=2)
            handle.write("\n")
        os.replace(temporary, destination)
    finally:
        if temporary and temporary.exists():
            temporary.unlink()


def summarize(findings):
    """Group findings by severity for the text report."""
    summary = {"error": 0, "warning": 0, "info": 0}
    for item in findings:
        summary[item["severity"]] = summary.get(item["severity"], 0) + 1
    return summary


def run(root, directories, binary, env, timeout, schemas=("public",), runner=execute):
    """Check every frontend query chain against the live catalog."""
    total_started = time.perf_counter()
    report = {
        "format_version": VERSION,
        "mode": "live",
        "project_dir": str(root),
        "frontend_dirs": list(directories),
        "schemas": list(schemas),
        "limitations": LIMITATIONS,
    }
    chains, metrics = scan_frontend(root, directories)
    report["scanned"] = metrics
    analysis_started = time.perf_counter()
    try:
        catalog, catalog_ms = fetch_catalog(root, binary, env, timeout, runner, schemas)
        analyze_ms = (time.perf_counter() - analysis_started) * 1000.0
        findings, counters = check_chains(chains, catalog)
        report["catalog"] = {
            "tables": sum(1 for t in catalog["tables"] if t.get("kind") in ("r", "p", "v", "m")),
            "foreign_keys": len(catalog["foreign_keys"]),
            "fetch_ms": round(catalog_ms, 2),
        }
        report["checked"] = counters
        report["findings"] = findings
        report["summary"] = summarize(findings)
        report["status"] = "findings" if findings else "passed"
    except (OSError, subprocess.TimeoutExpired, ValueError, KeyError, TypeError) as error:
        report["status"] = "incomplete"
        report["error"] = str(error)
        report["findings"] = []
        report["summary"] = summarize([])
        analyze_ms = (time.perf_counter() - analysis_started) * 1000.0
    report["timings_ms"] = {
        "scan": metrics["scan_ms"],
        "catalog_and_analysis": round(analyze_ms, 2),
        "total": round((time.perf_counter() - total_started) * 1000.0, 2),
    }
    return report


def exit_code(report):
    """Map the report contents to the CLI exit code."""
    if report.get("status") == "incomplete":
        return 2
    return int(any(item["severity"] == "error" for item in report.get("findings", [])))


def print_text(report):
    """Print the human-readable summary."""
    print(f"PostgREST embed check | mode={report['mode']} | dirs={','.join(report['frontend_dirs'])}")
    scanned = report.get("scanned", {})
    print(f"  files={scanned.get('files', 0)} chains={scanned.get('chains', 0)} "
          f"embeds={scanned.get('embeds', 0)} skipped_dynamic={scanned.get('skipped_dynamic', 0)}")
    timings = report.get("timings_ms", {})
    print(f"  scan={timings.get('scan', 0)}ms catalog+analysis={timings.get('catalog_and_analysis', 0)}ms "
          f"total={timings.get('total', 0)}ms")
    if report.get("error"):
        print("  EXECUTION ERROR:", report["error"])
    for item in report.get("findings", []):
        location = f"{item.get('file')}:{item.get('line')}"
        print(f"  [{item['severity'].upper()}] {item['code']}: {item['message']}")
        print(f"    at {location} table={item.get('table')} embed={item.get('embed_path')}")
        if item.get("suggestion"):
            print(f"    suggestion: {item['suggestion']}")
        if item.get("foreign_keys"):
            print(f"    candidates: {', '.join(item['foreign_keys'])}")
    summary = report.get("summary", {})
    print(f"\nSummary: error={summary.get('error', 0)} warning={summary.get('warning', 0)} "
          f"info={summary.get('info', 0)}")
    if report.get("report_file"):
        print("Full report:", report["report_file"])
    print(f"Exit {report['exit_code']}: 0=no blocking findings; 1=blocking findings; 2=incomplete.")


def main(argv=None):
    """Entry point: parse arguments and write the embed report."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project-dir", help="Project root; default SUPABASE_WORKDIR or current directory")
    parser.add_argument("--frontend-dir", action="append",
                        help="Directory to scan, relative to the project root; repeatable (default src)")
    parser.add_argument("--schema", action="append", help="Schema to read from the catalog (default public)")
    parser.add_argument("--supabase-bin", default="supabase")
    parser.add_argument("--timeout", type=int, default=90)
    parser.add_argument("--format", choices=("text", "json"), default="text")
    parser.add_argument("--report-file", help="Report path; default tasks/verification/postgrest-embed.json")
    args = parser.parse_args(argv)
    if args.timeout <= 0:
        parser.error("--timeout must be positive")
    root = Path(args.project_dir or os.environ.get("SUPABASE_WORKDIR") or os.getcwd()).expanduser().resolve()
    directories = list(dict.fromkeys(args.frontend_dir or ["src"]))
    schemas = list(dict.fromkeys(args.schema or ["public"]))
    if not root.is_dir():
        report = {"mode": "live", "project_dir": str(root), "frontend_dirs": directories,
                  "schemas": schemas, "status": "incomplete",
                  "error": "Project directory not found", "findings": [], "summary": summarize([]),
                  "timings_ms": {"scan": 0, "catalog_and_analysis": 0, "total": 0},
                  "scanned": {"files": 0, "chains": 0, "embeds": 0, "skipped_dynamic": 0}}
    else:
        env = {k: v for k, v in os.environ.items() if not k.startswith("npm_")}
        env["SUPABASE_WORKDIR"] = str(root)
        binary = shutil.which(args.supabase_bin, path=env.get("PATH"))
        if not binary:
            report = {"mode": "live", "project_dir": str(root), "frontend_dirs": directories,
                      "schemas": schemas, "status": "incomplete",
                      "error": "Supabase CLI not found", "findings": [], "summary": summarize([]),
                      "timings_ms": {"scan": 0, "catalog_and_analysis": 0, "total": 0},
                      "scanned": {"files": 0, "chains": 0, "embeds": 0, "skipped_dynamic": 0}}
        else:
            report = run(root, directories, binary, env, args.timeout, schemas)
    report["exit_code"] = exit_code(report)
    report["generated_at"] = datetime.now(timezone.utc).isoformat()
    destination = Path(args.report_file or "tasks/verification/postgrest-embed.json").expanduser()
    if not destination.is_absolute():
        destination = root / destination
    report["report_file"] = str(destination)
    try:
        save_report(report, destination)
    except OSError as error:
        report["report_error"] = str(error)
        report["exit_code"] = 2
    if args.format == "json":
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print_text(report)
    return report["exit_code"]


if __name__ == "__main__":
    sys.exit(main())
