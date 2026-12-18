const express = require("express");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const { SEED } = require("./store.js");

const app = express();
const PORT = process.env.PORT || 3000;
// Baza je običan JSON fajl. Na hostingu sa trajnim diskom postavi DATA_FILE na putanju sa diska.
const DB_FILE = process.env.DATA_FILE || path.join(__dirname, "data", "baza.json");
const STARA_BAZA = path.join(__dirname, "data.json");
const ADMIN_EMAIL = "admin@gmail.com";
const ADMIN_LOZINKA = "adminadmin";
const SESIJA_MS = 30 * 24 * 60 * 60 * 1000;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const IME_RE = /^\p{L}[\p{L} '-]{1,29}$/u;
const TEL_RE = /^[0-9+ ()/-]{6,20}$/;

/* ---------- Lozinke ---------- */
const hashPassword = (lozinka) => {
  const salt = crypto.randomBytes(16).toString("hex");
  return `scrypt$${salt}$${crypto.scryptSync(lozinka, salt, 32).toString("hex")}`;
};
const verifyPassword = (lozinka, hash) => {
  if (String(hash).startsWith("scrypt$")) {
    const [, salt, hex] = hash.split("$");
    const a = Buffer.from(hex, "hex");
    const b = crypto.scryptSync(lozinka, salt, 32);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  // stari nalozi (SHA-256) i dalje rade
  return crypto.createHash("sha256").update(lozinka).digest("hex") === hash;
};

/* ---------- Baza ---------- */
let db;
const sacuvaj = () => {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
};

const ucitajBazu = () => {
  let d = null;
  for (const f of [DB_FILE, STARA_BAZA]) {
    try {
      d = JSON.parse(fs.readFileSync(f, "utf8"));
      break;
    } catch {}
  }
  d = d || {};
  d.users = d.users || [];
  d.ponude = d.ponude || [];
  d.sessions = d.sessions || {};

  if ((d.verzija || 0) < 3) {
    // stari podrazumevani admin se uklanja, a zadržavaju se svi ostali nalozi
    d.users = d.users.filter((u) => u.email !== "admin@ibiza-agencija.com");
    const stare = ["Beograd – Ibica", "Barselona – Ibica", "Hotel Playa Azul"];
    d.ponude = d.ponude.filter((p) => !(p.id >= 1 && p.id <= 3 && stare.includes(p.naziv)));
    SEED.forEach((p, i) => d.ponude.push({ id: i + 1, ...p }));
    const postojeci = d.users.find((u) => u.email === ADMIN_EMAIL);
    if (postojeci) {
      postojeci.uloga = "admin";
      postojeci.lozinkaHash = hashPassword(ADMIN_LOZINKA);
    }
    d.verzija = 3;
  }

  if (!d.users.some((u) => u.email === ADMIN_EMAIL)) {
    d.users.unshift({
      id: 1,
      ime: "Admin",
      prezime: "Ibica",
      email: ADMIN_EMAIL,
      telefon: "",
      adresa: "Ibiza, Španija",
      lozinkaHash: hashPassword(ADMIN_LOZINKA),
      uloga: "admin",
    });
  }
  return d;
};

/* ---------- Sesije (čuvaju se u bazi, pa prežive restart servera) ---------- */
const novaSesija = (userId) => {
  const token = crypto.randomBytes(24).toString("hex");
  db.sessions[token] = { userId, istice: Date.now() + SESIJA_MS };
  const sada = Date.now();
  for (const t of Object.keys(db.sessions)) if (db.sessions[t].istice < sada) delete db.sessions[t];
  sacuvaj();
  return token;
};

const tokenIzZahteva = (req) => {
  const auth = req.headers.authorization || "";
  return auth.startsWith("Bearer ") ? auth.slice(7) : null;
};

const korisnikIzSesije = (req) => {
  const token = tokenIzZahteva(req);
  const s = token && db.sessions[token];
  if (!s) return null;
  if (s.istice < Date.now()) {
    delete db.sessions[token];
    sacuvaj();
    return null;
  }
  return db.users.find((u) => u.id === s.userId) || null;
};

const javni = (u) => ({ id: u.id, ime: u.ime, prezime: u.prezime, email: u.email, uloga: u.uloga });

db = ucitajBazu();
sacuvaj();

/* ---------- Server ---------- */
app.use(express.json({ limit: "50kb" }));

// Baza i izvorni fajlovi servera ne smeju da se preuzimaju kroz pretraživač
app.use((req, res, next) => {
  if (/^\/(data|data\.json|server\.js|package(-lock)?\.json|node_modules|\.)/i.test(req.path)) {
    return res.status(404).end();
  }
  next();
});
app.use(express.static(__dirname));

app.get("/api/status", (req, res) => res.json({ ok: true }));

app.get("/api/ponude", (req, res) => res.json(db.ponude));

app.post("/api/prijava", (req, res) => {
  const { email, lozinka } = req.body || {};
  if (!email || !lozinka) return res.status(400).json({ poruka: "Unesi email i lozinku." });

  const user = db.users.find((u) => u.email.toLowerCase() === String(email).trim().toLowerCase());
  if (!user || !verifyPassword(String(lozinka), user.lozinkaHash)) {
    return res.status(401).json({ poruka: "Pogrešan email ili lozinka." });
  }
  if (!String(user.lozinkaHash).startsWith("scrypt$")) user.lozinkaHash = hashPassword(String(lozinka));

  const token = novaSesija(user.id);
  res.json({
    poruka: user.uloga === "admin" ? "Prijavljen si kao administrator." : "Uspešna prijava.",
    token,
    korisnik: javni(user),
  });
});

app.post("/api/registracija", (req, res) => {
  const { ime, prezime, telefon, adresa, email, lozinka } = req.body || {};
  if (!ime || !prezime || !email || !lozinka) return res.status(400).json({ poruka: "Popuni sva obavezna polja." });
  if (!IME_RE.test(String(ime).trim()) || !IME_RE.test(String(prezime).trim())) {
    return res.status(400).json({ poruka: "Ime i prezime smeju imati samo slova." });
  }
  if (!EMAIL_RE.test(String(email).trim())) return res.status(400).json({ poruka: "Unesi ispravnu email adresu." });
  if (String(lozinka).length < 8) return res.status(400).json({ poruka: "Lozinka mora imati najmanje 8 karaktera." });
  if (telefon && !TEL_RE.test(String(telefon).trim())) return res.status(400).json({ poruka: "Unesi ispravan broj telefona." });

  const em = String(email).trim().toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === em)) {
    return res.status(409).json({ poruka: "Nalog sa ovim emailom već postoji." });
  }

  const noviKorisnik = {
    id: Date.now(),
    ime: String(ime).trim(),
    prezime: String(prezime).trim(),
    telefon: String(telefon || "").trim(),
    adresa: String(adresa || "").trim(),
    email: em,
    lozinkaHash: hashPassword(String(lozinka)),
    uloga: "korisnik",
  };
  db.users.push(noviKorisnik);
  const token = novaSesija(noviKorisnik.id); // čuva i bazu

  res.status(201).json({ poruka: "Nalog je uspešno napravljen.", token, korisnik: javni(noviKorisnik) });
});

