#!/usr/bin/env bash
# One-time server setup (Ubuntu 24.04). Run as root on the server:  bash setup.sh
# Secrets are NOT in this script. After it finishes, fill /etc/legitname/env yourself.
set -euo pipefail

# Small servers (512 MB): add 1 GB swap so npm install doesn't run out of memory
if [ ! -f /swapfile ]; then
  fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

apt-get update -y
apt-get install -y ca-certificates curl git ufw
curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
apt-get install -y nodejs

id legitname >/dev/null 2>&1 || useradd --system --create-home --shell /usr/sbin/nologin legitname
mkdir -p /opt/legitname /var/lib/legitname /etc/legitname
chown legitname:legitname /var/lib/legitname

# Code: either already copied to /opt/legitname (private repo), or cloned from GitHub
if [ ! -f /opt/legitname/backend/package.json ]; then
  git clone https://github.com/zaxcoraider/legitname /opt/legitname
fi
cd /opt/legitname/backend && npm ci
chown -R legitname:legitname /opt/legitname

if [ ! -f /etc/legitname/env ]; then
  cat > /etc/legitname/env <<'ENV'
# Fill these in on the server. Never commit this file.
REGISTRY_ADDRESS=
BSC_RPC_URL=https://bsc-rpc.publicnode.com
CHAIN_ID=56
VERIFIER_PRIVATE_KEY=
TELEGRAM_BOT_TOKEN=
DB_PATH=/var/lib/legitname/legitname.db
API_PORT=8787
CONFIRMATIONS=5
START_BLOCK=
ENV
fi
chown root:legitname /etc/legitname/env
chmod 640 /etc/legitname/env

cp /opt/legitname/backend/deploy/legitname.service /etc/systemd/system/legitname.service
systemctl daemon-reload
systemctl enable legitname

# Firewall: SSH + API only
ufw allow OpenSSH
ufw allow 8787/tcp
ufw --force enable

echo "Done. Next: edit /etc/legitname/env, then: systemctl start legitname && journalctl -u legitname -f"
