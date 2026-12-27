import { elencoClassi } from '#lib/server/classi.ts';
import { db } from '#lib/server/db/index.ts';

export const load = () => ({ classi: elencoClassi(db) });
