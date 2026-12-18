/* Prikaz ponuda koje admin dodaje i briše: o-nama.html (letovi, trajekti, hoteli) i work-and-travel.html */
(() => {
  "use strict";

  const API = window.IbizaAPI;
  if (!API) return;

  const norm = (t) => String(t || "").toLowerCase().replace(/[^a-z]/g, "");
  const jeWat = (tip) => norm(tip).startsWith("work");

  const napraviStavku = (p) => {
    const li = document.createElement("li");
    const info = document.createElement("div");
    const naziv = document.createElement("p");
    naziv.className = "ponuda__stavka";
    naziv.textContent = p.naziv;
    const meta = document.createElement("p");
    meta.className = "ponuda__meta";
    meta.textContent = p.opis || "";
    info.appendChild(naziv);
    info.appendChild(meta);
    const cena = document.createElement("span");
    cena.className = "ponuda__cena";
    cena.textContent = p.cena;
    li.appendChild(info);
    li.appendChild(cena);
    return li;
  };

  const popuni = (ul, stavke, prazno) => {
    ul.textContent = "";
    if (!stavke.length) {
      const li = document.createElement("li");
      li.className = "ponuda__prazno";
      li.textContent = prazno;
      ul.appendChild(li);
      return;
    }
    stavke.forEach((p) => ul.appendChild(napraviStavku(p)));
  };

  const prikaziPutovanja = (ponude) => {
    const grid = document.querySelector(".ponuda__grid[data-ponude='putovanja']");
    if (!grid) return;

    const grupe = new Map();
    ponude.filter((p) => !jeWat(p.tip)).forEach((p) => {
      const kljuc = norm(p.tip);
      if (!grupe.has(kljuc)) grupe.set(kljuc, { tip: p.tip, stavke: [] });
      grupe.get(kljuc).stavke.push(p);
    });

    const kolone = new Map();
    grid.querySelectorAll(".ponuda__kolona").forEach((kolona) => {
      const naslov = kolona.querySelector(".ponuda__naslov");
      kolone.set(norm(naslov.textContent), kolona);
    });

    kolone.forEach((kolona, kljuc) => {
      const ul = kolona.querySelector(".ponuda__lista");
      popuni(ul, grupe.has(kljuc) ? grupe.get(kljuc).stavke : [], "Trenutno nema ponuda.");
    });

    grupe.forEach((grupa, kljuc) => {
      if (kolone.has(kljuc)) return;
      const kolona = document.createElement("article");
      kolona.className = "ponuda__kolona";
      const naslov = document.createElement("h3");
      naslov.className = "ponuda__naslov";
      naslov.innerHTML = '<span class="ponuda__ico"><svg class="icon" aria-hidden="true"><use href="#i-lokacija"/></svg></span>';
      naslov.appendChild(document.createTextNode(grupa.tip));
      const ul = document.createElement("ul");
      ul.className = "ponuda__lista";
      popuni(ul, grupa.stavke, "");
      kolona.appendChild(naslov);
      kolona.appendChild(ul);
      grid.appendChild(kolona);
    });
  };

  const prikaziWat = (ponude) => {
    const ul = document.getElementById("wat-ponude");
    if (!ul) return;
    popuni(ul, ponude.filter((p) => jeWat(p.tip)), "Trenutno nema otvorenih pozicija. Javi nam se za najnovije informacije.");
  };

  API.ponude().then((ponude) => {
    prikaziPutovanja(ponude);
    prikaziWat(ponude);
  });
})();
