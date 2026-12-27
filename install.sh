#!/usr/bin/env bash
set -euo pipefail

REPO="oggamaa/kodehavn"
PREFIX="/opt/kodehavn"
DATA="/var/lib/kodehavn"
SERVICE="kodehavn"
USER_NAME="kodehavn"
PORT=3000

domain=""
version=""
archive=""
assume_yes=0
local_only=0
action="install"
purge=0

bold() { printf '\033[1m%s\033[0m\n' "$*"; }
info() { printf '  %s\n' "$*"; }
step() { printf '\n\033[1;38;5;209m==>\033[0m \033[1m%s\033[0m\n' "$*"; }
warn() { printf '\033[1;33mWarning:\033[0m %s\n' "$*" >&2; }
fail() { printf '\033[1;31mError:\033[0m %s\n' "$*" >&2; exit 1; }

usage() {
    cat <<EOF
Installs or updates the Kodehavn server version.

Usage: install.sh [options]

  --domain NAME     Serve Kodehavn at https://NAME with a free certificate (Caddy)
  --local-only      Listen on 127.0.0.1 only, for your own reverse proxy or an SSH tunnel
  --port N          Port Kodehavn listens on (default 3000)
  --version vX.Y.Z  Install this release instead of the latest one
  --archive FILE    Install from a downloaded server package
  --yes             Do not ask questions
  --uninstall       Remove Kodehavn and keep its data
  --purge           With --uninstall, also delete accounts and projects
  -h, --help        Show this help
EOF
}

while [ $# -gt 0 ]; do
    case "$1" in
        --domain) domain="${2:-}"; shift 2 ;;
        --local-only) local_only=1; shift ;;
        --port) PORT="${2:-}"; shift 2 ;;
        --version) version="${2:-}"; shift 2 ;;
        --archive) archive="${2:-}"; shift 2 ;;
        --yes|-y) assume_yes=1; shift ;;
        --uninstall) action="uninstall"; shift ;;
        --purge) purge=1; shift ;;
        -h|--help) usage; exit 0 ;;
        *) usage; fail "Unknown option: $1" ;;
    esac
done

ask() {
    local prompt="$1" default="${2:-}" answer=""
    if [ "$assume_yes" = 1 ] || ! [ -r /dev/tty ]; then
        printf '%s' "$default"
        return
    fi
    read -r -p "$prompt" answer </dev/tty || true
    printf '%s' "${answer:-$default}"
}

[ "$(id -u)" = 0 ] || fail "Run this script as root, for example with sudo."
command -v systemctl >/dev/null && [ -d /run/systemd/system ] || fail "This script needs a Linux server with systemd."
[[ "$PORT" =~ ^[0-9]+$ ]] && [ "$PORT" -ge 1 ] && [ "$PORT" -le 65535 ] || fail "The port must be a number between 1 and 65535."

uninstall() {
    step "Removing Kodehavn"
    systemctl disable --now "$SERVICE" 2>/dev/null || true
    rm -f "/etc/systemd/system/$SERVICE.service"
    systemctl daemon-reload
    rm -rf "$PREFIX"
    if [ -f /etc/caddy/Caddyfile ] && grep -q '# kodehavn begin' /etc/caddy/Caddyfile; then
        sed -i '/# kodehavn begin/,/# kodehavn end/d' /etc/caddy/Caddyfile
        systemctl reload caddy 2>/dev/null || true
    fi
    if [ "$purge" = 1 ]; then
        userdel -r "$USER_NAME" 2>/dev/null || true
        rm -rf "$DATA"
        info "Kodehavn, its accounts and its projects were removed."
    else
        info "Kodehavn was removed. Accounts and projects are still in $DATA."
    fi
}

if [ "$action" = uninstall ]; then
    uninstall
    exit 0
fi

case "$(uname -m)" in
    x86_64|amd64) arch="x64" ;;
    aarch64|arm64) arch="arm64" ;;
    *) fail "Kodehavn runs on x86_64 and arm64 servers. This one is $(uname -m)." ;;
esac

glibc="$(getconf GNU_LIBC_VERSION 2>/dev/null | awk '{print $2}')"
if [ -z "$glibc" ] || [ "$(printf '%s\n2.36\n' "$glibc" | sort -V | head -1)" != "2.36" ]; then
    fail "Kodehavn needs glibc 2.36 or newer (Debian 12, Ubuntu 24.04 or later). Use the Docker image instead."
fi

bold ""
bold "  Kodehavn server installation"
bold ""

