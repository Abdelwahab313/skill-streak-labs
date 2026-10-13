# Security Policy

## Reporting a vulnerability

Please report suspected vulnerabilities privately to
**abdelwahabahmed93@gmail.com**. Do not open a public issue for a security
problem.

Include:

- what the issue is and the impact you think it has,
- steps to reproduce,
- affected version or commit, and
- any suggested fix.

You will get an acknowledgement within a few days. Please give us a reasonable
window to fix and release before any public disclosure.

## Scope

The Go API (`api/`) handles authentication (Supabase JWTs) and learner data.
Reports about authentication bypass, data exposure across learners, injection,
or denial of service are especially welcome. The API stores no secrets in the
repository; deployment secrets live in the hosting environment.
