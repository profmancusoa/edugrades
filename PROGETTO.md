# EduGrades: app per la gestione dei voti

Sostituisce i fogli Excel (uno per classe e materia) con una sola app, usata da un solo docente, da computer e da telefono.

Classi: 3ª, 4ª e 5ª Informatica. Materie: Sistemi e Reti e TPSI in tutte, GPO solo in 5ª.

## 1. Le parti dell'app

### Gestione classi
- Creo una classe (es. 4INFO 2027/28) e le assegno le materie.
- Posso copiare gli studenti da un'altra classe: sono tutti selezionati, tolgo chi non c'è più e aggiungo i nuovi.
- Copiare non duplica: è la stessa persona collegata a una nuova classe, e lo storico la segue. Si copia anche il BES.
- In qualunque momento dell'anno posso:
  - **aggiungere** uno studente: le prove precedenti al suo arrivo restano vuote e non sono "da recuperare";
  - **rimuovere** uno studente: esce da griglie e medie, ma i voti sono archiviati e ripristinabili. La cancellazione definitiva è a parte, con conferma;
  - **assegnare il BES**: vale da quella data in poi.

### Inserimento voti
- Scelgo classe e materia e vedo la griglia: studenti in riga, prove in colonna.
- Le colonne sono divise in due gruppi, primo e secondo quadrimestre, ognuno con la sua media. Un gruppo si può chiudere, lasciando visibile solo la media.
- Dopo ogni prova aggiungo una colonna con titolo, data, quadrimestre e tipo. "Prova" vale per verifiche, interrogazioni, esercitazioni: contano tutte allo stesso modo.
- Il voto è già in decimi.
- Per gli studenti BES segno su ogni voto **schemi sì/no**.
- Chi è assente risulta **da recuperare**: non conta nella media finché non ha il voto. Il recupero va nella stessa colonna, con la sua data.

### Dashboard (sola consultazione dei voti)
- **Studente**, per i colloqui: per ogni materia voti con date, media, varianza, derivata, andamento, prove da recuperare; poi le note e lo storico degli anni precedenti. Non mostra mai dati dei compagni. Le note sono chiuse e si aprono con un clic.
- **Classe**: studenti in riga, materie in colonna, con gli indicatori e le prove da recuperare. Cliccando un nome si apre la scheda.
- **Materia**: per ogni prova media della classe, numero di insufficienti e distribuzione dei voti.

### Voti finali
- Per primo quadrimestre, pagellino di aprile e fine anno.
- L'app mostra le medie calcolate, il voto finale lo scrivo sempre io.
- Le due medie annuali compaiono anche nella scheda dello studente. Quella con il voto di Q1 si calcola solo dopo averlo deciso.

### Note sullo studente
Data, tipo (comunicazione o disciplinare), materia, testo facoltativo. Si aggiungono dalla scheda dello studente.

## 2. I calcoli

Contano solo i voti presenti, tutti con lo stesso peso.

| Media | Calcolo |
|---|---|
| Q1 | media dei voti del primo quadrimestre |
| Q2 | media dei voti del secondo quadrimestre |
| Anno, modo A | media di tutti i voti dell'anno |
| Anno, modo B | (voto finale Q1 + voti del Q2) / (1 + numero di voti del Q2) |
| Pagellino | modo A e modo B, con i soli voti fino alla data scelta |

| Indicatore | Cosa dice | Calcolo |
|---|---|---|
| Media | a che livello è | insufficiente sotto il 6 |
| Varianza | quanto è costante; 0 è l'ideale | media degli scarti al quadrato; alta sopra 1 |
| Derivata | se sale o scende, in punti per prova | pendenza della retta di tendenza sui voti in ordine di data; stabile tra −0,5 e +0,5 |

- Varianza e derivata compaiono da tre voti in su.
- Le soglie si cambiano nelle impostazioni.
- Le etichette si assegnano in quest'ordine, la prima che vale:
  1. **Insufficiente**: media sotto il 6;
  2. **In calo**: derivata sotto −0,5;
  3. **In crescita**: derivata sopra +0,5;
  4. **Incostante**: varianza sopra 1.

## 3. I dati

