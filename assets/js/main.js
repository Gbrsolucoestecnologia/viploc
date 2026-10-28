(function () {
  'use strict';

  // ---- Configuração: troque pelo número real (só dígitos, com DDI 55 + DDD) ----
  var WHATSAPP_NUMERO = '5585900000000';
  var WHATSAPP_MENSAGEM = 'Olá! Quero alugar uma moto com a VIP Loc.';

  // Links de WhatsApp: qualquer elemento com data-whatsapp vira link do wa.me.
  // Se o atributo tiver texto, ele é usado como mensagem.
  document.querySelectorAll('[data-whatsapp]').forEach(function (el) {
    var msg = el.getAttribute('data-whatsapp') || WHATSAPP_MENSAGEM;
    el.setAttribute('href', 'https://wa.me/' + WHATSAPP_NUMERO + '?text=' + encodeURIComponent(msg));
    el.setAttribute('target', '_blank');
    el.setAttribute('rel', 'noopener');
  });

  // ---- Abertura ----
  var intro = document.getElementById('intro');
  var introOn = intro && !document.documentElement.classList.contains('no-intro');

  function endIntro() {
    if (!intro) return;
    try { sessionStorage.setItem('vl-intro', '1'); } catch (e) {}
    document.body.classList.remove('intro-lock');
    intro.remove();
    intro = null;
  }

  if (introOn) {
    document.body.classList.add('intro-lock');
    intro.addEventListener('animationend', function (e) {
      if (e.target === intro && e.animationName === 'intro-out') endIntro();
    });
    document.getElementById('intro-skip').addEventListener('click', endIntro);
    document.addEventListener('keydown', function onKey(e) {
      if (e.key === 'Escape') { endIntro(); document.removeEventListener('keydown', onKey); }
    });
    // Rede de segurança caso o evento de animação não dispare.
    setTimeout(endIntro, 4500);
  } else if (intro) {
    intro.remove();
    intro = null;
  }

  // ---- Revelar ao rolar ----
  var items = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    items.forEach(function (el) { el.classList.add('is-visible'); });
    return;
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
  items.forEach(function (el) { io.observe(el); });
})();
