// LOCAL-ONLY verification: starts the preview server, checks the page and
// one real action call, then stops the server. Run once from the laptop:
//   bun local-verify.ts
import { spawn } from "bun";

const base = "http://127.0.0.1:4174";
const proc = spawn(["bun", "local-server.ts"], {
  cwd: import.meta.dir,
  stdout: "ignore",
  stderr: "ignore",
});

async function waitUp(tries = 20) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(base + "/");
      if (r.ok) return true;
    } catch {}
    await Bun.sleep(500);
  }
  return false;
}

let code = 0;
try {
  if (!(await waitUp())) {
    console.log("VERIFY FAIL: server tidak menjawab di " + base);
    code = 1;
  } else {
    const home = await fetch(base + "/");
    const html = await home.text();
    console.log("home:", home.status, "| bundle JS ter-referensi:", html.includes("assets/") && html.includes(".js"));
    const res = await fetch(base + "/actions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "getLatest", args: {} }),
    });
    const j: any = await res.json();
    console.log("actions:", res.status, "| hasData:", !!j.data, "| hasError:", !!j.error);
    if (j.error) console.log("error:", j.error);
    if (j.data) {
      console.log(
        "dryRuns:", j.data.dryRuns?.length,
        "| wideRuns:", j.data.wideRuns?.length,
        "| wideResults tersimpan:", j.data.cache?.wideResults ?? "?",
      );
    }
    if (!j.data) code = 1;
  }
} finally {
  proc.kill();
}
console.log(code === 0 ? "VERIFY OK" : "VERIFY GAGAL");
process.exit(code);
