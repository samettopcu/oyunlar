// Profil resimleri. Yeni avatar eklersen firestore.rules içindeki
// AVATARLAR listesine de aynı id'yi eklemeyi unutma.
export const AVATARLAR = [
  { id: "kurt",   ad: "Kurt",      src: "img/avatars/kurt.webp" },
  { id: "kartal", ad: "Kartal",    src: "img/avatars/kartal.webp" },
  { id: "aslan",  ad: "Aslan",     src: "img/avatars/aslan.webp" },
  { id: "asi",    ad: "Asi",       src: "img/avatars/asi.webp" },
  { id: "cesur",  ad: "Cesur",     src: "img/avatars/cesur.webp" },
  { id: "reis",   ad: "Reis",      src: "img/avatars/reis.webp" },
  { id: "90dk",   ad: "90 Dakika", src: "img/avatars/90dk.webp" },
];

export const VARSAYILAN_AVATAR = "kurt";

export const avatarBul = (id) =>
  AVATARLAR.find((a) => a.id === id) || AVATARLAR.find((a) => a.id === VARSAYILAN_AVATAR);