| Tabella | Contenuto | Unico per |
|---|---|---|
| studenti | cognome, nome | |
| classi | nome, anno scolastico, data del pagellino | nome + anno |
| iscrizioni | studente, classe, data di ingresso, data di uscita, BES dal | studente + classe |
| corsi | classe, materia | classe + materia |
| prove | corso, titolo, data, quadrimestre, tipo (scritto, orale, pratico) | |
| voti | prova, iscrizione, valore, data, schemi sì/no | prova + iscrizione |
| voti_finali | corso, iscrizione, periodo (q1, pagellino, anno), valore | corso + iscrizione + periodo |
| note | iscrizione, corso (la materia), data, tipo, testo | |
| impostazioni | soglie di varianza e derivata | |

Regole:

- Ogni voto è legato a studente, classe, materia e prova, ed è salvato una volta sola.
- I voti sono interi o mezzi, da 1 a 10. Lo stesso vale per i voti finali di Q1 e pagellino; quello di fine anno è intero.
- Le medie non si salvano: si ricalcolano sempre dai voti.
- "Da recuperare" non si salva, si ricava: lo studente era in classe il giorno della prova e non ha un voto. Una prova ancora senza nessun voto non conta.
- La data del voto è diversa da quella della prova solo se è un recupero.
- Rimuovere uno studente compila la data di uscita; ripristinarlo la svuota.

## 4. Importazione iniziale

Una volta sola, dai 7 fogli attuali, che vengono solo letti e mai modificati.
I fogli servono solo a recuperare i dati: non sono un modello per l'app.

- Nomi, prove con data e voti.
- Nome in grassetto = BES. Voto rosa = senza schemi.
- Casella vuota = da recuperare.
- Lo stesso studente in più fogli diventa una persona sola.
- Non si importano medie e voti finali: le medie le ricalcola l'app.
- I fogli possono essere diversi tra loro: la struttura di ognuno va controllata prima.
- Prima di salvare, un'anteprima da confermare.

## 5. Scelte tecniche

- **SvelteKit** in TypeScript: pagine e server in un solo progetto.
- **SQLite**: il database è un solo file.
- **Drizzle** (con better-sqlite3) per schema, query e migrazioni del database.
- **Tailwind CSS** per l'aspetto, **Vitest** per i test dei calcoli. Grafici disegnati direttamente in Svelte.
- **Ospitata sul Raspberry Pi**, raggiungibile da computer e telefono solo tramite **Tailscale**, mai esposta su internet.
- **Docker in produzione**, con tutti i dati in una sola cartella esterna al contenitore. Porta 8088. L'immagine ha una versione, si costruisce sul PC e si porta a mano sul Raspberry con `docker save` e `docker load`. In sviluppo l'app gira direttamente sul PC, con dati inventati.
- **Accesso con una sola password**, scelta al primo avvio, senza utenti né registrazione. Il dispositivo resta collegato finché non passano 7 giorni senza usarlo; "Esci" chiude subito la sessione. Cambiare password scollega gli altri dispositivi. Dopo 5 errori si aspetta un minuto.
- **Responsive**: su computer l'inserimento è la griglia completa; su telefono scelgo la prova e scrivo i voti in un elenco di studenti.
- Dati reali, database e fogli Excel restano fuori dal repository.

## 6. Grafica

Riferimento: `gui/bozza-inserimento.html`. Le immagini di Gemini in `gui/` restano una guida per il contenuto delle altre pagine.

- Semplice e funzionale: pochi bordi, i voti sono numeri e il riquadro appare solo al passaggio o in modifica.
- Colore solo dove serve attenzione. Etichette: Insufficiente, In calo, Incostante, In crescita. Chi va bene non ha etichetta.
- L'andamento è una piccola linea; media, varianza e derivata esatte compaiono al passaggio del mouse e nella scheda dello studente.
- Menu stretto a sinistra su computer, in basso su telefono. Il nome mostrato è sempre "EduGrades".
- Tema chiaro e scuro.
- Ogni voto si salva da solo appena scritto.
- Ogni prova ha un tipo: scritto, orale o pratico. Non influisce sulle medie.

## 7. Più avanti

- Lettura di dati dal registro elettronico (es. ritardi e assenze), se il registro lo permette.
- Importazione dei punteggi delle verifiche corrette con Claude.
