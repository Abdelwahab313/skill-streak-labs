---
lesson: kubernetes-L2-03-ingress-gateway-intro
title: Ingress & Gateway API intro
skill: kubernetes
track: networking
level: L2
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# Ingress & Gateway API intro

CKA curriculum v1.35 alignment: Gateway API is in-curriculum; Ingress remains
supported but feature-frozen upstream.

## kubernetes-L2-03-ingress-gateway-intro-q01

```yaml
id: kubernetes-L2-03-ingress-gateway-intro-q01
format: mcq
difficulty: 2
tags: [ingress, ingress-controller, architecture]
source: https://kubernetes.io/docs/concepts/services-networking/ingress/
last-verified: 2026-09-26
status: verified
```

### Stem

You apply a syntactically valid Ingress manifest to a fresh kubeadm cluster and nothing ever routes — no address, no traffic. What is the most likely missing piece?

### Options

- A) The `kubectl expose ingress shop` step that activates the rules and allocates an address
- B) A `type: LoadBalancer` field on the Ingress spec, which is what requests an external IP address
- C) An ingress controller — the Ingress resource is only data until a controller implements it
- D) A rolling restart of the kube-proxy DaemonSet so each node reloads the new routing rules

### Answer

C

### Why

The Ingress resource is a declarative routing request; kubeadm installs no controller to fulfill it. The docs are explicit: "You must have an Ingress controller to satisfy an Ingress. Only creating an Ingress resource has no effect." Install one (ingress-nginx, Traefik, a cloud controller) and the same manifest starts working.

### Why not

- A) `kubectl expose` creates Services from workloads; it has no relationship to Ingress activation.
- B) Ingress has no `type` field — LoadBalancer is a *Service* type; the confusion comes from Services being the other way to expose traffic.
- D) kube-proxy implements Services, not Ingress rules — Ingress data planes are the controller's own proxy pods.

## kubernetes-L2-03-ingress-gateway-intro-q02

```yaml
id: kubernetes-L2-03-ingress-gateway-intro-q02
format: cloze-config
difficulty: 2
tags: [ingress, api-version, manifests]
source: https://kubernetes.io/docs/concepts/services-networking/ingress/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the apiVersion for a current (v1) Ingress resource.

### Config

```yaml
apiVersion: ____
kind: Ingress
metadata:
  name: web
spec:
  rules:
    - host: shop.example.com
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: web
                port:
                  number: 80
```

### Answer

`networking.k8s.io/v1`

### Why

Ingress graduated to `networking.k8s.io/v1` in Kubernetes 1.19; the older `extensions/v1beta1` and `networking.k8s.io/v1beta1` versions were removed in 1.22, so manifests still carrying them fail at apply time on any 1.31+ cluster.

## kubernetes-L2-03-ingress-gateway-intro-q03

```yaml
id: kubernetes-L2-03-ingress-gateway-intro-q03
format: mcq
difficulty: 3
tags: [path-types, ingress, routing]
source: https://kubernetes.io/docs/concepts/services-networking/ingress/#path-types
last-verified: 2026-09-26
status: verified
```

### Stem

An Ingress rule uses `path: /api` with `pathType: Prefix`. Which request URL does it match?

### Options

- A) `/api/v1/users` — Prefix matches on `/`-separated path elements
- B) Only exactly `/api` — anything longer needs its own rule
- C) Any path containing `api` anywhere in it
- D) `/apiv2/users` — any string beginning with `/api` matches

### Answer

A

### Why

`Prefix` matching splits the URL on `/` and compares element by element: `/api` matches `/api` and `/api/anything`, but not `/apiv2`, because `apiv2` is a different path element. String-prefix matching is precisely the wrong mental model here.

### Why not

- B) Exact-only matching is `pathType: Exact`.
- C) Substring matching exists in no Ingress pathType; regex-like behavior is controller-specific `ImplementationSpecific` territory.
- D) That is plain string-prefix behavior — the trap `pathType: Prefix`'s element-wise rule exists to avoid.

## kubernetes-L2-03-ingress-gateway-intro-q04

```yaml
id: kubernetes-L2-03-ingress-gateway-intro-q04
format: cloze-config
difficulty: 2
tags: [ingress-tls, secrets, https]
source: https://kubernetes.io/docs/concepts/services-networking/ingress/#tls
last-verified: 2026-09-26
status: verified
```

### Stem

This Ingress should terminate TLS for `shop.example.com` using the cert stored in Secret `shop-tls`. Complete the field name.

### Config

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: shop
spec:
  tls:
    - hosts:
        - shop.example.com
      ____: shop-tls
  rules:
    - host: shop.example.com
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: shop
                port:
                  number: 443
```

