// ============================================================
//  Uygulama: giriş, ana sayfa, oyunlar, profil
// ============================================================
import { auth, db, A, F, seviyeHesapla, BOS_ISTATISTIK } from "./firebase.js";
import { AVATARLAR, VARSAYILAN_AVATAR, avatarBul } from "./avatars.js";
import { OYUNLAR, oyunBul } from "./games.js";

window.__oyunlarHazir = true;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const durum = {
  user: null,
  profil: null,
  maclar: [],
  dinleyiciler: [],
  bekleyenIsim: null,   // e-posta ile kayıtta girilen isim
  secilenAvatar: null,
};

// ------------------------------------------------------------
//  Yardımcılar
// ------------------------------------------------------------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const IKON = {
  kilit: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  kupa: '<svg viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>',
  gamepad: '<svg viewBox="0 0 24 24"><path d="M6.5 7h11A4.5 4.5 0 0 1 22 11.5v2a3.5 3.5 0 0 1-6.2 2.2L14.6 14H9.4l-1.2 1.7A3.5 3.5 0 0 1 2 13.5v-2A4.5 4.5 0 0 1 6.5 7z"/><path d="M7.5 9.5v4M5.5 11.5h4"/></svg>',
  tik: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
};

const HATALAR = {
  "auth/invalid-credential": "E-posta veya şifre hatalı.",
  "auth/invalid-login-credentials": "E-posta veya şifre hatalı.",
  "auth/wrong-password": "Şifre hatalı.",
  "auth/user-not-found": "Bu e-postayla kayıtlı hesap yok.",
  "auth/invalid-email": "Geçerli bir e-posta adresi gir.",
  "auth/missing-email": "E-posta adresini gir.",
  "auth/missing-password": "Şifreni gir.",
  "auth/email-already-in-use": "Bu e-posta zaten kayıtlı. Giriş yapmayı dene.",
  "auth/weak-password": "Şifre en az 6 karakter olmalı.",
  "auth/too-many-requests": "Çok fazla deneme yapıldı. Biraz sonra tekrar dene.",
  "auth/network-request-failed": "İnternet bağlantını kontrol et.",
  "auth/popup-blocked": "Açılır pencere engellendi.",
  "auth/unauthorized-domain": "Bu alan adı Firebase'de yetkili değil (Authentication → Settings → Authorized domains).",
  "auth/operation-not-allowed": "Bu giriş yöntemi Firebase'de kapalı.",
  "auth/account-exists-with-different-credential": "Bu e-posta başka bir giriş yöntemiyle kayıtlı.",
  "permission-denied": "Veritabanı izni yok. firestore.rules dosyasını Firebase'de yayınladın mı?",
  "unavailable": "Sunucuya ulaşılamıyor, bağlantını kontrol et.",
};
const hataMesaji = (e) => HATALAR[e?.code] || e?.message || "Bir şeyler ters gitti.";

let toastZaman;
function toast(mesaj, tur = "") {
  const t = $("#toast");
  t.textContent = mesaj;
  t.className = "toast show " + tur;
  clearTimeout(toastZaman);
  toastZaman = setTimeout(() => t.classList.remove("show"), 3200);
}

async function mesgul(btn, is) {
  btn.disabled = true;
  btn.classList.add("busy");
  try { return await is(); }
  finally { btn.disabled = false; btn.classList.remove("busy"); }
}

function selamla() {
  const h = new Date().getHours();
  if (h < 6) return "İyi geceler";
  if (h < 12) return "Günaydın";
  if (h < 18) return "İyi günler";
  return "İyi akşamlar";
}

const rtf = new Intl.RelativeTimeFormat("tr", { numeric: "auto" });
function neZaman(tarih) {
  if (!tarih) return "";
  const sn = Math.round((tarih.getTime() - Date.now()) / 1000);
  const a = Math.abs(sn);
  if (a < 45) return "az önce";
  if (a < 3600) return rtf.format(Math.round(sn / 60), "minute");
  if (a < 86400) return rtf.format(Math.round(sn / 3600), "hour");
  if (a < 604800) return rtf.format(Math.round(sn / 86400), "day");
  return new Intl.DateTimeFormat("tr", { day: "numeric", month: "short" }).format(tarih);
}
const tarihNesnesi = (t) => (t?.toDate ? t.toDate() : t instanceof Date ? t : null);
const sayi = (n) => new Intl.NumberFormat("tr").format(n || 0);
const oran = (w, p) => (p ? Math.round((w / p) * 100) : 0);

