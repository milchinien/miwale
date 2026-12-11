import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { verwaltungBauen, EINRICHTUNG_PRUEFSUMME } from "../server/verwaltung.mjs";

const CODE = "TEST-CODE-ABCD-EFGH-JKLM";

async function starten(t, optionen) {
  const ordner = mkdtempSync(join(tmpdir(), "miwale-einrichtung-"));
  const server = http.createServer(verwaltungBauen({ ordner, sicher: false, ...optionen }));
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => { server.close(); rmSync(ordner, { recursive: true, force: true }); });
  const h = "http://127.0.0.1:" + server.address().port;
  return (altesPasswort, name = "michel") => fetch(h + "/api/verwaltung/einrichten", {
    method: "POST", headers: { "content-type": "application/json", origin: h },
    body: JSON.stringify({ altesPasswort, name, passwort: "ganz-langes-passwort" })
  }).then((r) => r.status);
}

test("the setup code in the repo is a real SHA-256 checksum", () => {
  assert.match(EINRICHTUNG_PRUEFSUMME, /^[0-9a-f]{64}$/);
});

test("first admin with the setup code, without the old password; only once", async (t) => {
  const einrichten = await starten(t, { passwort: "", einrichtungPruefsumme: createHash("sha256").update(CODE).digest("hex") });
  assert.equal(await einrichten("falsch-falsch-falsch-falsch"), 401);
  assert.equal(await einrichten("kurz"), 401);
  assert.equal(await einrichten(" " + CODE.toLowerCase() + " "), 201);
  assert.equal(await einrichten(CODE, "zwei"), 409);
});

test("without code and password, setup is off", async (t) => {
  const einrichten = await starten(t, { passwort: "", einrichtungPruefsumme: "" });
  assert.equal(await einrichten(CODE), 503);
});
