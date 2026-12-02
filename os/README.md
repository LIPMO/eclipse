# ECLIPSE OS

Un petit système (Debian 13 « trixie » + Firefox ESR) qui démarre depuis une clé USB ou un DVD et lance directement ECLIPSE en plein écran. Rien n'est installé sur l'ordinateur : le système tourne en mémoire et le disque dur n'est jamais touché.

## Ce qui se passe au démarrage

1. GRUB (BIOS et UEFI) : « jouer », « copier en mémoire » (la clé peut être retirée) ou « mode graphique de secours » (`nomodeset`).
2. Connexion automatique de l'utilisateur `joueur` sur le premier écran, puis le menu `eclipse-os-menu`.
3. Si Internet répond (câble réseau : automatique), le jeu démarre après 3 secondes. Une touche ouvre le menu.
4. Le jeu tourne dans Firefox ESR en mode kiosque (Xorg + matchbox, rien d'autre). Le bouton ⏻ du jeu ou Alt+F4 ramène au menu.

Le menu propose : jouer, Wi-Fi (`nmtui`), clavier (AZERTY par défaut, belge, suisse, canadien, QWERTY), volume (`alsamixer`), infos sur l'ordinateur, éteindre, redémarrer, terminal.

Sur un petit PC (moins de 4 Go de mémoire ou 2 cœurs au plus), le jeu est ouvert avec `?perf=low` (graphismes « PC faible »). Le profil Firefox reprend `slitaz/fs/usr/share/eclipse-jeu/user.js` (WebGL forcé, un seul processus, le jeu peut fermer sa fenêtre).

Pour tester avec un autre serveur : ajouter `eclipse.url=http://adresse:port/` à la ligne de démarrage.

## Fichiers

| Chemin | Rôle |
| --- | --- |
| `build.sh` | fabrique l'ISO : debootstrap, paquets, réglages, squashfs, `grub-mkrescue` |
| `VERSION` | version d'ECLIPSE OS ; la changer sur `main` publie une nouvelle ISO |
| `grub.cfg` | menu de démarrage |
| `fichiers/` | copiés tels quels dans le système (menu, lancement du jeu, connexion automatique, sudo) |
| `fichiers-joueur/bash_profile` | ouvre le menu sur le premier écran |

## Fabriquer l'ISO

```sh
sudo apt-get install debootstrap squashfs-tools xorriso grub-pc-bin grub-efi-amd64-bin mtools
sudo os/build.sh
```

Résultat : `os/dist/ECLIPSE-OS-<version>.iso` et son empreinte `.sha256` (environ 20 minutes, 3 Go d'espace de travail dans `/var/tmp`).

## Publication

`.github/workflows/os.yml` fabrique l'ISO sur GitHub Actions et la publie dans les Releases avec l'étiquette `os-v<version>` (jamais marquée « dernière version », pour ne pas gêner le launcher). La page `/telecharger` du jeu affiche le lien, la taille et l'empreinte SHA-256.

## Limites connues

- Processeur 64 bits, 2 Go de mémoire au minimum (4 Go conseillés).
- Secure Boot doit être désactivé (le chargeur EFI n'est pas signé).
- Rien n'est enregistré entre deux démarrages : il faut se reconnecter au jeu.
