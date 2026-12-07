#!/usr/bin/env python3
"""Post-push database checks: native lint, RLS checks, and PostgREST embeds.

Python 3.9+, standard library only. Exit: 0 no blocking findings, 1 findings,
2 incomplete execution. No migrations, policy changes, or application writes.
"""

import argparse
import csv
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from collections import defaultdict, deque
from datetime import datetime, timezone
from pathlib import Path

try:
    import postgrest_embed_check as postgrest_embed
    import frontend_code_check as code_check
except ImportError:
    postgrest_embed = code_check = None

VERSION = 1
LIMITATIONS = [
    "Checks the deployed database after push, not pending migration files.",
    "Policy cycles are structural risks for the listed roles, not proof of a runtime 42P17.",
    "Function bodies, view expansion and dynamic SQL are not traversed by the custom cycle check.",
    "PostgREST embed checks scan literal frontend query chains and the deployed catalog; "
    "dynamic selects and pending migrations are not covered.",
    "Static checks do not replace feature and permission tests with real user sessions.",
]


def literal(value):
    """Quote a string as a PostgreSQL E-string literal."""
    return "E'" + value.replace("\\", "\\\\").replace("'", "''") + "'"


def catalog_sql(schemas):
    """Build the catalog SQL that feeds the structural checks."""
    scope = "ARRAY[" + ",".join(literal(s) for s in schemas) + "]::text[]"
    # Read relation OIDs from PostgreSQL's parsed policy expressions. Unlike
    # FROM/JOIN text matching, this retains quoted names, comma joins and schemas.
    return f"""
WITH scope AS (SELECT {scope} AS names),
rels AS (
  SELECT c.oid::text AS id, n.nspname AS schema, c.relname AS name,
    c.relkind::text AS kind, c.relrowsecurity AS rls,
    c.relforcerowsecurity AS force_rls, pg_get_userbyid(c.relowner) AS owner,
    coalesce(c.reloptions, ARRAY[]::text[]) AS options,
    ARRAY(
      SELECT a.attname FROM pg_attribute a
      WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
      ORDER BY a.attnum
    ) AS columns,
    ARRAY(
      SELECT format_type(a.atttypid, a.atttypmod) FROM pg_attribute a
      WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
      ORDER BY a.attnum
    ) AS column_types,
    ARRAY(
      SELECT coalesce(pg_get_expr(d.adbin,d.adrelid),'') FROM pg_attribute a
      LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
      WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
      ORDER BY a.attnum
    ) AS column_defaults,
    EXISTS(SELECT 1 FROM pg_trigger t WHERE t.tgrelid=c.oid AND NOT t.tgisinternal
      AND (t.tgtype::int & 7)=7) AS before_insert_trigger,
    ARRAY(
      SELECT a.attname FROM pg_attribute a
      WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
        AND NOT has_column_privilege((SELECT oid FROM pg_roles WHERE rolname='authenticated'),
          c.oid, a.attnum, 'SELECT')
      ORDER BY a.attnum
    ) AS select_denied_authenticated
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname=ANY((SELECT names FROM scope)::text[]) AND c.relkind IN ('r','p','v','m')
),
pols AS (
  SELECT p.oid::text AS id, p.polrelid::text AS table_id, p.polname AS name,
    p.polcmd::text AS command, p.polpermissive AS permissive,
    ARRAY(SELECT CASE WHEN rid=0 THEN 'public' ELSE pg_get_userbyid(rid) END
      FROM unnest(p.polroles) rid) AS roles,
    pg_get_expr(p.polqual,p.polrelid) AS using_expression,
    pg_get_expr(p.polwithcheck,p.polrelid) AS check_expression,
    ARRAY(SELECT DISTINCT m[1] FROM regexp_matches(coalesce(p.polqual::text,''),
      ':relid ([0-9]+)', 'g') m) AS select_relids,
    coalesce(p.polqual::text LIKE '%SUBLINK%',false) AS has_sublink,
    ARRAY(SELECT DISTINCT d.refobjid::text FROM pg_depend d
      WHERE d.classid='pg_policy'::regclass AND d.objid=p.oid
        AND d.refclassid='pg_proc'::regclass) AS function_ids
  FROM pg_policy p JOIN rels r ON r.id=p.polrelid::text
),
trigs AS (
  SELECT t.oid::text AS id, t.tgrelid::text AS table_id, t.tgname AS name,
    t.tgfoid::text AS function_id, t.tgtype::int AS type
  FROM pg_trigger t JOIN rels r ON r.id=t.tgrelid::text WHERE NOT t.tgisinternal
),
storage_pols AS (
  SELECT p.polname AS name, p.polcmd::text AS command, p.polpermissive AS permissive,
    ARRAY(SELECT CASE WHEN rid=0 THEN 'public' ELSE pg_get_userbyid(rid) END
      FROM unnest(p.polroles) rid) AS roles,
    pg_get_expr(p.polqual,p.polrelid) AS using_expression,
    pg_get_expr(p.polwithcheck,p.polrelid) AS check_expression
  FROM pg_policy p WHERE p.polrelid=to_regclass('storage.objects')
),
auth_trigs AS (
  SELECT t.tgname AS name, t.tgtype::int AS type, p.proname AS function, p.prosecdef AS definer,
    p.prosrc AS source
  FROM pg_trigger t JOIN pg_proc p ON p.oid=t.tgfoid
  WHERE t.tgrelid=to_regclass('auth.users') AND NOT t.tgisinternal
),
funcs AS (
  SELECT p.oid::text AS id, n.nspname AS schema, p.proname AS name,
    pg_get_function_identity_arguments(p.oid) AS arguments,
    p.prosecdef AS definer, coalesce(p.proconfig,ARRAY[]::text[]) AS config, p.prosrc AS source,
    n.nspname=ANY((SELECT names FROM scope)::text[]) AS in_scope, l.lanname AS language,
    CASE WHEN to_regrole('anon') IS NULL THEN false
      ELSE has_function_privilege(to_regrole('anon'), p.oid, 'EXECUTE') END AS anon_execute
  FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace JOIN pg_language l ON l.oid=p.prolang
  WHERE p.prokind='f' AND (n.nspname=ANY((SELECT names FROM scope)::text[])
    OR p.oid::text IN (SELECT unnest(function_ids) FROM pols)
    OR p.oid::text IN (SELECT function_id FROM trigs))
),
role_info AS (
  SELECT oid::text AS id, rolname AS name, rolsuper AS superuser,
    rolbypassrls AS bypass_rls, rolinherit AS inherits FROM pg_roles
),
memberships AS (
  SELECT pg_get_userbyid(m.member) AS member, pg_get_userbyid(m.roleid) AS role,
    coalesce((to_jsonb(m)->>'inherit_option')::boolean,r.rolinherit) AS inherits
  FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.member
),
enums AS (
  SELECT format_type(t.oid, NULL) AS name, array_agg(e.enumlabel ORDER BY e.enumsortorder) AS labels
  FROM pg_type t JOIN pg_enum e ON e.enumtypid=t.oid GROUP BY t.oid
),
auth_users_null_tokens AS (
  -- Seed SQL that INSERTs auth.users directly leaves these NOT-NULL-in-GoTrue string columns NULL;
  -- Auth then fails every login/signup for that email with 500 "Scan error ... converting NULL".
  -- Dynamic SQL so a project without auth.users (or with older columns) does not break the catalog.
  SELECT CASE WHEN to_regclass('auth.users') IS NULL
    OR NOT has_table_privilege(to_regclass('auth.users'), 'SELECT') THEN NULL ELSE (xpath('/row/r/text()', query_to_xml(
    'SELECT jsonb_build_object(''count'', count(*), ''emails'', coalesce(jsonb_agg(email) FILTER (WHERE rn<=5), ''[]''))::text AS r'
    ' FROM (SELECT u.email, row_number() OVER () AS rn FROM auth.users u, to_jsonb(u) j'
    ' WHERE EXISTS (SELECT 1 FROM unnest(ARRAY[''confirmation_token'',''recovery_token'',''email_change_token_new'','
    '''email_change'',''email_change_token_current'',''phone_change'',''phone_change_token'',''reauthentication_token''])'
    ' k WHERE j ? k AND j->>k IS NULL)) x', false, true, '')))[1]::text::jsonb END AS info
),
foreign_keys AS (
  SELECT c.oid::text AS id, c.conrelid::text AS table_id, c.conname AS name,
    c.confrelid::text AS target_table_id, c.conkey AS columns,
    ARRAY(SELECT a.attname FROM unnest(c.conkey) WITH ORDINALITY k(num,pos)
      JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=k.num ORDER BY k.pos) AS column_names,
    ARRAY(SELECT a.attname FROM unnest(c.confkey) WITH ORDINALITY k(num,pos)
      JOIN pg_attribute a ON a.attrelid=c.confrelid AND a.attnum=k.num ORDER BY k.pos) AS target_column_names
  FROM pg_constraint c JOIN rels r ON r.id=c.conrelid::text WHERE c.contype='f'
),
index_info AS (
  SELECT i.indexrelid::text AS id, i.indrelid::text AS table_id, am.amname AS method,
    i.indisvalid AS valid, i.indisready AS ready, i.indpred IS NOT NULL AS partial,
    ARRAY(SELECT k.num FROM unnest(i.indkey::smallint[]) WITH ORDINALITY k(num,pos)
      WHERE k.pos<=i.indnkeyatts ORDER BY k.pos) AS columns
  FROM pg_index i JOIN rels r ON r.id=i.indrelid::text
  JOIN pg_class c ON c.oid=i.indexrelid JOIN pg_am am ON am.oid=c.relam
)
SELECT jsonb_build_object(
  'format_version',1,'schemas',(SELECT names FROM scope),
  'existing_schemas',(SELECT coalesce(jsonb_agg(nspname),'[]') FROM pg_namespace
    WHERE nspname=ANY((SELECT names FROM scope)::text[])),
  'relations',(SELECT coalesce(jsonb_agg(to_jsonb(r)),'[]') FROM rels r),
  'policies',(SELECT coalesce(jsonb_agg(to_jsonb(p)),'[]') FROM pols p),
  'functions',(SELECT coalesce(jsonb_agg(to_jsonb(f)),'[]') FROM funcs f),
  'triggers',(SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]') FROM trigs t),
  'auth_user_triggers',(SELECT coalesce(jsonb_agg(to_jsonb(a)),'[]') FROM auth_trigs a),
  'auth_users_null_tokens',(SELECT info FROM auth_users_null_tokens),
  'enums',(SELECT coalesce(jsonb_agg(to_jsonb(e)),'[]') FROM enums e),
  'storage_policies',(SELECT coalesce(jsonb_agg(to_jsonb(s)),'[]') FROM storage_pols s),
  'roles',(SELECT coalesce(jsonb_agg(to_jsonb(r)),'[]') FROM role_info r),
  'memberships',(SELECT coalesce(jsonb_agg(to_jsonb(m)),'[]') FROM memberships m),
  'foreign_keys',(SELECT coalesce(jsonb_agg(to_jsonb(f)),'[]') FROM foreign_keys f),
  'indexes',(SELECT coalesce(jsonb_agg(to_jsonb(i)),'[]') FROM index_info i)
) AS snapshot;
"""


