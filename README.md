# SPANIJA-IBICA
Vodja tima: Vojin Milcev
Programer: Vojin Milcev
Tester: Dusan Milojkovic

## Pokretanje servera
1. Instaliraj pakete: `npm install`
2. Pokreni server: `npm start`
3. Otvori u pregledaču: `http://localhost:3000`

## Admin nalog
- **Email:** admin@gmail.com
- **Lozinka:** adminadmin

Admin se prijavljuje na stranici LogIn. Tamo dodaje i briše ponude (letovi, trajekti, hoteli, Work and Travel). Promene se odmah vide na stranicama O nama i Work and Travel.

## Čuvanje podataka
- Nalozi, sesije (ostaješ prijavljen) i ponude čuvaju se u fajlu `data/baza.json`. Lozinke se čuvaju samo kao hash.
- Fajl `data/baza.json` ne briši i ne šalji na GitHub (već je u `.gitignore`). Ako ga obrišeš, brišu se i nalozi.
- Na hostingu sa privremenim diskom (npr. besplatni Render) fajl se briše pri svakom novom deploy-u. Tada postavi promenljivu okruženja `DATA_FILE` na putanju sa trajnog diska.
- Ako sajt postaviš bez servera (GitHub Pages, Netlify, otvaranje fajla), sajt automatski prelazi na čuvanje u pregledaču (`localStorage`). Nalozi tada postoje samo u tom pregledaču. Za pravi zajednički rad naloga potreban je server.
