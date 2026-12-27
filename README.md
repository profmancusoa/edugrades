# EduGrades

App web per gestire i voti dei miei studenti al posto dei fogli Excel. La usa un solo docente, da
computer e da telefono, e i dati restano su un Raspberry Pi raggiungibile solo con Tailscale.

![Griglia dei voti di una classe, divisa per quadrimestre](docs/schermate/voti.png)

*Tutti gli studenti e i voti nelle schermate sono inventati.*

## Cosa fa

### Voti

Una griglia per classe e materia. I voti si scrivono in colonna con Invio e si salvano da soli.
Chi era assente risulta da recuperare; per gli studenti BES si segna se hanno usato gli schemi.

### Andamento

Per ogni studente media, **varianza** (quanto i voti sono incostanti) e **derivata** (se salgono o
scendono). Chi è insufficiente, in calo o incostante finisce in "Da seguire"; le soglie si regolano
nelle Impostazioni.

**Classe:** chi è in difficoltà, e in quale materia.

![Andamento della classe in tutte le materie](docs/schermate/classe.png)

**Materia:** com'è andata ogni prova.

![Media della classe e distribuzione dei voti di una prova](docs/schermate/materia.png)

**Studente:** la scheda per i colloqui con i genitori, senza dati dei compagni. Contiene anche le note.

![Scheda di uno studente con grafici e voti](docs/schermate/studente.png)

### Voti finali

Primo quadrimestre, pagellino e fine anno. L'app mostra due medie annuali, quella di tutti i voti e
quella tra voto del primo quadrimestre e voti del secondo; il voto finale lo decide il docente.

![Voti di fine anno con le due medie a confronto](docs/schermate/finali.png)

### Classi

Studenti, BES e materie. Una classe nuova si può creare copiando gli studenti da quella dell'anno prima.

![Elenco degli studenti di una classe](docs/schermate/classi.png)

### Dal telefono

<p>
  <img src="docs/schermate/telefono-voti.png" width="280" alt="Inserimento dei voti dal telefono">
  <img src="docs/schermate/telefono-studente.png" width="280" alt="Scheda dello studente dal telefono">
</p>

## Com'è fatta

SvelteKit 3, SQLite con Drizzle, Tailwind CSS, Vitest e Docker.
Le scelte e i calcoli sono spiegati in [PROGETTO.md](PROGETTO.md).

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
npm run immagine                                              # crea edugrades:VERSIONE
docker save edugrades:VERSIONE | gzip | ssh UTENTE@RASPBERRY 'gunzip | docker load'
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
| `ORIGIN` | l'indirizzo esatto scritto nel browser, es. `https://NOME:8088`; se non coincide l'app rifiuta la password |
| Accesso | solo attraverso Tailscale, mai esposto su internet |

Con `compose.yaml` così com'è, accanto va un file `.env` con `VERSIONE=1.0.2` e `ORIGIN=…`, e
Tailscale si collega con `sudo tailscale serve --bg --https=8088 http://127.0.0.1:8088`.
`NOME` è il nome completo del Raspberry in Tailscale. Con `https` l'app si può anche installare sul telefono.

Il backup deve includere il file `edugrades.db` nella cartella dei dati.
Password dimenticata: `docker exec edugrades node scripts/togli-password.js`.
