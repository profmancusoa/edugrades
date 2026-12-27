// Password dimenticata: la toglie e scollega tutti i dispositivi. I voti non vengono toccati.
// Usa solo better-sqlite3, così funziona anche dentro il contenitore.
import Database from 'better-sqlite3';

const db = new Database(process.env.DATABASE_URL, { fileMustExist: true });
db.exec('BEGIN; DELETE FROM sessioni; DELETE FROM accesso; COMMIT;');
console.log('Password tolta. Apri subito EduGrades e scegline una nuova.');
