---
lesson: aws-cloud-L2-04-serverless
title: Lambda & serverless
skill: aws-cloud
track: technology-services
level: L2
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-26
---

## aws-cloud-L2-04-serverless-q01

```yaml
id: aws-cloud-L2-04-serverless-q01
format: mcq
difficulty: 2
tags: [lambda, timeout, quotas]
source: https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html
last-verified: 2026-09-26
status: verified
```

### Stem

What is the maximum time a standard Lambda function invocation can run
before it is terminated?

### Options

- A) 5 minutes
- B) There is no limit if the function keeps sending heartbeats
- C) 60 seconds
- D) 15 minutes (900 seconds)

### Answer

D

### Why

The configurable function timeout tops out at 900 seconds. Work that can't
finish in 15 minutes belongs elsewhere — Step Functions orchestration,
ECS/Fargate tasks, or AWS Batch — which is the decision this limit is meant
to force.

### Why not

- A) 5 minutes was Lambda's earlier ceiling and survives in stale training
  material.
- B) There is no heartbeat/keep-alive mechanism for a single invocation.
- C) 60 seconds is a common *default* people set, not the ceiling.

## aws-cloud-L2-04-serverless-q02

```yaml
id: aws-cloud-L2-04-serverless-q02
format: mcq
difficulty: 3
tags: [lambda, memory, cpu-allocation]
source: https://docs.aws.amazon.com/lambda/latest/dg/configuration-memory.html
last-verified: 2026-09-26
status: verified
```

### Stem

A CPU-bound Lambda function is too slow. There is no CPU setting in the
configuration. How do you give it more CPU?

### Options

- A) Attach the function to a compute-optimized instance family
- B) Increase the memory setting — Lambda allocates CPU proportionally to memory (128 MB up to 10,240 MB)
- C) Enable provisioned concurrency, which runs on faster hardware
- D) Raise the timeout so the function has more time to compute

### Answer

B

### Why

Memory is Lambda's only power dial: Lambda "allocates CPU power in proportion
to the amount of memory configured" across the 128 MB–10,240 MB range (the
equivalent of one vCPU at 1,769 MB).
For CPU-bound code, paying for more memory often *reduces* cost because
duration falls proportionally.

### Why not

- A) Lambda abstracts instances away entirely; there is no family selection.
- C) Provisioned concurrency removes cold starts; execution hardware and
  per-invoke CPU are unchanged.
- D) Timeout changes when the function is killed, not how fast it runs.

## aws-cloud-L2-04-serverless-q03

```yaml
id: aws-cloud-L2-04-serverless-q03
format: mcq
difficulty: 3
tags: [cold-start, provisioned-concurrency]
source: https://docs.aws.amazon.com/lambda/latest/dg/provisioned-concurrency.html
last-verified: 2026-09-26
status: verified
```

### Stem

A latency-sensitive API sees occasional slow requests when Lambda
initializes new execution environments (cold starts). Which feature keeps a
specified number of environments initialized and ready to respond
immediately?

### Options

- A) Lambda SnapStart in its default off state
- B) Reserved concurrency
- C) Provisioned concurrency
- D) Increasing the function's ephemeral storage

### Answer

C

### Why

Provisioned concurrency pre-initializes a set number of execution
environments (code downloaded, runtime started, init code run), so requests
served by them skip cold-start latency entirely — at an hourly price for
keeping them warm.

### Why not

- A) SnapStart (snapshot-based fast restore, e.g. for Java) does reduce cold
  starts, but not when it's off; the stem asks for the feature to enable.
- B) Reserved concurrency *caps and guarantees* a concurrency share; it does
  not pre-warm anything — the naming near-collision is the classic trap.
- D) Ephemeral storage sizes `/tmp`; it has nothing to do with startup
  latency.

## aws-cloud-L2-04-serverless-q04

```yaml
id: aws-cloud-L2-04-serverless-q04
format: fill-blank
difficulty: 2
tags: [lambda, cli, handler]
source: https://docs.aws.amazon.com/cli/latest/reference/lambda/create-function.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete this CLI call creating a Python function: fill in the flag that
names the entry point (file `app.py`, function `handler`).

### Code

```bash
aws lambda create-function \
  --function-name orders-processor \
  --runtime python3.13 \
  --role arn:aws:iam::111122223333:role/lambda-exec \
  --zip-file fileb://function.zip \
  ____ app.handler
```

### Answer

`--handler`

### Why

`--handler` tells the runtime which code to invoke — for Python,
`<module>.<function>` (`app.handler` = function `handler` in `app.py`).
A handler string that names the wrong module fails at invoke time with
`Runtime.ImportModuleError`.

## aws-cloud-L2-04-serverless-q05

```yaml
id: aws-cloud-L2-04-serverless-q05
format: debug-snippet
difficulty: 3
tags: [lambda, iam, execution-role, logs]
source: https://docs.aws.amazon.com/lambda/latest/dg/lambda-intro-execution-role.html
last-verified: 2026-09-26
status: verified
```

### Stem

A new Lambda function runs successfully (its caller gets results) but
nothing ever appears in CloudWatch Logs. Here is the execution role's only
policy. What is wrong?

### Code

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["s3:GetObject", "s3:PutObject"],
    "Resource": "arn:aws:s3:::orders-data/*"
  }]
}
```

