#!/bin/sh
# ECLIPSE : lanceur pour SliTaz (et les autres petits Linux).
# Ouvre le jeu dans Firefox, en plein écran, avec un profil à part réglé pour les vieux PC
# (WebGL forcé, un seul processus, pas de pages d'accueil). Le compte et la progression restent ceux du site.
# Écrit pour le shell de busybox (ash) : aucune fonction propre à bash.

VERSION_LANCEUR="1.1"
URL_JEU="${ECLIPSE_URL:-https://eclipseee.online/}"
FIREFOX_MIN=115
PARTAGE="${ECLIPSE_PARTAGE:-/usr/share/eclipse-jeu}"
ICONE="/usr/share/pixmaps/eclipse-jeu.png"
DOSSIER="${XDG_CONFIG_HOME:-$HOME/.config}/eclipse-jeu"
PROFIL="$DOSSIER/profil-firefox"

aide() {
	cat <<FIN
ECLIPSE - lanceur $VERSION_LANCEUR
Utilisation : eclipse-jeu [option]
  (sans option)    lance le jeu en plein écran (bouton ⏻ du jeu ou Alt+F4 pour quitter)
  --fenetre        lance le jeu dans une fenêtre normale
  --leger          force les graphismes « PC faible »
  --raccourci      ajoute ECLIPSE au menu, sans être administrateur
  --reinitialiser  efface le profil Firefox du jeu (le compte n'est pas touché)
  --version        affiche la version du lanceur
Variable ECLIPSE_FIREFOX=/chemin/vers/firefox pour choisir un autre Firefox.
FIN
}

# message dans une fenêtre si possible (yad, Xdialog, zenity, xmessage), toujours dans le terminal
message() {
	printf '%s\n' "$1" >&2
	[ -n "$DISPLAY" ] || return 0
	if command -v yad >/dev/null 2>&1; then
		yad --title="ECLIPSE" --window-icon="$ICONE" --image=dialog-information --text="$1" --button="OK:0" --center --width=460 >/dev/null 2>&1
	elif command -v Xdialog >/dev/null 2>&1; then
		Xdialog --title "ECLIPSE" --msgbox "$1" 16 70 >/dev/null 2>&1
	elif command -v zenity >/dev/null 2>&1; then
		zenity --info --title="ECLIPSE" --text="$1" >/dev/null 2>&1
	elif command -v xmessage >/dev/null 2>&1; then
		xmessage -center "$1" >/dev/null 2>&1
	fi
	return 0
}

# cherche Firefox (ESR, officiel, ou installé à la main)
trouver_firefox() {
	for b in "$ECLIPSE_FIREFOX" firefox-esr firefox firefox-official \
		/usr/lib/firefox-esr/firefox /usr/lib/firefox/firefox /usr/lib/firefox-official/firefox \
		/opt/firefox/firefox /opt/firefox-esr/firefox "$HOME/firefox/firefox"; do
		[ -n "$b" ] || continue
		case "$b" in
			/*) [ -f "$b" ] && [ -x "$b" ] && { echo "$b"; return 0; } ;;
			*) p=$(command -v "$b" 2>/dev/null) && [ -n "$p" ] && { echo "$p"; return 0; } ;;
		esac
	done
	return 1
}

# numéro de version principal de Firefox (application.ini, sinon firefox --version)
version_firefox() {
	vrai=$(readlink -f "$1" 2>/dev/null || echo "$1")
	ini="$(dirname "$vrai")/application.ini"
	v=""
	[ -f "$ini" ] && v=$(sed -n 's/^Version=\([0-9][0-9]*\).*/\1/p' "$ini" | head -n 1)
	[ -n "$v" ] || v=$("$1" --version 2>/dev/null | sed -n 's/.*Firefox[^0-9]*\([0-9][0-9]*\).*/\1/p' | head -n 1)
	echo "${v:-0}"
}

# réglages du profil Firefox : fichier installé par le paquet, sinon ceux intégrés au script
ecrire_prefs() {
	if [ -f "$PARTAGE/user.js" ]; then cp -f "$PARTAGE/user.js" "$1"; return 0; fi
	cat > "$1" <<'PREFS'
// Profil Firefox du jeu ECLIPSE (lanceur SliTaz) : remis à chaque lancement.
// Pensé pour les vieux PC : WebGL forcé, un seul processus de contenu, rien d'inutile au démarrage.
user_pref("webgl.force-enabled", true);
user_pref("webgl.disabled", false);
user_pref("webgl.enable-webgl2", true);
user_pref("dom.ipc.processCount", 1);
user_pref("browser.sessionhistory.max_total_viewers", 0);
user_pref("browser.shell.checkDefaultBrowser", false);
user_pref("browser.startup.homepage_override.mstone", "ignore");
user_pref("startup.homepage_welcome_url", "");
user_pref("startup.homepage_welcome_url.additional", "");
user_pref("browser.aboutwelcome.enabled", false);
user_pref("browser.sessionstore.resume_from_crash", false);
user_pref("browser.tabs.warnOnClose", false);
user_pref("browser.newtabpage.enabled", false);
user_pref("extensions.pocket.enabled", false);
user_pref("datareporting.policy.dataSubmissionEnabled", false);
user_pref("datareporting.healthreport.uploadEnabled", false);
user_pref("toolkit.telemetry.reportingpolicy.firstRun", false);
user_pref("app.normandy.enabled", false);
user_pref("general.smoothScroll", false);
user_pref("toolkit.cosmeticAnimations.enabled", false);
user_pref("full-screen-api.warning.timeout", 0);
user_pref("full-screen-api.transition-duration.enter", "0 0");
user_pref("full-screen-api.transition-duration.leave", "0 0");
user_pref("media.autoplay.default", 0);
user_pref("media.autoplay.blocking_policy", 0);
// bouton ⏻ du jeu : le jeu peut fermer sa propre fenêtre (retour au bureau ou au menu)
user_pref("dom.allow_scripts_to_close_windows", true);
PREFS
}

# petit PC ? (moins de 4 Go de mémoire ou 2 cœurs au plus) : graphismes légers au premier lancement
petit_pc() {
	case "$ECLIPSE_PERF" in low|leger) return 0 ;; normal) return 1 ;; esac
	mem=$(sed -n 's/^MemTotal:[^0-9]*\([0-9][0-9]*\).*/\1/p' /proc/meminfo 2>/dev/null)
	coeurs=$(grep -c '^processor' /proc/cpuinfo 2>/dev/null)
	[ -n "$mem" ] && [ "$mem" -lt 4000000 ] && return 0
	[ -n "$coeurs" ] && [ "$coeurs" -le 2 ] && return 0
	return 1
}

