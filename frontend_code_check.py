#!/usr/bin/env python3
"""Static checks for Supabase client and Edge Function code against the deployed catalog.

Imported by db-lint-rls.py; findings are reported in its postgrest_embed section. Standard library only.
"""

import re
from pathlib import Path

import postgrest_embed_check as embed

ARRAY_OR_JSON = re.compile(r"(\[\]$|^json|^ARRAY)")
FROM_CALL = re.compile(r"""\.from\s*\(\s*["'`]([A-Za-z0-9_]+)["'`]\s*\)""")
FROM_VARIABLE = re.compile(r"\.from\s*\(\s*([A-Za-z_$][\w$]*)\s*\)")
DETACHED_CLIENT = re.compile(r"(?<!typeof )(?<!keyof )\bsupabase\s*\.\s*(rpc|from)\b(?!\s*(?:\(|<|\.bind\b|\.call\b))")
COMMENTS = re.compile(r"/\*[\s\S]*?\*/|(?<![:\"'`])//[^\n]*")
RPC_CALL = re.compile(r"""\.rpc\s*(?:<[^>()]*>)?\s*\(\s*["'`]([A-Za-z0-9_]+)["'`]""")
LIKE_CALL = re.compile(r"""\.(i?like)\s*\(\s*["'`]([A-Za-z0-9_]+)["'`]""")
OR_CALL = re.compile(r"""\.or\s*\(\s*(["'`])""")
OR_LIKE = re.compile(r"(?:^|[,(])\s*([A-Za-z0-9_]+)\.(i?like)\.")
WRITE_CALL = re.compile(r"\.(update|insert|upsert)\s*\(")
BAD_VALUE = re.compile(
    r"([A-Za-z0-9_]+)\s*:\s*(\{\s*(?:inc|increment|dec|decrement)\s*:\s*[^,{}]+\}|supabase\s*\.\s*(?:from|rpc)\b)")
GET_USER = re.compile(r"\.auth\.getUser\s*\(")
ANON_SIGNIN = re.compile(r"\.auth\s*\.\s*signInAnonymously\s*\(")
# `.lte('a', 'b')` / `a.lte.b` compare a column to the literal string 'b', never to column b.
COMPARE_CALL = re.compile(
    r"""\.(eq|neq|gt|gte|lt|lte)\s*\(\s*["'`]([A-Za-z0-9_]+)["'`]\s*,\s*["'`]([A-Za-z_][A-Za-z0-9_]*)["'`]\s*\)""")
OR_COMPARE = re.compile(r"(?:^|[,(])\s*([A-Za-z0-9_]+)\.(eq|neq|gt|gte|lt|lte)\.([A-Za-z_][A-Za-z0-9_]*)\s*(?=[,)]|$)")
# `.or('students.name.ilike.x')` names an embedded table's column; PostgREST rejects it (PGRST100).
OR_EMBEDDED = re.compile(
    r"(?:^|[,(])\s*([A-Za-z_][A-Za-z0-9_]*)\.([A-Za-z_][A-Za-z0-9_]*)\.(?:not\.)?"
    r"(eq|neq|gt|gte|lt|lte|like|ilike|match|imatch|in|is|cs|cd|ov|fts|plfts|phfts|wfts)\.")
COLUMN_METHODS = "eq|neq|gt|gte|lt|lte|like|ilike|is|in|contains|containedBy|overlaps|textSearch|order|not"
COLUMN_ARG = re.compile(
    r"""\.(""" + COLUMN_METHODS + r""")\s*\(\s*["'`]([A-Za-z_][A-Za-z0-9_]*)["'`]""")
QUERY_START = re.compile(r"\.(?:from|rpc)\s*\(")
BUCKET = r"""(?:["'`]([a-z0-9][a-z0-9_.-]*)["'`]|([A-Za-z_$][\w$]*))"""
STORAGE_CALL = r"\bstorage\s*\.\s*from\s*\(\s*" + BUCKET + r"\s*\)"
STORAGE_UPLOAD = re.compile(STORAGE_CALL + r"\s*\.\s*(upload|createSignedUploadUrl)\s*\(")
STORAGE_HANDLE = re.compile(
    r"\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*[\w$.]*" + STORAGE_CALL)
BUCKET_IDS = re.compile(
    r"bucket_id\s*=\s*'([^']+)'|'([^']+)'(?:::text)?\s*=\s*bucket_id"
    r"|bucket_id\s*=\s*ANY\s*\(\s*\(?\s*ARRAY\s*\[([^\]]*)\]|bucket_id\s+IN\s*\(([^)]*)\)", re.I)
# Only types that can never hold an identifier-like literal; text/enum columns are skipped.
NON_TEXT = re.compile(
    r"^(smallint|integer|bigint|int[248]?|numeric|decimal|real|double|float[48]?|serial|bigserial|money|"
    r"date|time|timestamp|timestamptz|interval|uuid|bool|boolean)\b", re.I)
RAW_HEADER = re.compile(
    r"""^\(?\s*(?:req|request)\.headers\.get"""
    r"""\s*\(\s*["'`]authorization["'`]\s*\)\s*"""
    r"""(?:!|\?\?\s*(?:["'`]{2}|null|undefined))?\s*\)?\s*"""
    r"""(?:as\s+string)?$""",
    re.I | re.X)


def finding(code, message, path, text, offset, **evidence):
    """Build a single finding record with its source location."""
    line = text.count("\n", 0, offset) + 1
    return embed.finding(code, "error", message, file=path, line=line, **evidence)