def json_values(text):
    """Yield every JSON object embedded in CLI output."""
    decoder = json.JSONDecoder()
    for offset, char in enumerate(text):
        if char in "[{":
            try:
                value, _ = decoder.raw_decode(text[offset:])
                yield value
            except ValueError:
                continue


AUTH_CALL = re.compile(r"(?<![\w.\"])(uid|role|jwt|email)\(\)")


def parse_snapshot(stdout):
    """Parse the CLI catalog output into one snapshot mapping."""
    for value in json_values(stdout):
        if isinstance(value, dict) and "data" in value:
            value = value["data"]
        if isinstance(value, list) and len(value) == 1:
            value = value[0]
        if isinstance(value, dict) and "snapshot" in value:
            value = value["snapshot"]
        if isinstance(value, str):
            try:
                value = json.loads(value)
            except ValueError:
                continue
        if isinstance(value, dict) and value.get("format_version") == VERSION:
            for name in ["schemas", "existing_schemas", "relations", "policies",
                         "functions", "roles", "memberships", "foreign_keys", "indexes"]:
                if not isinstance(value.get(name), list):
                    raise ValueError("Invalid catalog snapshot field: " + name)
            # pg_get_expr drops the schema of functions on search_path (Supabase includes auth), so
            # `auth.uid()` comes back as `uid()`; restore it for the text-based policy checks.
            for policy in value["policies"]:
                for key in ("using_expression", "check_expression"):
                    if policy.get(key):
                        policy[key] = AUTH_CALL.sub(r"auth.\1()", policy[key])
            return value
    raise ValueError("CLI did not return a supported catalog snapshot")