app.post("/api/odjava", (req, res) => {
  const token = tokenIzZahteva(req);
  if (token && db.sessions[token]) {
    delete db.sessions[token];
    sacuvaj();
  }
  res.json({ poruka: "Odjavljen si." });
});

app.get("/api/profil", (req, res) => {
  const u = korisnikIzSesije(req);
  if (!u) return res.status(401).json({ poruka: "Sesija je istekla. Prijavi se ponovo." });
  res.json({ korisnik: { ...javni(u), telefon: u.telefon, adresa: u.adresa } });
});

app.post("/api/reset", (req, res) => {
  const { email } = req.body || {};
  if (!email) return res.status(400).json({ poruka: "Unesi email adresu." });
  res.json({ poruka: `Ako nalog za ${email} postoji, poslali smo uputstvo za reset lozinke.` });
});

const samoAdmin = (req, res) => {
  const u = korisnikIzSesije(req);
  if (!u || u.uloga !== "admin") {
    res.status(403).json({ poruka: "Pristup dozvoljen samo administratoru." });
    return null;
  }
  return u;
};

app.get("/api/admin/pregled", (req, res) => {
  const u = samoAdmin(req, res);
  if (!u) return;
  res.json({
    admin: javni(u),
    statistika: { ukupnoKorisnika: db.users.length, ukupnoPonuda: db.ponude.length, statusServera: "Online" },
    korisnici: db.users.map(({ lozinkaHash, ...rest }) => rest),
    ponude: db.ponude,
  });
});

app.post("/api/admin/ponude", (req, res) => {
  if (!samoAdmin(req, res)) return;
  const { tip, naziv, opis, cena } = req.body || {};
  if (!tip || !naziv || !cena) return res.status(400).json({ poruka: "Unesi tip, naziv i cenu." });

  const nova = {
    id: Date.now(),
    tip: String(tip).trim().slice(0, 60),
    naziv: String(naziv).trim().slice(0, 120),
    opis: String(opis || "").trim().slice(0, 200),
    cena: String(cena).trim().slice(0, 60),
  };
  db.ponude.push(nova);
  sacuvaj();
  res.status(201).json({ poruka: "Ponuda je dodata.", ponuda: nova, ponude: db.ponude });
});

app.delete("/api/admin/ponude/:id", (req, res) => {
  if (!samoAdmin(req, res)) return;
  const id = Number(req.params.id);
  db.ponude = db.ponude.filter((p) => p.id !== id);
  sacuvaj();
  res.json({ poruka: "Ponuda je obrisana.", ponude: db.ponude });
});

app.listen(PORT, () => {
  console.log(`Server radi na http://localhost:${PORT}`);
  console.log(`Admin nalog: ${ADMIN_EMAIL} / ${ADMIN_LOZINKA}`);
});
