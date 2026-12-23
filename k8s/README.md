# Running on Kubernetes

`base/` is the system. `overlays/` holds what differs per cluster.

## On the laptop (kind)

```bash
docker build -t complex-sportiv-api:local backend
docker build -t complex-sportiv-web:local frontend
docker build -t complex-sportiv-payment-provider:local payment-provider
docker compose down   # it uses the same ports
kind create cluster --name cs --config k8s/overlays/kind/cluster.yaml
kind load docker-image --name cs complex-sportiv-{api,web,payment-provider}:local
kubectl apply -k k8s/overlays/kind
kubectl -n complex-sportiv get pods -w
```

Open http://localhost:3000. Emails: http://localhost:8025. Then try
`demos/9-kubernetes.sh`. Clean up with `kind delete cluster --name cs`.

## On the kubeadm lab

1. `cp overlays/lab/secrets.env.example overlays/lab/secrets.env` and fill it in.
2. Import the three images on the worker node.
3. `kubectl apply -k k8s/overlays/lab`

This overlay has no permanent storage yet and its Ingress needs a controller.
Both files say what to change when those exist.

## Deploying a new version

```bash
kubectl -n complex-sportiv delete job migrate --ignore-not-found
kubectl apply -k k8s/overlays/lab   # or kind
```

A Job can't be changed after it was created, so the old one has to go first.
Otherwise `apply` fails on it, or silently skips new migrations. New API pods
stay "not ready" until the migration is done, and the old ones keep answering.

With an unchanged image tag such as `:local`, also run
`kubectl -n complex-sportiv rollout restart deploy`.

## Good to know

- Without permanent storage (lab, before S10), a new Postgres pod starts empty.
  Run the two commands above to create the tables again. The lab also runs one
  API pod until then, because uploaded images aren't shared between pods.
- The `migrate` Job retries until Postgres is up. Until it finishes, the worker
  logs `relation "outbox" does not exist`. That's expected and stops by itself.
- Measured on kind, idle: about 220 MB for all pods together. Requests add up
  to about 550 MiB.
