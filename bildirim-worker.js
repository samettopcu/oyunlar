// ============================================================
//  OYUNLAR — BİLDİRİM AKTARICISI (Cloudflare Worker)
//  Site mesaj ya da davet gönderince buraya haber verir; bu kod Firestore'dan
//  gerçekten öyle bir mesaj/davet olduğunu kontrol eder ve OneSignal ile
//  arkadaşın telefonuna bildirim yollar. OneSignal'ın gizli anahtarı yalnızca
//  burada durur, sitenin kodunda görünmez.
//
//  Cloudflare panelinde Settings → Variables and Secrets:
//    ONESIGNAL_APP_ID  (Text)    OneSignal uygulama kimliği
//    ONESIGNAL_KEY     (Secret)  OneSignal → Settings → Keys & IDs → App API key
//  İsteğe bağlı: SITE (varsayılan https://samettopcu.github.io),
//                TABAN (varsayılan https://samettopcu.github.io/oyunlar/),
//                FIREBASE_PROJE (varsayılan oyunlar-ed3e7)
// ============================================================
const OYUN_ADI = {
  sosisli: "Sosisli Yeme Yarışması", bilardo: "Bilardo", kart: "Sihirli Kart Savaşları", gemi: "Gemi Savaşı",
  penalti: "Penaltı Düellosu", lokanta: "Lokanta Ustası", kulup: "Kulüp Başkanı", park: "Car Park",
};
const AVATARLAR = ["kurt", "kartal", "aslan", "asi", "cesur", "reis", "90dk", "ceylan", "levrek", "zirve", "sakura", "ayyildiz", "jant"];
const MESAJ_TAZE = 60 * 1000;   // bu kadar eski mesaj için bildirim gitmez (aynı mesaj tekrar tekrar yollanamasın)
const DAVET_SURE = 45 * 1000;   // davet ancak bu süre içinde kabul edilebilir

/** Firestore REST cevabındaki değerleri düz JavaScript'e çevirir */
function deger(v) {
  if (!v || typeof v !== "object") return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("timestampValue" in v) return Date.parse(v.timestampValue);
  if ("mapValue" in v) return alanlar(v.mapValue.fields);
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(deger);
  return null;
}
function alanlar(f) {
  const o = {};
  for (const k of Object.keys(f || {})) o[k] = deger(f[k]);
  return o;
}

export default {
  async fetch(req, env) {
    const SITE = env.SITE || "https://samettopcu.github.io";
    const TABAN = env.TABAN || "https://samettopcu.github.io/oyunlar/";
    const PROJE = env.FIREBASE_PROJE || "oyunlar-ed3e7";
    const cors = {
      "Access-Control-Allow-Origin": SITE,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin",
    };
    const cevap = (kod, veri) => new Response(JSON.stringify(veri), { status: kod, headers: { ...cors, "Content-Type": "application/json; charset=utf-8" } });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (req.method !== "POST") return cevap(405, { hata: "Yalnızca POST" });
    if (!env.ONESIGNAL_APP_ID || !env.ONESIGNAL_KEY) return cevap(500, { hata: "ONESIGNAL_APP_ID ya da ONESIGNAL_KEY tanımlı değil" });

    // Gönderenin Firebase oturum anahtarı: Firestore okumaları onun yetkisiyle yapılır, kurallar geçerli olur
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
    if (!token) return cevap(401, { hata: "Oturum anahtarı yok" });
    let istek;
    try { istek = await req.json(); } catch { return cevap(400, { hata: "Geçersiz istek" }); }

    const oku = async (yol) => {
      const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJE}/databases/(default)/documents/${yol}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) return null;
      const j = await r.json();
      return alanlar(j.fields);
    };
    const avatarUrl = (id) => `${TABAN}${AVATARLAR.includes(id) ? id : "kurt"}.webp`;

    let alici, bildirim;
    if (istek.tur === "mesaj") {
      const sid = String(istek.sid || "");
      if (!/^[A-Za-z0-9]{1,128}_[A-Za-z0-9]{1,128}$/.test(sid)) return cevap(400, { hata: "Geçersiz sohbet" });
      // Sohbeti yalnızca iki üyesi okuyabilir; son mesajı kimin yazdığı kurallarla garanti
      const s = await oku(`sohbetler/${sid}`);
      if (!s || !s.son) return cevap(403, { hata: "Sohbet okunamadı" });
      const gonderen = s.son.k;
      alici = (s.uyeler || []).find((u) => u !== gonderen);
      if (!gonderen || !alici) return cevap(409, { hata: "Alıcı yok" });
      if (Date.now() - (s.guncel || 0) > MESAJ_TAZE) return cevap(409, { hata: "Mesaj eski" });
      const p = (await oku(`users/${gonderen}`)) || {};
      const sticker = s.son.tur === "sticker";
      bildirim = {
        headings: { en: String(p.displayName || "Arkadaşın").slice(0, 24) },
        contents: { en: sticker ? "Sticker gönderdi" : String(s.son.y || "Yeni mesaj").slice(0, 120) },
        url: `${TABAN}h.html#sohbet-${gonderen}`,
        chrome_web_icon: avatarUrl(p.avatar),
        web_push_topic: `msj-${sid}`,
      };
      if (sticker && /^sticker-\d{1,2}$/.test(s.son.y || "")) bildirim.chrome_web_image = `${TABAN}${s.son.y}.webp`;
    } else if (istek.tur === "davet") {
      const id = String(istek.id || "");
      if (!/^[A-Za-z0-9]{1,64}$/.test(id)) return cevap(400, { hata: "Geçersiz davet" });
      // Daveti yalnızca gönderen ve davet edilen okuyabilir
      const d = await oku(`invites/${id}`);
      if (!d) return cevap(403, { hata: "Davet okunamadı" });
      if (d.status !== "pending" || Date.now() - (d.createdAt || 0) > DAVET_SURE) return cevap(409, { hata: "Davet geçerli değil" });
      alici = d.to;
      const oyun = OYUN_ADI[String(d.game || "").startsWith("park") ? "park" : d.game] || "bir oyuna";
      bildirim = {
        headings: { en: `${String(d.fromName || "Arkadaşın").slice(0, 24)} seni oyuna çağırıyor` },
        contents: { en: `${oyun} · kabul etmek için dokun` },
        url: `${TABAN}h.html#sohbet-${d.from}`,
        chrome_web_icon: avatarUrl(d.fromAvatar),
        web_push_topic: `davet-${id}`,
        ttl: 45,
        priority: 10,
      };
    } else return cevap(400, { hata: "Bilinmeyen tür" });

    const r = await fetch("https://api.onesignal.com/notifications?c=push", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Key ${env.ONESIGNAL_KEY}` },
      body: JSON.stringify({ app_id: env.ONESIGNAL_APP_ID, target_channel: "push", include_aliases: { external_id: [alici] }, ...bildirim }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return cevap(502, { hata: "OneSignal reddetti", ayrinti: j });
    return cevap(200, { tamam: true, id: j.id || null, uyari: j.errors || null });
  },
};
