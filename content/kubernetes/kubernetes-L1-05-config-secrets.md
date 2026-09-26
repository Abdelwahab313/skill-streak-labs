---
lesson: kubernetes-L1-05-config-secrets
title: ConfigMaps & Secrets
skill: kubernetes
track: workloads-scheduling
level: L1
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# ConfigMaps & Secrets

## kubernetes-L1-05-config-secrets-q01

```yaml
id: kubernetes-L1-05-config-secrets-q01
format: mcq
difficulty: 1
tags: [configmaps, secrets]
source: https://kubernetes.io/docs/concepts/configuration/configmap/
last-verified: 2026-09-26
status: verified
```

### Stem

Your app needs a feature-flag file and a log-level setting — nothing sensitive. Which resource should hold them?

### Options

- A) A ConfigMap
- B) A Secret
- C) Environment variables hardcoded in the image
- D) A PersistentVolume

### Answer

A

### Why

ConfigMaps exist to store non-confidential key-value configuration separately from container images, so the same image runs across environments. The docs are explicit that ConfigMaps provide no secrecy — which is fine here, and keeps Secrets reserved for actual credentials.

### Why not

- B) Secrets work, but they carry handling costs (RBAC scoping, encryption-at-rest concerns) that plain flags don't warrant — "put everything in Secrets" blurs the audit boundary.
- C) Baking config into the image forces a rebuild per environment — the exact coupling ConfigMaps remove.
- D) A PV is storage for data, wildly oversized for two settings and not injectable as env vars.

## kubernetes-L1-05-config-secrets-q02

```yaml
id: kubernetes-L1-05-config-secrets-q02
format: mcq
difficulty: 2
tags: [secrets, base64, encryption]
source: https://kubernetes.io/docs/concepts/configuration/secret/
last-verified: 2026-09-26
status: verified
```

### Stem

How are values in a Secret's `data` field protected in a default (out-of-the-box) cluster?

### Options

- A) They are encrypted with the cluster CA key
- B) They are base64-encoded only — stored unencrypted in etcd
- C) They are hashed with bcrypt before storage
- D) They are AES-encrypted by the API server automatically

### Answer

B

### Why

The docs state it plainly: "Kubernetes Secrets are, by default, stored unencrypted in the API server's underlying data store (etcd)." base64 is an *encoding* for transport of arbitrary bytes, trivially reversible; real protection requires enabling encryption at rest and tight RBAC.

### Why not

- A) The cluster CA signs certificates; it plays no role in storing Secret data.
- C) Hashing would destroy the values; Secrets must be recoverable by consumers.
- D) Encryption at rest exists but must be explicitly configured via an EncryptionConfiguration — it is off by default.

## kubernetes-L1-05-config-secrets-q03

```yaml
id: kubernetes-L1-05-config-secrets-q03
format: cloze-config
difficulty: 2
tags: [configmaps, env-vars, pod-spec]
source: https://kubernetes.io/docs/concepts/configuration/configmap/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the field so the container gets `LOG_LEVEL` from key `log_level` of ConfigMap `app-config`.

### Config

```yaml
spec:
  containers:
  - name: app
    image: registry.example.com/app:1.0
    env:
    - name: LOG_LEVEL
      valueFrom:
        ____:
          name: app-config
          key: log_level
```

### Answer

`configMapKeyRef`

### Why

`env[].valueFrom.configMapKeyRef` pulls a single named key out of a ConfigMap into one environment variable (the Secret twin is `secretKeyRef`). This is the per-key form; importing *all* keys at once is `envFrom.configMapRef` instead.

## kubernetes-L1-05-config-secrets-q04

```yaml
id: kubernetes-L1-05-config-secrets-q04
format: cloze-config
difficulty: 2
tags: [secrets, stringdata, manifests]
source: https://kubernetes.io/docs/concepts/configuration/secret/
last-verified: 2026-09-26
status: verified
```

### Stem

You want to write the password as plaintext in the manifest and let Kubernetes handle the encoding on write. Complete the field name.

### Config

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: db-credentials
type: Opaque
____:
  password: S3cretPassw0rd
```

### Answer

`stringData`

### Why

`stringData` accepts plaintext and the API server base64-encodes it into `data` on storage — the convenient authoring field. Putting raw plaintext under `data` fails, because `data` values must already be valid base64.

## kubernetes-L1-05-config-secrets-q05

```yaml
id: kubernetes-L1-05-config-secrets-q05
format: command-recall
difficulty: 2
tags: [kubectl-create, secrets]
source: https://kubernetes.io/docs/concepts/configuration/secret/
last-verified: 2026-09-26
status: verified
```

