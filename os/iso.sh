#!/bin/bash
# ECLIPSE OS : assemble le fichier ISO hybride (DVD ou clé USB ; BIOS, UEFI et Secure Boot).
# Appelé par build.sh avec : ISO (arborescence prête), TRAVAIL, SORTIE, NOM, VERSION.
# Secure Boot : shim signé par Microsoft → GRUB signé par Debian (gcdx64, qui cherche /.disk/info puis
# /boot/grub/grub.cfg) → noyau Debian signé. Sans ces fichiers : ISO classique (BIOS + UEFI sans Secure Boot).
set -euo pipefail
: "${ISO:?}" "${TRAVAIL:?}" "${SORTIE:?}" "${NOM:?}" "${VERSION:?}"
SIGNE="$TRAVAIL/efi-signe"
SHIM="$SIGNE/usr/lib/shim/shimx64.efi.signed"
GRUBSB="$SIGNE/usr/lib/grub/x86_64-efi-signed/gcdx64.efi.signed"
MOK="$SIGNE/usr/lib/shim/mmx64.efi.signed"
mkdir -p "$ISO/.disk" "$SORTIE"
echo "ECLIPSE OS $VERSION" > "$ISO/.disk/info"
rm -f "$SORTIE/$NOM"

if [ ! -f "$SHIM" ] || [ ! -f "$GRUBSB" ]; then
	echo "(chargeurs signés absents : ISO BIOS + UEFI sans Secure Boot)"
	grub-mkrescue -o "$SORTIE/$NOM" "$ISO" -- -volid ECLIPSE_OS
	exit 0
fi

# BIOS : GRUB en image El Torito, avec ses modules (pour les « insmod » du menu)
mkdir -p "$ISO/boot/grub/i386-pc"
cp /usr/lib/grub/i386-pc/*.mod /usr/lib/grub/i386-pc/*.lst "$ISO/boot/grub/i386-pc/"
grub-mkimage -O i386-pc-eltorito -p /boot/grub -o "$ISO/boot/grub/i386-pc/eltorito.img" \
	biosdisk iso9660 part_msdos part_gpt normal configfile linux search search_fs_file search_label all_video gfxterm echo test

# UEFI (avec ou sans Secure Boot) : petite partition FAT ajoutée à l'ISO
EFI="$TRAVAIL/efi-boot"
rm -rf --one-file-system -- "$EFI"
mkdir -p "$EFI/EFI/BOOT" "$ISO/EFI/BOOT"
cp "$SHIM" "$EFI/EFI/BOOT/BOOTX64.EFI"
cp "$GRUBSB" "$EFI/EFI/BOOT/grubx64.efi"
if [ -f "$MOK" ]; then cp "$MOK" "$EFI/EFI/BOOT/mmx64.efi"; fi
cp "$EFI/EFI/BOOT/"* "$ISO/EFI/BOOT/"
IMG="$TRAVAIL/efiboot.img"
rm -f "$IMG"
truncate -s 8M "$IMG"
mkfs.vfat -n ECLIPSE_EFI "$IMG" > /dev/null
mmd -i "$IMG" ::/EFI ::/EFI/BOOT
mcopy -i "$IMG" "$EFI/EFI/BOOT/"* ::/EFI/BOOT/

xorriso -as mkisofs -r -V ECLIPSE_OS -o "$SORTIE/$NOM" -J -joliet-long -l \
	-b boot/grub/i386-pc/eltorito.img -no-emul-boot -boot-load-size 4 -boot-info-table --grub2-boot-info \
	--grub2-mbr /usr/lib/grub/i386-pc/boot_hybrid.img \
	-append_partition 2 0xef "$IMG" -appended_part_as_gpt \
	-eltorito-alt-boot -e --interval:appended_partition_2:all:: -no-emul-boot \
	"$ISO"
echo "ISO avec Secure Boot : $SORTIE/$NOM"
