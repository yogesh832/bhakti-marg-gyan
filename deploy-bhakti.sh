#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 5 ]]; then
  echo "Usage: $0 <archive.tar.gz> <release> <managed-identity-client-id> <key-vault-name> <frontend-host-or->" >&2
  exit 1
fi

archive="$(realpath "$1")"
release="$2"
client_id="$3"
vault="$4"
frontend="$5"
app_dir="/opt/bhakti/releases/$release"
node_version="v22.24.0"

export DEBIAN_FRONTEND=noninteractive
apt-get -o DPkg::Lock::Timeout=120 update
apt-get -o DPkg::Lock::Timeout=120 install -y nginx ca-certificates curl xz-utils ffmpeg

case "$(dpkg --print-architecture)" in
  amd64) node_arch=x64 ;;
  arm64) node_arch=arm64 ;;
  *) echo "Unsupported VM architecture" >&2; exit 1 ;;
esac

node_dir="/opt/node-$node_version"
if [[ ! -x "$node_dir/bin/node" ]]; then
  node_file="node-$node_version-linux-$node_arch.tar.xz"
  download_dir="$(mktemp -d)"
  (
    cd "$download_dir"
    curl -fsSLO "https://nodejs.org/dist/$node_version/$node_file"
    curl -fsSLO "https://nodejs.org/dist/$node_version/SHASUMS256.txt"
    awk -v name="$node_file" '$2 == name' SHASUMS256.txt | sha256sum -c -
    mkdir -p "$node_dir"
    tar -xJf "$node_file" -C "$node_dir" --strip-components=1
  )
fi

id bhakti >/dev/null 2>&1 || useradd --system --user-group --no-create-home bhakti
mkdir -p /opt/bhakti/releases
if [[ ! -d "$app_dir" ]]; then
  staging="$(mktemp -d /opt/bhakti/releases/.deploy.XXXXXX)"
  tar -xzf "$archive" -C "$staging"
  if [[ ! -f "$staging/package.json" && -f "$staging/server/package.json" ]]; then
    find "$staging/server" -mindepth 1 -maxdepth 1 -exec mv -t "$staging" -- {} +
    rmdir "$staging/server"
  fi
  if [[ ! -f "$staging/package-lock.json" || ! -f "$staging/start-azure.js" ]]; then
    echo "Archive must contain the backend files at its root or in a server/ directory" >&2
    rm -rf "$staging"
    exit 1
  fi
  chown -R bhakti:bhakti "$staging"
  (
    cd "$staging"
    runuser -u bhakti -- env HOME="$staging" PATH="$node_dir/bin:/usr/bin:/bin" \
      npm ci --omit=dev --cache "$staging/.npm"
  )
  mv "$staging" "$app_dir"
fi

cat >/etc/systemd/system/bhakti-api.service <<EOF
[Unit]
Description=Bhakti Marg Gyan API
Wants=network-online.target
After=network-online.target

[Service]
User=bhakti
WorkingDirectory=$app_dir
Environment=NODE_ENV=production
Environment=HOST=127.0.0.1
Environment=PORT=5001
Environment=AUTO_SEED=false
Environment=TRANSCRIPT_SEARCH_PROVIDER=neon
Environment=PG_MAX_CONNECTIONS=5
Environment=AZURE_CLIENT_ID=$client_id
Environment=BHAKTI_VAULT_URL=https://$vault.vault.azure.net
ExecStart=$node_dir/bin/node $app_dir/start-azure.js
Restart=on-failure
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable bhakti-api
systemctl restart bhakti-api
curl -fsS --retry 12 --retry-delay 5 --retry-all-errors --max-time 3 \
  http://127.0.0.1:5001/healthz

if [[ "$frontend" == "-" ]]; then
  frontend_config='return 200 "Bhakti backend is ready\n";'
else
  frontend_config="
    proxy_pass https://$frontend;
    proxy_set_header Host $frontend;
    proxy_ssl_server_name on;
    proxy_ssl_name $frontend;
    proxy_ssl_verify on;
    proxy_ssl_trusted_certificate /etc/ssl/certs/ca-certificates.crt;"
fi

cat >/etc/nginx/sites-available/bhakti <<EOF
server {
  listen 80 default_server;
  server_name _;

  location = /healthz {
    proxy_pass http://127.0.0.1:5001;
  }

  location ~ ^/api/(ask|tts)$ {
    if (\$request_method != POST) { return 405; }
    proxy_read_timeout 90s;
    proxy_pass http://127.0.0.1:5001;
  }

  location ~ ^/api/ingest/videos(/[A-Za-z0-9_-]+)?$ {
    if (\$request_method !~ ^(GET|HEAD)$) { return 405; }
    proxy_pass http://127.0.0.1:5001;
  }

  location /api/ {
    return 404;
  }

  location / {
    $frontend_config
  }
}
EOF

rm -f /etc/nginx/sites-enabled/default
ln -sfn /etc/nginx/sites-available/bhakti /etc/nginx/sites-enabled/bhakti
nginx -t
systemctl enable --now nginx
systemctl reload nginx
curl -fsS http://127.0.0.1/healthz