#!/bin/bash
# ECLIPSE OS : petit système Linux (Debian 13) qui démarre directement sur le jeu, depuis une clé USB ou un DVD.
# Fabrique os/dist/ECLIPSE-OS-<version>.iso (démarrage BIOS et UEFI). À lancer en administrateur sur Debian/Ubuntu :
#   sudo apt-get install debootstrap debian-archive-keyring squashfs-tools xorriso grub-pc-bin grub-efi-amd64-bin mtools dosfstools
#   sudo os/build.sh
set -euo pipefail
ICI=$(cd "$(dirname "$0")" && pwd)
RACINE=$(dirname "$ICI")
VERSION=$(tr -d ' \n' < "$ICI/VERSION")
TRAVAIL=${TRAVAIL:-/var/tmp/eclipse-os-build}
MIROIR=${MIROIR:-https://deb.debian.org/debian}
SUITE=${SUITE:-trixie}
ROOTFS="$TRAVAIL/rootfs"
ISO="$TRAVAIL/iso"
SORTIE=${SORTIE:-$ICI/dist}
NOM="ECLIPSE-OS-$VERSION.iso"
[ "$(id -u)" = 0 ] || { echo "À lancer en administrateur (sudo)." >&2; exit 1; }
case "$TRAVAIL" in /|/usr|/var|/home|/root|"") echo "Dossier de travail refusé : $TRAVAIL" >&2; exit 1 ;; esac
CLES=${CLES:-/usr/share/keyrings/debian-archive-keyring.gpg}
[ -f "$CLES" ] || { echo "Clés de Debian introuvables ($CLES) : installe le paquet debian-archive-keyring (les paquets doivent être vérifiés)." >&2; exit 1; }

demonter() { # démonte tout ce qui est monté sous le système en construction (jamais de suppression avant)
	{ grep -o " $ROOTFS/[^ ]*" /proc/mounts 2>/dev/null || true; } | sort -r | while read -r m; do umount -l "$m" 2>/dev/null || true; done
	return 0
}
trap demonter EXIT
demonter
if [ -d "$TRAVAIL" ]; then
	if grep -q " $TRAVAIL/" /proc/mounts; then echo "Des montages restent sous $TRAVAIL : arrêt." >&2; exit 1; fi
	rm -rf --one-file-system -- "$TRAVAIL"
fi
mkdir -p "$ROOTFS" "$ISO/live" "$ISO/boot/grub" "$SORTIE"

echo "== 1/6 Système de base Debian $SUITE"
debootstrap --arch=amd64 --variant=minbase --keyring="$CLES" --components=main,contrib,non-free-firmware --include=ca-certificates "$SUITE" "$ROOTFS" "$MIROIR"