def finding(code, severity, message, **evidence):
    """Build a single finding record."""
    return dict(code=code, severity=severity, message=message, **evidence)


def native_result(returncode, stdout, stderr):
    """Normalize the native `supabase db lint` result."""
    result = {"status": "incomplete", "returncode": returncode, "findings": []}
    parsed = False
    for value in json_values(stdout):
        if not isinstance(value, list) or not all(
            isinstance(row, dict) and isinstance(row.get("issues"), list) for row in value
        ):
            continue
        parsed = True
        for row in value:
            for issue in row["issues"]:
                if not isinstance(issue, dict) or not isinstance(issue.get("level"), str):
                    result["error"] = "Unsupported native lint issue format"
                    return result
                level = issue["level"].lower()
                severity = "error" if level.startswith(("error", "fatal", "panic")) else "warning"
                result["findings"].append(finding(
                    "NATIVE_DB_LINT", severity, issue.get("message", "Native lint finding"),
                    function=row.get("function"), detail=issue,
                ))
        break
    clean_message = "no schema errors found" in (stdout + "\n" + stderr).lower()
    if returncode != 0:
        # A nonzero exit may also be a connection/extension/CLI failure, even if
        # partial findings were emitted. Never mark a partial run as complete.
        result["error"] = (stderr or stdout or "Native lint failed")[-6000:]
    elif parsed or clean_message:
        result["status"] = "findings" if result["findings"] else "passed"
    else:
        result["error"] = "Unrecognized native lint output; cannot confirm completion"
        result["output"] = (stdout + "\n" + stderr)[-6000:]
    return result


def inherited_roles(role, memberships):
    """Expand a role to itself plus every role it inherits."""
    graph = defaultdict(set)
    for row in memberships:
        if row["inherits"]:
            graph[row["member"]].add(row["role"])
    seen, pending = {role}, [role]
    while pending:
        for parent in graph[pending.pop()]:
            if parent not in seen:
                seen.add(parent)
                pending.append(parent)
    return seen


