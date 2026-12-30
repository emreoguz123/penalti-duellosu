// Büyük ekranda içerik taşarsa bütün düzeni birlikte küçültür; hiçbir şey ekranın dışında kalmaz.
(() => {
  const kok = document.documentElement;
  const genis = matchMedia('(min-width: 1101px), (orientation: landscape)');
  const alt = (e) => e.offsetTop + e.offsetHeight;

  // offset* ölçüleri animasyonlardan etkilenmez.
  function tasiyor() {
    for (const e of document.body.children) {
      if (!e.offsetHeight || e.matches('.manzara, .uyari')) continue;
      if (alt(e) > innerHeight + 1) return true;
      if (e.id === 'lobi') for (const c of e.children) if (c.offsetLeft + c.offsetWidth > innerWidth) return true;
    }
    const govde = document.querySelector('.b-govde');
    if (!govde) return false;
    const alan = govde.parentElement;
    return alt(alan.lastElementChild) > alt(alan) + 1 || govde.lastElementChild.offsetHeight > govde.offsetHeight + 1;
  }

  function sigdir() {
    kok.style.removeProperty('--sigdir');
    if (!genis.matches) return;
    for (let k = 0.96; k > 0.4 && tasiyor(); k -= 0.04) kok.style.setProperty('--sigdir', k.toFixed(2));
  }
  new MutationObserver(sigdir).observe(document.body, {
    childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class', 'data-evre'],
  });
  addEventListener('resize', sigdir);
  addEventListener('load', sigdir, true); // Resimler dahil.
})();