### Answer

`secretName`

### Why

`spec.tls[].secretName` points at a Secret of type `kubernetes.io/tls` (keys `tls.crt` and `tls.key`) in the *same namespace* as the Ingress; the controller loads it to terminate HTTPS for the listed hosts. Traffic from the controller to the backend Service is a separate, usually plaintext, hop.

## kubernetes-L2-03-ingress-gateway-intro-q05

```yaml
id: kubernetes-L2-03-ingress-gateway-intro-q05
format: mcq
difficulty: 3
tags: [ingress-class, controllers, multi-controller]
source: https://kubernetes.io/docs/concepts/services-networking/ingress/#ingress-class
last-verified: 2026-09-26
status: verified
```

### Stem

A cluster runs two ingress controllers (nginx and Traefik). What tells each controller which Ingress resources are its to implement?

### Options

- A) `spec.ingressClassName` referencing an IngressClass whose `controller` field names the implementation
- B) A `controller:` field set directly on the Ingress spec, naming an identifier like `k8s.io/ingress-nginx`
- C) The namespace the Ingress is created in — each controller reconciles only its own namespace
- D) Whichever controller's pod lists the new resource first claims it by writing its own status

### Answer

A

### Why

Each controller watches for Ingresses whose `spec.ingressClassName` points at an IngressClass carrying its controller identifier (e.g. `k8s.io/ingress-nginx`). An IngressClass marked with the `ingressclass.kubernetes.io/is-default-class: "true"` annotation catches Ingresses that omit the field.

### Why not

- B) The Ingress spec has no `controller` field; that field lives on IngressClass — one indirection away.
- C) Namespaces scope RBAC and names, not controller assignment — both controllers watch all namespaces by default.
- D) First-seen claiming would be racy; without a class match, controllers are expected to ignore the resource, which is why unclassed Ingresses can sit idle.

## kubernetes-L2-03-ingress-gateway-intro-q06

```yaml
id: kubernetes-L2-03-ingress-gateway-intro-q06
format: debug-snippet
difficulty: 3
tags: [ingress, troubleshooting, backends]
source: https://kubernetes.io/docs/concepts/services-networking/ingress/
last-verified: 2026-09-26
status: verified
```

### Stem

Requests to `shop.example.com/cart` return the controller's 503 page. The Ingress and the diagnostics below look like this — what is wrong?

### Code

```bash
$ kubectl describe ingress shop
Rules:
  Host              Path  Backends
  ----              ----  --------
  shop.example.com
                    /cart   cart:8080 ()

$ kubectl get svc cart
NAME   TYPE        CLUSTER-IP     PORT(S)
cart   ClusterIP   10.96.14.201   8080/TCP

$ kubectl get endpointslices -l kubernetes.io/service-name=cart
NAME         ADDRESSTYPE   PORTS     ENDPOINTS
cart-7h67x   IPv4          <unset>   <unset>
```

### Options

- A) Port 8080 must also be opened on the Ingress `tls` section
- B) The `cart` Service selects no ready pods, so the backend has no endpoints
- C) The controller cannot route to ClusterIP Services, only NodePort
- D) The Ingress path should be `pathType: Exact` for `/cart`

### Answer

B

### Why

The empty `()` after `cart:8080` and the EndpointSlice with no endpoints say the same thing: the Service matches zero ready pods — wrong selector, wrong labels, or pods failing readiness. The controller has nowhere to send traffic, so it serves its own 503. Fix the Service-to-pod linkage and the Ingress needs no change.