def cyclic_components(graph):
    """Iterative Kosaraju; no eight-table cutoff or exponential cycle enumeration."""
    nodes = set(graph)
    nodes.update(n for targets in graph.values() for n in targets)
    seen, order = set(), []
    for node in sorted(nodes):
        if node in seen:
            continue
        stack = [(node, False)]
        while stack:
            current, visited = stack.pop()
            if visited:
                order.append(current)
                continue
            if current in seen:
                continue
            seen.add(current)
            stack.append((current, True))
            stack.extend((n, False) for n in sorted(graph.get(current, ()), reverse=True) if n not in seen)
    reverse = defaultdict(set)
    for source, targets in graph.items():
        for target in targets:
            reverse[target].add(source)
    seen, components = set(), []
    for node in reversed(order):
        if node in seen:
            continue
        component, pending = set(), [node]
        seen.add(node)
        while pending:
            current = pending.pop()
            component.add(current)
            for parent in reverse[current]:
                if parent not in seen:
                    seen.add(parent)
                    pending.append(parent)
        if len(component) > 1 or node in graph.get(node, ()):
            components.append(component)
    return components


def cycle_witness(graph, component):
    """Return one representative path inside a policy-cycle component."""
    start = min(component)
    if start in graph.get(start, ()):
        return [start, start]
    first = min(graph[start] & component)
    queue, previous = deque([first]), {first: None}
    while queue:
        node = queue.popleft()
        if node == start:
            path = []
            while node is not None:
                path.append(node)
                node = previous[node]
            return [start] + list(reversed(path))
        for target in sorted(graph.get(node, ()) & component):
            if target not in previous:
                previous[target] = node
                queue.append(target)
    raise ValueError("Invalid cycle graph")


TRIGGER_EVENTS = {4: "a", 8: "d", 16: "w"}
# Only INSERT raises 42501; UPDATE/DELETE without a policy silently match 0 rows.
TRIGGER_WRITE = re.compile(r"\bINSERT\s+INTO\s+(?:public\.)?\"?(\w+)\"?", re.I)
# An admin-only policy (e.g. `get_user_role(auth.uid()) = 'admin'`) does not admit the ordinary caller.
ADMIN_CHECK = re.compile(r"'admin'|\bis_admin\s*\(|\bhas_role\s*\(", re.I)
OPEN_CHECK = re.compile(r"\btrue\b|\w+\s*=\s*auth\.uid\(\)|auth\.uid\(\)\s*=\s*\w+|\bNEW\.", re.I)
SQL_COMMENTS = re.compile(r"--[^\n]*|/\*[\s\S]*?\*/")


def trigger_writes(snapshot, relations, funcs, label):
    """Invoker-rights trigger functions that INSERT into another RLS table with no INSERT policy for the caller.

    The function runs as the API caller, so the write is checked against the target table's RLS and the
    whole statement on the trigger table fails with 42501."""
    by_name = {r["name"]: rid for rid, r in relations.items() if r["schema"] == "public" and r["kind"] in ("r", "p")}
    policies = defaultdict(list)
    for policy in snapshot["policies"]:
        if policy.get("permissive", True):
            policies[str(policy["table_id"])].append(policy)

    def admin_only(policy):
        expression = policy.get("check_expression") or policy.get("using_expression") or ""
        return ADMIN_CHECK.search(expression) is not None and not OPEN_CHECK.search(expression)

    def roles_for(table_id, command, writer=False):
        roles = set()
        for policy in policies[table_id]:
            if policy["command"] in (command, "*") and not (writer and admin_only(policy)):
                roles.update(policy["roles"])
        return roles

    results, seen = [], set()
    for trigger in snapshot.get("triggers", []):
        function = funcs.get(str(trigger["function_id"]))
        source_id = str(trigger["table_id"])
        if not function or function["definer"] or source_id not in relations:
            continue
        callers = set()
        for bit, command in TRIGGER_EVENTS.items():
            if trigger["type"] & bit:
                callers |= roles_for(source_id, command) & {"anon", "authenticated", "public"}
        if not callers:
            continue
        body = SQL_COMMENTS.sub(" ", function.get("source") or "")
        for match in TRIGGER_WRITE.finditer(body):
            command = "a"
            target = by_name.get(match.group(1))
            if not target or not relations[target]["rls"]:
                continue
            allowed = roles_for(target, command, writer=True)
            # A TO public policy on the trigger table is treated as the logged-in caller: no false alarm when
            # the target grants authenticated only.
            missing = sorted(role for role in callers if not allowed & {role, "public"}
                             and not (role == "public" and allowed & {"authenticated", "anon"}))
            key = (trigger["id"], target, command)
            if not missing or key in seen:
                continue
            seen.add(key)
            verb = {"a": "INSERT", "w": "UPDATE", "d": "DELETE"}[command]
            results.append(finding(
                "TRIGGER_WRITE_RLS", "error",
                f"Trigger function {function['name']}() runs as the caller and {verb}s {label(target)}, which has no "
                f"{verb} policy for {', '.join(missing)}; the write on {label(source_id)} fails with 42501. "
                "Make the trigger function SECURITY DEFINER SET search_path = public.",
                table=label(source_id), trigger=trigger["name"], function=function["name"],
                target=label(target), command=verb, roles=missing,
            ))
    return results