function ikonHTML(ikon) {
  if (!ikon) return IKON.gamepad;
  if (/[./]/.test(ikon)) return `<img src="${esc(ikon)}" alt="">`;
  return esc(ikon);
}

// ------------------------------------------------------------
//  Ekranlar ve sayfa geçişleri
// ------------------------------------------------------------
function ekranGoster(ad) {
  $("#splash").hidden = ad !== "splash";
  $("#auth").hidden = ad !== "auth";
  $("#main").hidden = ad !== "main";
}

const SAYFALAR = ["ana", "oyunlar", "profil"];
function sayfaGoster() {
  const h = location.hash.slice(1);
  const ad = SAYFALAR.includes(h) ? h : "ana";
  SAYFALAR.forEach((s) => ($("#page-" + s).hidden = s !== ad));
  $$(".tab").forEach((t) => t.classList.toggle("active", t.dataset.git === ad));
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", sayfaGoster);
document.addEventListener("click", (e) => {
  const git = e.target.closest("[data-git]");
  if (git) location.hash = git.dataset.git;
  const kapat = e.target.closest("[data-kapat]");
  if (kapat) sheetKapat(kapat.closest(".sheet"));
});

function sheetAc(sheet) {
  sheet.hidden = false;
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => requestAnimationFrame(() => sheet.classList.add("open")));
}
function sheetKapat(sheet) {
  if (!sheet || sheet.hidden) return;
  sheet.classList.remove("open");
  document.body.style.overflow = "";
  setTimeout(() => (sheet.hidden = true), 340);
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") $$(".sheet.open").forEach(sheetKapat);
});

// ------------------------------------------------------------
//  Giriş / Kayıt
// ------------------------------------------------------------
let mod = "giris";
function modAyarla(m) {
  mod = m;
  $$(".seg-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.mode === m);
    b.setAttribute("aria-selected", b.dataset.mode === m);
  });
  $$(".only-kayit").forEach((el) => (el.hidden = m !== "kayit"));
  $("#btn-submit").textContent = m === "kayit" ? "Hesap Oluştur" : "Giriş Yap";
  $("#in-sifre").setAttribute("autocomplete", m === "kayit" ? "new-password" : "current-password");
  $("#btn-sifremi-unuttum").hidden = m === "kayit";
}
$$(".seg-btn").forEach((b) => b.addEventListener("click", () => modAyarla(b.dataset.mode)));

$("#form-auth").addEventListener("submit", (e) => {
  e.preventDefault();
  const email = $("#in-email").value.trim();
  const sifre = $("#in-sifre").value;
  const btn = $("#btn-submit");

  mesgul(btn, async () => {
    try {
      if (mod === "kayit") {
        const ad = $("#in-ad").value.trim().replace(/\s+/g, " ");
        if (ad.length < 2) { toast("Kullanıcı adı en az 2 karakter olmalı.", "hata"); return; }
        durum.bekleyenIsim = ad;
        const k = await A.createUserWithEmailAndPassword(auth, email, sifre);
        await A.updateProfile(k.user, { displayName: ad }).catch(() => {});
      } else {
        await A.signInWithEmailAndPassword(auth, email, sifre);
      }
    } catch (err) {
      durum.bekleyenIsim = null;
      toast(hataMesaji(err), "hata");
    }
  });
});

