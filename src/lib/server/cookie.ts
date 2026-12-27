import type { Cookies } from '@sveltejs/kit';
import { DURATA } from './accesso.ts';

export const COOKIE = 'sessione';

export function scriviCookie(cookies: Cookies, url: URL, codice: string) {
	cookies.set(COOKIE, codice, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		// In http (rete di casa) il browser rifiuterebbe un cookie "secure".
		secure: url.protocol === 'https:',
		maxAge: DURATA / 1000
	});
}