LOGIN_TRIGGER_GUIDE = (
    "Follow the login skill (`skill_action(skill=\"login\")`, its platform reference): create the "
    "`handle_new_user()` SECURITY DEFINER SET search_path = public function and the `on_auth_user_created` "
    "AFTER INSERT trigger on auth.users from its template in a new migration")
PROFILE_INSERT = re.compile(r"\bINSERT\s+INTO\s+(?:public\.)?\"?profiles\"?[\s(]", re.I)


def auth_users_null_tokens(snapshot):
    """Flag auth.users rows whose GoTrue token columns are NULL."""
    info = snapshot.get("auth_users_null_tokens") or {}
    if not info.get("count"):
        return []
    return [finding(
        "AUTH_USERS_NULL_TOKEN", "error",
        f"{info['count']} auth.users row(s) have NULL token columns (confirmation_token / recovery_token / "
        "email_change ...), so Auth returns 500 \"Scan error ... converting NULL\" on every login and signup for "
        "them. These rows were inserted into auth.users directly by SQL. Create seed/demo accounts with the login "
        "skill's create-account.mjs instead; to fix existing rows, in a new migration run "
        "`UPDATE auth.users SET confirmation_token = coalesce(confirmation_token, ''), recovery_token = "
        "coalesce(recovery_token, ''), email_change_token_new = coalesce(email_change_token_new, ''), "
        "email_change = coalesce(email_change, '')`.",
        table="auth.users", count=info["count"], emails=info.get("emails") or [],
    )]


def profile_signup_trigger(snapshot, relations):
    """public.profiles must be filled by a SECURITY DEFINER trigger on auth.users, never by the frontend."""
    has_profiles = any(
        r["schema"] == "public" and r["name"] == "profiles" and r["kind"] in ("r", "p")
        for r in relations.values())
    if "auth_user_triggers" not in snapshot or not has_profiles:
        return []
    writers = {f["name"]: f["definer"] for f in snapshot["functions"]
               if f.get("in_scope") and PROFILE_INSERT.search(SQL_COMMENTS.sub(" ", f.get("source") or ""))}

    def profile_writes(trigger):
        """None when the trigger never inserts a profile; else whether that insert runs as definer."""
        source = SQL_COMMENTS.sub(" ", trigger.get("source") or "")
        if PROFILE_INSERT.search(source):
            return trigger["definer"]
        helpers = [definer for name, definer in writers.items()
                   if name != trigger["function"] and re.search(r"\b" + re.escape(name) + r"\s*\(", source)]
        return (trigger["definer"] or any(helpers)) if helpers else None

    triggers = [(t, profile_writes(t)) for t in snapshot["auth_user_triggers"] if t["type"] & 4]
    triggers = [(t, definer) for t, definer in triggers if definer is not None]
    if not triggers:
        return [finding(
            "PROFILES_SIGNUP_TRIGGER_MISSING", "error",
            "public.profiles exists but no INSERT trigger on auth.users creates the profile row, so signups leave "
            "profiles empty and every write that references profiles fails (403/409). " + LOGIN_TRIGGER_GUIDE +
            "; do not create profiles from the frontend.",
            table="public.profiles", triggers=[t["name"] for t in snapshot["auth_user_triggers"]],
        )]
    if not any(definer for _, definer in triggers):
        return [finding(
            "PROFILES_SIGNUP_TRIGGER_NOT_DEFINER", "error",
            "The auth.users trigger function that inserts into public.profiles is not SECURITY DEFINER; Auth runs "
            "it as supabase_auth_admin, which cannot write public.profiles, so every signup fails. " +
            LOGIN_TRIGGER_GUIDE + ".",
            table="public.profiles", functions=sorted({t["function"] for t, _ in triggers}),
        )]
    return []


