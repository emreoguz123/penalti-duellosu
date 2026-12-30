// Ana ekranın süsü: kar yağışı ve oyuncularla ışıklanan ağaç.
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (ad, ozellik) => {
    const e = document.createElementNS(NS, ad);
    for (const [k, v] of Object.entries(ozellik)) e.setAttribute(k, v);
    return e;
  };

  // En çok 20 oyuncu için 20 süs yeri; ilk katılanlar ağaca dengeli dağılır.
  const YERLER = [
    [150, 180], [112, 268], [190, 262], [88, 372], [214, 368], [150, 335], [136, 118], [172, 140],
    [150, 250], [118, 325], [184, 318], [122, 200], [180, 205], [62, 386], [240, 386], [118, 385],
    [182, 385], [92, 292], [210, 294], [150, 390],
  ];
  const suslar = document.getElementById('suslar');
  const yuvalar = YERLER.map(([x, y]) => {
    const g = svg('g', { class: 'sus', transform: `translate(${x} ${y})` });
    g.append(svg('circle', { class: 'top', r: 9 }), svg('circle', { class: 'yansima', cx: -3, cy: -3, r: 2.2 }));
    suslar.append(g);
    return { g, id: null };
  });

  window.agaciSusle = (oyuncular) => {
    const kalan = new Set(oyuncular.map((o) => o.id));
    for (const y of yuvalar) {
      if (y.id && !kalan.has(y.id)) { y.id = null; y.g.classList.remove('yanik'); }
    }
    for (const o of oyuncular) {
      const y = yuvalar.find((x) => x.id === o.id) || yuvalar.find((x) => !x.id);
      if (!y) continue;
      y.id = o.id;
      y.g.style.setProperty('--renk', o.renk);
      y.g.classList.toggle('yanik', o.bagli);
    }
  };
  window.susuParlat = (id) => {
    const top = yuvalar.find((y) => y.id === id)?.g.querySelector('.top');
    top?.animate([{ r: '9px' }, { r: '17px' }, { r: '9px' }], { duration: 700, easing: 'ease-out' });
  };

  // --- Kar ---
  const tuval = document.getElementById('kar');
  const c = tuval.getContext('2d');
  const azHareket = matchMedia('(prefers-reduced-motion: reduce)');
  let en, boy, taneler = [], onceki = 0, kare = 0;

  const tane = () => {
    const yakin = Math.random() ** 2; // Çoğu tane uzakta, küçük ve yavaş.
    return {
      x: Math.random() * en, y: Math.random() * boy, r: 1 + yakin * 3.2,
      hiz: 22 + yakin * 60, salinim: 8 + Math.random() * 18, faz: Math.random() * 6.28,
      saydam: 0.35 + yakin * 0.5,
    };
  };

  function ciz(simdi) {
    const dt = Math.min(0.05, (simdi - onceki) / 1000);
    onceki = simdi;
    c.clearRect(0, 0, en, boy);
    c.fillStyle = '#fff';
    for (const t of taneler) {
      if (!azHareket.matches) {
        t.y += t.hiz * dt;
        t.faz += dt;
        if (t.y > boy + 5) { t.y = -5; t.x = Math.random() * en; }
      }
      c.globalAlpha = t.saydam;
      c.beginPath();
      c.arc(t.x + Math.sin(t.faz) * t.salinim, t.y, t.r, 0, 6.2832);
      c.fill();
    }
    if (!azHareket.matches) kare = requestAnimationFrame(ciz);
  }
  function basla() {
    cancelAnimationFrame(kare);
    onceki = performance.now();
    ciz(onceki);
  }
  function boyutla() {
    en = innerWidth; boy = innerHeight;
    tuval.width = en; tuval.height = boy;
    taneler = Array.from({ length: Math.min(220, Math.round((en * boy) / 7000)) }, tane);
    basla();
  }
  addEventListener('resize', boyutla);
  azHareket.addEventListener('change', basla);
  boyutla();
})();
