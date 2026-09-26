---
lesson: kubernetes-L3-04-gateway-api
title: Gateway API
skill: kubernetes
track: networking
level: L3
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# Gateway API

## kubernetes-L3-04-gateway-api-q01

```yaml
id: kubernetes-L3-04-gateway-api-q01
skill: kubernetes
level: L3
lesson: kubernetes-L3-04-gateway-api
format: mcq
difficulty: 3
tags: [gateway-api, role-oriented-design]
source: https://kubernetes.io/docs/concepts/services-networking/gateway/
last-verified: 2026-09-26
status: verified
```

### Stem

Gateway API is "role-oriented": each kind maps to an organizational role.
Which resource is designed for the *application developer* to own?

### Options

- A) GatewayClass
- B) Gateway
- C) HTTPRoute
- D) EndpointSlice

### Answer

C

### Why

The three-tier split is: infrastructure provider defines GatewayClass (which
controller implements it), cluster operator provisions Gateways (listeners,
ports, TLS), and application developers write Routes (HTTPRoute/GRPCRoute)
that attach to those Gateways. This lets app teams manage routing rules
without any permission on the shared load-balancing infrastructure — the
governance problem Ingress annotations never solved cleanly.

### Why not

- A) GatewayClass is the infrastructure provider's contract — like
  StorageClass for provisioners.
- B) Gateways carry cluster-level concerns (ports, addresses, TLS certs) that
  operators keep away from app teams.
- D) EndpointSlice is core service plumbing, not a Gateway API kind at all.

## kubernetes-L3-04-gateway-api-q02

```yaml
id: kubernetes-L3-04-gateway-api-q02
skill: kubernetes
level: L3
lesson: kubernetes-L3-04-gateway-api
format: cloze-config
difficulty: 3
tags: [gateway, gatewayclass-binding]
source: https://kubernetes.io/docs/concepts/services-networking/gateway/
last-verified: 2026-09-26
status: verified
```

### Stem

This Gateway must be managed by the controller behind the class
`example-class`. Fill in the field name that binds it.

### Config

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: example-gateway
spec:
  ____: example-class
  listeners:
  - name: http
    protocol: HTTP
    port: 80
```

### Answer

`gatewayClassName`

### Why

A Gateway is associated with exactly one GatewayClass via
`spec.gatewayClassName`; the class's `controllerName` names the controller
that reconciles it. The pattern deliberately mirrors
PersistentVolumeClaim → StorageClass: pick a class, let its controller do the
provisioning.

## kubernetes-L3-04-gateway-api-q03

```yaml
id: kubernetes-L3-04-gateway-api-q03
skill: kubernetes
level: L3
lesson: kubernetes-L3-04-gateway-api
format: fill-blank
difficulty: 3
tags: [httproute, route-attachment]
source: https://kubernetes.io/docs/concepts/services-networking/gateway/
last-verified: 2026-09-26
status: verified
```

### Stem

An HTTPRoute declares which Gateway(s) it attaches to with one field. Fill in
the blank.

### Code

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: example-httproute
spec:
  ____:
  - name: example-gateway
  hostnames:
  - "www.example.com"
```

### Answer

`parentRefs`

### Why

Routes attach *upward* via `spec.parentRefs`, naming the Gateway (optionally a
specific listener via `sectionName`). Attachment is bidirectional trust: the
route must reference the Gateway, and the Gateway's listener must allow routes
from that namespace — either side can refuse.

## kubernetes-L3-04-gateway-api-q04

```yaml
id: kubernetes-L3-04-gateway-api-q04
skill: kubernetes
level: L3
lesson: kubernetes-L3-04-gateway-api
format: mcq
difficulty: 4
tags: [allowed-routes, namespaces]
source: https://kubernetes.io/docs/concepts/services-networking/gateway/
last-verified: 2026-09-26
status: verified
```

### Stem

A Gateway's listener sets no `allowedRoutes` configuration. Routes from which
namespaces can attach to it?

### Options

- A) None until `allowedRoutes` is set explicitly
- B) Only the Gateway's own namespace
- C) Only namespaces labelled `gateway-access: "true"`
- D) Every namespace in the cluster

### Answer

B

### Why

