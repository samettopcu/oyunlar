# Oyunlar — Ana Sayfa

Mobil öncelikli oyun sitesi iskeleti: Google / e-posta ile giriş, ana sayfa, oyunlar sayfası, profil (avatar seçimi, isim, istatistikler).

## Dosyalar

```
index.html              → tüm ekranlar (giriş, ana sayfa, oyunlar, profil)
css/style.css           → tema
js/firebase.js          → Firebase bağlantısı + macKaydet() yardımcı fonksiyonu
js/app.js               → uygulama mantığı
js/avatars.js           → profil resimleri listesi
js/games.js             → oyun listesi (şimdilik boş → "Yakında" kartları)
img/avatars/*.webp      → 7 profil resmi
firestore.rules         → veritabanı kuralları
firebase.json, .firebaserc → Firebase Hosting ayarları
```

## 1) Firestore kurallarını yayınla (önemli)

Şu anki kuralların her şeyi kapatıyor (`if false`), bu yüzden profil kaydedilemez.

Firebase Console → **Firestore Database → Rules** → `firestore.rules` dosyasının içeriğini yapıştır → **Publish**.

## 2) Bilgisayarda dene

Sayfa `index.html`'e çift tıklanarak açılmaz (tarayıcı `file://` üzerinden modül yüklemez). Klasörde bir sunucu başlat:

```bash
npx serve .
```

Sonra `http://localhost:3000` adresini aç. `localhost` Firebase'de varsayılan olarak yetkilidir.

> VS Code Live Server `127.0.0.1` kullanır. Onunla Google girişi için
> Authentication → Settings → **Authorized domains** listesine `127.0.0.1` ekle.

Telefondan aynı ağda denemek istersen bilgisayarın yerel IP'sini (ör. `192.168.1.20`) de Authorized domains'e eklemen gerekir. En kolayı aşağıdaki gibi yayınlamak.

## 3) Yayınla (Firebase Hosting)

```bash
npm install -g firebase-tools
firebase login
firebase deploy
```

Site şu adreste açılır: **https://oyunlar-ed3e7.web.app** (Google girişi burada ek ayar istemez).

`firebase deploy` kuralları da yayınlar.

## Veritabanı yapısı

```
users/{uid}
  displayName : "Asım"
  avatar      : "kurt"            (avatars.js içindeki id)
  xp          : 780               (galibiyet +25, beraberlik +10, mağlubiyet +5; her 100 XP = 1 seviye)
  stats       : { played, wins, losses, draws, streak, bestStreak }
  games       : { xox: { played, wins, losses, draws, lastPlayed }, ... }
  createdAt, lastLogin

users/{uid}/matches/{macId}
  gameId, result ("win" | "loss" | "draw"), score, playedAt
```

E-posta adresi veritabanına yazılmaz; profilde Firebase Auth'tan okunur.

## Yeni oyun ekleme

1. Oyunu bir klasöre koy, ör. `oyunlar/xox/index.html`
2. `js/games.js` içindeki `OYUNLAR` listesine ekle:

```js
{ id: "xox", ad: "XOX", aciklama: "Klasik üçlü dizme", ikon: "❌", renk: "#ff1f2d", url: "oyunlar/xox/" }
```

3. Oyun bitince sonucu kaydet:

```html
<script type="module">
  import { auth, A, macKaydet } from "../../js/firebase.js";

  // Oyuncu giriş yapmamışsa ana sayfaya yolla
  A.onAuthStateChanged(auth, (user) => { if (!user) location.href = "../../"; });

  // Oyun bitince bunu çağır: sonuc = "win" | "loss" | "draw"
  async function oyunBitti(sonuc, skor = null) {
    await macKaydet("xox", sonuc, skor);   // skor isteğe bağlı, ör. { puan: 3 }
  }
</script>
```

İstatistikler, seviye, seri ve "Son Maçlar" listesi otomatik güncellenir.

## Not: Hile koruması

Sonuçlar tarayıcıdan yazıldığı için kurallar istatistiklerin geri gitmesini ve tutarsız olmasını engeller. Yine de bilgili biri sahte galibiyet yazabilir. İleride gerçek bir liderlik tablosu yapılacaksa maç sonucunu Cloud Functions'a taşımak gerekir.

## Avatar ekleme

`img/avatars/` içine 384×384 bir `.webp` koy, `js/avatars.js` listesine ekle ve aynı id'yi `firestore.rules` içindeki `gecerliAvatar` listesine yaz.
