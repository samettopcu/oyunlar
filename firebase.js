// ============================================================
//  Firebase bağlantısı + ortak yardımcılar
//  Oyunlar da bu dosyayı içe aktarıp maç sonucunu kaydedecek:
//    import { macKaydet } from '../../js/firebase.js';
//    await macKaydet('xox', 'win', { puan: 3 });
// ============================================================

const SURUM = "13.4.0"; // Firebase JS SDK sürümü (tek yerden değişir)
const CDN = `https://www.gstatic.com/firebasejs/${SURUM}`;

const { initializeApp } = await import(`${CDN}/firebase-app.js`);
const { getAnalytics, isSupported } = await import(`${CDN}/firebase-analytics.js`);
const authMod = await import(`${CDN}/firebase-auth.js`);
const fs = await import(`${CDN}/firebase-firestore.js`);

const firebaseConfig = {
  apiKey: "AIzaSyDvWRtTfb1Zla4qdvWA6e7EjY-gVj_slJM",
  authDomain: "oyunlar-ed3e7.firebaseapp.com",
  projectId: "oyunlar-ed3e7",
  storageBucket: "oyunlar-ed3e7.firebasestorage.app",
  messagingSenderId: "997102682523",
  appId: "1:997102682523:web:c42f1a8dfac72d0912213e",
  measurementId: "G-XKM46P7DYW",
};

export const app = initializeApp(firebaseConfig);
export const auth = authMod.getAuth(app);
auth.languageCode = "tr";
export const db = fs.getFirestore(app);

// Analytics bazı tarayıcılarda (gizli sekme vb.) desteklenmez, sessizce geç
isSupported().then((ok) => ok && getAnalytics(app)).catch(() => {});

// Uygulamanın geri kalanı Firebase fonksiyonlarını buradan alır
export const A = authMod; // Auth fonksiyonları
export const F = fs;      // Firestore fonksiyonları

// ------------------------------------------------------------
//  Oyun sistemi sabitleri
// ------------------------------------------------------------
export const XP_KAZANC = { win: 25, draw: 10, loss: 5 };
export const BOS_ISTATISTIK = { played: 0, wins: 0, losses: 0, draws: 0, streak: 0, bestStreak: 0 };

/** XP'den seviye bilgisi: her seviye 100 XP */
export function seviyeHesapla(xp = 0) {
  const seviye = Math.floor(xp / 100) + 1;
  const ilerleme = xp % 100;
  let unvan = "Çaylak";
  if (seviye >= 10) unvan = "Efsane";
  else if (seviye >= 6) unvan = "Usta";
  else if (seviye >= 3) unvan = "Savaşçı";
  return { seviye, ilerleme, unvan, xp };
}

/**
 * Bir maç sonucunu kaydeder (oyunlar bunu çağıracak).
 * @param {string} oyunId  games.js içindeki oyun id'si (küçük harf, rakam, - _)
 * @param {'win'|'loss'|'draw'} sonuc
 * @param {number|object|null} skor  isteğe bağlı skor bilgisi
 */
export async function macKaydet(oyunId, sonuc, skor = null) {
  const user = auth.currentUser;
  if (!user) throw new Error("Maç kaydı için giriş yapılmalı.");
  if (!/^[a-z0-9_-]{1,40}$/.test(oyunId)) throw new Error("Geçersiz oyun id: " + oyunId);
  if (!["win", "loss", "draw"].includes(sonuc)) throw new Error("Sonuç win/loss/draw olmalı.");

  const kullaniciRef = fs.doc(db, "users", user.uid);
  const macRef = fs.doc(fs.collection(db, "users", user.uid, "matches"));

  await fs.runTransaction(db, async (tx) => {
    const snap = await tx.get(kullaniciRef);
    const veri = snap.exists() ? snap.data() : {};
    const s = { ...BOS_ISTATISTIK, ...(veri.stats || {}) };
    const g = { played: 0, wins: 0, losses: 0, draws: 0, ...((veri.games || {})[oyunId] || {}) };

    s.played++; g.played++;
    if (sonuc === "win") {
      s.wins++; g.wins++;
      s.streak++;
      s.bestStreak = Math.max(s.bestStreak, s.streak);
    } else if (sonuc === "loss") {
      s.losses++; g.losses++; s.streak = 0;
    } else {
      s.draws++; g.draws++; s.streak = 0;
    }
    g.lastPlayed = fs.serverTimestamp();

    tx.update(kullaniciRef, {
      stats: s,
      xp: (veri.xp || 0) + XP_KAZANC[sonuc],
      [`games.${oyunId}`]: g,
    });
    tx.set(macRef, { gameId: oyunId, result: sonuc, score: skor, playedAt: fs.serverTimestamp() });
  });
}