def balanced(text, open_pos, limit=4000):
    """Return the text inside the parenthesis that starts at open_pos."""
    depth, index, end = 0, open_pos, min(len(text), open_pos + limit)
    quote = None
    while index < end:
        char = text[index]
        if quote:
            if char == "\\":
                index += 2
                continue
            if char == quote:
                quote = None
        elif char in "\"'`":
            quote = char
        elif char == "(":
            depth += 1
        elif char == ")":
            depth -= 1
            if depth == 0:
                return text[open_pos + 1:index]
        index += 1
    return text[open_pos + 1:end]


FUNCTION_START = re.compile(r"\bfunction\b|=>\s*\{|\bexport\s")


def nearest_table(text, offset):
    """The `.from('t')` that starts the current query; None when it belongs to another function."""
    tables = [m for m in FROM_CALL.finditer(text, 0, offset)]
    if not tables or FUNCTION_START.search(text, tables[-1].end(), offset):
        return None
    return tables[-1].group(1)


def column_types(snapshot):
    """Map each table to its column name/type pairs."""
    types = {}
    for relation in snapshot.get("relations", []):
        if relation.get("schema") != "public":
            continue
        names = relation.get("columns") or []
        kinds = relation.get("column_types") or []
        types[relation["name"]] = dict(zip(names, kinds))
    return types


def enum_types(snapshot):
    """Enum type name as format_type prints it (e.g. `user_role`, `public.x` outside search_path) -> labels."""
    return {e["name"]: e.get("labels") or [] for e in snapshot.get("enums") or []}


def insert_denied_tables(snapshot):
    """RLS tables that have policies, but none admitting INSERT for clients (TO authenticated / anon / public)."""
    relations = {str(r["id"]): r for r in snapshot.get("relations", [])
                 if r.get("schema") == "public" and r.get("kind") in ("r", "p") and r.get("rls")}
    with_policy, insertable = set(), set()
    for policy in snapshot.get("policies", []):
        table = str(policy.get("table_id"))
        with_policy.add(table)
        if policy.get("command") in ("a", "*") and policy.get("permissive", True) \
                and {"authenticated", "anon", "public"} & set(policy.get("roles") or []):
            insertable.add(table)
    return {relations[t]["name"] for t in with_policy - insertable if t in relations}


def declared(name, generated):
    """Return True when the generated types declare the given name."""
    return re.search(r"""(?:^|[\s{;,])["']?""" + re.escape(name) + r"""["']?\s*:\s*\{""", generated) is not None


def find_types_file(root, directories):
    """Locate the generated database types file."""
    # Web/Taro keep generated types under src/; the Expo scaffold writes them to the root `types/` directory.
    extra = [name for name in ("types",) if name not in directories and (root / name).is_dir()]
    for path in embed.iter_source_files(root, list(directories) + extra):
        try:
            text = path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        if re.search(r"export\s+type\s+Database\s*=", text) and "Tables:" in text and "CompositeTypes" in text:
            return path, text
    return None, None


def insert_select_blocked(snapshot):
    """Tables whose every SELECT policy calls a function that reads the same table.

    Such a function cannot see a row inserted by the same statement, so `insert().select()` fails RLS.
    """
    relations = {str(r["id"]): r["name"] for r in snapshot.get("relations", []) if r.get("schema") == "public"}
    sources = {str(f.get("id")): f.get("source") or "" for f in snapshot.get("functions", [])}
    selects = {}
    for policy in snapshot.get("policies", []):
        if policy.get("command") in ("r", "*") and policy.get("permissive", True):
            selects.setdefault(relations.get(str(policy.get("table_id"))), []).append(policy)
    blocked = set()
    for table, policies in selects.items():
        if not table:
            continue
        reads_self = re.compile(r"\bFROM\s+(?:public\.)?\"?" + re.escape(table) + r"\b", re.I)
        def direct(policy):
            expr = policy.get("using_expression") or ""
            for _ in range(5):
                expr = re.sub(r"\b[\w.]+\([^()]*\)", lambda m: "" if "auth.uid" not in m.group(0) or
                              m.group(0).startswith("auth.uid") else "", expr)
            return "auth.uid()" in expr or re.search(r"\btrue\b", expr, re.I) is not None

        def reads_same_table(policy):
            return any(reads_self.search(sources.get(str(fid), "")) for fid in policy.get("function_ids") or [])

        if all(not direct(p) and reads_same_table(p) for p in policies):
            blocked.add(table)
    return blocked


UID = r"(?:auth\.uid\(\)|\(\s*SELECT\s+auth\.uid\(\)(?:\s+AS\s+\w+)?\s*\))"
OWNER_CHECK = re.compile(
    r'^\(*\s*"?([A-Za-z0-9_]+)"?\s*=\s*' + UID + r'\s*\)*$'
    r'|^\(*\s*' + UID + r'\s*=\s*"?([A-Za-z0-9_]+)"?\s*\)*$', re.I)


AUTH_UID = re.compile(r"\bauth\s*\.\s*uid\s*\(\s*\)", re.I)
UID_GUARD = re.compile(r"\bauth\s*\.\s*(?:role|jwt)\s*\(\s*\)|\brequest\.jwt\.claim", re.I)
SQL_COMMENT = re.compile(r"--[^\n]*|/\*[\s\S]*?\*/")


