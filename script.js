(() => {
  "use strict";

  const navbar = document.getElementById("navbar");
  const burger = navbar.querySelector(".navbar__burger");
  const menu = document.getElementById("navbar-menu");
  const links = [...menu.querySelectorAll(".navbar__link")];
  const mobilni = window.matchMedia("(max-width: 900px)");

  const osveziNavAuth = () => {
    const label = navbar.querySelector(".nav-auth-label");
    if (!label) return;
    try {
      const sess = JSON.parse(localStorage.getItem("ibiza_session") || "null");
      if (sess && sess.korisnik) {
        label.textContent = sess.korisnik.uloga === "admin" ? "Admin" : sess.korisnik.ime;
      } else {
        label.textContent = "LogIn";
      }
    } catch {
      label.textContent = "LogIn";
    }
  };

  osveziNavAuth();
  window.addEventListener("ibiza-auth-change", osveziNavAuth);

  const jeOtvoren = () => burger.getAttribute("aria-expanded") === "true";

  const postaviMeni = (otvoren) => {
    menu.classList.toggle("is-open", otvoren);
    burger.setAttribute("aria-expanded", String(otvoren));
    burger.setAttribute("aria-label", otvoren ? "Zatvori meni" : "Otvori meni");
  };

  burger.addEventListener("click", () => postaviMeni(!jeOtvoren()));

  menu.addEventListener("click", (e) => {
    if (e.target.closest("a")) postaviMeni(false);
  });

  document.addEventListener("click", (e) => {
    if (!navbar.contains(e.target)) postaviMeni(false);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && jeOtvoren()) {
      postaviMeni(false);
      burger.focus();
    }
  });

  mobilni.addEventListener("change", () => postaviMeni(false));

  const naSkrol = () => {
    navbar.classList.toggle("navbar--scrolled", window.scrollY > 10);
  };

  naSkrol();
  window.addEventListener("scroll", naSkrol, { passive: true });

  const sekcije = links
    .map((link) => {
      const href = link.getAttribute("href");
      return href.length > 1 && href.startsWith("#")
        ? document.querySelector(href)
        : null;
    })
    .filter(Boolean);

  const jeDoDna = () =>
    window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;

  const trenutna = links.find((link) => link.getAttribute("aria-current") === "page");
  let poslednja = null;
  let naDnu = false;

  const oznaciAktivan = (id) => {
    const postoji = links.some((link) => link.getAttribute("href") === `#${id}`);
    links.forEach((link) => {
      const aktivan = postoji ? link.getAttribute("href") === `#${id}` : link === trenutna;
      link.classList.toggle("is-active", aktivan);
    });
  };

  if ("IntersectionObserver" in window && sekcije.length) {
    const observer = new IntersectionObserver(
      (unosi) => {
        if (jeDoDna()) return;
        unosi.forEach((unos) => {
          if (unos.isIntersecting) {
            poslednja = unos.target.id;
            oznaciAktivan(poslednja);
          } else if (trenutna) {
            poslednja = null;
            oznaciAktivan(null);
          }
        });
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );

    sekcije.forEach((sekcija) => observer.observe(sekcija));
  }

  window.addEventListener(
    "scroll",
    () => {
      if (jeDoDna()) {
        naDnu = true;
        oznaciAktivan("kontakt");
      } else if (naDnu) {
        naDnu = false;
        oznaciAktivan(poslednja);
      }
    },
    { passive: true }
  );

  document.querySelectorAll(".card").forEach((kartica) => {
    const prednja = kartica.querySelector(".card__face--front");
    const zadnja = kartica.querySelector(".card__face--back");

    kartica.addEventListener("click", () => {
      const okrenuta = kartica.classList.toggle("is-flipped");
      kartica.setAttribute("aria-pressed", String(okrenuta));
      prednja.setAttribute("aria-hidden", String(okrenuta));
      zadnja.setAttribute("aria-hidden", String(!okrenuta));

      kartica.classList.remove("is-popping");
      void kartica.offsetWidth;
      kartica.classList.add("is-popping");
    });

    kartica.addEventListener("animationend", (e) => {
      if (e.animationName === "odskok") kartica.classList.remove("is-popping");
    });
  });

  const traka = document.createElement("div");
  traka.className = "progress";
  traka.setAttribute("aria-hidden", "true");
  navbar.appendChild(traka);

  const osveziTraku = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    traka.style.setProperty("--p", max > 0 ? Math.min(window.scrollY / max, 1) : 0);
  };

  osveziTraku();
  window.addEventListener("scroll", osveziTraku, { passive: true });
  window.addEventListener("resize", osveziTraku);

  const zaPojavu = document.querySelectorAll("[data-reveal]");

  const pokazi = (el) => {
    el.style.setProperty("--d", `${el.dataset.revealDelay || 0}ms`);
    el.classList.add("is-visible");
  };

  if (zaPojavu.length) {
    if ("IntersectionObserver" in window) {
      const pojava = new IntersectionObserver(
        (unosi) => {
          unosi.forEach((unos) => {
            if (!unos.isIntersecting) return;
            pokazi(unos.target);
            pojava.unobserve(unos.target);
          });
        },
        { threshold: 0.15, rootMargin: "0px 0px -60px 0px" }
      );
      zaPojavu.forEach((el) => pojava.observe(el));
    } else {
      zaPojavu.forEach(pokazi);
    }
  }

  const SVG_NS = "http://www.w3.org/2000/svg";

  const napraviZvezde = (el) => {
    const ocena = Math.round(Number(el.dataset.ocena));
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", `Ocena ${el.dataset.ocena} od 5`);
    el.textContent = "";

    for (let i = 0; i < 5; i++) {
      const svg = document.createElementNS(SVG_NS, "svg");
      const use = document.createElementNS(SVG_NS, "use");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("class", i < ocena ? "star" : "star star--prazna");
      svg.setAttribute("aria-hidden", "true");
      svg.style.setProperty("--i", i);
      use.setAttribute("href", "#i-zvezda");
      svg.appendChild(use);
      el.appendChild(svg);
    }
  };

  document.querySelectorAll(".stars[data-ocena]").forEach(napraviZvezde);

  const recGrid = document.querySelector(".rec-grid");

  if (recGrid) {
    const kartice = [...recGrid.querySelectorAll(".rec")];
    const manjeAnimacija = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const imaObserver = "IntersectionObserver" in window;

    const sumarno = document.getElementById("sumarno");
    const ocene = kartice.map((k) => Number(k.dataset.ocena));
    const ukupno = ocene.length;
    const prosek = ukupno ? ocene.reduce((a, b) => a + b, 0) / ukupno : 0;
    const format = (n) => n.toFixed(1).replace(".", ",");
    const rec = (n) => (n % 10 === 1 && n % 100 !== 11 ? "recenzije" : "recenzija");

    const prosekEl = document.getElementById("sumarno-prosek");
    document.getElementById("sumarno-ukupno").textContent = `na osnovu ${ukupno} ${rec(ukupno)}`;

    const zvezdeZbir = document.getElementById("sumarno-zvezde");
    zvezdeZbir.dataset.ocena = prosek.toFixed(1);
    napraviZvezde(zvezdeZbir);

    sumarno.querySelectorAll(".bar").forEach((red) => {
      const broj = ocene.filter((o) => o === Number(red.dataset.ocena)).length;
      red.style.setProperty("--udeo", ukupno ? `${(broj / ukupno) * 100}%` : "0%");
      red.querySelector(".bar__count").textContent = broj;
    });

    const animirajProsek = () => {
      if (manjeAnimacija) {
        prosekEl.textContent = format(prosek);
        return;
      }
      const pocetak = performance.now();
      const trajanje = 1500;
      const korak = (sada) => {
        const p = Math.min((sada - pocetak) / trajanje, 1);
        const lagano = 1 - Math.pow(1 - p, 3);
        prosekEl.textContent = format(prosek * lagano);
        if (p < 1) requestAnimationFrame(korak);
      };
      requestAnimationFrame(korak);
    };

    if (imaObserver) {
      const zbirObserver = new IntersectionObserver(
        (unosi, obs) => {
          if (unosi[0].isIntersecting) {
            sumarno.classList.add("is-in");
            animirajProsek();
            obs.disconnect();
          }
        },
        { threshold: 0.35 }
      );
      zbirObserver.observe(sumarno);
    } else {
      sumarno.classList.add("is-in");
      prosekEl.textContent = format(prosek);
    }

    const pokaziKarticu = (kartica, kasnjenje) => {
      kartica.style.setProperty("--d", `${kasnjenje}ms`);
      kartica.classList.add("is-in");
    };

    const kartObserver = imaObserver
      ? new IntersectionObserver(
          (unosi) => {
            let n = 0;
            unosi.forEach((unos) => {
              if (!unos.isIntersecting) return;
              pokaziKarticu(unos.target, n++ * 90);
              kartObserver.unobserve(unos.target);
            });
          },
          { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
        )
      : null;

    if (kartObserver) kartice.forEach((k) => kartObserver.observe(k));
    else kartice.forEach((k) => pokaziKarticu(k, 0));

    const filteri = [...document.querySelectorAll(".filter")];
    const brojEl = document.getElementById("rec-broj");
    const praznoEl = document.getElementById("rec-prazno");

    const prolazi = (kartica, filter) =>
      filter === "sve" ||
      (filter === "5" ? kartica.dataset.ocena === "5" : kartica.dataset.tip === filter);

    const primeni = (filter) => {
      let prikazano = 0;

      kartice.forEach((kartica) => {
        if (kartObserver) kartObserver.unobserve(kartica);
        kartica.classList.remove("is-in");
        kartica.hidden = !prolazi(kartica, filter);
      });

      void recGrid.offsetWidth;

      kartice.forEach((kartica) => {
        if (kartica.hidden) return;
        pokaziKarticu(kartica, Math.min(prikazano, 8) * 70);
        prikazano++;
      });

      brojEl.textContent = `Prikazano ${prikazano} od ${ukupno} ${rec(ukupno)}`;
      praznoEl.hidden = prikazano > 0;
    };

    filteri.forEach((dugme) => {
      dugme.addEventListener("click", () => {
        filteri.forEach((f) => f.setAttribute("aria-pressed", String(f === dugme)));
        primeni(dugme.dataset.filter);
      });
    });

    brojEl.textContent = `Prikazano ${ukupno} od ${ukupno} ${rec(ukupno)}`;
  }

  const godina = document.getElementById("godina");
  if (godina) godina.textContent = new Date().getFullYear();
})();