if [ -z "$domain" ] && [ "$local_only" = 0 ]; then
    info "With a domain, Kodehavn gets HTTPS and a free certificate automatically."
    info "The domain must already point to this server's IP address."
    domain="$(ask "  Domain (leave empty to use http://<server-ip>:$PORT): " "")"
fi
domain="${domain#http://}"
domain="${domain#https://}"
domain="${domain%%/*}"
if [ -n "$domain" ] && ! [[ "$domain" =~ ^[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?)+$ ]]; then
    fail "\"$domain\" is not a valid domain name."
fi

step "Installing required packages"
if command -v apt-get >/dev/null; then
    export DEBIAN_FRONTEND=noninteractive
    apt-get update -qq
    apt-get install -y -qq curl ca-certificates git openssh-client xz-utils tar bash libsecret-1-0 >/dev/null
else
    for tool in curl git ssh xz tar; do
        command -v "$tool" >/dev/null || fail "Install $tool first. Automatic installation only works on Debian and Ubuntu."
    done
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

step "Installing Node.js 24"
node_index="https://nodejs.org/dist/latest-v24.x"
curl -fsSL "$node_index/SHASUMS256.txt" -o "$work/node.sums" || fail "Could not reach nodejs.org."
node_file="$(grep -oE "node-v24\.[0-9]+\.[0-9]+-linux-$arch\.tar\.xz" "$work/node.sums" | head -1)"
[ -n "$node_file" ] || fail "No Node.js 24 build was found for linux-$arch."
node_version="${node_file#node-}"
node_version="${node_version%-linux-*}"
if [ -x "$PREFIX/node/bin/node" ] && [ "$("$PREFIX/node/bin/node" --version)" = "$node_version" ]; then
    info "Node.js $node_version is already installed."
else
    curl -fsSL "$node_index/$node_file" -o "$work/$node_file"
    (cd "$work" && grep " $node_file\$" node.sums | sha256sum -c --quiet) || fail "The Node.js download is damaged. Try again."
    mkdir -p "$PREFIX"
    rm -rf "$PREFIX/node.new"
    mkdir "$PREFIX/node.new"
    tar -xJf "$work/$node_file" -C "$PREFIX/node.new" --strip-components=1
    rm -rf "$PREFIX/node"
    mv "$PREFIX/node.new" "$PREFIX/node"
    info "Node.js $node_version installed in $PREFIX/node."
fi

step "Downloading Kodehavn"
if [ -n "$archive" ]; then
    [ -f "$archive" ] || fail "The file $archive does not exist."
    package="$archive"
else
    if [ -z "$version" ]; then
        latest="$(curl -fsSI "https://github.com/$REPO/releases/latest" | tr -d '\r' | awk 'tolower($1)=="location:" {print $2}')"
        version="${latest##*/}"
        [[ "$version" =~ ^v[0-9] ]] || fail "Could not find the latest Kodehavn release on GitHub."
    fi
    version="v${version#v}"
    name="kodehavn-server-${version#v}-linux-$arch.tar.gz"
    base="https://github.com/$REPO/releases/download/$version"
    curl -fsSL "$base/$name" -o "$work/$name" || fail "Release $version has no server package for linux-$arch."
    curl -fsSL "$base/$name.sha256" -o "$work/$name.sha256" || fail "Release $version has no checksum for its server package."
    (cd "$work" && sha256sum -c --quiet "$name.sha256") || fail "The Kodehavn download is damaged. Try again."
    package="$work/$name"
fi
mkdir -p "$work/extract"
tar -xzf "$package" -C "$work/extract"
[ -f "$work/extract/VERSION" ] && [ -f "$work/extract/app/lib/backend/main.js" ] || fail "This is not a Kodehavn server package."
installed="$(cat "$work/extract/VERSION")"
[[ "$installed" =~ ^[0-9A-Za-z.+-]+$ ]] || fail "The package has an invalid version."
release_dir="$PREFIX/releases/$installed"
rm -rf "$release_dir"
mkdir -p "$PREFIX/releases"
mv "$work/extract" "$release_dir"
chmod -R a+rX "$release_dir"
ln -sfn "$release_dir" "$PREFIX/current"
find "$PREFIX/releases" -mindepth 1 -maxdepth 1 -type d ! -name "$installed" -printf '%T@ %p\n' | sort -rn | tail -n +2 | cut -d' ' -f2- | xargs -r rm -rf
info "Kodehavn $installed installed in $release_dir."

step "Setting up the service"
if ! id "$USER_NAME" >/dev/null 2>&1; then
    useradd --system --create-home --home-dir "$DATA" --shell /bin/bash "$USER_NAME"
    info "Created the system user $USER_NAME. Projects are stored in $DATA/projects."
fi
install -d -o "$USER_NAME" -g "$USER_NAME" -m 0750 "$DATA" "$DATA/projects"

if [ -n "$domain" ] || [ "$local_only" = 1 ]; then
    listen="127.0.0.1"
else
    listen="0.0.0.0"
fi
server_ip="$(hostname -I 2>/dev/null | awk '{print $1}' || true)"
if [ -n "$domain" ]; then
    public_url="https://$domain"
elif [ "$local_only" = 1 ]; then
    public_url="http://127.0.0.1:$PORT"
else
    public_url="http://${server_ip:-localhost}:$PORT"
fi

cat > "/etc/systemd/system/$SERVICE.service" <<EOF
[Unit]
Description=Kodehavn
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=$USER_NAME
Group=$USER_NAME
WorkingDirectory=$DATA/projects
Environment=HOME=$DATA
Environment=SHELL=/bin/bash
Environment=PATH=$PREFIX/node/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
Environment=USE_LOCAL_GIT=true
Environment=NODE_ENV=production
Environment=THEIA_DEFAULT_PLUGINS=local-dir:$PREFIX/current/plugins
Environment=KODEHAVN_PUBLIC_URL=$public_url
ExecStart=$PREFIX/node/bin/node $PREFIX/current/app/lib/backend/main.js $DATA/projects --hostname=$listen --port=$PORT
Restart=on-failure
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable "$SERVICE" >/dev/null 2>&1
started="$(date '+%Y-%m-%d %H:%M:%S')"
systemctl restart "$SERVICE"

if [ -n "$domain" ]; then
    step "Setting up HTTPS for $domain"
    busy="$(ss -ltnpH '( sport = :80 or sport = :443 )' 2>/dev/null | grep -v caddy || true)"
    if [ -n "$busy" ]; then
        warn "Another program already uses port 80 or 443, so Caddy was not installed."
        info "Point your web server to http://127.0.0.1:$PORT. For nginx:"
        info ""
        info "  location / {"
        info "      proxy_pass http://127.0.0.1:$PORT;"
        info "      proxy_http_version 1.1;"
        info "      proxy_set_header Upgrade \$http_upgrade;"
        info "      proxy_set_header Connection \"upgrade\";"
        info "      proxy_set_header Host \$host;"
        info "      proxy_set_header X-Forwarded-Proto \$scheme;"
        info "  }"
    else
        command -v caddy >/dev/null || apt-get install -y -qq caddy >/dev/null || fail "Could not install Caddy. Install it yourself, or run this script with --local-only."
        block="# kodehavn begin
$domain {
    reverse_proxy 127.0.0.1:$PORT
}
# kodehavn end"
        if [ -f /etc/caddy/Caddyfile ] && grep -vE '^\s*(#|$)' /etc/caddy/Caddyfile | grep -qvE '^\s*(:80|root|file_server|\}|\{)'; then
            sed -i '/# kodehavn begin/,/# kodehavn end/d' /etc/caddy/Caddyfile
            printf '\n%s\n' "$block" >> /etc/caddy/Caddyfile
        else
            printf '%s\n' "$block" > /etc/caddy/Caddyfile
        fi
        caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 || fail "The Caddy configuration is not valid. Check /etc/caddy/Caddyfile."
        systemctl enable caddy >/dev/null 2>&1
        systemctl reload caddy 2>/dev/null || systemctl restart caddy
        info "Caddy serves https://$domain and requests the certificate on the first visit."
        resolved="$(getent ahostsv4 "$domain" 2>/dev/null | awk 'NR==1 {print $1}' || true)"
        if [ -n "$server_ip" ] && [ -n "$resolved" ] && ! hostname -I | tr ' ' '\n' | grep -qx "$resolved"; then
            warn "$domain points to $resolved, which is not an address of this server. HTTPS works once the DNS record is correct."
        elif [ -z "$resolved" ]; then
            warn "$domain does not resolve yet. Create a DNS record that points to this server."
        fi
    fi
fi

if command -v ufw >/dev/null && ufw status 2>/dev/null | grep -q "Status: active"; then
    if [ -n "$domain" ]; then
        ufw allow 80/tcp >/dev/null && ufw allow 443/tcp >/dev/null
        info "Opened ports 80 and 443 in the firewall."
    elif [ "$local_only" = 0 ]; then
        ufw allow "$PORT/tcp" >/dev/null
        info "Opened port $PORT in the firewall."
    fi
fi

step "Starting Kodehavn"
for _ in $(seq 1 90); do
    if curl -fsS -o /dev/null "http://127.0.0.1:$PORT/login" 2>/dev/null; then
        ready=1
        break
    fi
    sleep 2
done
if [ "${ready:-0}" != 1 ]; then
    journalctl -u "$SERVICE" --since "$started" --no-pager | tail -30 >&2
    fail "Kodehavn did not start. The log above shows why."
fi

token="$(journalctl -u "$SERVICE" --since "$started" -o cat --no-pager 2>/dev/null | grep -oE 'setup\?token=[A-Za-z0-9_-]+' | tail -1 | cut -d= -f2 || true)"

bold ""
bold "  Kodehavn $installed is running."
bold ""
if [ -n "$token" ]; then
    info "Open this link to create the admin account. It works once, until the service restarts:"
    info ""
    bold "  $public_url/setup?token=$token"
else
    info "Sign in at $public_url"
fi
info ""
if [ -z "$domain" ] && [ "$local_only" = 0 ]; then
    warn "Without a domain, the connection is not encrypted. Use this only for testing, or run the script again with --domain."
fi
info "Update later:    run this script again"
info "Service status:  systemctl status $SERVICE"
info "Log:             journalctl -u $SERVICE -f"
info "Remove:          bash install.sh --uninstall"