def anon_uid_functions(snapshot):
    """Public functions anon may EXECUTE whose body reaches auth.uid() for a guest.

    The platform anon JWT carries sub="anon", so auth.uid() raises 22P02. Verified on PG15: a SQL body
    fails even behind `auth.role() = 'authenticated' AND ...`; plpgsql is safe only when an
    auth.role()/auth.jwt() check or an EXCEPTION handler runs before the first auth.uid() (not in DECLARE).
    """
    result = {}
    for function in snapshot.get("functions", []):
        if not function.get("in_scope") or not function.get("anon_execute"):
            continue
        body = SQL_COMMENT.sub(" ", function.get("source") or "")
        first = AUTH_UID.search(body)
        if not first:
            continue
        if (function.get("language") or "").lower() == "plpgsql":
            begin = re.search(r"\bBEGIN\b", body, re.I)
            if begin and first.start() > begin.start():
                rest = body[begin.end():]
                guard = UID_GUARD.search(rest)
                if re.search(r"\bEXCEPTION\s+WHEN\b", rest, re.I) or (
                        guard and guard.start() < AUTH_UID.search(rest).start()):
                    continue
        elif re.search(r"\bCASE\s+WHEN\b[^;]*?(?:" + UID_GUARD.pattern + ")", body[:first.start()], re.I):
            continue
        result[function["name"]] = function.get("arguments") or ""
    return result


def owner_columns_unfilled(snapshot):
    """Tables whose INSERT policies all require `col = auth.uid()` (no OR branch) while col has no
    DEFAULT and no BEFORE INSERT trigger can fill it: an insert that omits col always fails RLS."""
    relations = {str(r["id"]): r for r in snapshot.get("relations", []) if r.get("schema") == "public"}
    checks = {}
    for policy in snapshot.get("policies", []):
        if policy.get("command") not in ("a", "*") or not policy.get("permissive", True):
            continue
        expression = policy.get("check_expression") or (
            policy.get("using_expression") if policy.get("command") == "*" else None)
        checks.setdefault(str(policy.get("table_id")), []).append(expression or "")
    result = {}
    for table_id, expressions in checks.items():
        relation = relations.get(table_id)
        if not relation or relation.get("before_insert_trigger") or "column_defaults" not in relation:
            continue
        columns = set()
        for expression in expressions:
            if re.search(r"\bOR\b", expression, re.I):
                columns = set()
                break
            hit = None
            for part in re.split(r"\bAND\b", expression, flags=re.I):
                match = OWNER_CHECK.match(part.strip())
                if match:
                    hit = match.group(1) or match.group(2)
            if not hit:
                columns = set()
                break
            columns.add(hit)
        if len(columns) != 1:
            continue
        column = columns.pop()
        defaults = dict(zip(relation.get("columns") or [], relation.get("column_defaults") or []))
        if column in defaults and not defaults[column]:
            result[relation["name"]] = column
    return result


def insert_payload(text, body):
    """Object-literal text of an insert/upsert argument, or None when it cannot be read statically."""
    body = body.strip()
    if re.fullmatch(r"[A-Za-z_$][\w$]*", body):
        defined = re.search(r"(?:const|let|var)\s+" + re.escape(body) + r"\s*(?::[^=]+)?=\s*([\[{])", text)
        if not defined:
            return None
        start = defined.end() - 1
        close = {"{": "}", "[": "]"}[defined.group(1)]
        depth = 0
        for index in range(start, min(len(text), start + 4000)):
            depth += text[index] == defined.group(1)
            depth -= text[index] == close
            if depth == 0:
                body = text[start:index + 1]
                break
        else:
            return None
    if not body.startswith(("{", "[")) or "..." in body:
        return None
    return body