The default is `allowedRoutes.namespaces.from: Same` — a Gateway only accepts
Routes from its own namespace. Cross-namespace attachment (the shared-gateway
pattern: infra namespace owns the Gateway, app namespaces own Routes) requires
opting in with `from: All` or `from: Selector` plus a namespace selector.
Closed-by-default is the security posture Ingress lacked.

### Why not

- A) Same-namespace attachment works out of the box; that's what makes small
  setups simple.
- C) A label-based gate exists, but only via an explicit `Selector`
  configuration — there is no magic well-known label.
- D) All-namespace attachment is exactly the thing you must opt into, not the
  default.

## kubernetes-L3-04-gateway-api-q05

```yaml
id: kubernetes-L3-04-gateway-api-q05
skill: kubernetes
level: L3
lesson: kubernetes-L3-04-gateway-api
format: debug-snippet
difficulty: 4
tags: [route-attachment, cross-namespace]
source: https://kubernetes.io/docs/concepts/services-networking/gateway/
last-verified: 2026-09-26
status: verified
```

### Stem

The platform team runs `shared-gw` in namespace `infra`. An app team created
this HTTPRoute in namespace `shop`, but traffic returns 404 and the route's
status shows it was not accepted. Diagnose.

### Code

```yaml
# namespace infra
kind: Gateway
metadata:
  name: shared-gw
  namespace: infra
spec:
  gatewayClassName: example-class
  listeners:
  - name: http
    protocol: HTTP
    port: 80
---
# namespace shop
kind: HTTPRoute
metadata:
  name: shop-route
  namespace: shop
spec:
  parentRefs:
  - name: shared-gw
    namespace: infra
  rules:
  - backendRefs:
    - name: shop-svc
      port: 8080
```

### Options

- A) HTTP listeners cannot serve routes without a `hostname` — with none set on either object there is nothing to match requests against
- B) `parentRefs` may not carry a `namespace` field — Gateway references are resolved in the route's own namespace only
- C) The route needs a ReferenceGrant in `infra` — cross-namespace parentRefs are denied until the target namespace grants them
- D) The listener has no `allowedRoutes` opening it to other namespaces, so the cross-namespace attachment is refused

### Answer

D

### Why

Attachment is mutual: the route points at the Gateway, and the Gateway's
listener must allow the route's namespace. With `allowedRoutes` unset, the
default `from: Same` rejects `shop`'s route. Fix on the Gateway side, e.g.
`allowedRoutes.namespaces.from: Selector` with a label matching app
namespaces.

### Why not

- A) Listener/route hostnames are optional for plain HTTP; absence matches all
  hosts rather than refusing attachment.
- B) `parentRefs.namespace` is exactly how a route targets a Gateway in
  another namespace — legal and required here.
- C) ReferenceGrant governs cross-namespace *backendRefs* (route → Service),
  not route→Gateway attachment, which `allowedRoutes` governs.

## kubernetes-L3-04-gateway-api-q06

```yaml
id: kubernetes-L3-04-gateway-api-q06
skill: kubernetes
level: L3
lesson: kubernetes-L3-04-gateway-api
format: mcq
difficulty: 3
tags: [api-versions, gateway-api]
source: https://kubernetes.io/docs/concepts/services-networking/gateway/
last-verified: 2026-09-26
status: verified
```

### Stem

Which `apiVersion` do the GA Gateway API kinds (GatewayClass, Gateway,
HTTPRoute, GRPCRoute) use?

### Options

- A) `gateway.networking.k8s.io/v1`
- B) `gateway.k8s.io/v1`
- C) `networking.gateway.k8s.io/v1`
- D) `networking.k8s.io/v1`

### Answer

A

### Why

Gateway API ships as CRDs under the `gateway.networking.k8s.io` group; the
core kinds graduated to `v1`. It is not part of the built-in API — you install
the CRDs (or your implementation installs them), which is also why a bare
cluster has no `gateway` resources at all.

### Why not

- B) Drops the `networking` segment; no such group exists.
- C) Reverses the real group's segments.
- D) `networking.k8s.io/v1` is the built-in group for Ingress and
  NetworkPolicy — the natural but wrong guess.

## kubernetes-L3-04-gateway-api-q07