$("#btn-google").addEventListener("click", (e) => {
  const saglayici = new A.GoogleAuthProvider();
  saglayici.setCustomParameters({ prompt: "select_account" });
  mesgul(e.currentTarget, async () => {
    try {
      await A.signInWithPopup(auth, saglayici);
    } catch (err) {
      if (err.code === "auth/popup-blocked") return A.signInWithRedirect(auth, saglayici);
      if (["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(err.code)) return;
      toast(hataMesaji(err), "hata");
    }
  });
});
A.getRedirectResult(auth).catch((err) => toast(hataMesaji(err), "hata"));

$("#btn-sifremi-unuttum").addEventListener("click", async () => {
  const email = $("#in-email").value.trim();
  if (!email) { toast("Önce e-posta adresini yaz.", "hata"); $("#in-email").focus(); return; }
  try {
    await A.sendPasswordResetEmail(auth, email);
    toast("Şifre sıfırlama bağlantısı e-postana gönderildi.");
  } catch (err) { toast(hataMesaji(err), "hata"); }
});

$("#btn-cikis").addEventListener("click", async () => {
  await A.signOut(auth);
  history.replaceState(null, "", location.pathname + location.search);
});

// ------------------------------------------------------------
//  Oturum değişince
// ------------------------------------------------------------
A.onAuthStateChanged(auth, async (user) => {
  durum.dinleyiciler.forEach((kapat) => kapat());
  durum.dinleyiciler = [];
  durum.user = user;
  durum.profil = null;
  durum.maclar = [];

  if (!user) { ekranGoster("auth"); return; }

  ekranGoster("splash");
  let yeniKullanici = false;
  try {
    yeniKullanici = await profilHazirla(user);
    profilDinle(user.uid);
    maclariDinle(user.uid);
  } catch (err) {
    console.error(err);
    toast(hataMesaji(err), "hata");
  }
  profilCiz();
  maclariCiz();
  ekranGoster("main");
  sayfaGoster();
  if (yeniKullanici) setTimeout(() => avatarSeciciAc(true), 450);
});

/** Kullanıcı dokümanı yoksa oluşturur. Yeni kullanıcıysa true döner. */
async function profilHazirla(user) {
  const ref = F.doc(db, "users", user.uid);
  const snap = await F.getDoc(ref);
  if (snap.exists()) {
    durum.profil = snap.data();
    F.updateDoc(ref, { lastLogin: F.serverTimestamp() }).catch(() => {});
    return false;
  }
  const ad = (durum.bekleyenIsim || user.displayName || (user.email || "").split("@")[0] || "Oyuncu")
    .trim().slice(0, 24) || "Oyuncu";
  const veri = {
    displayName: ad,
    avatar: VARSAYILAN_AVATAR,
    xp: 0,
    stats: { ...BOS_ISTATISTIK },
    games: {},
    createdAt: F.serverTimestamp(),
    lastLogin: F.serverTimestamp(),
  };
  await F.setDoc(ref, veri);
  durum.profil = veri;
  durum.bekleyenIsim = null;
  return true;
}

function profilDinle(uid) {
  const kapat = F.onSnapshot(
    F.doc(db, "users", uid),
    (snap) => {
      if (!snap.exists()) return;
      durum.profil = snap.data({ serverTimestamps: "estimate" });
      profilCiz();
    },
    (err) => toast(hataMesaji(err), "hata")
  );
  durum.dinleyiciler.push(kapat);
}

function maclariDinle(uid) {
  const q = F.query(F.collection(db, "users", uid, "matches"), F.orderBy("playedAt", "desc"), F.limit(10));
  const kapat = F.onSnapshot(
    q,
    (snap) => {
      durum.maclar = snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }));
      maclariCiz();
    },
    (err) => console.warn("Maçlar okunamadı:", err)
  );
  durum.dinleyiciler.push(kapat);
}

// ------------------------------------------------------------
//  Çizim
// ------------------------------------------------------------
function profilVerisi() {
  const u = durum.user;
  const p = durum.profil || {};
  return {
    ad: p.displayName || u?.displayName || "Oyuncu",
    avatar: avatarBul(p.avatar),
    xp: p.xp || 0,
    s: { ...BOS_ISTATISTIK, ...(p.stats || {}) },
    games: p.games || {},
    createdAt: tarihNesnesi(p.createdAt),
  };
}

