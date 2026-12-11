// ============================================================
//  Oyun listesi — yeni oyun yaptıkça buraya ekle.
//  Liste boşken Oyunlar sayfasında "Yakında" kartları görünür.
//
//  Örnek:
//  {
//    id: "xox",                    // macKaydet('xox', ...) ile aynı olmalı
//    ad: "XOX",
//    aciklama: "Klasik üçlü dizme",
//    ikon: "❌",                    // emoji ya da "img/oyunlar/xox.webp"
//    renk: "#ff1f2d",              // kart vurgusu
//    url: "oyunlar/xox/",          // oyunun sayfası
//    etiket: "Yeni",               // isteğe bağlı rozet
//  },
// ============================================================

export const OYUNLAR = [];

export const oyunBul = (id) => OYUNLAR.find((o) => o.id === id);