### Why not

- A) `tls` handles certificate termination; it plays no role in backend port selection.
- C) Controllers route to Service endpoints regardless of Service type; ClusterIP is the normal case.
- D) A pathType mismatch would produce 404s (no rule matched), not a 503 with an empty backend list.

## kubernetes-L2-03-ingress-gateway-intro-q07

```yaml
id: kubernetes-L2-03-ingress-gateway-intro-q07
format: mcq
difficulty: 3
tags: [gateway-api, ingress, api-evolution]
source: https://kubernetes.io/docs/concepts/services-networking/gateway/
last-verified: 2026-09-26
status: verified
```

### Stem

Why did the Kubernetes project build the Gateway API rather than keep extending Ingress?

### Options

- A) Ingress cannot terminate TLS at the edge — certificates have to live on the backend Service — and Gateway API adds first-class termination via listener `certificateRefs` on the Gateway
- B) Ingress is frozen: its single-resource design forced vendor annotations for anything past basic HTTP routing; Gateway API models roles and features as separate, expressive resources
- C) Ingress only works where a cloud provider supplies the load balancer, so on-prem and bare-metal clusters needed a portable replacement API
- D) Gateway API removes the need for an external controller — kube-controller-manager programs Gateway and HTTPRoute objects into the dataplane itself

### Answer

B

### Why

Ingress covers host/path HTTP routing and TLS termination and little else — header matching, traffic splitting, and TCP routing all leaked into non-portable controller annotations. Gateway API is the official successor: role-oriented (GatewayClass for operators, Gateway for cluster admins, Routes for app teams), portable, and expressive; upstream Ingress development is frozen in favor of it.

### Why not

- A) TLS termination is one of the few things Ingress *does* handle (`spec.tls`).
- C) Ingress runs anywhere a controller runs, including bare metal with ingress-nginx.
- D) Gateway API resources are still implemented by controllers — the split between declarative resource and implementing controller is unchanged.

## kubernetes-L2-03-ingress-gateway-intro-q08

```yaml
id: kubernetes-L2-03-ingress-gateway-intro-q08
format: mcq
difficulty: 3
tags: [gateway-api, resource-model, roles]
source: https://kubernetes.io/docs/concepts/services-networking/gateway/
last-verified: 2026-09-26
status: verified
```

### Stem

In the Gateway API resource model, which resource does an *application developer* typically own to route their app's HTTP traffic?

### Options

- A) Gateway
- B) IngressClass
- C) HTTPRoute
- D) GatewayClass

### Answer

C

### Why

The model is deliberately role-oriented: infrastructure providers define GatewayClass, cluster operators instantiate Gateways (listeners, addresses, TLS), and application developers attach HTTPRoutes to those Gateways to describe matching and backend rules for their own services — each persona edits only its layer.

### Why not

- A) Gateway is the operator-owned entry point (which ports/hosts exist at all), shared across many teams' routes.
- B) IngressClass belongs to the older Ingress API, not the Gateway API model.
- D) GatewayClass is the provider/infrastructure template — one per implementation, not per app.

## kubernetes-L2-03-ingress-gateway-intro-q09

```yaml
id: kubernetes-L2-03-ingress-gateway-intro-q09
format: cloze-config
difficulty: 3
tags: [httproute, gateway-api, parent-refs]
source: https://kubernetes.io/docs/concepts/services-networking/gateway/
last-verified: 2026-09-26
status: verified
```

### Stem

This HTTPRoute must attach to the cluster's shared Gateway named `example-gateway`. Complete the field name that declares the attachment.

### Config

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: shop-route
spec:
  ____:
    - name: example-gateway
  hostnames:
    - shop.example.com
  rules:
    - matches:
        - path:
            type: PathPrefix
            value: /cart
      backendRefs:
        - name: cart
          port: 8080
