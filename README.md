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
| `npm test` | esegue i test |
| `npm run check` | controlla i tipi |
| `npm run db:generate` | crea la migrazione dopo una modifica allo schema; si applica al riavvio |
| `npm run db:studio` | apre il database nel browser |
