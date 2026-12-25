import { createClient } from "@supabase/supabase-js";
import { blank, resize, type Journal } from "./model";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const client = url && key ? createClient(url, key) : null;
const bucket = client?.storage.from("journal");
export const demo = !url && !key;
type RecordData = { revision: number; data: Journal };
async function local<T>(
  fn: (store: IDBObjectStore, done: (value: T) => void) => void,
) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("our-journal", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("data");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return new Promise<T>((resolve, reject) => {
    let value: T;
    const tx = db.transaction("data", "readwrite");
    tx.oncomplete = () => {
      db.close();
      resolve(value);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error("conflict"));
    };
    fn(tx.objectStore("data"), (v) => (value = v));
  });
}
export async function read(): Promise<RecordData> {
  if (!client)
    return local((s, done) => {
      const r = s.get("journal");
      r.onsuccess = () => done(r.result ?? { revision: 0, data: blank });
    });
  const { data, error } = await client
    .from("journal")
    .select("revision,data")
    .single();
  if (error) throw error;
  return data;
}
export async function write(data: Journal, old: number) {
  const row = { data, revision: old + 1 };
  if (!client)
    return local<void>((s, done) => {
      const r = s.get("journal");
      r.onsuccess = () => {
        if ((r.result?.revision ?? 0) !== old) return s.transaction.abort();
        s.put(row, "journal");
        done();
      };
    });
  const res = await client
    .from("journal")
    .update(row)
    .eq("id", 1)
    .eq("revision", old)
    .select("revision");
  if (res.error) throw res.error;
  if (!res.data.length) throw Error("conflict");
}
export async function media(id: string) {
  if (!/^[a-f0-9-]{36}\.webp$/.test(id)) throw Error("Invalid file");
  if (!bucket)
    return local<Blob>((s, done) => {
      const r = s.get(id);
      r.onsuccess = () => done(r.result);
    });
  const { data, error } = await bucket.download(id);
  if (error) throw error;
  return data;
}
export async function image(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 25 * 1024 * 1024
  )
    throw Error("JPG, PNG, WebP ≤ 25 MB");
  const pic = await createImageBitmap(file);
  const [w, h] = resize(pic.width, pic.height);
  async function store(max: number) {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = resize(pic.width, pic.height, max);
    canvas.getContext("2d")!.drawImage(pic, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((ok, no) =>
      canvas.toBlob(
        (b) => (b && b.type === "image/webp" ? ok(b) : no(Error("WebP"))),
        "image/webp",
        max === 480 ? 0.8 : 0.93,
      ),
    );
    const id = crypto.randomUUID() + ".webp";
    if (bucket) {
      const { error } = await bucket.upload(id, blob);
      if (error) throw error;
    } else
      await local<void>((s, done) => {
        s.put(blob, id);
        done();
      });
    return id;
  }
  try {
    return { src: await store(3000), small: await store(480), w, h };
  } finally {
    pic.close();
  }
}
export async function discard(ids: string[]) {
  if (!ids.length) return;
  if (bucket) {
    const { error } = await bucket.remove(ids);
    if (error) throw error;
  } else
    await local<void>((s, done) => {
      ids.forEach((id) => s.delete(id));
      done();
    });
}