```

### Answer

`parentRefs`

### Why

An HTTPRoute binds to one or more Gateways through `spec.parentRefs`; the Gateway's listeners in turn control which routes may attach (`allowedRoutes`). This two-sided handshake is what lets operators share one Gateway across teams without any team hijacking another's hostnames.

## kubernetes-L2-03-ingress-gateway-intro-q10

```yaml
id: kubernetes-L2-03-ingress-gateway-intro-q10
format: what-breaks
difficulty: 3
tags: [ingress-tls, cross-namespace, secrets]
source: https://kubernetes.io/docs/concepts/services-networking/ingress/#tls
last-verified: 2026-09-26
status: verified
```

### Stem

A platform team moves all TLS Secrets into a central `certs` namespace, leaving app Ingresses in their own namespaces pointing at the same `secretName` values. What happens to HTTPS?

### Scenario

Ingress `shop` lives in namespace `shop`; Secret `shop-tls` now lives only in namespace `certs`. The Ingress still says `secretName: shop-tls`.

### Options

- A) Nothing changes — Secrets are cluster-scoped objects, so an Ingress in any namespace can reference `shop-tls` wherever it lives
- B) The Ingress is rejected at apply time — admission checks that the referenced Secret exists in the cluster
- C) The controller automatically searches all namespaces for a Secret with a matching name and loads the first hit
- D) TLS breaks (or falls back to the controller's default cert) — `secretName` resolves only within the Ingress's own namespace

### Answer

D

### Why

`spec.tls[].secretName` is a bare name, not a namespaced reference — the controller looks it up in the Ingress's namespace, finds nothing, and typically serves its self-signed default certificate (browsers scream). Centralizing certs requires copying/syncing Secrets per namespace or moving to Gateway API, whose `certificateRefs` support cross-namespace references gated by ReferenceGrant.

### Why not

- A) Secrets are namespaced objects; that is exactly why the bare-name reference cannot cross the boundary.
- B) The manifest stays valid — dangling secret references fail at reconcile time, not admission time, which is what makes this failure quiet.
- C) Cross-namespace secret scanning would be a confused-deputy vulnerability; no conformant controller does it.

## kubernetes-L2-03-ingress-gateway-intro-q11

```yaml
id: kubernetes-L2-03-ingress-gateway-intro-q11
format: command-recall
difficulty: 2
tags: [kubectl, ingress, inspection]
source: https://kubernetes.io/docs/concepts/services-networking/ingress/
last-verified: 2026-09-26
status: verified
```

### Stem

Give the kubectl command that shows an Ingress named `shop`'s rules, backends, and recent events — the first command to run when routing misbehaves.

### Answer

`kubectl describe ingress shop`

Accepted variants: `kubectl describe ing shop`; with `-n <namespace>` in any position.

### Why

`describe` renders the host/path→backend table with live endpoint IPs in parentheses (an empty `()` flags a backend with no endpoints) plus controller events (sync errors, missing Secrets) — the fastest triage view. `kubectl get ingress` only shows hosts, class, and address.

## kubernetes-L2-03-ingress-gateway-intro-q12

```yaml
id: kubernetes-L2-03-ingress-gateway-intro-q12
format: order-steps
difficulty: 3
tags: [ingress, request-flow, north-south]
source: https://kubernetes.io/docs/concepts/services-networking/ingress/
last-verified: 2026-09-26
status: verified
```

### Stem

A browser requests `https://shop.example.com/cart` against a cluster fronted by an ingress controller. Order the hops until the request reaches an app container.

### Steps

- A) External DNS resolves `shop.example.com` to the controller's external IP (its LoadBalancer Service)
- B) The connection reaches an ingress-controller proxy pod, which terminates TLS using the referenced Secret
- C) The proxy matches host and path against its synced Ingress rules to pick a backend Service
- D) The proxy forwards to a ready endpoint of that Service
- E) The backend pod's container handles the request

### Answer

A, B, C, D, E

### Why

The controller sits as an in-cluster reverse proxy: public entry via its own Service, TLS termination, rule matching against watched Ingress objects, then plain east-west forwarding — most implementations proxy straight to pod endpoint IPs rather than through the ClusterIP. Splitting the path this way tells you which layer to debug: DNS/LB (no connection), controller (TLS/404/503 pages), or backend (app errors).