def analyze(snapshot):
    """Run every RLS, policy and trigger check against one catalog snapshot."""
    relations = {str(r["id"]): r for r in snapshot["relations"]}
    funcs = {str(f["id"]): f for f in snapshot["functions"]}
    policies = snapshot["policies"]
    results = []
    label = lambda rid: relations[rid]["schema"] + "." + relations[rid]["name"]
    absent = set(snapshot["schemas"]) - set(snapshot["existing_schemas"])
    for schema in sorted(absent):
        results.append(finding("SCHEMA_NOT_FOUND", "error", "Requested schema does not exist", schema=schema))
    policy_tables = {str(p["table_id"]) for p in policies}
    for rid, rel in relations.items():
        if rel["kind"] in ("r", "p"):
            if not rel["rls"]:
                results.append(finding(
                    "RLS_DISABLED", "error",
                    "RLS is disabled; exposure also depends on grants", table=label(rid)))
            elif rid not in policy_tables:
                results.append(finding(
                    "RLS_NO_POLICY", "warning",
                    "No policies: roles subject to RLS are default-denied; may be intentional",
                    table=label(rid)))
        if rel["kind"] == "v" and "security_invoker=true" not in rel["options"]:
            results.append(finding(
                "VIEW_OWNER_PERMISSIONS", "warning",
                "View uses owner permissions; review underlying grants and RLS",
                view=label(rid), owner=rel["owner"]))
        if rel["kind"] == "m":
            results.append(finding(
                "MATERIALIZED_VIEW_ACCESS", "warning",
                "Materialized data requires separate access review", view=label(rid)))
    for function in funcs.values():
        if function["in_scope"] and function["definer"] and not any(
            value.startswith("search_path=") for value in function["config"]
        ):
            results.append(finding(
                "DEFINER_SEARCH_PATH", "error", "SECURITY DEFINER has no fixed search_path",
                function=f'{function["schema"]}.{function["name"]}({function["arguments"]})',
            ))
    # Only SELECT/ALL USING expressions form read-expansion recursion. Treating
    # UPDATE/INSERT checks as SELECT policies creates false cycles.
    selects = [p for p in policies if p["command"] in ("r", "*", "SELECT", "ALL")]
    for policy in selects:
        outside = [rid for rid in map(str, policy["select_relids"]) if rid not in relations]
        indirect = [label(str(rid)) for rid in policy["select_relids"]
                    if str(rid) in relations and relations[str(rid)]["kind"] in ("v", "m")]
        helpers = [funcs[str(fid)] for fid in policy["function_ids"] if str(fid) in funcs
                   and funcs[str(fid)]["schema"] not in ("pg_catalog", "auth")]
        if outside or indirect or helpers or (policy["has_sublink"] and not policy["select_relids"]):
            results.append(finding(
                "INDIRECT_POLICY_REVIEW", "warning",
                "Dependency needs manual review outside the direct-table cycle check",
                table=label(str(policy["table_id"])), policy=policy["name"],
                outside_relation_ids=outside, views=indirect,
                functions=[f'{f["schema"]}.{f["name"]}({f["arguments"]})' for f in helpers],
                subquery_without_relation_ids=bool(policy["has_sublink"] and not policy["select_relids"]),
            ))
    # The platform anon JWT carries sub="anon", so auth.uid() raises 22P02 for guests. A direct
    # comparison is evaluated while planning, before OR short-circuits or auth.role() guards apply.
    for policy in policies:
        if not {"anon", "public"} & set(policy["roles"]):
            continue
        expression = " ".join(filter(None, (policy.get("using_expression"), policy.get("check_expression"))))
        if "auth.uid()" not in expression:
            continue
        guarded = re.search(r"auth\.role\(\)\s*=\s*'authenticated'", expression) is not None
        outside_helpers = expression.replace("auth.uid()", "AUTH_UID")
        for _ in range(5):
            outside_helpers = re.sub(r"[\w.]+\([^()]*\)", "", outside_helpers)
        if guarded and "AUTH_UID" not in outside_helpers:
            continue
        results.append(finding(
            "ANON_POLICY_AUTH_UID", "error",
            "Policy applies to anon but calls auth.uid(); the anon JWT's sub is \"anon\", so every guest query on "
            "this table fails with 22P02. Keep the anon policy free of auth.uid() and move owner/admin checks to "
            "a separate TO authenticated policy.",
            table=label(str(policy["table_id"])), policy=policy["name"], roles=policy["roles"],
        ))
    results += trigger_writes(snapshot, relations, funcs, label)
    results += profile_signup_trigger(snapshot, relations)
    results += auth_users_null_tokens(snapshot)
    cycles = {}
    for role in snapshot["roles"]:
        if role["superuser"] or role["bypass_rls"]:
            continue
        applicable = inherited_roles(role["name"], snapshot["memberships"])
        active_tables = {
            rid for rid, r in relations.items()
            if r["kind"] in ("r", "p") and r["rls"] and (r["force_rls"] or r["owner"] not in applicable)
        }
        graph, edges = defaultdict(set), defaultdict(set)
        for policy in selects:
            source = str(policy["table_id"])
            if source not in active_tables or not (
                "public" in policy["roles"] or applicable.intersection(policy["roles"])
            ):
                continue
            for target in map(str, policy["select_relids"]):
                if target in active_tables:
                    graph[source].add(target)
                    edges[source, target].add(policy["name"])
        for component in cyclic_components(graph):
            witness = cycle_witness(graph, component)
            trace = [
                {"from": label(a), "to": label(b), "policies": sorted(edges[a, b])}
                for a, b in zip(witness, witness[1:])
            ]
            key = json.dumps(trace, sort_keys=True)
            if key not in cycles:
                cycles[key] = finding(
                    "RLS_POLICY_CYCLE", "error",
                    "Potential policy recursion; verify with an affected role's session",
                    path=[label(rid) for rid in witness], edges=trace, roles=[],
                    note="Static dependency risk; table grants and runtime conditions may affect reachability.",
                )
            cycles[key]["roles"].append(role["name"])
    results.extend(cycles.values())
    for fk in snapshot["foreign_keys"]:
        keys = fk["columns"]
        covered = any(
            str(index["table_id"]) == str(fk["table_id"])
            and index["method"] == "btree" and index["valid"] and index["ready"] and not index["partial"]
            and len(index["columns"]) >= len(keys)
            and set(index["columns"][:len(keys)]) == set(keys)
            for index in snapshot["indexes"]
        )
        if not covered:
            results.append(finding(
                "FK_INDEX_REVIEW", "warning",
                "No valid non-partial btree index with all FK columns as its leading keys",
                table=label(str(fk["table_id"])), constraint=fk["name"], columns=fk["column_names"],
            ))
    return results