def check_source(path, text, types, functions, generated, blocked=(), owners=None, enums=None, insert_denied=(),
                 anon_uid=None):
    """Run every frontend rule against one source file."""
    findings = []
    for match in re.finditer(r"""\.from\s*\(\s*["'`]([A-Za-z0-9_]+)["'`]\s*\)\s*\.(insert|upsert)\s*\(""", text):
        column = (owners or {}).get(match.group(1))
        if not column:
            continue
        payload = insert_payload(text, balanced(text, match.end() - 1))
        payload_mentions = payload is not None and re.search(
            r"(?:^|[\s{,])[\"']?" + re.escape(column) + r"[\"']?\s*[:,}]", payload)
        if payload is not None and not payload_mentions:
            findings.append(finding(
                "INSERT_OWNER_NOT_FILLED",
                f"`.from('{match.group(1)}').{match.group(2)}()` omits '{column}', but every INSERT policy requires "
                f"`{column} = auth.uid()` and the column has no DEFAULT, so the insert always fails RLS. "
                f"Declare `{column} uuid NOT NULL DEFAULT auth.uid()` in a new migration, "
                f"or pass `{column}` in the payload.",
                path, text, match.start(), table=match.group(1), column=column))
    text = COMMENTS.sub(lambda m: " " * len(m.group(0)), text)
    for match in re.finditer(r"""\.from\s*\(\s*["'`]([A-Za-z0-9_]+)["'`]\s*\)\s*\.insert\s*\(""", text):
        if match.group(1) not in blocked:
            continue
        rest = text[match.end() - 1:]
        after = rest[len(balanced(rest, 0)) + 2:][:200]
        if re.match(r"\s*\.select\s*\(", after):
            findings.append(finding(
                "INSERT_SELECT_RLS",
                f"`.from('{match.group(1)}').insert().select()` fails RLS: every SELECT policy on "
                f"'{match.group(1)}' calls a helper that re-reads the table, which cannot see the new row. "
                "Add a direct SELECT policy such as `owner_id = auth.uid()`, or drop `.select()`.",
                path, text, match.start(), table=match.group(1)))
    for match in DETACHED_CLIENT.finditer(text):
        findings.append(finding(
            "SUPABASE_DETACHED_METHOD",
            f"`supabase.{match.group(1)}` is assigned or cast instead of called; the detached method loses "
            "`this` and throws \"Cannot read properties of undefined (reading 'rest')\". Call it directly; "
            "if the generated types lack the table/RPC, rerun `supabase gen types`.",
            path, text, match.start()))
    for match in ANON_SIGNIN.finditer(text):
        findings.append(finding(
            "ANON_SIGNIN_UNSUPPORTED",
            "请切换为真实登录注册方案，miaoda版本提供的Supabase不支持匿名登录（`supabase.auth.signInAnonymously()` "
            "必定返回 422 \"Anonymous sign-ins are disabled\"），参考login skill中如何处理匿名登录模块"
            "（`skill_action(skill=\"login\")`）。",
            path, text, match.start()))
    for match in RPC_CALL.finditer(text):
        name = match.group(1)
        if re.search(r"\.schema\s*\([^)]*\)\s*$", text[max(0, match.start() - 120):match.start()]):
            continue
        if functions is not None and name not in functions:
            findings.append(finding(
                "RPC_NOT_FOUND", f"RPC '{name}' is called but not deployed in schema public",
                path, text, match.start(), rpc=name))
        elif anon_uid and name in anon_uid:
            findings.append(finding(
                "ANON_RPC_AUTH_UID",
                f"RPC '{name}' calls auth.uid() and anon may EXECUTE it; the anon JWT's sub is \"anon\", so any call "
                f"made without a session fails with 22P02. In a new migration, start the plpgsql body with "
                f"`IF auth.role() IS DISTINCT FROM 'authenticated' THEN RETURN <empty>; END IF;` before any "
                f"auth.uid() (for a SQL body use `CASE WHEN auth.role() = 'authenticated' THEN auth.uid() END`), or "
                f"`REVOKE EXECUTE ON FUNCTION public.{name}({anon_uid[name]}) FROM anon, public;` and call it only "
                f"after login.", path, text, match.start(), rpc=name))
        elif generated is not None and not declared(name, generated):
            findings.append(finding(
                "GENERATED_TYPES_STALE",
                f"RPC '{name}' exists in the database but not in the generated types; rerun `supabase gen types`",
                path, text, match.start(), rpc=name))
    for match in LIKE_CALL.finditer(text):
        table = nearest_table(text, match.start())
        kind = types.get(table, {}).get(match.group(2), "")
        if ARRAY_OR_JSON.search(kind):
            findings.append(finding(
                "FILTER_TYPE_MISMATCH",
                f"`{match.group(1)}` on {table}.{match.group(2)} ({kind}) fails; use `.contains()` for arrays "
                "or `col->>key` for json", path, text, match.start(), table=table, column=match.group(2)))
    for match in OR_CALL.finditer(text):
        value, _ = embed.read_string_literal(text, match.end() - 1)
        body = value if value is not None else balanced(text, text.index("(", match.start()))
        table = nearest_table(text, match.start())
        for item in OR_LIKE.finditer(body):
            kind = types.get(table, {}).get(item.group(1), "")
            if ARRAY_OR_JSON.search(kind):
                findings.append(finding(
                    "FILTER_TYPE_MISMATCH",
                    f"`{item.group(1)}.{item.group(2)}` inside .or() on {table} ({kind}) returns an error; "
                    f"use `{item.group(1)}.cs.{{value}}` for arrays", path, text, match.start(),
                    table=table, column=item.group(1)))
    for match in WRITE_CALL.finditer(text):
        body = balanced(text, match.end() - 1, limit=2000)
        table = nearest_table(text, match.start())
        for item in BAD_VALUE.finditer(body):
            if item.group(2).startswith("{") and re.match(r"^json", types.get(table, {}).get(item.group(1), "")):
                continue
            findings.append(finding(
                "WRITE_VALUE_NOT_COLUMN",
                f"`.{match.group(1)}()` sets '{item.group(1)}' to an operator object or query builder; "
                "PostgREST stores plain values only. Use an RPC for increments and read-modify-write.",
                path, text, match.start(), column=item.group(1)))
    findings += column_compare(path, text, types)
    findings += or_embedded(path, text, types)
    findings += unknown_columns(path, text, types)
    findings += write_payloads(path, text, types, enums or {}, insert_denied)
    findings += enum_filters(path, text, types, enums or {})
    findings += month_end_dates(path, text, types)
    return findings


TABLE_WRITE = re.compile(r"""\.from\s*\(\s*["'`]([A-Za-z0-9_]+)["'`]\s*\)\s*\.(insert|upsert|update)\s*\(""")
KEY_VALUE = re.compile(r"""^(["']?)([A-Za-z_$][\w$]*)\1\s*:\s*([\s\S]*)$""")
STRING_VALUE = re.compile(r"""^(["'])((?:(?!\1)[^\\\n])*)\1$|^`([^`$\\]*)`$""")


def literal_string(value):
    """Return the string value when the expression is a plain literal."""
    match = STRING_VALUE.match(re.sub(r"\s+as\s+const$", "", value.strip()))
    return None if not match else match.group(2) if match.group(1) else match.group(3)


def resolve_payload(text, argument, offset):
    """Object literals passed to a write call (inline, array of objects, or the nearest `const x = {...}` / `[...]`)."""
    argument = re.sub(r"\s+as\s+[\w.<>\[\]| ]+$", "", argument.strip())
    if re.fullmatch(r"[A-Za-z_$][\w$]*", argument):
        definitions = list(re.compile(r"(?:const|let|var)\s+" + re.escape(argument) + r"\s*(?::[^=;]+)?=\s*([\[{])")
                           .finditer(text, max(0, offset - 4000), offset))
        if not definitions or FUNCTION_START.search(text, definitions[-1].end(), offset) \
                or re.search(r"\bdelete\s+" + re.escape(argument) + r"\b|\b" + re.escape(argument) + r"\s*=[^=]",
                             text[definitions[-1].end():offset]):
            return []
        start = definitions[-1].end() - 1
        opener = text[start]
        body = balanced_pair(text, start, opener, {"{": "}", "[": "]"}[opener])
        if body is None:
            return []
        argument = opener + body + {"{": "}", "[": "]"}[opener]
    if argument.startswith("["):
        return [part for part in split_args(argument[1:-1]) if part.startswith("{") and part.endswith("}")]
    return [argument] if argument.startswith("{") and argument.endswith("}") else []