### Stem

Give the kubectl command that creates a generic Secret named `db-pass` with one key `password` set to `S3cret` — straight from the command line, no manifest.

### Answer

`kubectl create secret generic db-pass --from-literal=password=S3cret`

Accepted variants: additional `--from-literal` pairs; `-n <namespace>`.

### Why

`kubectl create secret generic` handles the base64 encoding for you; `--from-literal=key=value` sets inline values and `--from-file` reads them from files. `generic` is the subcommand for Opaque secrets — `tls` and `docker-registry` are the other specialized ones.

## kubernetes-L1-05-config-secrets-q06

```yaml
id: kubernetes-L1-05-config-secrets-q06
format: mcq
difficulty: 2
tags: [envfrom, configmaps, env-vars]
source: https://kubernetes.io/docs/concepts/configuration/configmap/
last-verified: 2026-09-26
status: verified
```

### Stem

A ConfigMap has 30 keys and the container should receive every one of them as an environment variable, without listing them individually. Which construct does that?

### Options

- A) `envFrom` with a `configMapRef` to the ConfigMap
- B) `valueFrom` with `fieldRef` to the ConfigMap
- C) A volume mount of the ConfigMap at `/etc/env`
- D) `env` with 30 `configMapKeyRef` entries

### Answer

A

### Why

`envFrom: [{configMapRef: {name: ...}}]` imports every key of the ConfigMap as an environment variable in one stanza. It's the bulk counterpart to per-key `configMapKeyRef`.

### Why not

- B) `fieldRef` exposes Pod fields (name, namespace, IP) via the downward API — nothing to do with ConfigMaps.
- C) Mounting creates *files*, one per key; processes don't read env vars from a directory.
- D) Works but is exactly the enumeration the stem excludes — and it drifts every time a key is added.

## kubernetes-L1-05-config-secrets-q07

```yaml
id: kubernetes-L1-05-config-secrets-q07
format: what-breaks
difficulty: 2
tags: [configmaps, env-vars, updates]
source: https://kubernetes.io/docs/concepts/configuration/configmap/
last-verified: 2026-09-26
status: verified
```

### Stem

You edit a ConfigMap that a running Pod consumes as environment variables via `envFrom`. What does the running container see?

### Scenario

Ops expects the new values to take effect "within a minute, like they do for our mounted config files."

### Options

- A) The container is automatically restarted by the kubelet, which watches consumed ConfigMaps for changes
- B) The env vars update within the kubelet sync period, roughly a minute, like mounted files do
- C) Nothing changes — env vars are fixed at container start; only a restart picks up the new values
- D) Only newly added keys appear as new env vars; existing values stay stale until restart

### Answer

C

### Why

Environment variables are injected once, at container creation — Kubernetes does not (and cannot, per POSIX process semantics) update a live process's environment. Volume-mounted ConfigMaps *are* refreshed eventually by the kubelet, which is exactly why the two consumption modes behave differently and why the ops expectation breaks here.

### Why not

- A) No component restarts containers on ConfigMap changes; rollout-on-change requires tooling (e.g. checksum annotations, Reloader).
- B) The kubelet sync refreshes mounted volumes, not process environments.
- D) There is no partial injection — the environment is entirely frozen at start.

## kubernetes-L1-05-config-secrets-q08

```yaml
id: kubernetes-L1-05-config-secrets-q08
format: debug-snippet
difficulty: 2
tags: [secrets, base64, manifests]
source: https://kubernetes.io/docs/concepts/configuration/secret/
last-verified: 2026-09-26
status: verified
```

### Stem

`kubectl apply` rejects this Secret with `illegal base64 data`. What is the correct fix?

### Code

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: api-key
type: Opaque
data:
  key: super-secret-value!
```

### Options

- A) Wrap the value in double quotes so YAML treats it as a string
- B) Change `type: Opaque` to `type: kubernetes.io/basic-auth`
- C) Keep the plaintext but rename the field from `data` to `stringData`
- D) Remove the `!` — special characters are not allowed in Secret `data` values

### Answer

C

### Why

`data` values must be base64-encoded; `super-secret-value!` isn't valid base64, so decoding fails at admission. Either pre-encode it (`echo -n ... | base64`) under `data`, or — simpler — move the plaintext under `stringData` and let the API server encode it.

### Why not

- A) Quoting changes YAML parsing, not base64 validity.
- B) The `type` field describes intended usage/required keys; it never relaxes the encoding rule for `data`.
- D) Secrets hold arbitrary bytes — special characters are fine once properly encoded; blaming the `!` misreads the error.

## kubernetes-L1-05-config-secrets-q09

```yaml
id: kubernetes-L1-05-config-secrets-q09
format: what-breaks
difficulty: 2
tags: [configmaps, size-limit]
source: https://kubernetes.io/docs/concepts/configuration/configmap/
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate tries to ship a 5 MiB ML model file to Pods inside a ConfigMap. What happens?

