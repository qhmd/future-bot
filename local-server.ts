// LOCAL-ONLY preview server — HANYA untuk salinan laptop.
// BUKAN bagian dari Space. Menayangkan bundle pratinjau lokal
// (client/dist-local) di http://127.0.0.1:4174/ dan menjawab POST /actions
// dengan server actions asli di atas SALINAN app.db lokal (snapshot
// 28 Nov 2026). Aksi yang mengubah data hanya menulis ke salinan lokal.
// Unduh data kline dilakukan langsung dari internet laptop ini, jadi run
// baru butuh koneksi. Hasilnya tersimpan di app.db lokal.
// Jangan expose port ini ke luar; hanya localhost.
import { Database } from "bun:sqlite";
import { inflateRawSync } from "node:zlib";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { Actions } from "./server/dist/actions.js";
import * as schema from "./server/src/schema.ts";

// Mengambil satu file dari ZIP Binance Vision (stored atau deflate).
// Salinan lokal dari helper di server/src/privileged.ts.
function unzipSingle(buf: Uint8Array): Uint8Array {
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) {
    if (buf[i] === 0x50 && buf[i + 1] === 0x4b && buf[i + 2] === 0x05 && buf[i + 3] === 0x06) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Arsip ZIP tidak valid");
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const cd = view.getUint32(eocd + 16, true);
  if (view.getUint32(cd, true) !== 0x02014b50) throw new Error("Arsip ZIP tidak valid");
  const method = view.getUint16(cd + 10, true);
  const compSize = view.getUint32(cd + 20, true);
  const local = view.getUint32(cd + 42, true);
  if (view.getUint32(local, true) !== 0x04034b50) throw new Error("Arsip ZIP tidak valid");
  const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
  const data = buf.subarray(start, start + compSize);
  if (method === 0) return data;
  if (method === 8) return inflateRawSync(data);
  throw new Error(`Metode kompresi ZIP tidak didukung: ${method}`);
}

const PORT = 4174;
const ROOT = import.meta.dir;
const sqlite = new Database(`${ROOT}/app.db`);
const db = drizzle(sqlite, { schema }) as any;
// drizzle-orm/bun-sqlite tidak menyediakan .batch() seperti LibSQL di Muse,
// jadi kita sediakan versi atomik di atas sqlite.transaction().
db.batch = async (queries: any[]) =>
  sqlite.transaction(() =>
    queries.map((q) =>
      typeof q.run === "function" && !q.config?.returning
        ? q.run()
        : typeof q.all === "function"
          ? q.all()
          : q.run(),
    ),
  )();

const blobsStub: any = new Proxy(
  {},
  {
    get: () => () => {
      throw new Error("Blob tidak tersedia di pratinjau lokal.");
    },
  },
);

function makeCtx() {
  return {
    slug: "futuresol-bot",
    invocationId: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    spaceDir: ROOT,
    db: () => db,
    viewer: undefined,
    blobs: blobsStub,
    savedProductLists: undefined,
    // Pengganti lokal untuk fetchKlineCsv milik Muse: mengunduh arsip
    // kline dari internet laptop ini dan mengembalikan teks CSV-nya.
    executePrivileged: async (_contract: unknown, args: { url: string }) => {
      const res = await fetch(args.url, {
        headers: { "User-Agent": "FutureSolBot/1.0" },
      });
      if (!res.ok) return { csv: "" };
      const raw = unzipSingle(new Uint8Array(await res.arrayBuffer()));
      return { csv: new TextDecoder().decode(raw) };
    },
    invalidateQueries: () => {},
  };
}

const server = Bun.serve({
  port: PORT,
  hostname: "127.0.0.1",
  idleTimeout: 255,
  async fetch(req, srv) {
    srv.timeout(req, 0);
    const url = new URL(req.url);
    if (req.method === "POST" && url.pathname === "/actions") {
      try {
        const body: any = await req.json();
        const entry: any = (Actions as any)[body?.action];
        if (!entry || typeof entry.handler !== "function") {
          return Response.json(
            { error: `action tidak dikenal: ${String(body?.action)}` },
            { status: 404 },
          );
        }
        const data = await entry.handler(makeCtx(), body.args ?? {});
        return Response.json({ data });
      } catch (e: any) {
        const msg = String(e?.message ?? e);
        console.error("[/actions error]", msg);
        return Response.json(
          { error: msg },
          { status: 400 },
        );
      }
    }
    const path = url.pathname === "/" ? "/index.html" : url.pathname;
    const file = Bun.file(`${ROOT}/client/dist-local${path}`);
    if (await file.exists()) return new Response(file);
    return new Response("tidak ditemukan", { status: 404 });
  },
});

console.log(`FutureSol lokal: http://127.0.0.1:${server.port}/`);
console.log("Tutup jendela ini untuk menghentikan server.");
