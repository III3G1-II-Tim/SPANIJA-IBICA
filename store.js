/* Zajednički sloj za podatke: radi sa serverom (Node/Express) kad je dostupan,
   a kad sajt stoji na običnom hostingu bez servera (GitHub Pages, Netlify...) čuva sve u pregledaču. */
(function (root) {
  "use strict";

  const SEED = [
    { tip: "Letovi", naziv: "Beograd – Ibica", opis: "Povratna karta", cena: "od 120 €" },
    { tip: "Letovi", naziv: "Budimpešta – Ibica", opis: "Povratna karta", cena: "od 95 €" },
    { tip: "Letovi", naziv: "Beč – Ibica", opis: "Povratna karta", cena: "od 110 €" },
    { tip: "Letovi", naziv: "Zagreb – Ibica", opis: "Povratna karta", cena: "od 130 €" },
    { tip: "Trajekti", naziv: "Barselona – Ibica", opis: "Putnici i vozila", cena: "od 60 €" },
    { tip: "Trajekti", naziv: "Valensija – Ibica", opis: "Putnici i vozila", cena: "od 55 €" },
    { tip: "Trajekti", naziv: "Denija – Ibica", opis: "Putnici i vozila", cena: "od 50 €" },
    { tip: "Trajekti", naziv: "Palma – Ibica", opis: "Putnici i vozila", cena: "od 45 €" },
    { tip: "Hoteli", naziv: "Hotel Playa Azul", opis: "4 zvezdice, Sant Antoni", cena: "od 95 € / noć" },
    { tip: "Hoteli", naziv: "Casa Blanca Resort", opis: "5 zvezdica, Talamanca", cena: "od 240 € / noć" },
    { tip: "Hoteli", naziv: "Hostal Mar y Sol", opis: "2 zvezdice, Ibiza Town", cena: "od 60 € / noć" },
    { tip: "Hoteli", naziv: "Villa Cala Verde", opis: "Apartmani, Santa Eulalia", cena: "od 110 € / noć" },
    { tip: "Work and Travel", naziv: "Konobar/ica u beach klubu", opis: "Sant Antoni, smeštaj u zajedničkom stanu", cena: "od 1.300 € / mes" },
    { tip: "Work and Travel", naziv: "Recepcioner/ka u hotelu", opis: "Ibiza Town, potreban engleski", cena: "od 1.250 € / mes" },
    { tip: "Work and Travel", naziv: "Pomoćnik/ca u kuhinji", opis: "Santa Eulalia, obroci uključeni", cena: "od 1.100 € / mes" },
    { tip: "Work and Travel", naziv: "Animator/ka za decu", opis: "Talamanca, letnja sezona", cena: "od 1.200 € / mes" },
  ];

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { SEED };
    return;
  }

  const DB_KEY = "ibiza_db";
  const ADMIN_EMAIL = "admin@gmail.com";
  const ADMIN_LOZINKA = "adminadmin";
  const SESIJA_MS = 30 * 24 * 60 * 60 * 1000;
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const IME_RE = /^\p{L}[\p{L} '-]{1,29}$/u;
  const TEL_RE = /^[0-9+ ()/-]{6,20}$/;

  /* SHA-256 u čistom JS-u (isti rezultat na svakom hostingu, i bez https-a) */
  const sha256 = (ascii) => {
    const rr = (v, a) => (v >>> a) | (v << (32 - a));
    const maxWord = Math.pow(2, 32);
    ascii = unescape(encodeURIComponent(ascii));
    const words = [];
    const bitLen = ascii.length * 8;
    let hash = [];
    const k = [];
    let pc = 0;
    const comp = {};
    for (let c = 2; pc < 64; c++) {
      if (!comp[c]) {
        for (let i = 0; i < 313; i += c) comp[i] = c;
        hash[pc] = (Math.pow(c, 0.5) * maxWord) | 0;
        k[pc++] = (Math.pow(c, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += "\x80";
    while (ascii.length % 64 - 56) ascii += "\x00";
    for (let i = 0; i < ascii.length; i++) {
      words[i >> 2] |= ascii.charCodeAt(i) << (((3 - i) % 4) * 8);
    }
    words[words.length] = (bitLen / maxWord) | 0;
    words[words.length] = bitLen;
    for (let j = 0; j < words.length; ) {
      const w = words.slice(j, (j += 16));
      const old = hash;
      hash = hash.slice(0, 8);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = hash[0], e = hash[4];
        const t1 = hash[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & hash[5]) ^ (~e & hash[6])) + k[i] +
          (w[i] = i < 16 ? w[i] : (w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0);
        const t2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(t1 + t2) | 0].concat(hash);
        hash[4] = (hash[4] + t1) | 0;
      }
      for (let i = 0; i < 8; i++) hash[i] = (hash[i] + old[i]) | 0;
    }
    let out = "";
    for (let i = 0; i < 8; i++) for (let j = 3; j + 1; j--) { const b = (hash[i] >> (j * 8)) & 255; out += (b < 16 ? "0" : "") + b.toString(16); }
    return out;
  };

  const nasumicno = () => {
    const a = new Uint8Array(24);
    if (root.crypto && root.crypto.getRandomValues) root.crypto.getRandomValues(a);
    else for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256);
    return [...a].map((b) => b.toString(16).padStart(2, "0")).join("");
  };

  const odg = (status, data) => ({ ok: status >= 200 && status < 300, status, data });

  /* ---------- Režim sa serverom ---------- */
  let rezim = null;
  const detektuj = async () => {
    if (rezim) return rezim;
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 3000);
      const r = await fetch("/api/status", { cache: "no-store", signal: ctl.signal });
      clearTimeout(t);
      const j = await r.json();
      rezim = r.ok && j && j.ok === true ? "server" : "lokalno";
    } catch {
      rezim = "lokalno";
    }
    return rezim;
  };

  const poziv = async (metoda, url, telo, token) => {
    const headers = {};
    if (telo) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = `Bearer ${token}`;
    const r = await fetch(url, { method: metoda, headers, body: telo ? JSON.stringify(telo) : undefined });
    let data = {};
    try { data = await r.json(); } catch {}
    return { ok: r.ok, status: r.status, data };
  };

  /* ---------- Režim bez servera (čuva se u pregledaču) ---------- */
  const ucitaj = () => {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(DB_KEY)); } catch {}
    if (!d || !Array.isArray(d.users)) {
      d = { verzija: 3, users: [], ponude: SEED.map((p, i) => ({ id: i + 1, ...p })), sessions: {} };
    }
    d.sessions = d.sessions || {};
    d.ponude = d.ponude || [];
    if (!d.users.some((u) => u.email === ADMIN_EMAIL)) {
      const salt = nasumicno();
      d.users.unshift({ id: 1, ime: "Admin", prezime: "Ibica", email: ADMIN_EMAIL, telefon: "", adresa: "Ibiza, Španija", salt, lozinkaHash: sha256(salt + ADMIN_LOZINKA), uloga: "admin" });
    }
    return d;
  };
  const upisi = (d) => { try { localStorage.setItem(DB_KEY, JSON.stringify(d)); return true; } catch { return false; } };
  const javni = (u) => ({ id: u.id, ime: u.ime, prezime: u.prezime, email: u.email, uloga: u.uloga });
  const GRESKA_CUVANJA = odg(500, { poruka: "Pregledač ne dozvoljava čuvanje podataka. Isključi privatni režim." });

  const novaSesija = (d, userId) => {
    const token = nasumicno();
    d.sessions[token] = { userId, istice: Date.now() + SESIJA_MS };
    return token;
  };
  const korisnikIzTokena = (d, token) => {
    const s = token && d.sessions[token];
    if (!s || s.istice < Date.now()) return null;
    return d.users.find((u) => u.id === s.userId) || null;
  };

  const lokalno = {
    async prijava({ email, lozinka }) {
      if (!email || !lozinka) return odg(400, { poruka: "Unesi email i lozinku." });
      const d = ucitaj();
      const u = d.users.find((x) => x.email.toLowerCase() === String(email).trim().toLowerCase());
      if (!u || u.lozinkaHash !== sha256((u.salt || "") + lozinka)) return odg(401, { poruka: "Pogrešan email ili lozinka." });
      const token = novaSesija(d, u.id);
      if (!upisi(d)) return GRESKA_CUVANJA;
      return odg(200, { poruka: u.uloga === "admin" ? "Prijavljen si kao administrator." : "Uspešna prijava.", token, korisnik: javni(u) });
    },
    async registracija({ ime, prezime, telefon, adresa, email, lozinka }) {
      if (!ime || !prezime || !email || !lozinka) return odg(400, { poruka: "Popuni sva obavezna polja." });
      if (!IME_RE.test(String(ime).trim()) || !IME_RE.test(String(prezime).trim())) return odg(400, { poruka: "Ime i prezime smeju imati samo slova." });
      if (!EMAIL_RE.test(String(email).trim())) return odg(400, { poruka: "Unesi ispravnu email adresu." });
      if (String(lozinka).length < 8) return odg(400, { poruka: "Lozinka mora imati najmanje 8 karaktera." });
      if (telefon && !TEL_RE.test(String(telefon).trim())) return odg(400, { poruka: "Unesi ispravan broj telefona." });
      const d = ucitaj();
      const em = String(email).trim().toLowerCase();
      if (d.users.some((u) => u.email.toLowerCase() === em)) return odg(409, { poruka: "Nalog sa ovim emailom već postoji." });
      const salt = nasumicno();
      const u = { id: Date.now(), ime: String(ime).trim(), prezime: String(prezime).trim(), telefon: String(telefon || "").trim(), adresa: String(adresa || "").trim(), email: em, salt, lozinkaHash: sha256(salt + lozinka), uloga: "korisnik" };
      d.users.push(u);
      const token = novaSesija(d, u.id);
      if (!upisi(d)) return GRESKA_CUVANJA;
      return odg(201, { poruka: "Nalog je uspešno napravljen.", token, korisnik: javni(u) });
    },
    async reset({ email }) {
      if (!email) return odg(400, { poruka: "Unesi email adresu." });
      return odg(200, { poruka: `Ako nalog za ${email} postoji, poslali smo uputstvo za reset lozinke.` });
    },
    async profil(token) {
      const u = korisnikIzTokena(ucitaj(), token);
      if (!u) return odg(401, { poruka: "Sesija je istekla. Prijavi se ponovo." });
      return odg(200, { korisnik: { ...javni(u), telefon: u.telefon, adresa: u.adresa } });
    },
    async odjava(token) {
      const d = ucitaj();
      if (token && d.sessions[token]) { delete d.sessions[token]; upisi(d); }
      return odg(200, { poruka: "Odjavljen si." });
    },
    async ponude() { return odg(200, ucitaj().ponude); },
    async pregled(token) {
      const d = ucitaj();
      const u = korisnikIzTokena(d, token);
      if (!u || u.uloga !== "admin") return odg(403, { poruka: "Pristup dozvoljen samo administratoru." });
      return odg(200, {
        admin: javni(u),
        statistika: { ukupnoKorisnika: d.users.length, ukupnoPonuda: d.ponude.length, statusServera: null },
        korisnici: d.users.map(({ lozinkaHash, salt, ...r }) => r),
        ponude: d.ponude,
      });
    },
    async dodaj(token, { tip, naziv, opis, cena }) {
      const d = ucitaj();
      const u = korisnikIzTokena(d, token);
      if (!u || u.uloga !== "admin") return odg(403, { poruka: "Samo administrator može dodavati ponude." });
      if (!tip || !naziv || !cena) return odg(400, { poruka: "Unesi tip, naziv i cenu." });
      const nova = { id: Date.now(), tip: String(tip).trim(), naziv: String(naziv).trim(), opis: String(opis || "").trim(), cena: String(cena).trim() };
      d.ponude.push(nova);
      if (!upisi(d)) return GRESKA_CUVANJA;
      return odg(201, { poruka: "Ponuda je dodata.", ponuda: nova, ponude: d.ponude });
    },
    async obrisi(token, id) {
      const d = ucitaj();
      const u = korisnikIzTokena(d, token);
      if (!u || u.uloga !== "admin") return odg(403, { poruka: "Samo administrator može brisati ponude." });
      d.ponude = d.ponude.filter((p) => p.id !== Number(id));
      if (!upisi(d)) return GRESKA_CUVANJA;
      return odg(200, { poruka: "Ponuda je obrisana.", ponude: d.ponude });
    },
  };

  const server = {
    prijava: (p) => poziv("POST", "/api/prijava", p),
    registracija: (p) => poziv("POST", "/api/registracija", p),
    reset: (p) => poziv("POST", "/api/reset", p),
    profil: (t) => poziv("GET", "/api/profil", null, t),
    odjava: (t) => poziv("POST", "/api/odjava", {}, t),
    ponude: () => poziv("GET", "/api/ponude"),
    pregled: (t) => poziv("GET", "/api/admin/pregled", null, t),
    dodaj: (t, p) => poziv("POST", "/api/admin/ponude", p, t),
    obrisi: (t, id) => poziv("DELETE", `/api/admin/ponude/${id}`, null, t),
  };

  const izaberi = (ime) => async (...args) => ((await detektuj()) === "server" ? server : lokalno)[ime](...args);

  root.IbizaAPI = {
    rezim: detektuj,
    prijava: izaberi("prijava"),
    registracija: izaberi("registracija"),
    reset: izaberi("reset"),
    profil: izaberi("profil"),
    odjava: izaberi("odjava"),
    pregled: izaberi("pregled"),
    dodaj: izaberi("dodaj"),
    obrisi: izaberi("obrisi"),
    posalji: (tip, payload) => ({ prijava: root.IbizaAPI.prijava, registracija: root.IbizaAPI.registracija, reset: root.IbizaAPI.reset })[tip](payload),
    ponude: async () => {
      const r = await izaberi("ponude")();
      return r.ok && Array.isArray(r.data) ? r.data : [];
    },
    _sha256: sha256,
  };
})(typeof window !== "undefined" ? window : globalThis);
