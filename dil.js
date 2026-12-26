/* ============================================================
   OYUNLAR — DİL DESTEĞİ
   Sayfalar Türkçe yazılır. Başka bir dil seçilince o dilin sözlüğü
   (dil-en.js gibi) yüklenir ve ekrandaki her yazı ondan çevrilir:
   sayfadaki metinler, sonradan eklenenler, düğme ipuçları, tuvale
   (canvas) çizilen yazılar ve uyarılar.

   Seçilen dil bu tarayıcıda saklanır (Profil → Ayarlar → Dil).
   Hiç seçim yapılmamışsa site İngilizce açılır (VARSAYILAN).
   Yeni dil eklemek için:
     1. dil-en.js'yi kopyala, adını dil-XX.js yap (XX: dil kodu, ör. de)
     2. Sağ taraftaki çevirileri o dile çevir (sol taraftaki Türkçe kalır)
     3. Aşağıdaki DILLER listesine ekle:  de: "Deutsch"
   Sözlükte {0}, {1} gibi yerler sayı ve adlar içindir; çeviride de kalmalı.
   ============================================================ */
(function () {
  var DILLER = { tr: "Türkçe", en: "English" };
  var ANAHTAR = "oyunlar-dil", DONUS = "oyunlar-dil-donus";
  // dil değiştirip sayfaya yeniden gelindiyse önceki sekmeye dön (#profil)
  try {
    var donus = sessionStorage.getItem(DONUS);
    if (donus) { sessionStorage.removeItem(DONUS); if (!location.hash && /^#[\w-]+$/.test(donus)) location.replace(donus); }
  } catch (e) {}
  var VARSAYILAN = "en";   // dil seçmemiş biri siteyi bu dilde görür
  var kod = VARSAYILAN;
  try { kod = localStorage.getItem(ANAHTAR) || VARSAYILAN; } catch (e) {}
  if (!DILLER[kod]) kod = VARSAYILAN;

  var tam = Object.create(null), desenler = [], onbellek = new Map(), hazir = false;
  var kendi = new WeakMap();   // çevirdiğimiz düğüm → yazdığımız metin (kendi değişikliğimizi yeniden çevirmeyelim)

  function kac(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  /** Sözlüğü hazırla: yer tutucusuz metinler doğrudan, {0}'lılar kalıp olarak */
  function derle(sozluk) {
    for (var k in sozluk) {
      var v = sozluk[k];
      if (typeof v !== "string" || !v) continue;
      var anahtar = k.replace(/\s+/g, " ").trim();
      if (!/\{\d+\}/.test(anahtar)) { tam[anahtar] = v; continue; }
      var parcalar = anahtar.split(/\{(\d+)\}/), kaynak = "^", sira = [], sabit = "", toplam = 0;
      for (var i = 0; i < parcalar.length; i++) {
        if (i % 2 === 0) { kaynak += kac(parcalar[i]); toplam += parcalar[i].length; if (parcalar[i].length > sabit.length) sabit = parcalar[i]; }
        else { kaynak += "(.*?)"; sira.push(+parcalar[i]); }   // yer tutucu boş da olabilir ("…parasıdır{0}.")
      }
      desenler.push({ re: new RegExp(kaynak + "$"), sira: sira, hedef: v, sabit: sabit.trim(), toplam: toplam });
    }
    // daha çok sabit yazısı olan kalıp önce denensin ("{0}: {1} kupa", "{0} kupa"dan önce)
    desenler.sort(function (a, b) { return b.toplam - a.toplam || a.sira.length - b.sira.length; });
  }
  function kalip(s, derin) {
    derin = derin || 0;
    for (var i = 0; i < desenler.length; i++) {
      var d = desenler[i];
      if (d.sabit && s.indexOf(d.sabit) < 0) continue;
      var m = d.re.exec(s);
      if (!m) continue;
      var deger = {};
      for (var j = 0; j < d.sira.length; j++) {
        var x = m[j + 1], y = tam[x];
        if (y === undefined && derin < 2 && /[A-Za-zÀ-ɏ]/.test(x)) {   // iç içe: "…gerekli. Bağlanılamadı: …", "asist Ali · kafa"
          y = kalip(x, derin + 1);
          if (y == null) y = parcali(x, derin + 1);
        }
        deger[d.sira[j]] = y == null ? x : y;
      }
      return d.hedef.replace(/\{(\d+)\}/g, function (_, n) { return deger[n] !== undefined ? deger[n] : ""; });
    }
    return null;
  }
  var HARF_DISI_BAS = /^([^A-Za-zÀ-ɏ0-9]+)([\s\S]*?)([^A-Za-zÀ-ɏ0-9.!?…)%]*)$/;
  /** Tek parça: sözlük, kalıp, sonra baştaki/sondaki bayrak, emoji ve işaretler ayrılarak ("🇹🇷 Türkiye", "· …") */
  function tekParca(p, denendi, derin) {
    var r;
    if (!denendi) {
      r = tam[p];
      if (r !== undefined) return r;
      r = kalip(p, derin);
      if (r != null) return r;
    }
    var m = HARF_DISI_BAS.exec(p);
    if (m && m[2] && (m[1] || m[3])) {
      var ic = m[2].trim(), y = tam[ic];
      if (y === undefined) y = kalip(ic, derin);
      if (y != null) return m[1] + y + m[3];
    }
    return null;
  }
  /** Sözlükte olmayan birleşik yazı: " · " ile ayrılmış parçaları tek tek çevir */
  function parcali(s, derin) {
    derin = derin || 0;
    if (s.indexOf(" · ") < 0) return tekParca(s, true, derin);
    var ps = s.split(" · "), degisti = false;
    for (var i = 0; i < ps.length; i++) {
      var t = ps[i].trim(); if (!t || !/[A-Za-zÀ-ɏ]/.test(t)) continue;
      var y = tekParca(t, false, derin);
      if (y != null) { ps[i] = ps[i].replace(t, y); degisti = true; }
    }
    return degisti ? ps.join(" · ") : null;
  }
  /** Bir yazıyı çevir (sözlükte yoksa olduğu gibi kalır) */
  function cevir(s) {
    if (!hazir || s == null) return s;
    s = String(s);
    if (!/[A-Za-zÀ-ɏ]/.test(s)) return s;
    var c = onbellek.get(s);
    if (c !== undefined) return c;
    var bas = s.match(/^\s*/)[0], son = s.match(/\s*$/)[0];
    var ic = s.slice(bas.length, s.length - son.length).replace(/\s+/g, " ");
    var r = tam[ic];
    if (r === undefined) r = kalip(ic);
    if (r == null) r = parcali(ic);
    var sonuc = r == null ? s : bas + r + son;
    if (r == null && window.__dilKacan && /[çğıöşüÇĞİÖŞÜ]/.test(ic)) window.__dilKacan.add(ic);   // test için: çevrilemeyenler
    if (onbellek.size > 20000) onbellek.clear();
    onbellek.set(s, sonuc);
    return sonuc;
  }

  // ---------- sayfadaki metinler ----------
  var ATLA = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1, CODE: 1, PRE: 1 };
  var OZNITELIK = ["placeholder", "aria-label", "title", "alt"];
  function dokunma(el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentNode) {
      if (ATLA[e.nodeName] || e.getAttribute("translate") === "no" || e.isContentEditable) return true;
    }
    return false;
  }
  function metinDugumu(n) {
    if (kendi.get(n) === n.nodeValue) return;
    if (!n.parentNode || dokunma(n.parentNode)) return;
    var y = cevir(n.nodeValue);
    if (y !== n.nodeValue) { n.nodeValue = y; kendi.set(n, y); }
  }
  function oznitelik(el, ad) {
    var v = el.getAttribute(ad);
    if (!v || el.__dilOz && el.__dilOz[ad] === v) return;
    var y = cevir(v);
    if (y !== v) { el.setAttribute(ad, y); (el.__dilOz || (el.__dilOz = {}))[ad] = y; }
  }
  function agac(kok) {
    if (kok.nodeType === 3) { metinDugumu(kok); return; }
    if (kok.nodeType !== 1 && kok.nodeType !== 9 && kok.nodeType !== 11) return;
    if (kok.nodeType === 1 && dokunma(kok)) return;
    var w = document.createTreeWalker(kok, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: function (n) { return n.nodeType === 1 && (ATLA[n.nodeName] || n.getAttribute("translate") === "no") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; },
    });
    var n = kok.nodeType === 1 ? kok : w.nextNode();
    for (; n; n = w.nextNode()) {
      if (n.nodeType === 3) metinDugumu(n);
      else for (var i = 0; i < OZNITELIK.length; i++) if (n.hasAttribute(OZNITELIK[i])) oznitelik(n, OZNITELIK[i]);
    }
  }
  function izle() {
    new MutationObserver(function (liste) {
      for (var i = 0; i < liste.length; i++) {
        var m = liste[i];
        if (m.type === "childList") { for (var j = 0; j < m.addedNodes.length; j++) agac(m.addedNodes[j]); }
        else if (m.type === "characterData") { if (m.target.nodeType === 3) metinDugumu(m.target); }
        else if (m.type === "attributes" && m.target.nodeType === 1 && !dokunma(m.target)) oznitelik(m.target, m.attributeName);
      }
    }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: OZNITELIK });
  }
  // ---------- tuvale çizilen yazılar ve uyarılar ----------
  function tuval(P) {
    if (!P) return;
    ["fillText", "strokeText"].forEach(function (f) {
      var o = P[f]; if (!o) return;
      P[f] = function (t) { arguments[0] = cevir(t); return o.apply(this, arguments); };
    });
    var om = P.measureText;
    if (om) P.measureText = function (t) { return om.call(this, cevir(t)); };
  }

  // ---------- tarih ve sayı biçimleri ("Ekim 2026" → "October 2026") ----------
  function yerel(l) {
    if (l == null) return kod;
    if (Array.isArray(l)) return l.map(yerel);
    return /^tr(-|$)/i.test(String(l)) ? kod : l;
  }
  function bicimler() {
    ["DateTimeFormat", "NumberFormat", "RelativeTimeFormat", "PluralRules", "ListFormat"].forEach(function (ad) {
      var O = window.Intl && Intl[ad]; if (!O) return;
      var Y = function (l, o) { return new O(yerel(l), o); };
      Y.prototype = O.prototype; Y.supportedLocalesOf = O.supportedLocalesOf;
      try { Intl[ad] = Y; } catch (e) {}
    });
    [[Date.prototype, "toLocaleDateString"], [Date.prototype, "toLocaleTimeString"], [Date.prototype, "toLocaleString"], [Number.prototype, "toLocaleString"]].forEach(function (x) {
      var o = x[0][x[1]];
      x[0][x[1]] = function (l, s) { return o.call(this, yerel(l), s); };
    });
  }

  window.DIL = {
    kod: kod,
    diller: DILLER,
    cevir: cevir,
    /** Dili değiştir: bu tarayıcıda saklanır, sayfa yeniden açılır */
    ayarla: function (yeni, yenile) {
      if (!DILLER[yeni]) return;
      try { localStorage.setItem(ANAHTAR, yeni); } catch (e) {}
      if (yenile === false || yeni === kod) return;
      // location.reload() yerine sayfaya düz adıyla yeniden git: uygulama içindeki tarayıcılar
      // (Kodular WebView gibi) yeniden yüklemede dosyayı bulamayabiliyor; link gibi açılınca buluyor.
      // Hangi sekmede olunduğu (#profil gibi) geri dönüşte yeniden açılır.
      try { if (location.hash) sessionStorage.setItem(DONUS, location.hash); } catch (e) {}
      var dosya = (location.pathname.match(/[^\/]+\.html?$/i) || ["h.html"])[0];
      location.replace(dosya);
    },
    baslat: function () {
      derle(window.DIL_SOZLUK || {});
      hazir = true;
      document.documentElement.lang = kod;
      bicimler();
      tuval(window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype);
      tuval(window.OffscreenCanvasRenderingContext2D && OffscreenCanvasRenderingContext2D.prototype);
      ["alert", "confirm", "prompt"].forEach(function (f) {
        var o = window[f]; if (!o) return;
        window[f] = function (m) { arguments[0] = cevir(m); return o.apply(window, arguments); };
      });
      if (document.title) document.title = cevir(document.title);
      agac(document.documentElement);
      izle();
    },
  };
  if (kod === "tr") return;
  // sözlük sayfa çizilmeden önce yüklensin (Türkçe yazı bir an görünmesin)
  document.write('<script src="dil-' + kod + '.js"><\/script><script>DIL.baslat()<\/script>');
})();