### Options

- A) Logging requires the function's *resource-based* policy to allow CloudWatch
- B) CloudWatch Logs must first be enabled Region-wide in the console
- C) The role lacks CloudWatch Logs permissions (`logs:CreateLogGroup`, `logs:CreateLogStream`, `logs:PutLogEvents`), so Lambda cannot write the function's logs
- D) The S3 statement overrides logging because policies are evaluated alphabetically by service

### Answer

C

### Why

Lambda writes logs *using the execution role*; without the three `logs:`
actions (bundled in the managed policy `AWSLambdaBasicExecutionRole`), log
delivery fails silently while the function itself keeps working. "Function
works, no logs" almost always means a missing basic-execution policy.

### Why not

- A) Resource-based policies on Lambda control who may *invoke* the
  function, not what it can call out to.
- B) CloudWatch Logs has no Region-wide enable switch; log groups are
  created on demand — given permission.
- D) No such ordering exists; unrelated allows never suppress each other.

## aws-cloud-L2-04-serverless-q06

```yaml
id: aws-cloud-L2-04-serverless-q06
format: what-breaks
difficulty: 3
tags: [lambda, concurrency, throttling]
source: https://docs.aws.amazon.com/lambda/latest/dg/configuration-concurrency.html
last-verified: 2026-09-26
status: verified
```

### Stem

One team sets reserved concurrency of 900 on its batch-processing function
in an account whose total concurrency limit is 1,000, shared with a dozen
other production functions. What breaks when the batch job spins up?

### Scenario

The batch function scales toward its 900 reserved environments; the other
functions previously peaked around 300 concurrent executions combined.

### Options

- A) The other functions get throttled — reserved concurrency is carved out of the account pool, leaving only 100 for everything else
- B) The account limit automatically raises itself to 1,900
- C) The batch function fails to scale past 100, because Lambda enforces a guardrail preventing any single function's reservation from exceeding half the account concurrency limit
- D) Nothing — reserved concurrency is extra capacity added on top of the account limit

### Answer

A

### Why

Reserving concurrency both guarantees and *subtracts*: the 900 environments
are exclusively the batch function's, so the unreserved pool shared by every
other function shrinks to 100. When their combined demand exceeds that, they
throttle (429s / retries), even while the batch function is idle. Reserved
concurrency is a zero-sum allocation within the account's Regional limit.

### Why not

- B) Account concurrency raises only via a Service Quotas request, never
  automatically.
- C) No half-limit rule exists; Lambda only keeps 100 units unreserved, so
  900 is the most this account can reserve.
- D) Reservations partition the existing limit; they never add capacity.

## aws-cloud-L2-04-serverless-q07

```yaml
id: aws-cloud-L2-04-serverless-q07
format: mcq
difficulty: 2
tags: [api-gateway, event-sources]
source: https://docs.aws.amazon.com/apigateway/latest/developerguide/welcome.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which service provides a managed HTTP front door — routing, throttling, and
authorization — for invoking Lambda functions from web clients?

### Options

- A) Amazon SQS
- B) AWS Step Functions
- C) AWS App Config
- D) Amazon API Gateway

### Answer

D

### Why

API Gateway terminates HTTP(S), maps routes to integrations (Lambda being
the most common), and layers on throttling, auth (IAM/Cognito/JWT/Lambda
authorizers), and stages — the standard serverless web API pattern, "API
Gateway + Lambda".

### Why not

- A) SQS is a queue — an asynchronous event source, not a web front door.
- B) Step Functions orchestrates workflows between services; it is not an
  HTTP endpoint for clients.
- C) AppConfig manages application configuration/feature flags, unrelated to
  request routing.

## aws-cloud-L2-04-serverless-q08

```yaml
id: aws-cloud-L2-04-serverless-q08
format: cloze-config
difficulty: 3
tags: [sam, serverless-framework, iac]
source: https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/sam-resource-function.html
last-verified: 2026-09-26
status: verified
```

### Stem

This AWS SAM template defines a Lambda function. Fill in the SAM resource
type.

### Config

```yaml
Transform: AWS::Serverless-2016-10-31
Resources:
  OrdersFunction:
    Type: ____
    Properties:
      Handler: app.handler
      Runtime: python3.13
      MemorySize: 512
      Timeout: 30
