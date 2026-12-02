# ECLIPSE pour SliTaz

Paquet `.tazpkg` qui ajoute ECLIPSE au menu **Jeux** de SliTaz. Le jeu s'ouvre en plein écran dans Firefox (115 ou plus récent), avec un profil à part réglé pour les petits PC.

## Contenu

| Fichier installé | Rôle |
| --- | --- |
| `/usr/bin/eclipse-jeu` | lanceur (shell busybox) : trouve Firefox, vérifie sa version, prépare le profil, lance le jeu |
| `/usr/share/eclipse-jeu/user.js` | réglages du profil Firefox : WebGL forcé, un seul processus, pas de pages d'accueil |
| `/usr/share/applications/eclipse-jeu.desktop` | entrée du menu (plus « dans une fenêtre » et « PC faible ») |
| `/usr/share/pixmaps/eclipse-jeu.png` | icône (copiée depuis `public/img/logo-180.png`) |

Au premier lancement sur un petit PC (moins de 4 Go de mémoire ou 2 cœurs au plus), le lanceur ouvre le jeu avec `?perf=low` : le préréglage « PC faible » est appliqué une seule fois.

## Fabriquer le paquet

```sh
python3 slitaz/build.py
```

Résultat dans `slitaz/dist/` : `eclipse-jeu-<version>.tazpkg` et `eclipse-jeu.sh` (le lanceur seul, avec les réglages intégrés). Le paquet est reproductible (dates fixes). Le serveur du jeu sert ces deux fichiers sur `/telecharger/eclipse-jeu.tazpkg` et `/telecharger/eclipse-jeu.sh`, et la page `/telecharger` affiche les instructions et l'empreinte SHA-256.

Après une modification de `receipt` ou de `fs/`, relancer `build.py` et changer `VERSION` dans `receipt`.

## Installer sur SliTaz

```sh
su
tazpkg install eclipse-jeu-1.0.tazpkg
```

Désinstaller : `tazpkg remove eclipse-jeu`.
