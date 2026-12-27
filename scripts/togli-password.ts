// Password dimenticata: npm run togli-password. I voti non vengono toccati.
import { apri } from '#lib/server/db/apri.ts';
import { accesso, sessioni } from '#lib/server/db/schema.ts';

const db = apri(process.env.DATABASE_URL!);
db.delete(sessioni).run();
db.delete(accesso).run();
console.log('Password tolta. Apri subito EduGrades e scegline una nuova.');