```

### Answer

`AWS::Serverless::Function`

### Why

SAM's `AWS::Serverless::Function` is the shorthand the
`AWS::Serverless-2016-10-31` transform expands into `AWS::Lambda::Function`
plus its role, permissions, and event sources. Using the raw
`AWS::Lambda::Function` type under a SAM transform is valid but forfeits the
shorthand — the blank tests knowing which layer this template speaks.

## aws-cloud-L2-04-serverless-q09

```yaml
id: aws-cloud-L2-04-serverless-q09
format: mcq
difficulty: 3
tags: [fargate, service-selection, containers]
source: https://docs.aws.amazon.com/AmazonECS/latest/developerguide/AWS_Fargate.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team has a containerized web service that must run continuously and
sometimes handles requests for 30+ minutes, but they want no EC2 instances
to manage. Which compute option fits?

### Options

- A) EC2 Spot instances in an Auto Scaling group
- B) AWS Fargate (with ECS or EKS)
- C) AWS Elastic Beanstalk on EC2
- D) AWS Lambda with container images

### Answer

B

### Why

Fargate is serverless *container* compute: long-running services with no
instance management. Lambda's 15-minute invocation ceiling and
request-per-invocation model rule it out for continuous 30-minute request
handling, which is the boundary this question tests.

### Why not

- A) Spot ASGs are exactly the EC2 management the team wants to avoid — plus
  interruptions.
- C) Beanstalk provisions and manages EC2 under the hood; the instances are
  still yours.
- D) Lambda accepts container images as a packaging format, but the
  execution model and the 900-second timeout are unchanged.

## aws-cloud-L2-04-serverless-q10

```yaml
id: aws-cloud-L2-04-serverless-q10
format: fill-blank
difficulty: 3
tags: [lambda, deployment-package, quotas]
source: https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html
last-verified: 2026-09-26
status: verified
```

### Stem

A build pipeline checks deployment artifact sizes against Lambda's limits.
Fill in the unzipped ceiling.

### Code

```text
lambda .zip package limits:
  zipped upload (API/SDK/console): 50 MB
  unzipped contents incl. layers:  ____ MB
  container image (uncompressed):  10 GB
```

### Answer

`250`

### Why

A .zip-deployed function plus all its layers must unzip to at most 250 MB;
past that, teams switch to container-image packaging (10 GB uncompressed) or
trim dependencies. The 50/250 MB pair is the boundary that pushes ML-sized
dependencies to images or EFS.

## aws-cloud-L2-04-serverless-q11

```yaml
id: aws-cloud-L2-04-serverless-q11
format: command-recall
difficulty: 2
tags: [lambda, cli, invocation]
source: https://docs.aws.amazon.com/cli/latest/reference/lambda/invoke.html
last-verified: 2026-09-26
status: verified
```

### Stem

Using the AWS CLI, synchronously invoke the function `orders-processor`
with payload `{"id": 7}` and write the response to `out.json`. What is the
command? (Assume CLI v2, so the payload must be passed as base64 or with the
raw-in flag; give the common raw-payload form.)

### Answer

`aws lambda invoke --function-name orders-processor --cli-binary-format raw-in-base64-out --payload '{"id": 7}' out.json`
(accepted: flags in any order; omitting `--cli-binary-format` and passing a
base64-encoded payload; adding `--invocation-type RequestResponse`, which is
the default)

### Why

`lambda invoke` defaults to synchronous `RequestResponse`; CLI v2 treats
`--payload` as base64 unless `--cli-binary-format raw-in-base64-out` is set —
without it, CLI v2 tries to decode the raw JSON as base64 and rejects it. The
positional argument is the outfile for the function's response.

## aws-cloud-L2-04-serverless-q12

```yaml
id: aws-cloud-L2-04-serverless-q12
format: what-breaks
difficulty: 3
tags: [lambda, async-invocation, retries, idempotency]
source: https://docs.aws.amazon.com/lambda/latest/dg/invocation-async-error-handling.html
last-verified: 2026-09-26
status: verified
```

### Stem

A function is invoked asynchronously by S3 events and sends a confirmation
email per object. Under async invocation defaults, what surprises the team
when the function occasionally errors on its final line *after* sending the
email?

### Scenario

Async invocations that throw are retried by Lambda (default: 2 retries with
backoff). The email-send succeeded before the error each time.

### Options

- A) Customers receive duplicate emails — async retries re-run the whole handler, so non-idempotent side effects repeat
- B) The S3 event is lost immediately on the first error
- C) Nothing repeats — Lambda checkpoints the handler's progress internally on each retry and resumes execution just after the line that failed
- D) Retries only happen if the team configures a dead-letter queue first

### Answer

A

### Why

Lambda's async path queues the event and, on function error, by default
"attempts to run it two more times" (one minute, then two minutes apart). Any side effect already performed
(email, payment, insert) happens again unless the handler is idempotent —
the canonical serverless design lesson: retries are at-least-once delivery.

### Why not

- B) The event is retried first and only discarded (or dead-lettered, if
  configured) after retries are exhausted.
- C) A standard (non-durable) function has no partial-progress
  checkpointing; a retry runs the handler from the top.
- D) A DLQ/failure destination changes where *exhausted* events go; the two
  default retries happen regardless.
