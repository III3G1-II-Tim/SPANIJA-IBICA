/* Prijava, registracija i zaboravljena lozinka (samo frontend).
   Slanje na server nije povezano: vidi funkciju posalji(). */
(() => {
  "use strict";

  const karta = document.getElementById("auth-karta");
  if (!karta) return;

  const telo = document.getElementById("auth-telo");
  const paneli = [...karta.querySelectorAll(".panel")];
  const tabovi = [...karta.querySelectorAll(".tabs__tab")];
  const slider = karta.querySelector(".tabs__slider");
  const REDOSLED = ["prijava", "registracija", "reset"];

  /* ---------- Prebacivanje panela ---------- */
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

    // zaboravljena lozinka je deo prijave, pa ostaje označen tab "Prijava"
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
    } catch (e) {
      /* file:// i neka okruženja ne dozvoljavaju promenu adrese */
    }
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

  // visina kartice prati sadržaj (fontovi, poruke o grešci, jačina lozinke)
  if ("ResizeObserver" in window) {
    const posmatrac = new ResizeObserver(prilagodiVisinu);
    paneli.forEach((panel) => posmatrac.observe(panel));
  }
  window.addEventListener("resize", prilagodiVisinu);

  /* ---------- Prikaz / sakrivanje lozinke ---------- */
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

  /* ---------- Jačina lozinke ---------- */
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
    jacina.dataset.nivo = nivo;
    jacinaTekst.textContent = NAZIVI[nivo];
  };

  const regLozinka = document.getElementById("reg-lozinka");
  regLozinka.addEventListener("input", () => prikaziJacinu(regLozinka.value));

  /* ---------- Validacija ---------- */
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

  /* ---------- Slanje ---------- */
  const PORUKE = {
    prijava: "Podaci su ispravni. Povezivanje sa serverom još nije podešeno.",
    registracija: "Podaci su ispravni. Povezivanje sa serverom još nije podešeno.",
    reset: "Podaci su ispravni. Slanje emaila još nije podešeno.",
  };

  const posalji = (forma) => {
    const dugme = forma.querySelector(".auth__btn");
    const status = forma.querySelector(".auth__status");
    const tip = forma.dataset.tip;

    status.textContent = "";
    dugme.disabled = true;
    dugme.classList.add("is-loading");

    // TODO: ovde pošalji podatke serveru, na primer:
    // fetch("/api/" + tip, { method: "POST", body: new FormData(forma) })
    setTimeout(() => {
      dugme.disabled = false;
      dugme.classList.remove("is-loading");
      status.textContent = PORUKE[tip];
    }, 1100);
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

  /* ---------- Početno stanje ---------- */
  const trazen = location.hash.slice(1);
  prikazi(REDOSLED.includes(trazen) ? trazen : "prijava");

  // posle prvog iscrtavanja uključi prelaze (da se kartica ne animira pri učitavanju)
  requestAnimationFrame(() =>
    requestAnimationFrame(() => karta.classList.remove("auth__karta--init"))
  );
})();