function profilCiz() {
  const v = profilVerisi();
  const lv = seviyeHesapla(v.xp);
  const kazan = oran(v.s.wins, v.s.played);

  ["#top-avatar", "#hero-avatar", "#pr-avatar"].forEach((s) => {
    const img = $(s);
    if (img.getAttribute("src") !== v.avatar.src) img.src = v.avatar.src;
    img.alt = v.avatar.ad;
  });

  // Ana sayfa
  $("#hero-selam").textContent = selamla() + ",";
  $("#hero-ad").textContent = v.ad;
  $("#hero-seviye").textContent = "SV " + lv.seviye;
  $("#hero-unvan").textContent = lv.unvan;
  $("#hero-xp").textContent = `${lv.ilerleme} / 100 XP`;
  $("#hero-xpbar").style.width = lv.ilerleme + "%";

  const cevre = 2 * Math.PI * 50;
  const halka = $("#ring-fg");
  halka.style.strokeDasharray = cevre;
  halka.style.strokeDashoffset = cevre * (1 - kazan / 100);
  halka.style.opacity = kazan ? 1 : 0;
  $("#perf-oran").textContent = kazan + "%";
  $("#perf-g").textContent = sayi(v.s.wins);
  $("#perf-m").textContent = sayi(v.s.losses);
  $("#perf-b").textContent = sayi(v.s.draws);
  $("#t-oynanan").textContent = sayi(v.s.played);
  $("#t-seri").textContent = sayi(v.s.streak);
  $("#t-enseri").textContent = sayi(v.s.bestStreak);

  // Profil
  $("#pr-ad").textContent = v.ad;
  $("#pr-seviye").textContent = "Seviye " + lv.seviye;
  $("#pr-unvan").textContent = lv.unvan;
  const uyelik = v.createdAt
    ? new Intl.DateTimeFormat("tr", { month: "long", year: "numeric" }).format(v.createdAt) + "'den beri üye"
    : "Yeni üye";
  $("#pr-uye").textContent = `${sayi(v.xp)} XP · ${uyelik}`;
  $("#ps-oynanan").textContent = sayi(v.s.played);
  $("#ps-g").textContent = sayi(v.s.wins);
  $("#ps-m").textContent = sayi(v.s.losses);
  $("#ps-b").textContent = sayi(v.s.draws);
  $("#ps-oran").textContent = kazan + "%";
  $("#ps-enseri").textContent = sayi(v.s.bestStreak);
  $("#pr-email").textContent = durum.user?.email || "—";
  const yontemler = (durum.user?.providerData || []).map((p) =>
    p.providerId === "google.com" ? "Google" : p.providerId === "password" ? "E-posta" : p.providerId);
  $("#pr-yontem").textContent = yontemler.join(", ") || "—";

  oyunBazindaCiz(v.games);
  oyunlariCiz(v.games);
}

function bosDurum(baslik, metin, butonMetni, hedef, ikon = IKON.kupa) {
  return `<div class="empty">
    <div class="empty-ikon">${ikon}</div>
    <b>${baslik}</b><p>${metin}</p>
    ${butonMetni ? `<button class="btn btn-primary" data-git="${hedef}">${butonMetni}</button>` : ""}
  </div>`;
}

function oyunBazindaCiz(games) {
  const liste = Object.entries(games).sort((a, b) => (b[1].played || 0) - (a[1].played || 0));
  $("#pr-oyunlar").innerHTML = liste.length
    ? liste.map(([id, g]) => {
        const o = oyunBul(id);
        return `<div class="match">
          <span class="g-ikon">${ikonHTML(o?.ikon)}</span>
          <span class="match-info"><b class="ellipsis">${esc(o?.ad || id)}</b>
            <span>${sayi(g.played)} maç · ${sayi(g.wins)}G ${sayi(g.losses)}M ${sayi(g.draws)}B</span></span>
          <span class="pct">${oran(g.wins, g.played)}%</span>
        </div>`;
      }).join("")
    : bosDurum("Henüz oyun oynamadın", "Oynadığın her oyunun istatistiği burada listelenecek.", "", "", IKON.gamepad);
}

function maclariCiz() {
  const SONUC = { win: "Galibiyet", loss: "Mağlubiyet", draw: "Beraberlik" };
  $("#son-maclar").innerHTML = durum.maclar.length
    ? durum.maclar.map((m) => {
        const o = oyunBul(m.gameId);
        return `<div class="match">
          <span class="g-ikon">${ikonHTML(o?.ikon)}</span>
          <span class="match-info"><b class="ellipsis">${esc(o?.ad || m.gameId)}</b>
            <span>${neZaman(tarihNesnesi(m.playedAt))}</span></span>
          <span class="pill ${esc(m.result)}">${SONUC[m.result] || esc(m.result)}</span>
        </div>`;
      }).join("")
    : bosDurum("Henüz maç yok", "İlk maçını oyna, sonuçların burada görünsün.", "Oyunlara göz at", "oyunlar");
}

function yakindaKart() {
  return `<div class="game-card yakinda" aria-label="Yakında">
    <span class="g-ikon">${IKON.kilit}</span>
    <h4>???</h4><p>Yakında</p>
  </div>`;
}

