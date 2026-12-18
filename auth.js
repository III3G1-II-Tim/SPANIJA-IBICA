(() => {
  "use strict";

  const karta = document.getElementById("auth-karta");
  if (!karta) return;

  const telo = document.getElementById("auth-telo");
  const paneli = [...karta.querySelectorAll(".panel")];
  const tabovi = [...karta.querySelectorAll(".tabs__tab")];
  const slider = karta.querySelector(".tabs__slider");
  const adminPanel = document.getElementById("admin-panel");
  const REDOSLED = ["prijava", "registracija", "reset"];

  const API = window.IbizaAPI;
  const SESSION_KEY = "ibiza_session";

  const getSession = () => {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    } catch {
      return null;
    }
  };

  const setSession = (data) => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(data));
    window.dispatchEvent(new Event("ibiza-auth-change"));
  };

  const clearSession = () => {
    localStorage.removeItem(SESSION_KEY);
    window.dispatchEvent(new Event("ibiza-auth-change"));
  };

  const odjaviSe = () => {
    const sess = getSession();
    if (sess && sess.token) API.odjava(sess.token).catch(() => {});
    clearSession();
  };

  const korisnikPanel = document.getElementById("korisnik-panel");

  const prilagodiVisinu = () => {
    const aktivan = karta.querySelector(".panel.is-active");
    if (aktivan) telo.style.height = `${aktivan.offsetHeight}px`;
  };

  const prikazi = (id, fokus = false) => {
    const idx = REDOSLED.indexOf(id);
    if (idx < 0) return;

    paneli.forEach((panel) => {
      const i = REDOSLED.indexOf(panel.dataset.panel);
      panel.classList.toggle("is-active", i === idx);
      panel.classList.toggle("is-before", i < idx);
      panel.classList.toggle("is-after", i > idx);
      panel.inert = i !== idx;
    });

    const tab = id === "registracija" ? "registracija" : "prijava";
    tabovi.forEach((t) => {
      const izabran = t.dataset.panel === tab;
      t.setAttribute("aria-selected", String(izabran));
      t.tabIndex = izabran ? 0 : -1;
    });
    slider.style.transform = `translateX(${tab === "registracija" ? 100 : 0}%)`;

    prilagodiVisinu();

    if (fokus) {
      const prvo = paneli[idx].querySelector(".field__input");
      setTimeout(() => prvo && prvo.focus({ preventScroll: true }), 300);
    }

    try {
      history.replaceState(null, "", id === "prijava" ? location.pathname : `#${id}`);
    } catch (e) {}
  };

  tabovi.forEach((tab, i) => {
    tab.addEventListener("click", () => prikazi(tab.dataset.panel));
    tab.addEventListener("keydown", (e) => {
      const kraj = tabovi.length - 1;
      let novi = null;
      if (e.key === "ArrowRight") novi = i === kraj ? 0 : i + 1;
      if (e.key === "ArrowLeft") novi = i === 0 ? kraj : i - 1;
      if (e.key === "Home") novi = 0;
      if (e.key === "End") novi = kraj;
      if (novi === null) return;
      e.preventDefault();
      tabovi[novi].focus();
      prikazi(tabovi[novi].dataset.panel);
    });
  });

  karta.querySelectorAll("[data-prikazi]").forEach((dugme) => {
    dugme.addEventListener("click", () => prikazi(dugme.dataset.prikazi, true));
  });

  if ("ResizeObserver" in window) {
    const posmatrac = new ResizeObserver(prilagodiVisinu);
    paneli.forEach((panel) => posmatrac.observe(panel));
  }
  window.addEventListener("resize", prilagodiVisinu);

  karta.querySelectorAll(".field__toggle").forEach((dugme) => {
    const polje = dugme.parentElement.querySelector(".field__input");
    const ikona = dugme.querySelector("use");

    dugme.addEventListener("click", () => {
      const vidi = polje.type === "password";
      polje.type = vidi ? "text" : "password";
      dugme.setAttribute("aria-pressed", String(vidi));
      dugme.setAttribute("aria-label", vidi ? "Sakrij lozinku" : "Prikaži lozinku");
      ikona.setAttribute("href", vidi ? "#i-eye-off" : "#i-eye");
    });
  });

  const jacina = document.getElementById("jacina");
  const jacinaTekst = document.getElementById("jacina-tekst");
  const NAZIVI = ["", "Slaba lozinka", "Srednja lozinka", "Dobra lozinka", "Jaka lozinka"];

  const oceniLozinku = (l) => {
    if (!l) return 0;
    let poeni = 0;
    if (l.length >= 8) poeni++;
    if (l.length >= 12) poeni++;
    if (/[a-z]/.test(l) && /[A-Z]/.test(l)) poeni++;
    if (/\d/.test(l) && /[^A-Za-z0-9]/.test(l)) poeni++;
    return Math.max(1, poeni);
  };

  const prikaziJacinu = (lozinka) => {
    const nivo = oceniLozinku(lozinka);
    if (jacina) jacina.dataset.nivo = nivo;
    if (jacinaTekst) jacinaTekst.textContent = NAZIVI[nivo];
  };

  const regLozinka = document.getElementById("reg-lozinka");
  if (regLozinka) {
    regLozinka.addEventListener("input", () => prikaziJacinu(regLozinka.value));
  }

  const poruka = (polje) => {
    const v = polje.validity;
    const prazno = polje.type !== "password" && polje.required && !polje.value.trim();
    if (v.valueMissing || prazno) return "Ovo polje je obavezno.";
    if (v.typeMismatch) return "Unesi ispravnu email adresu.";
    if (v.tooShort) {
      return polje.type === "password"
        ? `Lozinka mora imati najmanje ${polje.minLength} karaktera.`
        : `Unesi najmanje ${polje.minLength} karaktera.`;
    }
    if (v.patternMismatch) return polje.dataset.poruka || "Neispravan unos.";
    return "";
  };

  const proveri = (polje) => {
    const tekst = poruka(polje);
    const mesto = document.getElementById(polje.getAttribute("aria-describedby").split(" ").pop());
    polje.setAttribute("aria-invalid", String(Boolean(tekst)));
    if (mesto) mesto.textContent = tekst;
    return !tekst;
  };

  karta.querySelectorAll(".field__input").forEach((polje) => {
    polje.addEventListener("blur", () => {
      if (polje.value !== "") proveri(polje);
    });
    polje.addEventListener("input", () => {
      if (polje.getAttribute("aria-invalid") === "true") proveri(polje);
    });
  });

  const potresi = (polje) => {
    const kutija = polje.closest(".field__box");
    kutija.classList.remove("trese");
    void kutija.offsetWidth;
    kutija.classList.add("trese");
  };

  const renderPonude = (ponude, token) => {
    const lista = document.getElementById("admin-ponude-lista");
    if (!lista) return;
    lista.textContent = "";

    ponude.forEach((p) => {
      const li = document.createElement("li");
      li.className = "admin-item";

      const info = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = `${p.naziv} (${p.tip})`;
      const meta = document.createElement("p");
      meta.textContent = `${p.opis || "Bez opisa"} — ${p.cena}`;
      info.appendChild(title);
      info.appendChild(meta);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "admin-del";
      delBtn.textContent = "Obriši";
      delBtn.addEventListener("click", async () => {
        const res = await API.obrisi(token, p.id);
        if (res.ok) renderPonude(res.data.ponude, token);
      });

      li.appendChild(info);
      li.appendChild(delBtn);
      lista.appendChild(li);
    });
  };

  const ucitajAdminPanel = async (session) => {
    if (!adminPanel || !session || session.korisnik?.uloga !== "admin") return;

    const res = await API.pregled(session.token);
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) clearSession();
      return;
    }

    const data = res.data;
    karta.hidden = true;
    if (korisnikPanel) korisnikPanel.hidden = true;
    adminPanel.hidden = false;

    document.getElementById("admin-ime").textContent =
      `Dobrodošao, ${data.admin.ime} ${data.admin.prezime}`;
    document.getElementById("admin-email").textContent = data.admin.email;

    const statsEl = document.getElementById("admin-stats");
    statsEl.textContent = "";
    [
      { label: "Korisnika", val: data.statistika.ukupnoKorisnika },
      { label: "Ponuda", val: data.statistika.ukupnoPonuda },
      { label: "Server", val: data.statistika.statusServera },
    ].filter((s) => s.val !== null && s.val !== undefined).forEach((s) => {
      const card = document.createElement("div");
      card.className = "admin-stat";
      const v = document.createElement("strong");
      v.textContent = s.val;
      const l = document.createElement("span");
      l.textContent = s.label;
      card.appendChild(v);
      card.appendChild(l);
      statsEl.appendChild(card);
    });

    renderPonude(data.ponude, session.token);

    const korisniciLista = document.getElementById("admin-korisnici-lista");
    korisniciLista.textContent = "";
    data.korisnici.forEach((k) => {
      const li = document.createElement("li");
      li.className = "admin-item";
      li.textContent = `${k.ime} ${k.prezime} (${k.email}) — uloga: ${k.uloga}`;
      korisniciLista.appendChild(li);
    });
  };

  const prikaziFormu = () => {
    if (adminPanel) adminPanel.hidden = true;
    if (korisnikPanel) korisnikPanel.hidden = true;
    karta.hidden = false;
    prilagodiVisinu();
  };

  const ucitajKorisnika = async (session) => {
    if (!korisnikPanel || !session) return;
    const res = await API.profil(session.token);
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) clearSession();
      return;
    }
    const k = res.data.korisnik;
    karta.hidden = true;
    if (adminPanel) adminPanel.hidden = true;
    korisnikPanel.hidden = false;
    document.getElementById("korisnik-ime").textContent = `Dobrodošao, ${k.ime} ${k.prezime}`;
    document.getElementById("korisnik-email").textContent = k.email;
    const lista = document.getElementById("korisnik-podaci");
    lista.textContent = "";
    [["Ime i prezime", `${k.ime} ${k.prezime}`], ["Email", k.email], ["Telefon", k.telefon || "—"], ["Adresa", k.adresa || "—"]].forEach(([naziv, vrednost]) => {
      const li = document.createElement("li");
      li.className = "admin-item";
      li.textContent = `${naziv}: ${vrednost}`;
      lista.appendChild(li);
    });
  };

  const logoutBtn = document.getElementById("admin-logout");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      odjaviSe();
      prikaziFormu();
    });
  }

  const korisnikLogout = document.getElementById("korisnik-logout");
  if (korisnikLogout) {
    korisnikLogout.addEventListener("click", () => {
      odjaviSe();
      prikaziFormu();
    });
  }

  const ponudaForma = document.getElementById("admin-ponuda-forma");
  if (ponudaForma) {
    ponudaForma.addEventListener("submit", async (e) => {
      e.preventDefault();
      const session = getSession();
      if (!session) return;

      const formData = new FormData(ponudaForma);
      const payload = Object.fromEntries(formData.entries());
      const statusEl = document.getElementById("admin-status");

      const res = await API.dodaj(session.token, payload);
      const data = res.data;
      statusEl.textContent = data.poruka || "";
      if (res.ok) {
        ponudaForma.reset();
        renderPonude(data.ponude, session.token);
      }
    });
  }

  const posalji = async (forma) => {
    const dugme = forma.querySelector(".auth__btn");
    const status = forma.querySelector(".auth__status");
    const tip = forma.dataset.tip;

    status.textContent = "";
    dugme.disabled = true;
    dugme.classList.add("is-loading");

    const payload = Object.fromEntries(new FormData(forma).entries());

    try {
      const res = await API.posalji(tip, payload);
      const data = res.data;
      status.textContent = data.poruka || "Zahtev je obrađen.";

      if (res.ok && data.token && data.korisnik) {
        const sess = { token: data.token, korisnik: data.korisnik };
        setSession(sess);
        if (data.korisnik.uloga === "admin") {
          await ucitajAdminPanel(sess);
        } else {
          await ucitajKorisnika(sess);
        }
      }
    } catch {
      status.textContent = "Došlo je do greške. Pokušaj ponovo.";
    } finally {
      dugme.disabled = false;
      dugme.classList.remove("is-loading");
    }
  };

  karta.querySelectorAll("form").forEach((forma) => {
    forma.addEventListener("submit", (e) => {
      e.preventDefault();
      const polja = [...forma.querySelectorAll(".field__input")];
      const neispravna = polja.filter((polje) => !proveri(polje));

      if (neispravna.length) {
        neispravna.forEach(potresi);
        neispravna[0].focus();
        return;
      }
      posalji(forma);
    });
  });

  const trazen = location.hash.slice(1);
  prikazi(REDOSLED.includes(trazen) ? trazen : "prijava");

  const existing = getSession();
  if (existing && existing.korisnik) {
    if (existing.korisnik.uloga === "admin") ucitajAdminPanel(existing);
    else ucitajKorisnika(existing);
  }

  requestAnimationFrame(() =>
    requestAnimationFrame(() => karta.classList.remove("auth__karta--init"))
  );
})();
