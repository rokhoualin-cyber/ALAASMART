#!/usr/bin/env python3
"""Verify the persisted backend completion evidence before generation can finish.

This gate checks the report written by db-lint-rls.py and, when public.profiles exists, runs one signup
smoke test: a test user is inserted inside a PL/pgSQL block that always raises, so the insert and every row
written by triggers are rolled back. It never runs migrations or keeps any change to application data.
"""

import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import uuid


def load_json(path, failures):
    """Load a JSON report, recording a failure instead of raising."""
    if not path.is_file():
        failures.append(f"missing report: {path}")
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        failures.append(f"invalid report {path}: {error}")
        return None


def completed_without_errors(section):
    """A completed check can contain nonblocking warnings and still pass lint."""
    if not isinstance(section, dict) or section.get("status") not in ("passed", "findings"):
        return False
    findings = section.get("findings")
    return isinstance(findings, list) and all(
        isinstance(finding, dict) and finding.get("severity") in ("warning", "info")
        for finding in findings
    )


# Schema errors fail every real signup; constraint errors may depend on signup metadata, so they only warn.
SCHEMA_ERRORS = {"42703", "42P01", "42883", "42804", "42P18", "42601", "42704", "42501"}


def signup_smoke_sql(marker):
    """Build the always-rolling-back PL/pgSQL block used by the signup smoke test."""
    user_id = uuid.uuid4()
    return f"""DO $smoke$
DECLARE uid uuid := '{user_id}'; rows integer := -1;
BEGIN
  IF to_regclass('public.profiles') IS NULL THEN
    RAISE EXCEPTION '{marker}_SKIPPED';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger t WHERE t.tgrelid = 'auth.users'::regclass AND NOT t.tgisinternal) THEN
    RAISE EXCEPTION '{marker}_NO_TRIGGER';
  END IF;
  INSERT INTO auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data,
                          created_at, updated_at)
  VALUES (uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          'gate-{marker.lower()}@miaoda.com', '{{"provider":"email","providers":["email"]}}',
          '{{"username":"gate_{marker.lower()}"}}', now(), now());
  EXECUTE 'SELECT count(*) FROM public.profiles WHERE id = $1' INTO rows USING uid;
  RAISE EXCEPTION '{marker}_OK profile_rows=%', rows;
END $smoke$;"""


def signup_smoke(root, binary="supabase", timeout=90, runner=subprocess.run):
    """Insert one auth user in a block that always raises, so nothing is kept; report what the triggers did."""
    marker = "SIGNUP_SMOKE_" + uuid.uuid4().hex[:8].upper()
    executable = shutil.which(binary)
    if not executable:
        return {"status": "incomplete", "error": "Supabase CLI not found"}
    env = {k: v for k, v in os.environ.items() if not k.startswith("npm_")}
    env["SUPABASE_WORKDIR"] = str(root)
    try:
        proc = runner([executable, "db", "query", "--linked", signup_smoke_sql(marker)], cwd=root, env=env,
                      capture_output=True, text=True, timeout=timeout, check=False)
    except (OSError, subprocess.TimeoutExpired) as error:
        return {"status": "incomplete", "error": str(error)}
    output = ((proc.stdout or "") + "\n" + (proc.stderr or "")).replace('\\"', '"').replace("\\n", "\n")
    if marker + "_SKIPPED" in output:
        return {"status": "skipped", "reason": "no public.profiles table"}
    if marker + "_NO_TRIGGER" in output:
        return {"status": "failed", "error": "public.profiles exists but auth.users has no trigger to create the "
                "profile row; a signup leaves profiles empty"}
    ok = re.search(re.escape(marker) + r"_OK profile_rows=(-?\d+)", output)
    if ok:
        rows = int(ok.group(1))
        if rows == 0:
            return {"status": "failed", "error": "signup trigger ran but created no public.profiles row"}
        return {"status": "passed", "profile_rows": rows}
    error = re.search(r"(?:ERROR|错误):\s+([0-9A-Z]{5}):\s*([^\n]*)", output)
    if not error:
        return {"status": "incomplete", "error": output.strip()[-1500:] or "no output"}
    code, message = error.group(1), error.group(2).strip()
    detail = output[error.start():error.start() + 1500]
    status = "failed" if code in SCHEMA_ERRORS else "warning"
    return {"status": status, "sqlstate": code, "error": message, "detail": detail}