function oyunKarti(o, g) {
  const ist = g?.played ? `${sayi(g.wins)}G · ${sayi(g.played)} maç` : "Yeni";
  return `<a class="game-card" href="${esc(o.url)}" style="--c:${esc(o.renk || "#ff1f2d")}">
    ${o.etiket ? `<span class="chip chip-red g-etiket">${esc(o.etiket)}</span>` : ""}
    <span class="g-ikon">${ikonHTML(o.ikon)}</span>
    <h4>${esc(o.ad)}</h4>
    <p>${esc(o.aciklama || "")}</p>
    <div class="g-alt"><span class="g-stat">${ist}</span><span class="g-oyna">Oyna</span></div>
  </a>`;
}

function oyunlariCiz(games = {}) {
  if (!OYUNLAR.length) {
    $("#oyun-grid").innerHTML =
      `<div class="banner card"><b>Oyunlar hazırlanıyor</b>
        <p>İlk oyunlar çok yakında burada. Oynadığın her maç profiline otomatik işlenecek.</p></div>` +
      yakindaKart().repeat(4);
    $("#ana-oyunlar").innerHTML = yakindaKart().repeat(3);
    return;
  }
  const kartlar = OYUNLAR.map((o) => oyunKarti(o, games[o.id]));
  $("#oyun-grid").innerHTML = kartlar.join("");
  $("#ana-oyunlar").innerHTML = kartlar.slice(0, 6).join("");
}

// ------------------------------------------------------------
//  Avatar seçici
// ------------------------------------------------------------
function avatarSeciciAc(hosgeldin = false) {
  durum.secilenAvatar = profilVerisi().avatar.id;
  $("#sa-baslik").textContent = hosgeldin ? "Hoş geldin! Avatarını seç" : "Profil resmini seç";
  $("#sa-alt").textContent = hosgeldin
    ? "Oyunlarda seni bu temsil edecek. İstediğin zaman değiştirebilirsin."
    : "İstediğin zaman değiştirebilirsin.";
  $("#avatar-grid").innerHTML = AVATARLAR.map((a) => `
    <button class="av-opt ${a.id === durum.secilenAvatar ? "sel" : ""}" data-id="${a.id}" type="button"
            aria-pressed="${a.id === durum.secilenAvatar}">
      <span class="av"><img src="${a.src}" alt="" loading="lazy"><span class="check">${IKON.tik}</span></span>
      <span>${esc(a.ad)}</span>
    </button>`).join("");
  sheetAc($("#sheet-avatar"));
}

$("#avatar-grid").addEventListener("click", (e) => {
  const secim = e.target.closest(".av-opt");
  if (!secim) return;
  durum.secilenAvatar = secim.dataset.id;
  $$(".av-opt").forEach((b) => {
    b.classList.toggle("sel", b === secim);
    b.setAttribute("aria-pressed", b === secim);
  });
});

$("#btn-avatar-kaydet").addEventListener("click", (e) => {
  const id = durum.secilenAvatar;
  if (!durum.user) return;
  if (id === (durum.profil?.avatar || VARSAYILAN_AVATAR) && durum.profil) {
    sheetKapat($("#sheet-avatar"));
    return;
  }
  mesgul(e.currentTarget, async () => {
    try {
      await F.updateDoc(F.doc(db, "users", durum.user.uid), { avatar: id });
      sheetKapat($("#sheet-avatar"));
      toast("Profil resmin güncellendi.");
    } catch (err) { toast(hataMesaji(err), "hata"); }
  });
});

$("#btn-avatar-degistir").addEventListener("click", () => avatarSeciciAc(false));

// ------------------------------------------------------------
//  İsim değiştirme
// ------------------------------------------------------------
$("#btn-ad-degistir").addEventListener("click", () => {
  $("#in-yeni-ad").value = profilVerisi().ad;
  sheetAc($("#sheet-ad"));
  setTimeout(() => $("#in-yeni-ad").focus(), 350);
});

$("#form-ad").addEventListener("submit", (e) => {
  e.preventDefault();
  const ad = $("#in-yeni-ad").value.trim().replace(/\s+/g, " ");
  if (ad.length < 2 || ad.length > 24) { toast("Kullanıcı adı 2–24 karakter olmalı.", "hata"); return; }
  mesgul(e.submitter || $("#form-ad .btn"), async () => {
    try {
      await F.updateDoc(F.doc(db, "users", durum.user.uid), { displayName: ad });
      sheetKapat($("#sheet-ad"));
      toast("Kullanıcı adın güncellendi.");
    } catch (err) { toast(hataMesaji(err), "hata"); }
  });
});

oyunlariCiz();
