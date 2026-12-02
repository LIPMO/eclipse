#!/usr/bin/env python3
"""Fabrique le paquet SliTaz d'ECLIPSE (dist/eclipse-jeu-VERSION.tazpkg) et le lanceur seul (dist/eclipse-jeu.sh).

Un .tazpkg est une archive cpio (format newc) qui contient : receipt, description.txt, files.list, md5sum
et fs.cpio.lzma (l'arborescence fs/ en cpio, compressée en lzma « alone »). Rien d'autre que Python 3 n'est
nécessaire ; les dates sont fixes, donc le même code donne exactement le même fichier.
Utilisation : python3 slitaz/build.py
"""
import hashlib, lzma, os, re, sys

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
MTIME = 1767225600  # 1er janvier 2026 : date fixe pour un paquet reproductible


def cpio_newc(entries):
    """entries : liste de (nom, mode, données ou None pour un dossier)."""
    out = bytearray(); ino = 1
    def entry(name, mode, data):
        nonlocal ino
        nb = name.encode() + b'\0'
        hdr = '070701' + ''.join('%08X' % v for v in (ino, mode, 0, 0, 2 if data is None else 1, MTIME, len(data or b''), 0, 0, 0, 0, len(nb), 0))
        ino += 1
        out.extend(hdr.encode()); out.extend(nb)
        out.extend(b'\0' * ((4 - (110 + len(nb)) % 4) % 4))
        if data:
            out.extend(data); out.extend(b'\0' * ((4 - len(data) % 4) % 4))
    for n, m, d in entries: entry(n, m, d)
    entry('TRAILER!!!', 0, b'')
    out.extend(b'\0' * ((512 - len(out) % 512) % 512))
    return bytes(out)


def lire_receipt(txt):
    return {k: v for k, v in re.findall(r'^([A-Z_]+)="([^"]*)"', txt, re.M)}


def main():
    receipt = open(os.path.join(ICI, 'receipt'), encoding='utf-8').read()
    R = lire_receipt(receipt); nom, version = R['PACKAGE'], R['VERSION']
    prefs = open(os.path.join(ICI, 'fs/usr/share/eclipse-jeu/user.js'), encoding='utf-8').read().rstrip('\n')
    # arborescence installée : fichiers du dossier fs/ + icône du jeu
    fichiers = {}
    for base, dossiers, noms in os.walk(os.path.join(ICI, 'fs')):
        dossiers.sort()
        for n in sorted(noms):
            chemin = os.path.join(base, n); rel = '/' + os.path.relpath(chemin, os.path.join(ICI, 'fs')).replace(os.sep, '/')
            data = open(chemin, 'rb').read()
            if rel == '/usr/bin/eclipse-jeu': data = data.replace(b'#@PREFS@', prefs.encode())
            fichiers[rel] = (0o100755 if rel.startswith('/usr/bin/') else 0o100644, data)
    fichiers['/usr/share/pixmaps/eclipse-jeu.png'] = (0o100644, open(os.path.join(RACINE, 'public/img/logo-180.png'), 'rb').read())
    # fs.cpio.lzma : dossiers puis fichiers, tous préfixés par fs/
    dossiers = set()
    for rel in fichiers:
        parts = rel.strip('/').split('/')[:-1]
        for i in range(1, len(parts) + 1): dossiers.add('/'.join(parts[:i]))
    entrees = [('fs', 0o40755, None)] + [('fs/' + d, 0o40755, None) for d in sorted(dossiers)] + [('fs' + rel, m, d) for rel, (m, d) in sorted(fichiers.items())]
    fs_cpio = cpio_newc(entrees)
    fs_lzma = lzma.compress(fs_cpio, format=lzma.FORMAT_ALONE, preset=9)
    files_list = ''.join(rel + '\n' for rel in sorted(fichiers))
    md5 = ''.join('%s  %s\n' % (hashlib.md5(d).hexdigest(), rel) for rel, (m, d) in sorted(fichiers.items()))
    taille = sum(len(d) for m, d in fichiers.values())
    receipt_final = receipt.rstrip('\n').replace('SUGGESTED=', 'PACKED_SIZE="%dK"\nUNPACKED_SIZE="%dK"\nSUGGESTED=' % (max(1, (len(fs_lzma) + 2048) // 1024), max(1, taille // 1024)), 1) + '\n'
    description = ("ECLIPSE est un jeu de tir tactique en ligne, gratuit, qui se joue dans le navigateur.\n"
                   "Ce paquet ajoute ECLIPSE au menu Jeux : le jeu s'ouvre en plein écran dans Firefox (115 ou plus),\n"
                   "avec un profil à part réglé pour les petits PC (WebGL forcé, un seul processus).\n"
                   "Commande : eclipse-jeu  (--fenetre, --leger, --reinitialiser, --aide)\n")
    paquet = cpio_newc([('receipt', 0o100644, receipt_final.encode()), ('description.txt', 0o100644, description.encode()),
                        ('files.list', 0o100644, files_list.encode()), ('md5sum', 0o100644, md5.encode()), ('fs.cpio.lzma', 0o100644, fs_lzma)])
    dist = os.path.join(ICI, 'dist'); os.makedirs(dist, exist_ok=True)
    sortie = os.path.join(dist, '%s-%s.tazpkg' % (nom, version))
    open(sortie, 'wb').write(paquet)
    open(os.path.join(dist, 'eclipse-jeu.sh'), 'wb').write(fichiers['/usr/bin/eclipse-jeu'][1])
    os.chmod(os.path.join(dist, 'eclipse-jeu.sh'), 0o755)
    print('%s : %d octets, sha256 %s' % (os.path.relpath(sortie, RACINE), len(paquet), hashlib.sha256(paquet).hexdigest()))


if __name__ == '__main__':
    sys.exit(main())