cat > "$ROOTFS/etc/apt/sources.list" <<FIN
deb $MIROIR $SUITE main contrib non-free-firmware
deb $MIROIR $SUITE-updates main contrib non-free-firmware
deb https://security.debian.org/debian-security $SUITE-security main contrib non-free-firmware
FIN
# pas de documentation ni de traductions inutiles (le système reste petit)
cat > "$ROOTFS/etc/dpkg/dpkg.cfg.d/01-eclipse-os" <<'FIN'
path-exclude=/usr/share/doc/*
path-include=/usr/share/doc/*/copyright
path-exclude=/usr/share/man/*
path-exclude=/usr/share/info/*
path-exclude=/usr/share/locale/*
path-include=/usr/share/locale/fr*
path-include=/usr/share/locale/locale.alias
FIN
printf '#!/bin/sh\nexit 101\n' > "$ROOTFS/usr/sbin/policy-rc.d"; chmod +x "$ROOTFS/usr/sbin/policy-rc.d"
mount -t proc proc "$ROOTFS/proc"; mount -t sysfs sys "$ROOTFS/sys"; mount --bind /dev "$ROOTFS/dev"; mount -t devpts devpts "$ROOTFS/dev/pts"
cp -f /etc/resolv.conf "$ROOTFS/etc/resolv.conf"
# derrière un proxy HTTPS (environnement de test) : apt du système en construction passe par lui, avec son certificat.
# Les deux sont supprimés avant de fabriquer l'image : rien de cela n'est livré dans ECLIPSE OS.
PROXY_APT="$ROOTFS/etc/apt/apt.conf.d/99-proxy-fabrication"
if [ -n "${HTTPS_PROXY:-${https_proxy:-}}" ]; then
	echo "Acquire::https::Proxy \"${HTTPS_PROXY:-${https_proxy:-}}\";" > "$PROXY_APT"
	CA_FAB="${BUILD_CA_BUNDLE:-${SSL_CERT_FILE:-}}"
	if [ -n "$CA_FAB" ] && [ -f "$CA_FAB" ]; then cp "$CA_FAB" "$ROOTFS/tmp/ca-fabrication.crt"; echo 'Acquire::https::CaInfo "/tmp/ca-fabrication.crt";' >> "$PROXY_APT"; fi
fi
dans() { chroot "$ROOTFS" /usr/bin/env -i HOME=/root PATH=/usr/sbin:/usr/bin:/sbin:/bin LANG=C.UTF-8 DEBIAN_FRONTEND=noninteractive "$@"; }

echo "== 2/6 Paquets (noyau, pilotes, affichage, son, réseau, Firefox ESR)"
dans apt-get update
echo "keyboard-configuration keyboard-configuration/layoutcode string fr" | dans debconf-set-selections
echo "locales locales/default_environment_locale select fr_FR.UTF-8" | dans debconf-set-selections
echo "locales locales/locales_to_be_generated multiselect fr_FR.UTF-8 UTF-8" | dans debconf-set-selections
PAQUETS="linux-image-amd64 live-boot systemd-sysv systemd-timesyncd libpam-systemd dbus dbus-user-session sudo
 locales console-setup keyboard-configuration kbd tzdata
 network-manager wpasupplicant iw rfkill iproute2 curl whiptail zstd
 xserver-xorg-core xserver-xorg-input-libinput xserver-xorg-video-fbdev xserver-xorg-video-vesa xinit x11-xserver-utils x11-xkb-utils matchbox-window-manager libgl1-mesa-dri
 firefox-esr firefox-esr-l10n-fr fonts-dejavu-core fonts-noto-color-emoji
 pipewire pipewire-pulse pipewire-alsa wireplumber alsa-utils
 firmware-linux-free firmware-misc-nonfree firmware-amd-graphics firmware-intel-graphics firmware-iwlwifi firmware-realtek firmware-atheros firmware-brcm80211 firmware-libertas intel-microcode amd64-microcode"
DISPO=""
for p in $PAQUETS; do if dans apt-cache show "$p" >/dev/null 2>&1; then DISPO="$DISPO $p"; else echo "(paquet absent de $SUITE, ignoré : $p)"; fi; done
# shellcheck disable=SC2086
dans apt-get install -y --no-install-recommends $DISPO
# chargeurs de démarrage signés (Secure Boot) : shim (signé par Microsoft) et GRUB (signé par Debian), hors du système
rm -f "$ROOTFS"/tmp/*.deb
if dans sh -c 'cd /tmp && apt-get download shim-signed shim-helpers-amd64-signed grub-efi-amd64-signed'; then
	mkdir -p "$TRAVAIL/efi-signe"
	for d in "$ROOTFS"/tmp/*.deb; do dpkg-deb -x "$d" "$TRAVAIL/efi-signe"; done
else echo "(chargeurs signés indisponibles : ISO sans Secure Boot)"; fi
rm -f "$ROOTFS"/tmp/*.deb

echo "== 3/6 Réglages du système"
echo "eclipse-os" > "$ROOTFS/etc/hostname"
printf '127.0.0.1\tlocalhost\n127.0.1.1\teclipse-os\n' > "$ROOTFS/etc/hosts"
ln -sf /usr/share/zoneinfo/Europe/Paris "$ROOTFS/etc/localtime"; echo "Europe/Paris" > "$ROOTFS/etc/timezone"
echo 'LANG=fr_FR.UTF-8' > "$ROOTFS/etc/default/locale"
printf 'XKBMODEL="pc105"\nXKBLAYOUT="fr"\nXKBVARIANT="latin9"\nXKBOPTIONS=""\nBACKSPACE="guess"\n' > "$ROOTFS/etc/default/keyboard"
sed -i 's/^FONTFACE=.*/FONTFACE="Terminus"/; s/^FONTSIZE=.*/FONTSIZE="12x24"/' "$ROOTFS/etc/default/console-setup" 2>/dev/null || true
dans locale-gen fr_FR.UTF-8 || true
dans useradd -m -s /bin/bash -G audio,video,input,netdev,sudo,plugdev -c "Joueur ECLIPSE" joueur
dans passwd -d joueur
cp -a "$ICI/fichiers/." "$ROOTFS/"
install -m 0644 "$RACINE/slitaz/fs/usr/share/eclipse-jeu/user.js" "$ROOTFS/usr/local/lib/eclipse-os/user.js"
cat >> "$ROOTFS/usr/local/lib/eclipse-os/user.js" <<'FIN'
// ECLIPSE OS (système en mémoire) : cache seulement en mémoire, pas de session à restaurer
user_pref("browser.cache.disk.enable", false);
user_pref("browser.cache.memory.capacity", 65536);
user_pref("intl.locale.requested", "fr");
FIN
echo "$VERSION" > "$ROOTFS/usr/local/lib/eclipse-os/version"
chmod 0440 "$ROOTFS/etc/sudoers.d/joueur"
chmod 0755 "$ROOTFS"/usr/local/bin/* "$ROOTFS/usr/local/lib/eclipse-os/xinitrc"
install -o 1000 -g 1000 -m 0644 "$ICI/fichiers-joueur/bash_profile" "$ROOTFS/home/joueur/.bash_profile"
# démarrage plus rapide : pas de mises à jour automatiques ni d'attente réseau
for u in apt-daily.timer apt-daily-upgrade.timer e2scrub_all.timer fstrim.timer NetworkManager-wait-online.service systemd-networkd-wait-online.service; do dans systemctl mask "$u" >/dev/null 2>&1 || true; done
dans systemctl enable NetworkManager systemd-timesyncd >/dev/null 2>&1 || true

echo "== 4/6 Démarrage (initramfs avec live-boot)"
dans update-initramfs -u -k all
dans apt-get clean
rm -f "$ROOTFS/usr/sbin/policy-rc.d" "$ROOTFS/etc/resolv.conf" "$PROXY_APT" "$ROOTFS/tmp/ca-fabrication.crt"
ln -sf /run/NetworkManager/resolv.conf "$ROOTFS/etc/resolv.conf"
rm -rf --one-file-system -- "$ROOTFS"/var/lib/apt/lists/* "$ROOTFS"/var/cache/apt/*.bin "$ROOTFS"/tmp/* "$ROOTFS"/var/log/*.log
: > "$ROOTFS/etc/machine-id"
cp "$(ls "$ROOTFS"/boot/vmlinuz-* | sort -V | tail -n 1)" "$ISO/live/vmlinuz"
cp "$(ls "$ROOTFS"/boot/initrd.img-* | sort -V | tail -n 1)" "$ISO/live/initrd.img"
demonter

echo "== 5/6 Image compressée du système (squashfs)"
mksquashfs "$ROOTFS" "$ISO/live/filesystem.squashfs" -comp xz -Xbcj x86 -b 1M -noappend -wildcards -e 'proc/*' 'sys/*' 'dev/*' 'run/*' 'tmp/*' 'boot/*'
sed "s/@VERSION@/$VERSION/g" "$ICI/grub.cfg" > "$ISO/boot/grub/grub.cfg"
cat > "$ISO/LISEZMOI.txt" <<FIN
ECLIPSE OS $VERSION : démarre directement sur le jeu ECLIPSE (https://eclipseee.online).
Écris ce fichier ISO sur une clé USB avec Rufus, balenaEtcher ou Ventoy, puis démarre l'ordinateur sur la clé.
FIN

echo "== 6/6 Fichier ISO (BIOS + UEFI + Secure Boot, clé USB ou DVD)"
ISO="$ISO" TRAVAIL="$TRAVAIL" SORTIE="$SORTIE" NOM="$NOM" VERSION="$VERSION" bash "$ICI/iso.sh"
( cd "$SORTIE" && sha256sum "$NOM" > "$NOM.sha256" )
ls -lh "$SORTIE/$NOM"; cat "$SORTIE/$NOM.sha256"
