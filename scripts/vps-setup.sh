#!/usr/bin/env bash
set -euo pipefail

# Skrip persiapan awal VPS Ubuntu (22.04 / 24.04) pada Oracle Cloud Always Free.
# Jalankan sekali saja sebagai user dengan akses sudo:
#   bash scripts/vps-setup.sh

TARGET_USER="${SUDO_USER:-$USER}"

echo "==> [1/4] Memperbarui paket sistem & memasang dependensi..."
sudo apt-get update
sudo apt-get upgrade -y
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y git curl ufw iptables-persistent netfilter-persistent

echo "==> [2/4] Memasang Docker & Docker Compose..."
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
else
  echo "Docker sudah terpasang, melewati instalasi."
fi
sudo usermod -aG docker "$TARGET_USER"

echo "==> [3/4] Menyiapkan swapfile 2 GB (penting untuk instance RAM 1 GB seperti E2.1.Micro)..."
if [ ! -f /swapfile ]; then
  sudo fallocate -l 2G /swapfile || sudo dd if=/dev/zero of=/swapfile bs=1M count=2048
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  if ! grep -q '^/swapfile ' /etc/fstab; then
    echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
  fi
else
  echo "/swapfile sudah ada, melewati pembuatan swap."
fi

echo "==> [4/4] Membuka port 80 & 443 di iptables Ubuntu..."
# Catatan: Image Ubuntu Oracle Cloud secara default memblokir port 80/443 di iptables
# meskipun Security List VCN sudah dibuka. Jangan aktifkan ufw karena dapat bentrok
# dengan aturan iptables bawaan Oracle Cloud.
open_port() {
  local proto="$1"
  local port="$2"
  if ! sudo iptables -C INPUT -m state --state NEW -p "$proto" --dport "$port" -j ACCEPT 2>/dev/null; then
    if ! sudo iptables -I INPUT 6 -m state --state NEW -p "$proto" --dport "$port" -j ACCEPT 2>/dev/null; then
      sudo iptables -A INPUT -m state --state NEW -p "$proto" --dport "$port" -j ACCEPT
    fi
  fi
}

open_port tcp 80
open_port tcp 443
open_port udp 443
sudo netfilter-persistent save

echo ""
echo "Setup VPS selesai!"
echo "PENTING: Silakan logout lalu login ulang (SSH kembali) agar grup 'docker' aktif untuk user '$TARGET_USER'."
