import { db } from '#lib/server/db/index.ts';
import { leggiSoglie } from '#lib/server/impostazioni.ts';

export const load = () => ({ soglie: leggiSoglie(db) });