def balanced_pair(text, start, opener, closer, limit=4000):
    """Return the index of the closer matching an opener."""
    depth, quote, index = 0, None, start
    while index < min(len(text), start + limit):
        char = text[index]
        if quote:
            if char == "\\":
                index += 2
                continue
            if char == quote:
                quote = None
        elif char in "\"'`":
            quote = char
        elif char == opener:
            depth += 1
        elif char == closer:
            depth -= 1
            if depth == 0:
                return text[start + 1:index]
        index += 1
    return None


def object_entries(literal):
    """Explicit top-level `key: value` / shorthand entries of an object literal; spreads and computed keys skipped."""
    entries = []
    for part in split_args(literal[1:-1]):
        if not part or part.startswith(("...", "[")):
            continue
        pair = KEY_VALUE.match(part)
        if pair:
            entries.append((pair.group(2), pair.group(3).strip()))
        elif re.fullmatch(r"[A-Za-z_$][\w$]*", part):
            entries.append((part, None))
    return entries


def enum_labels(enums, kind):
    """Return the labels declared for an enum type."""
    return enums.get(kind) if kind and not kind.endswith("[]") else None


def write_payloads(path, text, types, enums, insert_denied):
    """Literal insert/upsert/update payloads: keys the table lacks (PGRST204), enum values the type lacks (22P02),
    and inserts into tables with no INSERT policy for signed-in users (42501)."""
    findings, denied_seen = [], set()
    for match in TABLE_WRITE.finditer(text):
        table, method = match.group(1), match.group(2)
        if re.search(r"\.schema\s*\([^)]*\)\s*$", text[max(0, match.start() - 120):match.start()]):
            continue
        if method != "update" and table in insert_denied and table not in denied_seen:
            denied_seen.add(table)
            findings.append(finding(
                "INSERT_NO_POLICY",
                f"`.from('{table}').{method}()` always fails with 42501 "
                f"\"new row violates row-level security policy\": "
                f"RLS is on and no INSERT (or ALL) policy on '{table}' applies to authenticated users. Add an INSERT "
                f"policy in a new migration, or move the write into a SECURITY DEFINER RPC / Edge Function.",
                path, text, match.start(), table=table))
        columns = types.get(table)
        if not columns:
            continue
        arguments = split_args(balanced(text, match.end() - 1, limit=4000))
        for literal in resolve_payload(text, arguments[0] if arguments else "", match.start()):
            for key, value in object_entries(literal):
                if key not in columns:
                    findings.append(finding(
                        "PAYLOAD_COLUMN_NOT_FOUND",
                        f"`.{method}()` on {table} sets '{key}', but the table has no such column (PostgREST returns "
                        f"PGRST204 \"Could not find the '{key}' column\"). Add it in a migration or drop the key.",
                        path, text, match.start(), table=table, column=key))
                    continue
                labels = enum_labels(enums, columns[key])
                string = literal_string(value) if value else None
                if labels and string is not None and string not in labels:
                    findings.append(finding(
                        "ENUM_VALUE_INVALID",
                        f"`.{method}()` sets {table}.{key} to '{string}', which is not a value of enum "
                        f"{columns[key]} ({', '.join(labels)}); PostgreSQL returns 22P02. Use an existing label or "
                        f"`ALTER TYPE {columns[key]} ADD VALUE '{string}'` in a new migration.",
                        path, text, match.start(), table=table, column=key, value=string))
    return findings


ENUM_EQ = re.compile(r"""\.(eq|neq)\s*\(\s*["'`]([A-Za-z_][A-Za-z0-9_]*)["'`]\s*,\s*(["'`][^"'`\n$]*["'`])\s*\)""")
ENUM_IN = re.compile(r"""\.in\s*\(\s*["'`]([A-Za-z_][A-Za-z0-9_]*)["'`]\s*,\s*\[([^\]]*)\]\s*\)""")


def enum_filters(path, text, types, enums):
    """`.eq('status', 'x')` / `.in('status', [...])` with a literal that the column's enum type lacks (22P02)."""
    findings = []
    candidates = [(m, m.group(2), [m.group(3)]) for m in ENUM_EQ.finditer(text)]
    candidates += [(m, m.group(1), split_args(m.group(2))) for m in ENUM_IN.finditer(text)]
    for match, column, values in candidates:
        table = query_table(text, match.start())
        labels = enum_labels(enums, types.get(table, {}).get(column))
        if not labels or referenced(text, match):
            continue
        for value in values:
            string = literal_string(value)
            if string is not None and string not in labels:
                findings.append(finding(
                    "ENUM_VALUE_INVALID",
                    f"Filter on {table}.{column} uses '{string}', which is not a value of enum "
                    f"{types[table][column]} ({', '.join(labels)}); the whole query fails with 22P02.",
                    path, text, match.start(), table=table, column=column, value=string))
    return findings


MONTH_END = re.compile(
    r"""\.(lte|lt|eq)\s*\(\s*["'`]([A-Za-z_][A-Za-z0-9_]*)["'`]\s*,\s*`[^`]*\$\{[^}`]+\}-(29|30|31)(?:T[^`]*)?`\s*\)""")