```yaml
id: kubernetes-L3-04-gateway-api-q07
skill: kubernetes
level: L3
lesson: kubernetes-L3-04-gateway-api
format: what-breaks
difficulty: 4
tags: [hostname-matching, listeners]
source: https://kubernetes.io/docs/concepts/services-networking/gateway/
last-verified: 2026-09-26
status: verified
```

### Scenario

A Gateway listener is configured with `hostname: "www.example.com"`. A team
attaches an HTTPRoute whose `hostnames` list contains only
`"api.example.com"`. Requests to `api.example.com` resolve to the Gateway's
address.

### Stem

What happens to them?

### Options

- A) They are routed normally — the route's own `hostnames` list takes precedence, overriding whatever hostname the listener declares
- B) The Gateway rewrites the Host header to `www.example.com` to satisfy the listener, then forwards the request upstream
- C) They fail to match — the route's hostnames don't intersect the listener's hostname, so its rules never apply to this listener
- D) The Gateway presents its `www.example.com` certificate, so clients fail the TLS handshake with a hostname-mismatch error

### Answer

C

### Why

A route only applies where its hostnames *intersect* the listener's hostname.
`api.example.com` ∩ `www.example.com` is empty, so the route effectively
doesn't exist for this listener and the request gets the implementation's
no-match response (typically 404). The fix is a wildcard or additional
listener (`*.example.com`) or correcting the route's hostnames — a
routine-looking config pair that silently never matches is the classic Gateway
API rollout bug.

### Why not

- A) There is no override; hostname matching is an intersection, a
  both-must-agree contract like attachment itself.
- B) Host rewriting only happens via explicit route filters, never implicitly.
- D) The listener is plain HTTP in this scenario; TLS isn't involved.

## kubernetes-L3-04-gateway-api-q08

```yaml
id: kubernetes-L3-04-gateway-api-q08
skill: kubernetes
level: L3
lesson: kubernetes-L3-04-gateway-api
format: order-steps
difficulty: 3
tags: [installation, setup-flow]
source: https://kubernetes.io/docs/concepts/services-networking/gateway/
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps to serve traffic through Gateway API on a cluster that has
never used it.

### Steps

- A) Create a Gateway referencing the class, defining listeners
- B) Install the Gateway API CRDs and a controller implementation
- C) Create an HTTPRoute with `parentRefs` to the Gateway and `backendRefs` to the Service
- D) Confirm a GatewayClass exists whose `controllerName` matches the installed controller
- E) Verify the Gateway got an address and the route reports Accepted, then test end to end

### Answer

B, D, A, C, E

### Why

Gateway API is not built in: CRDs plus an implementation come first (many
implementations bundle both and create their GatewayClass). Only with a class
whose `controllerName` is actually reconciled will a Gateway be programmed and
receive an address; routes attach last, and verification reads the status
conditions the controllers write back.

## kubernetes-L3-04-gateway-api-q09

```yaml
id: kubernetes-L3-04-gateway-api-q09
skill: kubernetes
level: L3
lesson: kubernetes-L3-04-gateway-api
format: mcq
difficulty: 4
tags: [referencegrant, cross-namespace]
source: https://github.com/kubernetes-sigs/gateway-api/blob/main/site/content/en/reference/api-types/referencegrant.md
last-verified: 2026-09-26
status: verified
```

### Stem

An HTTPRoute in namespace `web` needs `backendRefs` pointing at a Service in
namespace `data`. What must exist for the reference to be honored?

### Options

- A) An `allowedRoutes` entry on the Gateway naming both namespaces
- B) An RBAC RoleBinding letting the route's ServiceAccount get Services in `data`
- C) A ReferenceGrant in `web` granting itself access to `data`
- D) A ReferenceGrant in `data` permitting HTTPRoutes from `web` to reference its Services

### Answer

D

### Why

Cross-namespace object references are denied unless the *target* namespace
consents via a ReferenceGrant (from: HTTPRoute in `web`; to: Service). Placing
the grant in the target namespace is the point — the owner of the referenced
resource opts in, preventing a route author from siphoning traffic to
another team's backend unilaterally.

### Why not

- A) `allowedRoutes` controls route→Gateway attachment, the other
  cross-namespace edge in the model.
- B) RBAC governs API access by users/ServiceAccounts, not dataplane object
  references resolved by the controller.
- C) A grant in the source namespace would let teams self-authorize — the
  design forbids exactly that direction.

## kubernetes-L3-04-gateway-api-q10

```yaml
id: kubernetes-L3-04-gateway-api-q10
skill: kubernetes
level: L3
lesson: kubernetes-L3-04-gateway-api
format: fill-blank
difficulty: 3
tags: [httproute, path-matching]
source: https://kubernetes.io/docs/concepts/services-networking/gateway/
last-verified: 2026-09-26
status: verified
```

### Stem

This rule must match `/login` and everything under it (`/login/sso`, …). Fill
in the match type.

### Code

```yaml
rules:
- matches:
  - path:
      type: ____
      value: /login
  backendRefs:
  - name: example-svc
    port: 8080
