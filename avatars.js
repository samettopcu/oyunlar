// Profil resimleri. Yeni avatar eklersen firestore.rules içindeki
// AVATARLAR listesine de aynı id'yi eklemeyi unutma.
export const AVATARLAR = [
  { id: "kurt",   ad: "Kurt",      src: "kurt.webp" },
  { id: "kartal", ad: "Kartal",    src: "kartal.webp" },
  { id: "aslan",  ad: "Aslan",     src: "aslan.webp" },
  { id: "asi",    ad: "Asi",       src: "asi.webp" },
  { id: "cesur",  ad: "Cesur",     src: "cesur.webp" },
  { id: "reis",   ad: "Reis",      src: "reis.webp" },
  { id: "90dk",   ad: "90 Dakika", src: "90dk.webp" },
];

export const VARSAYILAN_AVATAR = "kurt";

export const avatarBul = (id) =>
  AVATARLAR.find((a) => a.id === id) || AVATARLAR.find((a) => a.id === VARSAYILAN_AVATAR);