def month_end_dates(path, text, types):
    """`.lte('date', `${month}-31`)`: invalid for shorter months (22008 "date/time field value out of range")."""
    findings = []
    for match in MONTH_END.finditer(text):
        table = query_table(text, match.start())
        kind = types.get(table, {}).get(match.group(2), "")
        if not re.match(r"^(date|timestamp)", kind):
            continue
        findings.append(finding(
            "MONTH_END_DATE",
            f"`.{match.group(1)}('{match.group(2)}', `...-{match.group(3)}`)` builds a date that does not exist in "
            f"shorter months, so the query fails with 22008. Filter with `.lt('{match.group(2)}', <first day of next "
            f"month>)` instead.", path, text, match.start(), table=table, column=match.group(2)))
    return findings


def query_source(text, offset):
    """`.from()` argument of the query this filter belongs to: (kind, name, query offset) with kind 'table' for a
    literal or 'variable' for an identifier; None after `.rpc()`, `storage.from()` or a new function."""
    starts = list(QUERY_START.finditer(text, 0, offset))
    if not starts or FUNCTION_START.search(text, starts[-1].end(), offset) \
            or re.search(r"\bstorage\s*$", text[max(0, starts[-1].start() - 30):starts[-1].start()]):
        return None
    start = starts[-1].start()
    table = FROM_CALL.match(text, start)
    if table:
        return "table", table.group(1), start
    variable = FROM_VARIABLE.match(text, start)
    return ("variable", variable.group(1), start) if variable else None


def query_table(text, offset):
    """Literal table of the query this filter belongs to; None after `.rpc()`, a dynamic `.from()` or a new function."""
    source = query_source(text, offset)
    return source[1] if source and source[0] == "table" else None


def referenced(text, match):
    """The filter targets an embedded table via `referencedTable` / `foreignTable`."""
    rest = balanced(text, text.index("(", match.start()), limit=300)
    return re.search(r"\b(?:referencedTable|foreignTable)\b", rest) is not None


def unknown_columns(path, text, types):
    """Filters and `.order()` on a column the table does not have (PostgREST 42703 / PGRST100)."""
    findings, seen = [], set()
    for match in COLUMN_ARG.finditer(text):
        table = query_table(text, match.start())
        columns = types.get(table)
        column = match.group(2)
        if not columns or column in columns or (table, column) in seen:
            continue
        if referenced(text, match):
            continue
        seen.add((table, column))
        findings.append(finding(
            "COLUMN_NOT_FOUND",
            f"`.{match.group(1)}('{column}')` on {table}: the table has no column '{column}' (PostgREST returns "
            f"42703). Add it in a migration and regenerate types, or use an existing column.",
            path, text, match.start(), table=table, column=column))
    return findings


def or_embedded(path, text, types):
    """`.or()` filters that address `table.column` without `referencedTable`."""
    findings = []
    for match in OR_CALL.finditer(text):
        table = nearest_table(text, match.start())
        columns = types.get(table)
        if not columns:
            continue
        value, end = embed.read_string_literal(text, match.end() - 1)
        if value is None:
            body = balanced(text, text.index("(", match.start()))
            quoted = re.match(r"\s*`([\s\S]*)`", body)
            value, rest = (quoted.group(1), body[quoted.end():]) if quoted else (body, "")
        else:
            rest = text[end:end + 200]
        if re.match(r"\s*,\s*\{[^}]*\b(?:referencedTable|foreignTable)\b", rest):
            continue
        for item in OR_EMBEDDED.finditer(value):
            other, column = item.group(1), item.group(2)
            if other in columns or other not in types or column not in types[other]:
                continue
            findings.append(finding(
                "OR_EMBEDDED_COLUMN",
                f"`.or('{other}.{column}.{item.group(3)}...')` on {table} names an embedded table's column; PostgREST "
                f"rejects it (PGRST100). Use `.or('{column}.{item.group(3)}...', {{ referencedTable: '{other}' }})` "
                f"with `{other}!inner(...)` in the select to filter parent rows, or filter {other} in an RPC.",
                path, text, match.start(), table=table, embedded=other, column=column))
            break
    return findings


def column_compare(path, text, types):
    """Filters whose value is the name of another non-text column on the same table."""
    findings = []

    def check(table, column, operator, other, offset):
        columns = types.get(table, {})
        kind = columns.get(column, "")
        if other != column and other in columns and NON_TEXT.match(kind):
            findings.append(finding(
                "FILTER_COLUMN_COMPARE",
                f"`{operator}('{column}', '{other}')` on {table} compares {column} ({kind}) to the string "
                f"'{other}', not to column {other}; PostgREST cannot compare two columns. Use an RPC or a view "
                f"that filters `{column} {'<=' if operator == 'lte' else operator} {other}` in SQL.",
                path, text, offset, table=table, column=column, other_column=other))

    for match in COMPARE_CALL.finditer(text):
        table = nearest_table(text, match.start())
        if table:
            check(table, match.group(2), match.group(1), match.group(3), match.start())
    for match in OR_CALL.finditer(text):
        table = nearest_table(text, match.start())
        if not table:
            continue
        value, _ = embed.read_string_literal(text, match.end() - 1)
        body = value if value is not None else balanced(text, text.index("(", match.start()))
        for item in OR_COMPARE.finditer(body):
            check(table, item.group(1), item.group(2), item.group(3), match.start())
    return findings