def execute(binary, args, root, env, timeout):
    """Run one CLI command and capture its output."""
    return subprocess.run([binary] + args, cwd=root, env=env, capture_output=True,
                          text=True, timeout=timeout, check=False)


def live_report(root, schemas, binary, env, timeout, frontend_dirs, runner=execute):
    """Build the report by checking the live backend project."""
    report = {"mode": "live", "project_dir": str(root), "schemas": schemas,
              "frontend_dirs": frontend_dirs, "limitations": LIMITATIONS,
              "native": {}, "custom": {}, "postgrest_embed": {}}
    schema_arg = io.StringIO()
    csv.writer(schema_arg, lineterminator="").writerow(schemas)
    try:
        proc = runner(binary, ["db", "lint", "--linked", "--schema", schema_arg.getvalue()], root, env, timeout)
        report["native"] = native_result(proc.returncode, proc.stdout, proc.stderr)
    except (OSError, subprocess.TimeoutExpired, ValueError) as error:
        report["native"] = {"status": "incomplete", "error": str(error), "findings": []}
    try:
        proc = runner(binary, ["db", "query", "--linked", catalog_sql(schemas), "--output", "json"], root, env, timeout)
        if proc.returncode:
            raise ValueError((proc.stderr or proc.stdout or "Catalog query failed")[-6000:])
        snapshot = parse_snapshot(proc.stdout)
        if snapshot["schemas"] != schemas:
            raise ValueError("Catalog snapshot does not match requested schemas")
        findings = analyze(snapshot)
        report["custom"] = {
            "status": "findings" if findings else "passed", "findings": findings,
            "counts": {name: len(snapshot[name]) for name in ("relations", "policies", "functions")},
        }
    except (OSError, subprocess.TimeoutExpired, ValueError, KeyError, TypeError) as error:
        report["custom"] = {"status": "incomplete", "error": str(error), "findings": []}
    if postgrest_embed is None:
        report["postgrest_embed"] = {
            "status": "incomplete", "findings": [],
            "error": "postgrest_embed_check.py is missing from the skill scripts directory",
        }
    elif report["custom"]["status"] == "incomplete":
        report["postgrest_embed"] = {
            "status": "incomplete", "findings": [],
            "error": "PostgREST embed check needs the database catalog",
        }
    else:
        try:
            chains, metrics = postgrest_embed.scan_frontend(root, frontend_dirs)
            embed_catalog = postgrest_embed.catalog_from_snapshot(snapshot)
            findings, counters = postgrest_embed.check_chains(chains, embed_catalog)
            code_findings, code_counters = code_check.check_project(root, frontend_dirs, snapshot)
            findings += code_findings
            counters.update(code_counters)
            report["postgrest_embed"] = {
                "status": "findings" if findings else "passed",
                "findings": findings, "scanned": metrics, "checked": counters,
                "limitations": postgrest_embed.LIMITATIONS,
            }
        except (OSError, ValueError, KeyError, TypeError, RecursionError) as error:
            report["postgrest_embed"] = {
                "status": "incomplete", "findings": [], "error": str(error),
            }
    return report


def exit_code(report):
    """Map the report contents to the CLI exit code."""
    parts = ("native", "custom", "postgrest_embed")
    if any(report[part]["status"] == "incomplete" for part in parts):
        return 2
    return int(any(item["severity"] == "error"
                   for part in parts for item in report[part]["findings"]))


def save_report(report, destination):
    """Atomically preserve the complete result even when terminal output is cut."""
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


def print_blockers(report):
    """Keep actionable failures after warnings so a terminal tail cannot hide them."""
    print("\nBlocking findings (resolve before completing database work):")
    count = 0
    for part in ("native", "custom", "postgrest_embed"):
        section = report[part]
        if section["status"] == "incomplete":
            count += 1
            print(f"  {part}: EXECUTION INCOMPLETE: {section.get('error', 'unknown error')}")
        for item in section["findings"]:
            if item["severity"] != "error":
                continue
            count += 1
            print(" ", json.dumps(dict(stage=part, **item), ensure_ascii=False))
    if report.get("report_error"):
        count += 1
        print("  REPORT WRITE FAILED:", report["report_error"])
    if not count:
        print("  None. Review warnings and run real-session permission tests separately.")
    if report.get("report_file"):
        print("Full report:", report["report_file"])


