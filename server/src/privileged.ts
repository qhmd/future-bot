// Host-side helpers for FutureSol Bot.
//
// Action code runs in a restricted bundle that may not import Node/Bun
// host modules, so the one job that needs one — inflating the Binance
// Vision kline ZIP archives (node:zlib) — lives here. The handler
// fetches one archive file and returns its CSV text ("" when the file
// is not published yet); all orchestration (which months/days to
// fetch, CSV parsing, merging, the Coinbase tail) stays in actions.ts.

import { inflateRawSync } from "node:zlib";
import {
  definePrivilegedContracts,
  definePrivilegedHandlers,
  z,
} from "@hatch/space-sdk";

export const privileged = definePrivilegedContracts({
  fetchKlineCsv: {
    request: z.object({ url: z.string() }),
    response: z.object({ csv: z.string() }),
    timeoutMs: 60_000,
  },
});

// Extracts the single file stored in a Binance Vision ZIP (stored or
// deflated) without any external dependency.
function unzipSingle(buf: Uint8Array): Uint8Array {
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) {
    if (
      buf[i] === 0x50 &&
      buf[i + 1] === 0x4b &&
      buf[i + 2] === 0x05 &&
      buf[i + 3] === 0x06
    ) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Arsip ZIP tidak valid");
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const cdOffset = view.getUint32(eocd + 16, true);
  if (view.getUint32(cdOffset, true) !== 0x02014b50)
    throw new Error("Arsip ZIP tidak valid");
  const method = view.getUint16(cdOffset + 10, true);
  const compSize = view.getUint32(cdOffset + 20, true);
  const localOffset = view.getUint32(cdOffset + 42, true);
  if (view.getUint32(localOffset, true) !== 0x04034b50)
    throw new Error("Arsip ZIP tidak valid");
  const nameLen = view.getUint16(localOffset + 26, true);
  const extraLen = view.getUint16(localOffset + 28, true);
  const dataStart = localOffset + 30 + nameLen + extraLen;
  const data = buf.subarray(dataStart, dataStart + compSize);
  if (method === 0) return data;
  if (method === 8) return inflateRawSync(data);
  throw new Error(`Metode kompresi ZIP tidak didukung: ${method}`);
}

export const privilegedHandlers = definePrivilegedHandlers(privileged, {
  async fetchKlineCsv(args) {
    const res = await fetch(args.url, {
      headers: { "User-Agent": "FutureSolBot/1.0" },
    });
    if (!res.ok) return { csv: "" }; // archive file not published yet
    const raw = unzipSingle(new Uint8Array(await res.arrayBuffer()));
    return { csv: new TextDecoder().decode(raw) };
  },
});
