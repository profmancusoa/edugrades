# EduGrades

App per gestire i voti dei miei studenti. Il progetto è descritto in [PROGETTO.md](PROGETTO.md).

## Avvio in sviluppo

```bash
npm install
cp .env.example .env
npm run dev
```

I dati stanno in `dati/edugrades.db`, creato da solo al primo avvio e mai incluso nel repository.

| Comando | Cosa fa |
|---|---|
| `npm run demo` | riempie un database vuoto con classi e studenti inventati |
| `npm run togli-password` | password dimenticata: la toglie, e al prossimo accesso se ne sceglie una nuova |
| `npm run segreti` | cerca dati privati in tutto il progetto; lo stesso controllo blocca ogni commit |
| `npm test` | esegue i test |
| `npm run check` | controlla i tipi |
| `npm run db:generate` | crea la migrazione dopo una modifica allo schema; si applica al riavvio |
| `npm run db:studio` | apre il database nel browser |

## Raspberry Pi

L'immagine si costruisce sul PC e si porta a mano sul Raspberry, dove non serve il codice.
Il sistema deve essere a 64 bit (`uname -m` risponde `aarch64`).

### Costruire e trasferire

```bash
npm run immagine                                              # crea edugrades:1.0.0
docker save edugrades:1.0.0 | gzip | ssh UTENTE@RASPBERRY 'gunzip | docker load'
```

La versione è quella in `package.json`. Per la successiva, prima di costruire:
`npm version --no-git-tag-version patch` (1.0.0 → 1.0.1). La versione in uso si legge in fondo
alle Impostazioni.

### Cosa serve al contenitore

[`compose.yaml`](compose.yaml) è un esempio da adattare. Comunque lo si avvii, contano quattro cose:

| Cosa | Valore |
|---|---|
| Porta | 8088 |
| Dati | una cartella montata su `/dati`, scrivibile dall'utente con id 1000 |
| `ORIGIN` | l'indirizzo esatto scritto nel browser, es. `http://NOME:8088`; se non coincide l'app rifiuta la password |
| Accesso | solo attraverso Tailscale, mai esposto su internet |

Con `compose.yaml` così com'è, accanto va un file `.env` con `VERSIONE=1.0.0` e `ORIGIN=…`, e
Tailscale si collega con `sudo tailscale serve --bg --http=8088 http://127.0.0.1:8088`.

Il backup deve includere il file `edugrades.db` nella cartella dei dati.
Password dimenticata: `docker exec edugrades node scripts/togli-password.js`.
