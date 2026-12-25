export function drive(input: string) {
  if (!input.trim()) return "";
  try {
    const url = new URL(input.trim());
    if (url.origin !== "https://drive.google.com") return "";
    const id =
      url.pathname.match(
        /^\/file\/d\/([\w-]+)(?:\/(?:view|preview|edit))?\/?$/,
      )?.[1] ?? (url.pathname === "/open" ? url.searchParams.get("id") : null);
    if (!id || !/^[-\w]{8,200}$/.test(id)) return "";
    const key = url.searchParams.get("resourcekey");
    return (
      "https://drive.google.com/file/d/" +
      id +
      "/preview" +
      (key ? "?resourcekey=" + encodeURIComponent(key) : "")
    );
  } catch {
    return "";
  }
}
export function days(month: string) {
  const start = new Date(month + "-01T12:00:00");
  const count = new Date(
    start.getFullYear(),
    start.getMonth() + 1,
    0,
  ).getDate();
  const offset = (start.getDay() + 6) % 7;
  return Array.from({ length: 7 * Math.ceil((count + offset) / 7) }, (_, i) =>
    i < offset || i >= offset + count
      ? ""
      : month + "-" + String(i - offset + 1).padStart(2, "0"),
  );
}
export function resize(w: number, h: number, max = 3000) {
  const ratio = Math.min(1, max / Math.max(w, h));
  return [w, h].map((n) => Math.max(1, Math.round(n * ratio)));
}
export type Photo = { src: string; small: string; w: number; h: number };
export type Sticker = {
  src: string;
  x: number;
  y: number;
  size: number;
  angle: number;
  opacity: number;
};
export type Entry = {
  id: string;
  date: string;
  author: string;
  title: string;
  body: string;
  video: string;
  photos: Photo[];
  stickers: Sticker[];
};
export type Journal = { entries: Entry[]; cover: string; library: string[] };
export const blank: Journal = {
  entries: [],
  cover: "/garden.webp",
  library: [],
};