def main():
    """Entry point: read the lint report and run the signup smoke test."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--project-dir",
        default=os.environ.get("SUPABASE_WORKDIR") or os.getcwd(),
        help="Application project root",
    )
    parser.add_argument("--skip-signup-smoke", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args()
    root = Path(args.project_dir).expanduser().resolve()
    verification = root / "tasks" / "verification"
    failures = []
    checks = {}

    lint = load_json(verification / "db-lint.json", failures)
    if lint is not None:
        native = lint.get("native") or {}
        custom = lint.get("custom") or {}
        postgrest_embed = lint.get("postgrest_embed") or {}
        lint_ok = (
            lint.get("exit_code") == 0
            and lint.get("mode") == "live"
            and completed_without_errors(native)
            and completed_without_errors(custom)
            and completed_without_errors(postgrest_embed)
            and not lint.get("report_error")
        )
        checks["db_lint"] = {
            "status": "passed" if lint_ok else "failed",
            "exit_code": lint.get("exit_code"),
            "native": native.get("status"),
            "custom": custom.get("status"),
            "postgrest_embed": postgrest_embed.get("status"),
        }
        if not lint_ok:
            failures.append(
                "db lint needs a live, completed Exit 0 report without blocking errors "
                f"(exit={lint.get('exit_code')}, native={native.get('status')}, "
                f"custom={custom.get('status')}, "
                f"postgrest_embed={postgrest_embed.get('status')})"
            )

    role_marker_path = verification / "role-accounts.json"
    role_marker = load_json(role_marker_path, failures) if role_marker_path.exists() else None
    required_roles = sorted({
        str(account.get("role", "")).strip()
        for account in (role_marker or {}).get("accounts", [])
        if str(account.get("role", "")).strip()
    })
    if required_roles:
        report = load_json(verification / "role-checks.json", failures)
        if report is not None:
            report_roles = {
                str(role.get("role", "")).strip(): role.get("status")
                for role in report.get("roles", [])
                if str(role.get("role", "")).strip()
            }
            missing = [role for role in required_roles if role not in report_roles]
            failed = [role for role in required_roles if report_roles.get(role) != "passed"]
            role_ok = report.get("status") == "passed" and not missing and not failed
            checks["role_verification"] = {
                "status": "passed" if role_ok else "failed",
                "required_roles": required_roles,
                "tested_roles": sorted(report_roles),
                "missing_roles": missing,
                "failed_roles": failed,
            }
            if not role_ok:
                failures.append(
                    "role verification is incomplete or failed "
                    f"(missing={missing or []}, failed={failed or []}, "
                    f"report_status={report.get('status')})"
                )
    else:
        checks["role_verification"] = {
            "status": "not_required",
            "required_roles": [],
        }

    if not args.skip_signup_smoke:
        smoke = signup_smoke(root)
        checks["signup_smoke"] = smoke
        if smoke["status"] == "failed":
            failures.append(
                "signup smoke test failed: a real signup would fail "
                f"({smoke.get('sqlstate', '')} {smoke['error']}). Follow the login skill "
                "(`skill_action(skill=\"login\")`, its platform reference): create or fix the `handle_new_user()` "
                "SECURITY DEFINER function and `on_auth_user_created` trigger from its template in a new "
                "migration, then rerun this gate"
            )
        elif smoke["status"] == "incomplete":
            failures.append(f"signup smoke test could not run; rerun this gate ({smoke['error'][:300]})")

    result = {
        "status": "passed" if not failures else "failed",
        "project_dir": str(root),
        "checks": checks,
        "failures": failures,
    }
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if not failures else 1


if __name__ == "__main__":
    raise SystemExit(main())