```

### Answer

`PathPrefix`

### Why

HTTPRoute path matches support `PathPrefix`, `Exact`, and (implementation-
dependent) `RegularExpression`. `PathPrefix` matches on full path segments —
`/login` and `/login/sso`, but not `/loginpage` — which is stricter than a
plain string prefix and usually what API routing wants.

## kubernetes-L3-04-gateway-api-q11

```yaml
id: kubernetes-L3-04-gateway-api-q11
skill: kubernetes
level: L3
lesson: kubernetes-L3-04-gateway-api
format: mcq
difficulty: 4
tags: [grpcroute, http2]
source: https://kubernetes.io/docs/concepts/services-networking/gateway/
last-verified: 2026-09-26
status: verified
```

### Stem

What must a Gateway implementation guarantee about HTTP/2 to support
GRPCRoute?

### Options

- A) HTTP/2 with mandatory TLS on every listener
- B) HTTP/2 support without requiring an initial upgrade from HTTP/1
- C) HTTP/3 (QUIC) support, since gRPC streams require it
- D) Automatic fallback from HTTP/2 to HTTP/1 for unary calls

### Answer

B

### Why

gRPC runs on HTTP/2 end to end; clients start speaking HTTP/2 directly rather
than upgrading from HTTP/1. Gateways supporting GRPCRoute are therefore
required to accept HTTP/2 without an initial HTTP/1 upgrade — a proxy that
only reaches HTTP/2 via upgrade would break the very first gRPC frame.

### Why not

- A) h2c (cleartext HTTP/2) is permitted; TLS is common but not the stated
  requirement.
- C) gRPC-over-HTTP/3 exists experimentally, but the GRPCRoute contract is
  about HTTP/2.
- D) gRPC cannot fall back to HTTP/1; its framing depends on HTTP/2 streams.

## kubernetes-L3-04-gateway-api-q12

```yaml
id: kubernetes-L3-04-gateway-api-q12
skill: kubernetes
level: L3
lesson: kubernetes-L3-04-gateway-api
format: what-breaks
difficulty: 4
tags: [gatewayclass, controller-name, reconciliation]
source: https://kubernetes.io/docs/concepts/services-networking/gateway/
last-verified: 2026-09-26
status: verified
```

### Scenario

An operator creates a GatewayClass with
`controllerName: example.com/gateway-contoller` (note the typo) and a Gateway
referencing it. Both objects apply without errors.

### Stem

What is the observed state?

### Options

- A) The Gateway is never programmed: no controller claims the class, so no address is assigned and status conditions stay unresolved
- B) The API server rejects the Gateway at admission because the `controllerName` fails to resolve to a registered controller endpoint
- C) The in-tree gateway controller shipped with kube-controller-manager claims any unclaimed class as a fallback after a short grace period
- D) The Gateway comes up and serves traffic on its listeners, but requests hit a single backend with no load balancing applied

### Answer

A

### Why

`controllerName` is a rendezvous string: controllers watch GatewayClasses and
only reconcile those naming *them*. A typo'd name matches nobody, so the class
is never Accepted, the Gateway never gets an address, and routes never attach
— all while every `kubectl apply` succeeds. Diagnosis is reading `status`
conditions on GatewayClass/Gateway, which is where Gateway API surfaces
controller feedback.

### Why not

- B) The API server validates schema, not whether some controller exists to
  act — the same reason a bad StorageClass provisioner applies cleanly.
- C) There is no in-tree gateway controller; Gateway API is implemented
  entirely out of tree.
- D) No controller means no dataplane at all, not degraded service.
