const express = require("express");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, "data.json");

app.use(express.json());
app.use(express.static(__dirname));

const hashPassword = (password) =>
  crypto.createHash("sha256").update(password).digest("hex");

const loadData = () => {
  if (!fs.existsSync(DB_FILE)) {
    const initial = {
      users: [
        {
          id: 1,
          ime: "Admin",
          prezime: "Ibica",
          email: "admin@ibiza-agencija.com",
          telefon: "+381 60 123 4567",
          adresa: "Ibiza, Španija",
          lozinkaHash: hashPassword("Admin123!"),
          uloga: "admin",
        },
      ],
      ponude: [
        { id: 1, tip: "Letovi", naziv: "Beograd – Ibica", opis: "Povratna karta", cena: "od 120 €" },
        { id: 2, tip: "Trajekti", naziv: "Barselona – Ibica", opis: "Putnici i vozila", cena: "od 60 €" },
        { id: 3, tip: "Hoteli", naziv: "Hotel Playa Azul", opis: "4 zvezdice, Sant Antoni", cena: "od 95 € / noć" },
      ],
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }
  return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
};

const saveData = (data) => {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
};

const sessions = new Map();

const getSessionUser = (req) => {
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
  if (!token || !sessions.has(token)) return null;
  const userId = sessions.get(token);
  const db = loadData();
  return db.users.find((u) => u.id === userId) || null;
};

app.post("/api/prijava", (req, res) => {
  const { email, lozinka } = req.body;
  if (!email || !lozinka) {
    return res.status(400).json({ poruka: "Unesi email i lozinku." });
  }

  const db = loadData();
  const user = db.users.find(
    (u) => u.email.toLowerCase() === String(email).trim().toLowerCase()
  );

  if (!user || user.lozinkaHash !== hashPassword(lozinka)) {
    return res.status(401).json({ poruka: "Pogrešan email ili lozinka." });
  }

  const token = crypto.randomBytes(24).toString("hex");
  sessions.set(token, user.id);

  res.json({
    poruka: user.uloga === "admin" ? "Prijavljen si kao administrator." : "Uspešna prijava.",
    token,
    korisnik: {
      id: user.id,
      ime: user.ime,
      prezime: user.prezime,
      email: user.email,
      uloga: user.uloga,
    },
  });
});

app.post("/api/registracija", (req, res) => {
  const { ime, prezime, telefon, adresa, email, lozinka } = req.body;
  if (!ime || !prezime || !email || !lozinka) {
    return res.status(400).json({ poruka: "Popuni sva obavezna polja." });
  }

  const db = loadData();
  const postoji = db.users.some(
    (u) => u.email.toLowerCase() === String(email).trim().toLowerCase()
  );
  if (postoji) {
    return res.status(409).json({ poruka: "Nalog sa ovim emailom već postoji." });
  }

  const noviKorisnik = {
    id: Date.now(),
    ime: String(ime).trim(),
    prezime: String(prezime).trim(),
    telefon: String(telefon || "").trim(),
    adresa: String(adresa || "").trim(),
    email: String(email).trim().toLowerCase(),
    lozinkaHash: hashPassword(lozinka),
    uloga: "korisnik",
  };

  db.users.push(noviKorisnik);
  saveData(db);

  const token = crypto.randomBytes(24).toString("hex");
  sessions.set(token, noviKorisnik.id);

  res.status(201).json({
    poruka: "Nalog je uspešno napravljen.",
    token,
    korisnik: {
      id: noviKorisnik.id,
      ime: noviKorisnik.ime,
      prezime: noviKorisnik.prezime,
      email: noviKorisnik.email,
      uloga: noviKorisnik.uloga,
    },
  });
});

app.post("/api/reset", (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ poruka: "Unesi email adresu." });
  }
  res.json({
    poruka: `Ako nalog za ${email} postoji, poslali smo uputstvo za reset lozinke.`,
  });
});

app.get("/api/admin/pregled", (req, res) => {
  const currentUser = getSessionUser(req);
  if (!currentUser || currentUser.uloga !== "admin") {
    return res.status(403).json({ poruka: "Pristup dozvoljen samo administratoru." });
  }

  const db = loadData();
  res.json({
    admin: {
      ime: currentUser.ime,
      prezime: currentUser.prezime,
      email: currentUser.email,
      uloga: currentUser.uloga,
    },
    statistika: {
      ukupnoKorisnika: db.users.length,
      ukupnoPonuda: db.ponude.length,
      statusServera: "Online",
    },
    korisnici: db.users.map(({ lozinkaHash, ...rest }) => rest),
    ponude: db.ponude,
  });
});

app.post("/api/admin/ponude", (req, res) => {
  const currentUser = getSessionUser(req);
  if (!currentUser || currentUser.uloga !== "admin") {
    return res.status(403).json({ poruka: "Samo administrator može dodavati ponude." });
  }

  const { tip, naziv, opis, cena } = req.body;
  if (!tip || !naziv || !cena) {
    return res.status(400).json({ poruka: "Unesi tip, naziv i cenu." });
  }

  const db = loadData();
  const nova = {
    id: Date.now(),
    tip: String(tip).trim(),
    naziv: String(naziv).trim(),
    opis: String(opis || "").trim(),
    cena: String(cena).trim(),
  };
  db.ponude.push(nova);
  saveData(db);

  res.status(201).json({ poruka: "Ponuda je dodata.", ponuda: nova, ponude: db.ponude });
});

app.delete("/api/admin/ponude/:id", (req, res) => {
  const currentUser = getSessionUser(req);
  if (!currentUser || currentUser.uloga !== "admin") {
    return res.status(403).json({ poruka: "Samo administrator može brisati ponude." });
  }

  const id = Number(req.params.id);
  const db = loadData();
  db.ponude = db.ponude.filter((p) => p.id !== id);
  saveData(db);

  res.json({ poruka: "Ponuda je obrisana.", ponude: db.ponude });
});

app.listen(PORT, () => {
  console.log(`Server radi na http://localhost:${PORT}`);
  console.log(`Admin nalog: admin@ibiza-agencija.com / Admin123!`);
});