def insert_buckets(policies):
    """Buckets a client role may upload to: a set of names, or None when a policy covers every bucket."""
    buckets = set()
    for policy in policies or []:
        if policy.get("command") not in ("a", "*") or not policy.get("permissive", True):
            continue
        if not {"authenticated", "anon", "public"} & set(policy.get("roles") or []):
            continue
        expression = policy.get("check_expression") or (
            policy.get("using_expression") if policy.get("command") == "*" else None) or ""
        if "bucket_id" not in expression:
            return None
        for match in BUCKET_IDS.finditer(expression):
            if match.group(1) or match.group(2):
                buckets.add(match.group(1) or match.group(2))
            else:
                buckets.update(re.findall(r"'([^']+)'", match.group(3) or match.group(4)))
    return buckets


STRING_CONST = re.compile(
    r"""\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::\s*string)?\s*="""
    r"""\s*["'`]([a-z0-9][a-z0-9_.-]*)["'`]""")
HELPER_DEF = re.compile(
    r"(?:\bfunction\s+([A-Za-z_$][\w$]*)\s*(?:<[^>]*>)?\s*\(|\b(?:const|let)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*"
    r"(?:async\s*)?(?:<[^>]*>)?\s*\()")


def split_args(body):
    """Top-level comma-separated arguments of a call body."""
    parts, depth, start, quote = [], 0, 0, None
    for index, char in enumerate(body):
        if quote:
            if char == quote and body[index - 1] != "\\":
                quote = None
        elif char in "\"'`":
            quote = char
        elif char in "([{":
            depth += 1
        elif char in ")]}":
            depth -= 1
        elif char == "," and depth == 0:
            parts.append(body[start:index])
            start = index + 1
    parts.append(body[start:])
    return [part.strip() for part in parts]


def helper_param(text, variable, offset):
    """(helper, param index, destructured key or None) when `variable` used at offset is a parameter of the
    enclosing helper function; None otherwise."""
    definitions = list(HELPER_DEF.finditer(text, 0, offset))
    if not definitions:
        return None
    definition = definitions[-1]
    name = definition.group(1) or definition.group(2)
    params = split_args(balanced(text, definition.end() - 1, limit=600))
    body = text[definition.end():offset]
    for index, param in enumerate(params):
        param_name = re.match(r"[A-Za-z_$][\w$]*", param)
        if param_name and param_name.group(0) == variable:
            return name, index, None
        destructured = re.match(r"\{([^}]*)\}", param)
        if destructured and re.search(r"\b" + re.escape(variable) + r"\b", destructured.group(1)):
            return name, index, variable
        defaulted = re.search(
            r"\{[^}]*\b" + re.escape(variable) + r"\b[^}]*\}\s*=\s*"
            + re.escape(param_name.group(0)) + r"\b", body)
        if param_name and defaulted:
            return name, index, variable
    return None


def helper_arguments(text, name, index, key, constants):
    """Literal (or constant) values passed to helper `name` at param `index` (or its `key:` property).

    Returns [(value, offset)]; values come from literals or from project-wide string constants.
    """
    values = []
    for call in re.finditer(r"(?<![\w$.])" + re.escape(name) + r"\s*(?:<[^>()]*>)?\s*\(", text):
        head = text[max(0, call.start() - 40):call.start()]
        if HELPER_DEF.match(text, max(0, call.start() - 40)) or re.search(r"function\s*$", head[-12:]):
            continue
        args = split_args(balanced(text, call.end() - 1, limit=600))
        if index >= len(args):
            continue
        if key:
            value = re.search(r"\b" + re.escape(key) + r"\s*:\s*" + BUCKET, args[index])
        else:
            value = re.fullmatch(BUCKET, args[index])
        if value and (value.group(1) or constants.get(value.group(2))):
            values.append((value.group(1) or constants.get(value.group(2)), call.start()))
    return values


def helper_bucket_sources(texts):
    """Upload helpers whose bucket comes from a parameter: name -> (param index, object key or None)."""
    helpers = {}
    for text in texts.values():
        for match in STORAGE_UPLOAD.finditer(text):
            source = match.group(2) and helper_param(text, match.group(2), match.start())
            if source:
                helpers[source[0]] = source[1:]
    return helpers


def helper_table_columns(texts):
    """Query helpers whose `.from()` table is a parameter: name -> (param index, key, {column: filter method})."""
    helpers = {}
    for text in texts.values():
        for match in COLUMN_ARG.finditer(text):
            source = query_source(text, match.start())
            if not source or source[0] != "variable" or referenced(text, match):
                continue
            helper = helper_param(text, source[1], source[2])
            if helper:
                helpers.setdefault(helper[0], (helper[1], helper[2], {}))[2].setdefault(match.group(2), match.group(1))
    return helpers


def helper_unknown_columns(path, text, types, helpers, constants):
    """Calls like `companyOrGlobal('industry_benchmarks', ...)` whose helper filters on a column the table lacks."""
    findings, seen = [], set()
    for name, (index, key, columns) in helpers.items():
        for table, offset in helper_arguments(text, name, index, key, constants):
            known = types.get(table)
            for column, method in columns.items():
                if not known or column in known or (table, column) in seen:
                    continue
                seen.add((table, column))
                findings.append(finding(
                    "COLUMN_NOT_FOUND",
                    f"`{name}('{table}', ...)` runs `.{method}('{column}')` inside {name}, but {table} has no column "
                    f"'{column}' (PostgREST returns 42703). Add the column in a migration and regenerate types, or "
                    f"stop passing '{table}' to {name}.", path, text, offset, table=table, column=column, helper=name))
    return findings


