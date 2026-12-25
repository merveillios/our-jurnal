"use client";
import { useEffect, useState } from "react";
import {
  blank,
  drive,
  days,
  type Entry,
  type Journal,
  type Sticker,
} from "./model";
import { demo, client, read, write, image, media, discard } from "./data";

const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};
const stickers = Array.from({ length: 21 }, (_, i) => "/s" + i + ".webp");
const covers = [
  "/garden.webp",
  "/c0.webp",
  "/c1.webp",
  "/c2.webp",
  "/linen.webp",
];
const builtIn = (s: string) => [...stickers, ...covers].includes(s);
function Pic({
  src,
  alt = "",
  className = "",
}: {
  src: string;
  alt?: string;
  className?: string;
}) {
  const [file, set] = useState({ src: "", url: "" });
  useEffect(() => {
    if (builtIn(src)) return;
    let active = true,
      url = "";
    media(src)
      .then((blob) => {
        if (active) {
          url = URL.createObjectURL(blob);
          set({ src, url });
        }
      })
      .catch(() => {
        if (active) set({ src, url: "error" });
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [src]);
  const link = builtIn(src) ? src : file.src === src ? file.url : "";
  return link === "error" ? (
    <span data-error>⚠ {alt}</span>
  ) : link ? (
    <img className={className} src={link} alt={alt} />
  ) : (
    <span data-loading>…</span>
  );
}
function chunks(text: string) {
  const parts: string[] = [];
  let part = "",
    lines = 0;
  for (let line of text.split("\n")) {
    let chars = Array.from(line);
    do {
      if (lines === 10) {
        parts.push(part);
        lines = 0;
        part = "";
      }
      let count = 34;
      if (chars.length > 34) {
        const cut = chars.slice(0, 34).lastIndexOf(" ");
        if (cut > 15) count = cut + 1;
      }
      part += (lines ? "\n" : "") + chars.splice(0, count).join("");
      lines++;
    } while (chars.length);
  }
  return [...parts, part];
}
function leaves(e: Entry) {
  const lines = chunks(e.body);
  return Array.from(
    { length: Math.max(lines.length, Math.ceil(e.photos.length / 2), 1) },
    (_, i) => ({
      e,
      i,
      text: lines[i],
      photos: e.photos.slice(i * 2, i * 2 + 2),
    }),
  );
}
type Leaf = ReturnType<typeof leaves>[number];
function Spread({
  leaf,
  date,
  select,
  move,
  active,
}: {
  leaf: Leaf;
  date: string;
  select?: (n: number) => void;
  move?: (x: number, y: number) => void;
  active?: number;
}) {
  const { e, i, text, photos } = leaf;
  return (
    <div className="spread">
      <section className="leaf">
        <small>{date}</small>
        <h2>{e.title}</h2>
        <p>{text}</p>
        <em>— {e.author}</em>
      </section>
      <section className="leaf visual">
        {photos.length ? (
          photos.map((f) => <Pic key={f.src} src={f.src} alt={e.title} />)
        ) : (
          <>
            <Pic src="/s10.webp" />
            <em>Mervil & Pia</em>
          </>
        )}
      </section>
      {!i &&
        e.stickers.map((s, n) => (
          <div
            key={n}
            className={"sticker " + (n === active ? "picked" : "")}
            style={{
              left: s.x + "%",
              top: s.y + "%",
              width: s.size + "%",
              opacity: s.opacity,
              transform: "translate(-50%,-50%) rotate(" + s.angle + "deg)",
              touchAction: move ? "none" : "auto",
            }}
            onPointerDown={(event) => {
              if (!move) return;
              select?.(n);
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (!event.currentTarget.hasPointerCapture(event.pointerId))
                return;
              const box =
                event.currentTarget.parentElement!.getBoundingClientRect();
              move?.(
                ((event.clientX - box.left) * 100) / box.width,
                ((event.clientY - box.top) * 100) / box.height,
              );
            }}
          >
            <Pic src={s.src} />
          </div>
        ))}
    </div>
  );
}
function Cover({ src }: { src: string }) {
  return (
    <div className="cover">
      <Pic src={src} />
      <b>Mervil & Pia</b>
    </div>
  );
}
type View =
  "calendar" | "timeline" | "book" | "read" | "write" | "cover" | "print";
export default function App() {
  const [en, lang] = useState(false),
    [user, login] = useState(""),
    [loaded, ready] = useState(false),
    [err, error] = useState(""),
    [busy, wait] = useState(false);
  const [journal, set] = useState<Journal>(blank),
    [revision, rev] = useState(0),
    [view, show] = useState<View>("calendar"),
    [month, monthSet] = useState(""),
    [day, choose] = useState(""),
    [pos, turn] = useState(0),
    [back, origin] = useState<View>("calendar");
  const [draft, edit] = useState<Entry | null>(null),
    [decor, decorate] = useState(false),
    [selected, pick] = useState(0),
    [page, preview] = useState(0),
    [video, play] = useState(false),
    [custom, cover] = useState("");
  const t = (id: string, us: string) => (en ? us : id);
  const entries = journal.entries,
    book = entries.flatMap(leaves),
    leaf = book[pos];
  const date = (s: string, monthOnly = false) =>
    new Date(s + "T12:00:00").toLocaleDateString(en ? "en-US" : "id-ID", {
      day: monthOnly ? undefined : "numeric",
      month: "long",
      year: "numeric",
    });
  function apply(row: { data: Journal; revision: number }) {
    set(row.data);
    rev(row.revision);
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    wait(true);
    error("");
    try {
      await fn();
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      error(
        m === "conflict"
          ? t(
              "Jurnal berubah. Muat ulang sebelum menyimpan.",
              "Journal changed. Reload before saving.",
            )
          : t(
              "Gagal. Periksa akses, koneksi atau penyimpanan. ",
              "Failed. Check access, connection or storage. ",
            ) + m,
      );
    } finally {
      wait(false);
    }
  }
  async function load() {
    let name = "Mervil";
    if (client) {
      const { data } = await client.auth.getSession();
      if (!data.session) return;
      const m = await client.from("members").select("name").single();
      if (!m.data) {
        await client.auth.signOut();
        throw Error("Access denied");
      }
      name = m.data.name;
    } else if (!demo) throw Error("Supabase config");
    const row = await read();
    apply(row);
    login(name);
    monthSet(row.data.entries[0]?.date.slice(0, 7) ?? today().slice(0, 7));
  }
  useEffect(() => {
    lang(localStorage.lang === "en");
    void run(async () => {
      try {
        await load();
      } finally {
        ready(true);
      }
    });
    const { data } =
      client?.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_OUT") location.reload();
      }) ?? {};
    return () => data?.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    document.documentElement.lang = en ? "en" : "id";
  }, [en]);
  useEffect(() => {
    if (
      !user ||
      !client ||
      busy ||
      draft ||
      !["calendar", "timeline", "book"].includes(view)
    )
      return;
    let alive = true;
    const timer = setInterval(() => {
      if (!document.hidden)
        read()
          .then((r) => {
            if (alive && r.revision > revision) apply(r);
          })
          .catch(() => {});
    }, 30000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [user, view, busy, draft, revision]);
  useEffect(() => {
    if (!draft) return;
    function warn(ev: BeforeUnloadEvent) {
      ev.preventDefault();
      ev.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [draft]);
  function go(v: View) {
    if (draft && !confirm(t("Buang perubahan?", "Discard changes?"))) return;
    edit(null);
    choose("");
    play(false);
    show(v);
    error("");
  }
  function open(e: Entry) {
    origin(view);
    turn(book.findIndex((l) => l.e.id === e.id));
    go("read");
  }
  function start(e?: Entry) {
    edit(
      e ?? {
        id: crypto.randomUUID(),
        title: "",
        body: "",
        author: user,
        date: day || today(),
        photos: [],
        stickers: [],
        video: "",
      },
    );
    choose("");
    decorate(false);
    preview(0);
    pick(0);
    show("write");
  }
  async function save(next: Journal, v: View) {
    await write(next, revision);
    set(next);
    rev(revision + 1);
    edit(null);
    show(v);
    choose("");
    play(false);
    const keep = JSON.stringify(next);
    await discard(
      entries
        .flatMap((e) => e.photos.flatMap((p) => [p.src, p.small]))
        .filter((id) => !keep.includes(id)),
    );
  }
  const language = (
    <button
      type="button"
      onClick={() => {
        localStorage.lang = en ? "id" : "en";
        lang(!en);
      }}
    >
      {en ? "ID" : "EN"}
    </button>
  );
  const feedback = (
    <>
      {busy && <output>…</output>}
      {err && (
        <div role="alert">
          {err} <button onClick={() => error("")}>×</button>
        </div>
      )}
    </>
  );
  if (!loaded) return <main>Mervil & Pia…</main>;
  if (!user)
    return (
      <main>
        {feedback}
        <form
          className="card login"
          onSubmit={(ev) => {
            ev.preventDefault();
            const data = new FormData(ev.currentTarget);
            run(async () => {
              if (!client) throw Error("Supabase");
              const { error } = await client.auth.signInWithPassword({
                email: String(data.get("email")),
                password: String(data.get("password")),
              });
              if (error) throw error;
              await load();
            });
          }}
        >
          {language}
          <h1>Mervil & Pia</h1>
          <label>
            Email
            <input name="email" type="email" required />
          </label>
          <label>
            {t("Kata sandi", "Password")}
            <input name="password" type="password" required />
          </label>
          <button className="primary" disabled={busy}>
            {t("Masuk", "Sign in")}
          </button>
        </form>
      </main>
    );
  function update(p: Partial<Entry>) {
    if (draft) edit({ ...draft, ...p });
  }
  function patch(p: Partial<Sticker>) {
    if (draft)
      update({
        stickers: draft.stickers.map((s, i) =>
          i === selected ? { ...s, ...p } : s,
        ),
      });
  }
  function add(src: string) {
    if (draft) {
      pick(draft.stickers.length);
      update({
        stickers: [
          ...draft.stickers,
          { src, x: 78, y: 75, size: 14, angle: 0, opacity: 1 },
        ],
      });
    }
  }
  function upload(kind: "cover" | "sticker" | "photo") {
    return (
      <label className="upload">
        + {kind === "photo" ? t("Foto", "Photos") : t("Unggah", "Upload")}
        <input
          type="file"
          disabled={busy}
          accept="image/png,image/jpeg,image/webp"
          multiple={kind === "photo"}
          onChange={(ev) => {
            const files = Array.from(ev.target.files ?? []);
            ev.target.value = "";
            if (!files.length) return;
            run(async () => {
              const photos = [];
              for (const file of files) photos.push(await image(file));
              if (kind === "photo" && draft) {
                update({ photos: [...draft.photos, ...photos] });
                return;
              }
              const src = photos[0].src;
              await discard([photos[0].small]);
              if (kind === "cover") cover(src);
              else {
                const data = { ...journal, library: [src, ...journal.library] };
                await write(data, revision);
                apply({ data, revision: revision + 1 });
                add(src);
              }
            });
          }}
        />
      </label>
    );
  }
  const selectedSticker = draft?.stickers[selected],
    pages = draft ? leaves(draft) : [],
    current = pages[page] ?? pages[0];
  const list = entries.filter((e) => e.date === day);
  const vid = leaf && drive(leaf.e.video);
  function shift(n: number) {
    const d = new Date(month + "-01T12:00:00");
    d.setMonth(d.getMonth() + n);
    monthSet(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"));
    choose("");
  }
  return (
    <>
      {feedback}
      <header>
        <strong>Mervil & Pia</strong>
        <nav>
          {(["calendar", "timeline", "book"] as const).map((v, i) => (
            <button
              disabled={busy}
              key={v}
              aria-current={view === v}
              onClick={() => go(v)}
            >
              {
                [
                  t("Kalender", "Calendar"),
                  "Timeline",
                  t("Buku kita", "Our book"),
                ][i]
              }
            </button>
          ))}
        </nav>
        <div className="row">
          {view !== "write" && (
            <button className="primary" disabled={busy} onClick={() => start()}>
              + {t("Tulis cerita", "Write")}
            </button>
          )}
          {language}
          {client && (
            <button
              disabled={busy}
              onClick={() => {
                if (
                  !draft ||
                  confirm(t("Buang perubahan?", "Discard changes?"))
                )
                  run(async () => {
                    const { error } = await client!.auth.signOut({
                      scope: "local",
                    });
                    if (error) throw error;
                  });
              }}
            >
              {t("Keluar", "Sign out")}
            </button>
          )}
        </div>
      </header>
      <main>
        {demo && (
          <small className="demo">
            {t(
              "Mode lokal · hanya di browser ini",
              "Local mode · saved in this browser only",
            )}
          </small>
        )}
        {view === "calendar" && (
          <>
            <div className="row">
              <button
                aria-label={t("Sebelumnya", "Previous")}
                onClick={() => shift(-1)}
              >
                ‹
              </button>
              <h1>{date(month + "-01", true)}</h1>
              <button
                aria-label={t("Berikutnya", "Next")}
                onClick={() => shift(1)}
              >
                ›
              </button>
            </div>
            <div className="calendar">
              <section className="grid card">
                {(en
                  ? "Mon Tue Wed Thu Fri Sat Sun"
                  : "Sen Sel Rab Kam Jum Sab Min"
                )
                  .split(" ")
                  .map((d) => (
                    <b key={d}>{d}</b>
                  ))}
                {days(month).map((d, i) => {
                  const matches = entries.filter((e) => e.date === d),
                    photo = matches.find((e) => e.photos.length)?.photos[0];
                  return d ? (
                    <button
                      key={d}
                      className={day === d ? "chosen" : ""}
                      aria-label={date(d) + " · " + matches.length}
                      onClick={() => choose(d)}
                    >
                      {matches.length > 0 && (
                        <Pic
                          className={photo ? "thumb" : "bud"}
                          src={photo?.small ?? "/s11.webp"}
                        />
                      )}
                      <span className={d === today() ? "today" : ""}>
                        {Number(d.slice(-2))}
                      </span>
                      {matches.length > 1 && <i>+{matches.length - 1}</i>}
                    </button>
                  ) : (
                    <div key={i} />
                  );
                })}
              </section>
              {day && (
                <aside className="card">
                  <button style={{ float: "right" }} onClick={() => choose("")}>
                    ×
                  </button>
                  <h2>{date(day)}</h2>
                  {list.map((e) => (
                    <button
                      className="entry"
                      key={e.id}
                      onClick={() => open(e)}
                    >
                      <Pic src={e.photos[0]?.small ?? "/s9.webp"} />
                      {e.title} ›
                    </button>
                  ))}
                  <button className="primary" onClick={() => start()}>
                    + {t("Tambah cerita", "Add memory")}
                  </button>
                </aside>
              )}
            </div>
          </>
        )}
        {view === "timeline" && (
          <>
            <h1>{t("Perjalanan kita", "Our journey")}</h1>
            {!entries.length && (
              <p>
                {t("Tulis cerita pertama kalian.", "Write your first memory.")}
              </p>
            )}
            <div className="timeline" tabIndex={0}>
              {entries.map((e) => (
                <button className="card" key={e.id} onClick={() => open(e)}>
                  <Pic src={e.photos[0]?.small ?? "/s15.webp"} />
                  <small>{date(e.date)}</small>
                  <h2>{e.title}</h2>
                  <p>{e.body}</p>
                  <b>{t("Selengkapnya", "Read more")} →</b>
                </button>
              ))}
            </div>
          </>
        )}
        {view === "book" && (
          <>
            <Cover src={journal.cover} />
            <div className="row">
              <button
                className="primary"
                onClick={() => (entries.length ? open(entries[0]) : start())}
              >
                {entries.length
                  ? t("Buka buku", "Open book")
                  : t("Tulis cerita pertama", "Write first story")}
              </button>
              <button
                onClick={() => {
                  cover(journal.cover);
                  go("cover");
                }}
              >
                {t("Ganti sampul", "Change cover")}
              </button>
              {!!entries.length && (
                <button onClick={() => go("print")}>
                  {t("Cetak / PDF", "Print / PDF")}
                </button>
              )}
            </div>
          </>
        )}
        {view === "cover" && (
          <>
            <h1>{t("Pilih sampul", "Choose cover")}</h1>
            <div className="row covers">
              {Array.from(new Set([...covers, journal.cover, custom]))
                .filter(Boolean)
                .map((src) => (
                  <button
                    key={src}
                    aria-pressed={custom === src}
                    onClick={() => cover(src)}
                  >
                    <Cover src={src} />
                  </button>
                ))}
            </div>
            <div className="row">
              {upload("cover")}
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  run(() => save({ ...journal, cover: custom }, "book"))
                }
              >
                {t("Simpan sampul", "Save cover")}
              </button>
            </div>
          </>
        )}
        {view === "read" && leaf && (
          <>
            <div className="row">
              <button onClick={() => go(back)}>‹ {t("Kembali", "Back")}</button>
              <button onClick={() => start(leaf.e)}>
                {t("Edit cerita", "Edit story")}
              </button>
              <button onClick={() => go("print")}>
                {t("Cetak / PDF", "Print / PDF")}
              </button>
            </div>
            <div className="reader">
              <button
                disabled={!pos}
                onClick={() => {
                  play(false);
                  turn(pos - 1);
                }}
              >
                ‹
              </button>
              <div key={pos} className="flip">
                <Spread leaf={leaf} date={date(leaf.e.date)} />
              </div>
              <button
                disabled={pos === book.length - 1}
                onClick={() => {
                  play(false);
                  turn(pos + 1);
                }}
              >
                ›
              </button>
            </div>
            {vid && (
              <>
                <div className="row">
                  <button className="primary" onClick={() => play(!video)}>
                    {video
                      ? t("Tutup", "Close")
                      : t("Putar video", "Play video")}
                  </button>
                  <a
                    href={vid.replace("/preview", "/view")}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t("Buka di Drive", "Open in Drive")} ↗
                  </a>
                </div>
                {video && (
                  <iframe src={vid} title={leaf.e.title} allowFullScreen />
                )}
              </>
            )}
            <div className="rail">
              {book.map((l, i) => (
                <button
                  key={i}
                  aria-pressed={i === pos}
                  onClick={() => {
                    turn(i);
                    play(false);
                  }}
                  title={l.e.title}
                >
                  <Pic src={l.photos[0]?.small ?? "/s10.webp"} />
                  {i + 1}
                </button>
              ))}
            </div>
          </>
        )}
        {view === "print" && (
          <>
            <div className="row">
              <button onClick={() => go("book")}>
                ‹ {t("Kembali", "Back")}
              </button>
              <button
                className="primary"
                onClick={() =>
                  run(async () => {
                    if (document.querySelector("[data-loading],[data-error]"))
                      throw Error(t("Tunggu foto dimuat", "Wait for photos"));
                    await document.fonts.ready;
                    await Promise.all(
                      Array.from(document.images).map((i) => i.decode()),
                    );
                    window.print();
                  })
                }
              >
                {t("Cetak / Simpan PDF", "Print / Save PDF")}
              </button>
            </div>
            <p>
              {t(
                "Pilih A5, margin nol, aktifkan grafik latar.",
                "Choose A5, no margins, enable background graphics.",
              )}
            </p>
            <article>
              <Cover src={journal.cover} />
              {book.map((l, i) => (
                <div className="printPair" key={i}>
                  {[0, 1].map((side) => (
                    <div className="sheet" key={side}>
                      <Spread leaf={l} date={date(l.e.date)} />
                    </div>
                  ))}
                </div>
              ))}
            </article>
          </>
        )}
        {draft && current && (
          <div className="editor">
            <form
              className="card"
              onSubmit={(ev) => {
                ev.preventDefault();
                if (
                  !draft.date ||
                  !draft.title.trim() ||
                  !draft.body.trim() ||
                  (draft.video && !drive(draft.video))
                ) {
                  decorate(false);
                  return error(
                    t(
                      "Periksa judul, cerita dan link Drive.",
                      "Check title, story and Drive URL.",
                    ),
                  );
                }
                run(async () => {
                  await save(
                    {
                      ...journal,
                      entries: [
                        draft,
                        ...entries.filter((e) => e.id !== draft.id),
                      ].sort((a, b) => b.date.localeCompare(a.date)),
                    },
                    "calendar",
                  );
                  monthSet(draft.date.slice(0, 7));
                  choose(draft.date);
                });
              }}
            >
              <fieldset disabled={busy}>
                <div className="row">
                  <button
                    type="button"
                    aria-pressed={!decor}
                    onClick={() => decorate(false)}
                  >
                    {t("Tulis", "Write")}
                  </button>
                  <button
                    type="button"
                    aria-pressed={decor}
                    onClick={() => {
                      decorate(true);
                      preview(0);
                    }}
                  >
                    {t("Hias", "Decorate")}
                  </button>
                </div>
                {!decor ? (
                  <>
                    <label>
                      {t("Tanggal", "Date")}
                      <input
                        type="date"
                        required
                        min="1000-01-01"
                        max="9999-12-31"
                        value={draft.date}
                        onChange={(ev) => update({ date: ev.target.value })}
                      />
                    </label>
                    <label>
                      {t("Judul", "Title")}
                      <input
                        required
                        maxLength={36}
                        value={draft.title}
                        onChange={(ev) => update({ title: ev.target.value })}
                      />
                    </label>
                    <label>
                      {t("Cerita", "Story")}
                      <textarea
                        rows={5}
                        required
                        value={draft.body}
                        onChange={(ev) => update({ body: ev.target.value })}
                      />
                    </label>
                    <label>
                      Video Google Drive
                      <input
                        type="url"
                        placeholder="https://drive.google.com/file/d/…"
                        value={draft.video}
                        onChange={(ev) =>
                          update({ video: ev.target.value.trim() })
                        }
                      />
                    </label>
                    <div className="row">
                      {upload("photo")}
                      {draft.photos.map((f) => (
                        <button
                          type="button"
                          key={f.src}
                          onClick={() =>
                            update({
                              photos: draft.photos.filter((p) => p !== f),
                            })
                          }
                        >
                          <Pic className="mini" src={f.small} /> ×
                        </button>
                      ))}
                    </div>
                    {draft.photos.some((f) => f.w < 1400 || f.h < 1650) && (
                      <small>
                        {t(
                          "Foto mungkin kurang tajam saat dicetak.",
                          "Photo may look soft in print.",
                        )}
                      </small>
                    )}
                  </>
                ) : (
                  <>
                    <div className="assets">
                      {[...journal.library, ...stickers].map((src, i) => (
                        <button
                          type="button"
                          key={src}
                          aria-label={"Sticker " + (i + 1)}
                          onClick={() => add(src)}
                        >
                          <Pic src={src} />
                        </button>
                      ))}
                    </div>
                    {upload("sticker")}
                    {selectedSticker && (
                      <>
                        <div className="row">
                          {draft.stickers.map((s, i) => (
                            <button
                              type="button"
                              key={i}
                              aria-pressed={i === selected}
                              onClick={() => pick(i)}
                            >
                              {i + 1}
                            </button>
                          ))}
                        </div>
                        {(["size", "angle", "opacity"] as const).map((k, i) => (
                          <label key={k}>
                            {
                              [
                                t("Ukuran", "Size"),
                                t("Rotasi", "Rotation"),
                                t("Opasitas", "Opacity"),
                              ][i]
                            }
                            <input
                              type="range"
                              min={[5, -180, 0.1][i]}
                              max={[32, 180, 1][i]}
                              step={i === 2 ? 0.05 : 1}
                              value={selectedSticker[k]}
                              onChange={(ev) =>
                                patch({ [k]: Number(ev.target.value) })
                              }
                            />
                          </label>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            update({
                              stickers: draft.stickers.filter(
                                (_, i) => i !== selected,
                              ),
                            });
                            pick(0);
                          }}
                        >
                          {t("Hapus stiker", "Remove sticker")}
                        </button>
                      </>
                    )}
                  </>
                )}
                <div className="row">
                  <button className="primary">{t("Simpan", "Save")}</button>
                  <button type="button" onClick={() => go("calendar")}>
                    {t("Batal", "Cancel")}
                  </button>
                  {entries.some((e) => e.id === draft.id) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          confirm(
                            t(
                              "Hapus cerita dan foto ini?",
                              "Delete this memory and photos?",
                            ),
                          )
                        )
                          run(() =>
                            save(
                              {
                                ...journal,
                                entries: entries.filter(
                                  (e) => e.id !== draft.id,
                                ),
                              },
                              "calendar",
                            ),
                          );
                      }}
                    >
                      {t("Hapus", "Delete")}
                    </button>
                  )}
                </div>
              </fieldset>
            </form>
            <div>
              <Spread
                leaf={current}
                date={draft.date ? date(draft.date) : ""}
                select={decor ? pick : undefined}
                active={decor ? selected : undefined}
                move={
                  decor
                    ? (x, y) =>
                        patch({
                          x: Math.min(94, Math.max(6, x)),
                          y: Math.min(92, Math.max(8, y)),
                        })
                    : undefined
                }
              />
              {!decor && pages.length > 1 && (
                <div className="row">
                  {pages.map((_, i) => (
                    <button key={i} onClick={() => preview(i)}>
                      {i + 1}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </>
  );
}
