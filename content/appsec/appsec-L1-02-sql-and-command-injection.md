---
lesson: appsec-L1-02-sql-and-command-injection
title: SQL and command injection
skill: appsec
track: input-and-injection
level: L1
status: verified
version-pin: "PostgreSQL 17.11, Node 22.23.3 (pg 8.23.0), Python 3.12.14 (psycopg 3.3.6, SQLAlchemy 2.1.1, SQLite 3.46.1) (code items); concepts unpinned"
question-count: 12
updated: 2026-09-29
---

## appsec-L1-02-sql-and-command-injection-q01

```yaml
id: appsec-L1-02-sql-and-command-injection-q01
format: predict-output
difficulty: 2
tags: [sql-injection, escaping, parameterised-query]
source: https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
last-verified: 2026-09-29
status: verified
```

### Stem

A PR closes an injection report on the invoice lookup by doubling the quotes
in the id. QA replays `id=0 OR 1=1` as tenant 7; what does the `escaped:` line
print?

### Code

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE invoices (id INTEGER PRIMARY KEY, tenant_id INTEGER, total INTEGER);
INSERT INTO invoices VALUES (1, 7, 4000), (2, 7, 1200), (3, 9, 99000);
""")

def by_id_escaped(tenant, invoice_id):
    safe = str(invoice_id).replace("'", "''")
    sql = f"SELECT id, tenant_id, total FROM invoices WHERE tenant_id = {tenant} AND id = {safe}"
    return db.execute(sql).fetchall()

def by_id_param(tenant, invoice_id):
    sql = "SELECT id, tenant_id, total FROM invoices WHERE tenant_id = ? AND id = ?"
    return db.execute(sql, (tenant, invoice_id)).fetchall()

evil = "0 OR 1=1"
print("escaped:", by_id_escaped(7, evil))
print("param  :", by_id_param(7, evil))
```

### Options

- A) `escaped: []`, since doubling the quotes neutralises the payload
- B) `escaped: [(1, 7, 4000), (2, 7, 1200)]`, the tenant filter still holds
- C) `escaped: [(1, 7, 4000), (2, 7, 1200), (3, 9, 99000)]`
- D) `sqlite3.OperationalError`, since the payload breaks the SQL syntax

### Answer

C

### Why

The payload carries no quote, so quote-doubling changes nothing and the text
lands in the statement as SQL. `tenant_id = 7 AND id = 0 OR 1=1` groups as
`(tenant_id = 7 AND id = 0) OR 1=1`, because `AND` binds tighter than `OR`, so
every row matches, tenant 9's invoice included. The parameterised call sends the
same string as a value, compares it to `id` and matches nothing; OWASP files
escaping under "STRONGLY DISCOURAGED" and puts prepared statements first.

### Why not

- A) Escaping only guards the edge of a string literal; a numeric slot has no quotes for it to act on.
- B) The tenant clause is still in the text, but the injected `OR` makes the whole predicate true.
- D) The result is valid SQL, which is what makes injection silent rather than noisy.

### Verified-output

```
escaped: [(1, 7, 4000), (2, 7, 1200), (3, 9, 99000)]
param  : []
```
docker python:3.12 (Python 3.12.14, SQLite 3.46.1), `--network none`

## appsec-L1-02-sql-and-command-injection-q02

```yaml
id: appsec-L1-02-sql-and-command-injection-q02
format: debug-snippet
difficulty: 1
tags: [sql-injection, string-built-query, node-postgres]
source: https://node-postgres.com/features/queries
last-verified: 2026-09-29
status: verified
```

### Stem

You are reviewing PR #412 for the support console, and QA's replay of
`email=' OR '1'='1` lists every customer. Which change fixes the defect?

### Code

```js
// PR #412: support console, look up a customer by email
app.get('/customers', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, email FROM customers WHERE email = '${req.query.email}'`
  );
  res.json(rows);
});
```

### Options

- A) Send the email in a POST body over HTTPS instead of the query string
- B) Write `$1` in the SQL and pass `[req.query.email]` as the values array
- C) Run the email through `encodeURIComponent()` before it enters the SQL
- D) Append `LIMIT 1` so one lookup can return at most a single customer

### Answer

B

### Why

The template literal pastes the email into the SQL text, so its quote closes the
string literal and `OR '1'='1'` runs as SQL. With `$1`, node-postgres sends the
query text unaltered and the values separately, and the server substitutes them
as data. The same replay then matches no row, because no customer's email is
literally `' OR '1'='1`.

### Why not

- A) The method and the transport change who can see the value, not how the database parses the text it is handed.
- C) `encodeURIComponent` leaves `'` as it is, and URL encoding is not SQL escaping; the run turned the payload into a syntax error, not a fix.
- D) The injected `OR` still runs, and `LIMIT 1` returned `ana@acme.test`, another customer's row.

### Verified-output

```
PR      : ["ana@acme.test","bo@acme.test","cy@globex.test"]
B $1    : []
C encode: "'%20OR%20'1'%3D'1"
C error : trailing junk after numeric literal at or near "20OR"
D limit : ["ana@acme.test"]
```
docker python:3.12 + Debian postgresql 17.11 + Node 22.23.3, pg 8.23.0, `--network none`, queries from the handler run against 127.0.0.1

## appsec-L1-02-sql-and-command-injection-q03

```yaml
id: appsec-L1-02-sql-and-command-injection-q03
format: fill-blank
difficulty: 2
tags: [parameterised-query, psycopg, placeholder]
source: https://www.psycopg.org/psycopg3/docs/basic/params.html
last-verified: 2026-09-29
status: verified
```

### Stem

Code review asks you to replace an f-string in the orders report with a
psycopg 3 bound parameter. Fill the placeholder for the integer `customer_id`.

### Code

```python
def orders_for(conn, customer_id: int):
    with conn.cursor() as cur:
        cur.execute(
            "SELECT id, total FROM orders WHERE customer_id = ____ ORDER BY id",
            (customer_id,),
        )
        return cur.fetchall()
```

### Answer

`%s` (accepted: `%t`, `%b`)

### Why

psycopg's placeholder is `%s` for every type; the docs warn that `%d` "may look
more appropriate" for an integer but is wrong, and the run shows psycopg
rejecting it. `?` and `$1` belong to other drivers, so psycopg finds no
placeholder at all. The values travel in the second argument, never through
Python's `%` operator on the string.

### Verified-output

```
%s  [(1, 300), (2, 9100), (3, 1200)]
%t  [(1, 300), (2, 9100), (3, 1200)]
%b  [(1, 300), (2, 9100), (3, 1200)]
%d  psycopg.ProgrammingError: only '%s', '%b', '%t' are allowed as placeholders, got '%d'
?   psycopg.ProgrammingError: the query has 0 placeholders but 1 parameters were passed
$1  psycopg.ProgrammingError: the query has 0 placeholders but 1 parameters were passed
```
docker python:3.12 (Python 3.12.14) + Debian postgresql 17.11, psycopg 3.3.6, `--network none`

## appsec-L1-02-sql-and-command-injection-q04

```yaml
id: appsec-L1-02-sql-and-command-injection-q04
format: predict-output
difficulty: 2
tags: [identifiers, order-by, bind-parameters]
source: https://node-postgres.com/features/queries
last-verified: 2026-09-29
status: verified
```

### Stem

A PR answers a pentest finding on `?sort=` by binding the column name as `$2`.
Customer 42 has three orders with totals 300, 9100 and 1200; what comes back?

### Code

```js
const sort = 'total';                          // from req.query.sort
const { rows } = await pool.query(
  'SELECT id, total FROM orders WHERE customer_id = $1 ORDER BY $2 DESC',
  [42, sort]
);
console.log(rows.map(r => r.total));
```

### Options

- A) All three totals sorted descending, as the bound name picks the sort column
- B) An error from PostgreSQL, which rejects a bind parameter inside ORDER BY
- C) An error from node-postgres, which allows placeholders only in WHERE
- D) All three totals in no guaranteed order, as every row sorts on `'total'`

### Answer

D

### Why

PostgreSQL has no parameters for identifiers, as the node-postgres docs state, so
`$2` arrives as the string `'total'` and ORDER BY sorts on that constant. Every
row ties, so the order is whatever the scan produces, which PostgreSQL leaves
unspecified; this run's plan had no Sort step at all. The injection is gone, and
so is the sort: a column name has to be chosen from a fixed list in code.

### Why not

- A) A bound value is data; it cannot name a column, which is exactly why it cannot inject one.
- B) ORDER BY accepts any expression, and a parameter is a valid one, so the server runs it without complaint.
- C) node-postgres passes the text through unaltered and never inspects where a placeholder sits.

### Verified-output

```
[ 300, 9100, 1200 ]
Seq Scan on public.orders
  Output: id, total, 'total'::text
  Filter: (orders.customer_id = 42)
```
docker postgres:17 (PostgreSQL 17.11) + Node 22.23.3, pg 8.23.0, `--network none`; rows inserted as totals 300, 9100, 1200; the plan is `EXPLAIN (VERBOSE, COSTS OFF)` of the same query with `'total'::text` in place of `$2`

## appsec-L1-02-sql-and-command-injection-q05

```yaml
id: appsec-L1-02-sql-and-command-injection-q05
format: mcq
difficulty: 2
tags: [sort-direction, allowlist, order-by]
source: https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
last-verified: 2026-09-29
status: verified
```

### Stem

A pentest on your app flags `GET /orders?dir=`, whose value is interpolated as
`ORDER BY total ${dir}`. Which fix removes the injection?

### Options

- A) Map `dir` through `{ asc: 'ASC', desc: 'DESC' }` and answer 400 otherwise
- B) Double every single quote in `dir` before it is interpolated into ORDER BY
- C) Reject `dir` values that contain whitespace or `;` before interpolating them
- D) Accept `dir` only when it starts with `asc` or `desc`, ignoring letter case

### Answer

A

### Why

A sort direction is a keyword, not a value, so it cannot be a bind variable, and
OWASP names "input validation or query redesign" as the defence for sort order
indicators. Mapping the input to one of two strings written in code means user
text never reaches the SQL; anything outside the map gets a 400.

### Why not

- B) A keyword does not sit inside a string literal, so doubling quotes has nothing to act on; the extra expression below passed through unchanged.
- C) An expression needs neither: `DESC,length(owner_name)` passes the denylist and reaches the sort key.
- D) A prefix check approves anything that starts right: the same `DESC,length(owner_name)` passes it.

### Verified-output

```
dir=desc
  A map        : SELECT id, total FROM orders WHERE customer_id = 42 ORDER BY total DESC
  B quotes x2  : SELECT id, total FROM orders WHERE customer_id = 42 ORDER BY total desc
  C denylist ok: true  D prefix ok: true
  plan sort key: Sort Key: orders.total DESC
dir=DESC,length(owner_name)
  A map        : 400 unknown dir
  B quotes x2  : SELECT id, total FROM orders WHERE customer_id = 42 ORDER BY total DESC,length(owner_name)
  C denylist ok: true  D prefix ok: true
  plan sort key: Sort Key: orders.total DESC, (length(orders.owner_name))
```
docker postgres:17 (PostgreSQL 17.11) + Node 22.23.3, pg 8.23.0, `--network none`; the plan line is `EXPLAIN (VERBOSE, COSTS OFF)` of the interpolated query

## appsec-L1-02-sql-and-command-injection-q06

```yaml
id: appsec-L1-02-sql-and-command-injection-q06
format: debug-snippet
difficulty: 2
tags: [like-wildcards, bind-parameters, search]
source: https://www.postgresql.org/docs/17/functions-matching.html
last-verified: 2026-09-29
status: verified
```

### Stem

A bug report says a product search for `50%` also returns `Model 500X`, though
the query below already binds the term. Which change fixes it?

### Code

```js
// products: 'Discount 50% off', 'Model 500X', 'Pack of 5'
const term = req.query.q;                      // '50%'
const { rows } = await pool.query(
  "SELECT name FROM products WHERE name LIKE '%' || $1 || '%' ORDER BY name",
  [term]
);
```

### Options

- A) Build `'%' + term + '%'` in JS and bind that whole string as the `$1` value
- B) Escape `\`, `%` and `_` in the term with a backslash before binding it
- C) Cast the parameter as `$1::text` so PostgreSQL reads `%` as plain text
- D) Pass the term through `quote_literal($1)` so the server escapes it first

### Answer

B

### Why

Binding already keeps `50%` out of the SQL syntax; the leak is LIKE's own
pattern language, where `%` matches any run of characters and `_` any single
one. PostgreSQL's docs: to match a literal `%` or `_`, precede it with the escape
character, and "The default escape character is the backslash". Escaping the
backslash first, then `%` and `_`, makes `50%` match only itself; left alone, a
lone `%` lets any user list every row.

### Why not

- A) Moving the wrapping into JS still binds the user's `%` inside the pattern, and the run returned both rows.
- C) The cast changes the parameter's type, not how LIKE reads the pattern; both rows came back.
- D) `quote_literal` wraps the value in quote characters for use as SQL text, so the pattern hunts for `'50%'` and matched nothing.

### Verified-output

```
PR: ["Discount 50% off","Model 500X"]
A:  ["Discount 50% off","Model 500X"]
B:  ["Discount 50% off"]
C:  ["Discount 50% off","Model 500X"]
D:  []
```
docker postgres:17 (PostgreSQL 17.11) + Node 22.23.3, pg 8.23.0, `--network none`; B binds `term.replace(/[\\%_]/g, c => '\\' + c)`

## appsec-L1-02-sql-and-command-injection-q07

```yaml
id: appsec-L1-02-sql-and-command-injection-q07
format: debug-snippet
difficulty: 2
tags: [second-order-injection, stored-data, parameterised-query]
source: https://cwe.mitre.org/data/definitions/89.html
last-verified: 2026-09-29
status: verified
```

### Stem

The nightly report job crashes after a user named `O'Brien` signs up, though
signup binds its INSERT. What is the defect?

### Code

```python
# signup handler, merged last month
cur.execute("INSERT INTO users (name) VALUES (%s)", (name,))

# nightly report job, this PR
for uid, name in cur.execute("SELECT id, name FROM users").fetchall():
    cur.execute(f"SELECT count(*) FROM orders WHERE owner_name = '{name}'")
```

### Options

- A) Signup should have escaped the quote so the stored name is safe to reuse later
- B) The `name` column needs a CHECK constraint that rejects quote characters
- C) The job reads the name back as `O''Brien`, the escaped form that signup stored
- D) The job splices a name read from the table into SQL text instead of binding it

### Answer

D

### Why

A value read from your own table is still untrusted once it is composed into
SQL: CWE-89 warns that after data enters the database, "later processes may
neglect to escape meta-characters before use". The crash on `O'Brien` is the
harmless form of a stored value that injects on its second use. Bind it with
`%s` in the job as well.

### Why not

- A) Storing an escaped form corrupts the data and still relies on every later query remembering; binding at signup was correct.
- B) CWE-89 cites O'Reilly as a common name that passes validation; the constraint rejects real customers and leaves the job's string-building in place.
- C) A bound value is stored exactly as given; the run reads back `O'Brien` with one quote.

### Verified-output

```
stored: [('Ana',), ("O'Brien",)]
Ana -> 2
O'Brien -> psycopg.errors.SyntaxError: syntax error at or near "Brien"
LINE 1: SELECT count(*) FROM orders WHERE owner_name = 'O'Brien'
                                                          ^
```
docker python:3.12 (Python 3.12.14) + Debian postgresql 17.11, psycopg 3.3.6, `--network none`

## appsec-L1-02-sql-and-command-injection-q08

```yaml
id: appsec-L1-02-sql-and-command-injection-q08
format: predict-output
difficulty: 2
tags: [command-injection, child-process, exec-vs-execfile]
source: https://nodejs.org/docs/latest-v22.x/api/child_process.html
last-verified: 2026-09-29
status: verified
```

### Stem

A file-size endpoint on a Linux server shells out with the name from
`req.query.file`, where `uploads/report.txt` holds 12 bytes. A pentest on your
app sends the value below; what does the call log?

### Code

```js
const { promisify } = require('node:util');
const exec = promisify(require('node:child_process').exec);

(async () => {
  const name = 'report.txt; echo INJECTED';    // req.query.file
  const { stdout } = await exec(`wc -c uploads/${name}`);
  console.log(JSON.stringify(stdout));
})();
```

### Options

- A) `"12 uploads/report.txt\nINJECTED\n"`, as both commands ran
- B) `"12 uploads/report.txt\n"`, as the template literal quotes the value
- C) An error from `wc` about a file named `report.txt; echo INJECTED`
- D) An `ENOENT` error, as no program is named after the whole string

### Answer

A

### Why

`exec` hands the string to a shell, and the shell reads `;` as the end of one
command and the start of the next, so `echo INJECTED` runs too. Node's docs say
never to pass unsanitised input to `exec`, because shell metacharacters trigger
arbitrary command execution. `execFile('wc', ['-c', path])` would start `wc`
without a shell and pass the whole name as one argument.

### Why not

- B) A template literal only concatenates strings; nothing is quoted or escaped for the shell.
- C) That is what a shell-free call prints; `exec` splits the string at `;` before `wc` ever sees it.
- D) `exec` runs the string through a shell, which splits it into a program and its arguments.

### Verified-output

```
"12 uploads/report.txt\nINJECTED\n"
```
docker node:22 (v22.23.3), `--network none`, `uploads/report.txt` holds 12 bytes

## appsec-L1-02-sql-and-command-injection-q09

```yaml
id: appsec-L1-02-sql-and-command-injection-q09
format: debug-snippet
difficulty: 2
tags: [command-injection, subprocess, shell-true]
source: https://docs.python.org/3.12/library/subprocess.html#security-considerations
last-verified: 2026-09-29
status: verified
```

### Stem

A pentest on staging sends `tenant=acme; echo INJECTED` to the disk-usage
endpoint and gets `INJECTED` back. Which change to this call fixes it?

### Code

```python
tenant_dir = request.args["tenant"]            # "acme; echo INJECTED"
r = subprocess.run(f"du -s /srv/exports/{tenant_dir}", shell=True,
                   capture_output=True, text=True)
```

### Options

- A) Keep the f-string and set `shell=False`, so no shell parses the command
- B) Wrap the path in double quotes inside the f-string before the shell runs
- C) Pass `["du", "-s", f"/srv/exports/{tenant_dir}"]` and drop `shell=True`
- D) Strip every `;` from `tenant_dir` before it is formatted into the command

### Answer

C

### Why

With a list and no shell, Python starts `du` directly, and its docs state that
then "all characters, including shell metacharacters, can safely be passed to
child processes". `du` receives the whole value as one path and reports that it
does not exist. Checking that the path stays under `/srv/exports` is a separate
fix.

### Why not

- A) On POSIX a string without a shell is taken as the program's name, so the call fails with `FileNotFoundError`.
- B) The shell still expands `$(...)` inside double quotes: `acme$(echo INJECTED)` became `acmeINJECTED`.
- D) A denylist misses the other separators: `acme | echo INJECTED` passed and printed `INJECTED`.

### Verified-output

```
PR: rc=0 out='4\t/srv/exports/acme\nINJECTED\n' err=''
A:  FileNotFoundError: [Errno 2] No such file or directory: 'du -s /srv/exports/acme; echo INJECTED'
B:  rc=1 out='' err="du: cannot access '/srv/exports/acmeINJECTED': No such file or directory"
C:  rc=1 out='' err="du: cannot access '/srv/exports/acme; echo INJECTED': No such file or directory"
D:  rc=0 out='INJECTED\n' err=''
```
docker python:3.12 (Python 3.12.14), `--network none`; B ran `acme$(echo INJECTED)` and D ran `acme | echo INJECTED`

## appsec-L1-02-sql-and-command-injection-q10

```yaml
id: appsec-L1-02-sql-and-command-injection-q10
format: fill-blank
difficulty: 2
tags: [argument-injection, end-of-options, execfile]
source: https://cwe.mitre.org/data/definitions/88.html
last-verified: 2026-09-29
status: verified
```

### Stem

Your export listing already calls `execFile` with an argument array, yet a
pentest shows `name=-aR` returns a recursive listing of the tenant's folder.
Fill the argument that makes `ls` treat `name` as a file name.

### Code

```js
const { execFileSync } = require('node:child_process');
const name = req.query.name;                   // '-aR'
const out = execFileSync('ls', ['-l', '____', name], { cwd: tenantDir, encoding: 'utf8' });
```

### Answer

`--`

### Why

Dropping the shell stops command injection, but `ls` still parses its own
options, and a value that starts with `-` is read as one (CWE-88, argument
injection, uses this exact `ls -l` case). POSIX Guideline 10 makes the first `--`
the end of options: "Any following arguments should be treated as operands, even
if they begin with the '-' character." Git is the exception to know: where `--`
separates paths, it takes `--end-of-options` instead.

### Verified-output

```
$ ls -l -aR
.:
total 8
drwxr-xr-x 1 root root 34 Sep 28 22:03 .
drwxr-xr-x 1 root root  8 Sep 28 22:03 ..
-rw-r--r-- 1 root root  2 Sep 28 22:03 .env
drwxr-xr-x 1 root root 20 Sep 28 22:03 2026-q3
-rw-r--r-- 1 root root  2 Sep 28 22:03 q3.csv

./2026-q3:
total 4
drwxr-xr-x 1 root root 20 Sep 28 22:03 .
drwxr-xr-x 1 root root 34 Sep 28 22:03 ..
-rw-r--r-- 1 root root  2 Sep 28 22:03 ledger.csv
$ ls -l -- -aR
ls: cannot access '-aR': No such file or directory
```
docker node:22 (v22.23.3, GNU coreutils 9.1), `--network none`

## appsec-L1-02-sql-and-command-injection-q11

```yaml
id: appsec-L1-02-sql-and-command-injection-q11
format: mcq
difficulty: 2
tags: [least-privilege, database-roles, defense-in-depth]
source: https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
last-verified: 2026-09-29
status: verified
```

### Stem

A pentest found SQL injection in your read-only reports service, which connects
as the `postgres` superuser. Beside binding the query, which change limits what
the next injection bug in that service can do?

### Options

- A) Connect as a role granted only SELECT on the tables the reports read
- B) Require TLS on the database connection between service and Postgres
- C) Move the database into a private subnet the internet cannot route to
- D) Rotate the `postgres` password monthly and keep it in a secrets vault

### Answer

A

### Why

Injected SQL runs with the rights of the account the service connects as, so
OWASP's additional defence is least privilege: "DO NOT ASSIGN DBA OR ADMIN TYPE
ACCESS TO YOUR APPLICATION ACCOUNTS". A role granted only SELECT on the report
tables can still read them, but a delete, a read of another table or a DROP
fails with a permission error.

### Why not

- B) TLS protects the bytes in transit; injected SQL arrives inside the service's own authenticated connection.
- C) The injection reaches the database through the app, which sits inside that subnet.
- D) Rotation shortens a stolen password's life; injection rides the live connection and never needs the password.

### Verified-output

```
 orders_visible 
----------------
              4
(1 row)

psql:/q/q11.sql:6: ERROR:  permission denied for table orders
psql:/q/q11.sql:7: ERROR:  permission denied for table users
psql:/q/q11.sql:8: ERROR:  must be owner of table orders
```
Debian postgresql 17.11, `--network none`; as `reports_app` with `GRANT SELECT ON orders, customers`: count orders, then DELETE, SELECT from users, DROP

## appsec-L1-02-sql-and-command-injection-q12

```yaml
id: appsec-L1-02-sql-and-command-injection-q12
format: what-breaks
difficulty: 2
tags: [orm-raw-query, sqlalchemy, sql-injection]
source: https://docs.sqlalchemy.org/en/21/tutorial/dbapi_transactions.html
last-verified: 2026-09-29
status: verified
```

### Stem

A teammate merges the member lookup below with the note "SQLAlchemy handles
escaping". What breaks?

### Scenario

```python
stmt = text(f"SELECT id, email FROM customers WHERE org_id = :org AND email = '{email}'")
rows = session.execute(stmt, {"org": org_id}).all()
```

### Options

- A) Nothing, since `text()` escapes every value that appears in the statement
- B) `email` becomes SQL text, so a quote in it can drop the `org_id` filter
- C) The `:org` bind fails, as `text()` needs every value bound or none of them
- D) SQLAlchemy raises at run time, as `text()` rejects strings with quotes

### Answer

B

### Why

The f-string runs before SQLAlchemy sees anything, so `text()` receives the
email as part of the SQL and binds only `:org`. SQLAlchemy's tutorial says a
literal value "should never be stringified into SQL string directly; a parameter
should always be used". A replay of `x' OR '1'='1` as org 1 returned org 2's
customer, since `AND` binds tighter than `OR`; `:email` fixes it.

### Why not

- A) An ORM binds the values it is given as parameters; text pasted into the statement string is never one of them.
- C) Bound and literal parts mix freely: the ordinary lookup returned one row.
- D) Quotes are ordinary SQL, and the ordinary lookup contains two of them.

### Verified-output

```
normal : [(1, 'ana@acme.test')]
quote  : [(1, 'ana@acme.test'), (2, 'bo@acme.test'), (3, 'cy@globex.test')]
bound  : []
```
docker python:3.12 (Python 3.12.14) + Debian postgresql 17.11, SQLAlchemy 2.1.1, psycopg 3.3.6, `--network none`; customers 1-2 in org 1, customer 3 in org 2