raccourci_utilisateur() {
	apps="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
	mkdir -p "$apps" || return 1
	moi=$(command -v eclipse-jeu 2>/dev/null || readlink -f "$0")
	ic="$ICONE"; [ -f "$ic" ] || ic="applications-games"
	cat > "$apps/eclipse-jeu.desktop" <<FIN
[Desktop Entry]
Type=Application
Name=ECLIPSE
Comment=Jeu de tir tactique en ligne
Exec=$moi
Icon=$ic
Terminal=false
Categories=Game;ActionGame;
FIN
	message "Raccourci ECLIPSE ajouté au menu (rubrique Jeux)."
}

MODE="plein"
FORCER_LEGER=""
case "$1" in
	-h|--help|--aide) aide; exit 0 ;;
	--version) echo "eclipse-jeu $VERSION_LANCEUR"; exit 0 ;;
	--fenetre) MODE="fenetre" ;;
	--leger) FORCER_LEGER=1 ;;
	--raccourci) raccourci_utilisateur; exit $? ;;
	--reinitialiser)
		if [ -n "$PROFIL" ] && [ -d "$PROFIL" ]; then rm -rf -- "$PROFIL"; fi
		message "Profil du jeu effacé. Ton compte ECLIPSE n'est pas touché : reconnecte-toi au prochain lancement."
		exit 0 ;;
	"") ;;
	*) aide; exit 1 ;;
esac
[ "$ECLIPSE_FENETRE" = "1" ] && MODE="fenetre"

FF=$(trouver_firefox)
if [ -z "$FF" ]; then
	message "Firefox est introuvable.

Installe-le dans un terminal administrateur (su) :
  tazpkg recharge
  tazpkg search firefox
puis installe le paquet Firefox ESR proposé, par exemple :
  tazpkg get-install firefox-esr

Ou indique un autre Firefox : ECLIPSE_FIREFOX=/chemin/vers/firefox eclipse-jeu"
	exit 1
fi

V=$(version_firefox "$FF")
if [ "$V" -gt 0 ] && [ "$V" -lt "$FIREFOX_MIN" ]; then
	message "Ton Firefox (version $V) est trop ancien pour ECLIPSE : il faut la version $FIREFOX_MIN ou plus récente.

Mets-le à jour dans un terminal administrateur (su) :
  tazpkg recharge
  tazpkg up
  tazpkg search firefox
puis installe Firefox ESR, par exemple : tazpkg get-install firefox-esr"
	exit 1
fi

# profil à part (n'abîme pas le Firefox habituel) ; les réglages sont remis à chaque lancement
mkdir -p "$PROFIL" || { message "Impossible de créer $PROFIL"; exit 1; }
ecrire_prefs "$PROFIL/user.js"

PARAMS="app=slitaz"
if [ -n "$FORCER_LEGER" ]; then PARAMS="$PARAMS&perf=low"
elif [ ! -f "$DOSSIER/deja-lance" ] && petit_pc; then PARAMS="$PARAMS&perf=low"; fi
: > "$DOSSIER/deja-lance"

case "$URL_JEU" in *\?*) URL="$URL_JEU&$PARAMS" ;; *) URL="$URL_JEU?$PARAMS" ;; esac

if [ "$MODE" = "plein" ] && [ "$V" -ge 71 ]; then set -- --kiosk "$URL"
else set -- --new-window "$URL"; fi

exec "$FF" --no-remote --profile "$PROFIL" "$@"