def demo_snapshot():
    """Return a fixed snapshot so the checks can run offline."""
    return {
        "format_version": VERSION, "schemas": ["public"], "existing_schemas": ["public"],
        "relations": [
            dict(id=str(i), schema="public", name=name, kind="r", rls=True,
                 force_rls=False, owner="postgres", options=[])
            for i, name in [(1, "classes"), (2, "class_members")]
        ],
        "policies": [
            dict(id="10", table_id="1", name="Students view joined classes",
                 command="r", roles=["authenticated"], select_relids=["2"],
                 function_ids=[], has_sublink=True),
            dict(id="11", table_id="2", name="Students view own membership",
                 command="r", roles=["authenticated"], select_relids=["1"],
                 function_ids=[], has_sublink=True),
        ],
        "roles": [dict(name="authenticated", superuser=False, bypass_rls=False, inherits=True)],
        "memberships": [], "functions": [], "foreign_keys": [], "indexes": [],
    }


def main(argv=None):
    """Entry point: parse arguments and write the lint report."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project-dir", help="Project root; default SUPABASE_WORKDIR or current directory")
    parser.add_argument(
        "--schema", action="append",
        help="Schema to inspect; repeat for multiple schemas (default public)")
    parser.add_argument("--supabase-bin", default="supabase", help="Preinstalled CLI name/path (default PATH lookup)")
    parser.add_argument("--timeout", type=int, default=90, help="Timeout per CLI command, seconds")
    parser.add_argument(
        "--frontend-dir", action="append",
        help="Frontend source directory relative to the project; repeatable (default: src/app, else project root)",
    )
    parser.add_argument("--format", choices=("text", "json"), default="text")
    parser.add_argument("--report-file", help="Full JSON report path; live default tasks/verification/db-lint.json")
    parser.add_argument("--demo", action="store_true", help="Offline two-table cycle example; does not run native lint")
    args = parser.parse_args(argv)
    if args.timeout <= 0:
        parser.error("--timeout must be positive")
    schemas = list(dict.fromkeys(args.schema or ["public"]))
    if any(not s or "\0" in s for s in schemas):
        parser.error("schema names must not be empty or contain NUL")
    root = Path(args.project_dir or os.environ.get("SUPABASE_WORKDIR") or os.getcwd()).expanduser().resolve()
    if args.frontend_dir:
        frontend_dirs = list(dict.fromkeys(args.frontend_dir))
    else:
        frontend_dirs = [name for name in ("src", "app") if (root / name).is_dir()] or ["."]
    for name in frontend_dirs:
        selected = (root / name).resolve()
        if selected != root and root not in selected.parents:
            parser.error("frontend directory must stay inside the project: " + name)
        if not selected.is_dir():
            parser.error("frontend directory does not exist: " + name)
    if args.demo:
        report = {"mode": "offline-demo", "schemas": ["public"], "limitations": LIMITATIONS,
                  "native": {"status": "skipped", "findings": []},
                  "custom": {"status": "findings", "findings": analyze(demo_snapshot())},
                  "postgrest_embed": {"status": "skipped", "findings": []}}
    else:
        env = {k: v for k, v in os.environ.items() if not k.startswith("npm_")}
        env["SUPABASE_WORKDIR"] = str(root)
        binary = shutil.which(args.supabase_bin, path=env.get("PATH"))
        if not root.is_dir() or not binary:
            missing_env = {"status": "incomplete", "findings": [], "error": "Configuration unavailable"}
            report = {
                "mode": "live", "project_dir": str(root), "schemas": schemas,
                "limitations": LIMITATIONS,
                "native": {"status": "incomplete", "findings": [],
                           "error": "Project directory or Supabase executable not found"},
                "custom": dict(missing_env),
                "postgrest_embed": dict(missing_env),
            }
        else:
            report = live_report(root, schemas, binary, env, args.timeout, frontend_dirs)
    code = exit_code(report)
    report["exit_code"] = code
    report["generated_at"] = datetime.now(timezone.utc).isoformat()
    if not args.demo or args.report_file:
        destination = Path(args.report_file or "tasks/verification/db-lint.json").expanduser()
        if not destination.is_absolute():
            destination = root / destination
        report["report_file"] = str(destination)
        try:
            if not root.is_dir():
                raise OSError("Project directory does not exist")
            save_report(report, destination)
        except OSError as error:
            # Keep the database result visible while refusing to claim full verification.
            report["report_error"] = str(error)
            report["exit_code"] = code = 2
    if args.format == "json":
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print(f"Post-push DB lint | mode={report['mode']} | schemas={','.join(report['schemas'])}")
        for part in ("native", "custom", "postgrest_embed"):
            section = report[part]
            print(f"\n{part}: {section['status']}")
            if section.get("error"):
                print("  EXECUTION ERROR:", section["error"])
            for item in section["findings"]:
                print(f"  [{item['severity'].upper()}] {item['code']}: {item['message']}")
                print("   ", json.dumps({k: v for k, v in item.items()
                                        if k not in ("severity", "code", "message")}, ensure_ascii=False))
        print("\nLimitations:", " ".join(LIMITATIONS))
        print_blockers(report)
        print(f"Exit {code}: 0=no blocking findings; 1=review/fix findings; 2=checks incomplete.")
    return code


if __name__ == "__main__":
    sys.exit(main())
