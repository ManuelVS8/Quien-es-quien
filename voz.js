/* voz.js — Voz para los juegos del cole.
   1) Si el equipo tiene una voz en español, la usa.
   2) Si no, reproduce locuciones grabadas: audio/<código>.mp3 (junto a este archivo).
   Uso: voz.hablar('Texto.')  ·  voz.hablar('Texto completo.', {parts:['Trozo 1,', 'trozo 2.']})
        voz.parar()  ·  voz.hayVoz()  ·  voz.modo('auto'|'grabada')  ·  voz.listo (Promise) */
(function () {
  'use strict';
  var sc = document.currentScript;
  var BASE = sc && sc.src ? sc.src.replace(/[^\/]*$/, '') : '';
  var st = { modo: 'auto', sys: null, clips: false, tok: 0, aud: null };

  /* Código de cada frase: FNV-1a de 32 bits (el mismo que usa el generador de audios) */
  function codigo(t) {
    var h = 0x811c9dc5;
    for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ('00000000' + h.toString(16)).slice(-8);
  }
  function url(t) { return BASE + 'audio/' + codigo(t) + '.mp3'; }

  function elegirVoz() {
    if (!('speechSynthesis' in window)) { st.sys = null; return; }
    var es = speechSynthesis.getVoices().filter(function (v) {
      return /^es/i.test(v.lang) && !/espeak/i.test(v.name);
    });
    st.sys = es.filter(function (v) { return /es[-_]ES/i.test(v.lang) && /google/i.test(v.name); })[0] ||
             es.filter(function (v) { return /es[-_]ES/i.test(v.lang); })[0] || es[0] || null;
  }

  var listo = new Promise(function (resolve) {
    elegirVoz();
    if ('speechSynthesis' in window) {
      try { speechSynthesis.addEventListener('voiceschanged', elegirVoz); } catch (e) {}
    }
    var pruebaClip = fetch(url('Sí.'), { method: 'HEAD' })
      .then(function (r) { st.clips = r.ok; }, function () { st.clips = false; });
    var espera = new Promise(function (r) { setTimeout(r, 1500); });
    Promise.all([pruebaClip, espera]).then(function () { elegirVoz(); resolve(); });
  });

  function parar() {
    st.tok++;
    if (st.aud) { try { st.aud.pause(); } catch (e) {} }
    try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch (e) {}
  }

  function reproducir(u) {
    return new Promise(function (res) {
      var a = new Audio(u); st.aud = a;
      a.onended = a.onerror = function () { res(); };
      var p = a.play(); if (p && p.catch) p.catch(function () { res(); });
    });
  }
  function secuencia(partes) {
    var tok = ++st.tok, i = 0;
    (function sig() {
      if (tok !== st.tok || i >= partes.length) return;
      reproducir(url(partes[i++])).then(function () {
        if (tok !== st.tok) return;
        setTimeout(sig, 70);
      });
    })();
  }

  function hablar(texto, op) {
    if (!texto) return;
    parar();
    var usaSistema = st.sys && (st.modo !== 'grabada' || !st.clips);
    if (usaSistema) {
      setTimeout(function () {
        var u = new SpeechSynthesisUtterance(texto);
        u.lang = 'es-ES'; u.voice = st.sys; u.rate = 0.9; u.pitch = 1.1;
        speechSynthesis.speak(u);
      }, 70);
    } else if (st.clips) {
      secuencia(op && op.parts ? op.parts : [texto]);
    }
  }

  window.voz = {
    hablar: hablar,
    parar: parar,
    hayVoz: function () { return !!st.sys || st.clips; },
    usaGrabada: function () { return !(st.sys && (st.modo !== 'grabada' || !st.clips)) && st.clips; },
    modo: function (m) { st.modo = m === 'grabada' ? 'grabada' : 'auto'; },
    codigo: codigo,
    listo: listo
  };
})();
