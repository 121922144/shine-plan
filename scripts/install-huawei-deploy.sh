#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
test "$(id -u)" = 0
test "$(stat -c %a /etc/shine-plan-deploy.token)" = 600
test "$(stat -c %u /etc/shine-plan-deploy.token)" = 0
grep -Eq '^[0-9a-f]{64}$' /etc/shine-plan-deploy.token
test "$(systemctl show shine-plan.service -p User --value)" = shineapp
systemctl is-active --quiet shine-plan.service
test -f "$(systemctl show shine-plan.service -p WorkingDirectory --value)/schema.sql"
command -v sudo >/dev/null
command -v python3 >/dev/null
command -v visudo >/dev/null
id shine-deploy >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin shine-deploy
install -d -o root -g root -m 755 /usr/local/lib/shine-plan-deploy
install -o root -g root -m 644 huawei-deploy.py /usr/local/lib/shine-plan-deploy/receiver.py
cat > /usr/local/sbin/shine-plan-apply <<'EOF'
#!/bin/sh
exec /usr/bin/python3 -I /usr/local/lib/shine-plan-deploy/receiver.py apply
EOF
chown root:root /usr/local/sbin/shine-plan-apply
chmod 755 /usr/local/sbin/shine-plan-apply
sudo_tmp=$(mktemp)
trap 'rm -f "$sudo_tmp"' EXIT
printf '%s\n' 'shine-deploy ALL=(root) NOPASSWD: /usr/local/sbin/shine-plan-apply ""' > "$sudo_tmp"
visudo -cf "$sudo_tmp"
install -o root -g root -m 440 "$sudo_tmp" /etc/sudoers.d/shine-plan-deploy
cat > /etc/systemd/system/shine-plan-deploy.service <<'EOF'
[Unit]
Description=Shine Plan authenticated deployment receiver
After=network.target
[Service]
Type=simple
User=shine-deploy
Group=shine-deploy
LoadCredential=deploy-token:/etc/shine-plan-deploy.token
ExecStart=/usr/bin/python3 -I /usr/local/lib/shine-plan-deploy/receiver.py serve
Restart=on-failure
RestartSec=3
UMask=0077
[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable --now shine-plan-deploy.service
systemctl restart shine-plan-deploy.service
systemctl is-active --quiet shine-plan-deploy.service
echo 'Receiver installed. Configure Nginx HTTPS location separately before enabling GitHub upload.'
