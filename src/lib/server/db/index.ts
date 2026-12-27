import { building } from '$app/env';
import { DATABASE_URL } from '$app/env/private';
import { apri } from './apri.ts';

// Durante la build il database vero non va toccato.
export const db = apri(building ? ':memory:' : DATABASE_URL);