### Scenario

`kubectl create configmap model --from-file=model.bin` on the 5 MiB file.

### Options

- A) It works, but reads are slow
- B) The ConfigMap is created with the file truncated to 1 MiB
- C) It works only if stored under `binaryData` instead of `data`
- D) Creation is rejected — ConfigMap data cannot exceed 1 MiB

### Answer

D

### Why

"The data stored in a ConfigMap cannot exceed 1 MiB": validation rejects anything over 1,048,576 bytes (`Too long: may not be more than 1048576 bytes`). At 5 MiB the base64-encoded request is refused even earlier, by the API server's 3 MiB request-body cap (`Request entity too large`). Larger payloads belong in a volume, an image layer, or object storage the app fetches.

### Why not

- A) There is no accept-but-slow mode; the limit is a hard admission failure.
- B) Kubernetes never silently truncates user data.
- C) `binaryData` changes encoding (base64 for binary content), not the size ceiling — both fields count against the same 1 MiB.

## kubernetes-L1-05-config-secrets-q10

```yaml
id: kubernetes-L1-05-config-secrets-q10
format: mcq
difficulty: 2
tags: [secrets, secret-types]
source: https://kubernetes.io/docs/concepts/configuration/secret/
last-verified: 2026-09-26
status: verified
```

### Stem

A Secret manifest omits the `type` field. Which type does it get?

### Options

- A) `generic`
- B) `Opaque`
- C) `kubernetes.io/basic-auth`
- D) `kubernetes.io/service-account-token`

### Answer

B

### Why

`Opaque` is the default Secret type for arbitrary user-defined data. Built-in types like `kubernetes.io/tls` or `kubernetes.io/dockerconfigjson` exist to declare intent and let the API validate required keys — but they must be requested explicitly.

### Why not

- A) `generic` is the *kubectl subcommand* that produces Opaque secrets; it isn't an API type value.
- C) `basic-auth` is a specific built-in type requiring `username`/`password` keys — never a default.
- D) Service-account token Secrets are special control-plane-managed objects, not a default for user data.

## kubernetes-L1-05-config-secrets-q11

```yaml
id: kubernetes-L1-05-config-secrets-q11
format: fill-blank
difficulty: 2
tags: [kubectl-create, configmaps]
source: https://kubernetes.io/docs/concepts/configuration/configmap/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the flag so the ConfigMap gets a key `application.properties` whose value is that file's contents.

### Code

```bash
kubectl create configmap app-config --from-____=application.properties
```

### Answer

`file`

Accepted variants: `--from-file=application.properties` written with a custom key (`--from-file=mykey=application.properties`).

### Why

`--from-file` stores a file's contents under a key named after the file (or an explicit `key=path`). Its siblings: `--from-literal` for inline pairs and `--from-env-file` for `KEY=value` line files — three flags people permanently shuffle.

## kubernetes-L1-05-config-secrets-q12

```yaml
id: kubernetes-L1-05-config-secrets-q12
format: mcq
difficulty: 2
tags: [immutable, configmaps, secrets]
source: https://kubernetes.io/docs/concepts/configuration/configmap/
last-verified: 2026-09-26
status: verified
```

### Stem

A ConfigMap is created with `immutable: true`. What does that enforce?

### Options

- A) It survives namespace deletion — immutable objects are protected from garbage collection when their namespace is removed
- B) Pods can mount it as a read-only volume, but the API blocks consuming it through `env` or `envFrom`
- C) Only cluster admins may edit it — writes require the `update` verb bound through a cluster-admin RBAC role
- D) Its data can never be changed — to alter the config you must create a new ConfigMap (or delete and recreate)

### Answer

D

### Why

Immutable ConfigMaps/Secrets (stable since v1.21, field available from v1.19) reject all data mutations after creation; changing config means shipping a new object and repointing consumers. The payoff is safety against accidental edits plus a real scalability win — the kubelet stops watching immutable objects.

### Why not

- A) Namespace deletion removes everything in it — immutability offers no afterlife.
- B) Consumption modes are unrestricted; mounts of ConfigMaps are read-only anyway.
- C) Edit rights are RBAC's job; `immutable` blocks *everyone*, admins included.
