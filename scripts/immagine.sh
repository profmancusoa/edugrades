#!/bin/sh
# Costruisce l'immagine per il Raspberry con la versione scritta in package.json.
set -eu
cd "$(dirname "$0")/.."
versione=$(node -p "require('./package.json').version")

# Una versione indica sempre lo stesso codice: non si sovrascrive.
if docker image inspect "edugrades:$versione" >/dev/null 2>&1; then
	echo "L'immagine edugrades:$versione esiste già."
	echo "Per una nuova versione: npm version --no-git-tag-version patch   (oppure minor, major)"
	exit 1
fi
[ -z "$(git status --porcelain)" ] || echo "Attenzione: ci sono modifiche non ancora nel commit."

docker build --platform "${PIATTAFORMA:-linux/arm64}" -t "edugrades:$versione" .
echo "Pronta edugrades:$versione"
