/* Holds the key server-side and relays to BanCheck. Same-origin from the
   browser, so no preflight and no CORS. */
const API = "https://baron0.com/api/v2/check";
const APPEAL = "https://baron0.com/api/appeal/status";
const KEY = "bk_v1_Mk4f5TQSKRA0sI_8OetM4sVd89MXCqdGXeAip3jQ1fORrHyOiocbtTFWlJp2N6Ov2tnL1YUApYnXLfD0BAmi3MTbpL9pgGKBq8hQSVTZq8ee0-e5IegIsJLVpOvanRodC4tQm5MBjax1uZSjbVl9QT3-PCwHcJUwx4V4TGXlqZu-ysxB7-m3P8kebDCvVcVIlXo-zMUsfRb9vCd_NEcQnaIuc4boN-490Zg2J8l36xuwK6o9rzxKDaDOMTwc9q7vwahmf_SkTRzHRKgn_CPthvTAEygfsWAwX6k48X_tgNSoKkOfRU-AsdevpZ8r0V9ZYYtGFyQeZYXPf3STBpuxNypjLzPIV0UAqCamsiPHRAO8Y8CoiH3vQ2YEFaEc5z09aRg46qzXW-IMH3OGZBowiOmf2M16fWI5aphL-3P0q-m1Lw1tj7bhGr1kgFxuZu4yr49oHKWP95GBurnge7rnMUDvH0pTgBIQNJ2HA-4aiwCfOlq4UKqqSylmR9Xv1aQ4TFVWmiYRnz4IMd1jU9WLqHpmsFT4C1spOr1GqEPPp-8s5fKhQlGAtckD2lefKgqIkkf1Mz-N73d-CaFbnyAofiIJ";

const reply = (code, obj) => ({
  statusCode: code,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(obj)
});

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return reply(405, { error: "Use POST." });

  let number = "";
  try { number = String(JSON.parse(event.body || "{}").number || "").trim(); } catch (_) {}
  number = number.replace(/[^\d+]/g, "");
  if (!number.startsWith("+")) number = "+" + number.replace(/\+/g, "");
  if (number.replace(/\D/g, "").length < 7 || number.replace(/\D/g, "").length > 15)
    return reply(400, { error: "Enter a valid number with country code." });

  const h = { "Content-Type": "application/json", "Authorization": "Bearer " + KEY };

  let res, body;
  try {
    res = await fetch(API, { method: "POST", headers: h, body: JSON.stringify({ number }) });
    const txt = await res.text();
    try { body = JSON.parse(txt); } catch (_) { body = { error: "Non-JSON reply (" + res.status + ")" }; }
  } catch (e) {
    return reply(502, { error: "Could not reach BanCheck: " + e.message });
  }

  if (!res.ok)
    return reply(res.status, { error: body.detail || body.error || body.message || ("BanCheck HTTP " + res.status) });

  const out = { banned: !!body.banned, reason: body.reason || body.violation_label || body.violation_reason || "" };

  /* timestamps are a nice-to-have; never let them break the verdict */
  if (out.banned) {
    try {
      const a = await fetch(APPEAL, { method: "POST", headers: h, body: JSON.stringify({ number }) });
      if (a.ok) {
        const t = await a.json();
        if (t.ban_time) out.ban_time = t.ban_time;
        if (t.appeal_creation_time) out.appeal_time = t.appeal_creation_time;
      }
    } catch (_) {}
  }

  return reply(200, out);
};