def bucket_uploads(path, text, policies, constants=None, helpers=None):
    """Client uploads to a bucket that no storage.objects INSERT policy admits (403 on upload).

    The bucket may be a literal, a constant (project-wide), a storage handle or an upload-helper argument."""
    allowed = insert_buckets(policies)
    if allowed is None:
        return []
    text = COMMENTS.sub(lambda m: " " * len(m.group(0)), text)
    constants = dict(constants or {}, **dict(STRING_CONST.findall(text)))

    def bucket_of(match):
        return match.group(1) or constants.get(match.group(2))

    uploads = [(bucket_of(m), m.group(3) + "()", m.start()) for m in STORAGE_UPLOAD.finditer(text)]
    for handle in STORAGE_HANDLE.finditer(text):
        for call in re.finditer(r"\b" + re.escape(handle.group(1)) + r"\s*\.\s*(upload|createSignedUploadUrl)\s*\(",
                                text[handle.end():]):
            uploads.append((bucket_of(handle), call.group(1) + "()", handle.end() + call.start()))
    # Scaffold dropzone hook: `useSupabaseUpload({ bucketName: 'avatars', ... })`.
    for hook in re.finditer(r"""\buseSupabaseUpload\s*\(\s*\{[^}]*?\bbucketName\s*:\s*""" + BUCKET, text):
        uploads.append((bucket_of(hook), "upload() via useSupabaseUpload", hook.start()))
    for name, (index, key) in (helpers or {}).items():
        for bucket, offset in helper_arguments(text, name, index, key, constants):
            uploads.append((bucket, f"upload() via {name}", offset))
    findings, seen = [], set()
    for bucket, method, offset in uploads:
        if not bucket or bucket in allowed or bucket in seen:
            continue
        seen.add(bucket)
        findings.append(finding(
            "STORAGE_UPLOAD_NO_INSERT_POLICY",
            f"`storage.from('{bucket}').{method}` has no storage.objects INSERT policy for bucket '{bucket}', so "
            f"every upload fails with 403 (new row violates row-level security policy). Add one in a new migration, "
            f"e.g. `CREATE POLICY \"{bucket} upload\" ON storage.objects FOR INSERT TO authenticated WITH CHECK "
            f"(bucket_id = '{bucket}');` (plus SELECT/UPDATE policies if you read back or use upsert).",
            path, text, offset, bucket=bucket))
    return findings


def check_edge_function(path, text, types=None):
    """Run the Edge Function rules against one function source."""
    findings = []
    text = COMMENTS.sub(lambda m: " " * len(m.group(0)), text)
    findings += column_compare(path, text, types or {})
    findings += or_embedded(path, text, types or {})
    findings += unknown_columns(path, text, types or {})
    for match in GET_USER.finditer(text):
        argument = balanced(text, match.end() - 1, limit=400).strip()
        expression = argument
        if re.fullmatch(r"[A-Za-z_$][\w$]*", argument):
            defined = re.search(
                r"(?:const|let|var)\s+" + re.escape(argument) + r"\s*(?::\s*[\w| ]+)?=\s*([^;\n]+)", text)
            expression = defined.group(1).strip() if defined else ""
        if RAW_HEADER.match(expression):
            findings.append(finding(
                "EDGE_AUTH_BEARER_PREFIX",
                "`auth.getUser()` receives the whole Authorization header; strip 'Bearer ' first or every call "
                "returns no user (401)", path, text, match.start()))
    return findings


def check_project(root, directories, snapshot):
    """Return (findings, counters) for frontend files and supabase/functions/**."""
    root = Path(root).resolve()
    types = column_types(snapshot)
    functions = {f["name"] for f in snapshot.get("functions", []) if f.get("in_scope")}
    types_path, generated = find_types_file(root, directories)
    blocked = insert_select_blocked(snapshot)
    owners = owner_columns_unfilled(snapshot)
    enums = enum_types(snapshot)
    insert_denied = insert_denied_tables(snapshot)
    anon_uid = anon_uid_functions(snapshot)
    findings, files = [], 0
    if generated is not None:
        for relation in snapshot.get("relations", []):
            if relation.get("schema") == "public" and relation.get("kind") in ("r", "p", "v", "m") \
                    and not declared(relation["name"], generated):
                findings.append(embed.finding(
                    "GENERATED_TYPES_STALE", "error",
                    f"Table '{relation['name']}' is missing from the generated types; rerun `supabase gen types`",
                    file=str(types_path.relative_to(root)), table=relation["name"]))
    sources = {}
    for path in embed.iter_source_files(root, directories):
        if path == types_path:
            continue
        try:
            sources[path] = path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
    for path, text in sources.items():
        files += 1
        client_file = "supabase/functions" not in path.as_posix()
        findings += check_source(str(path.relative_to(root)), text, types, functions, generated, blocked, owners,
                                 enums, insert_denied if client_file else (), anon_uid if client_file else None)
    # Edge Functions upload with the service-role key, which bypasses storage RLS.
    client = {path: COMMENTS.sub(lambda m: " " * len(m.group(0)), text)
              for path, text in sources.items() if "supabase/functions" not in path.as_posix()}
    constants = {name: value for text in client.values() for name, value in STRING_CONST.findall(text)}
    table_helpers = helper_table_columns(client)
    for path, text in client.items():
        findings += helper_unknown_columns(str(path.relative_to(root)), text, types, table_helpers,
                                           dict(constants, **dict(STRING_CONST.findall(text))))
    if "storage_policies" in snapshot and client:
        helpers = helper_bucket_sources(client)
        for path, text in client.items():
            findings += bucket_uploads(str(path.relative_to(root)), text, snapshot["storage_policies"],
                                       constants, helpers)
    edge_root = root / "supabase" / "functions"
    if edge_root.is_dir():
        for path in sorted(edge_root.rglob("*.ts")):
            files += 1
            text = path.read_text(encoding="utf-8", errors="replace")
            findings += check_edge_function(str(path.relative_to(root)), text, types)
    return findings, {"code_files": files, "types_file": str(types_path.relative_to(root)) if types_path else None}
