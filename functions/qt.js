// 🌿 오늘의 큐티 본문 (두란노 '생명의 삶' 날짜별 페이지에서 "제목 · 본문 범위"만 읽어 와요)
// 사이트(브라우저)에서는 다른 사이트를 바로 못 읽어서, 넷리파이 서버가 대신 읽어 주는 작은 기능이에요.
// ※ 해설·기도문·개역개정 본문은 저작권이 있어서 가져오지 않아요. 말씀은 사이트의 개역한글로 보여 줘요.
const pad = (n) => String(n).padStart(2, "0");
function nyToday() {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });
  return f.format(new Date());
}
const strip = (s) => String(s || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
const REF = /([가-힣]+(?:[0-9일이삼]서)?)\s*(\d{1,3})\s*[:장]\s*(\d{1,3})\s*(?:절)?\s*[~∼\-–]\s*(?:(\d{1,3})\s*[:장]\s*)?(\d{1,3})/;

exports.handler = async (event) => {
  const q = event.queryStringParameters || {};
  const d = /^\d{4}-\d{2}-\d{2}$/.test(q.d || "") ? q.d : nyToday();
  const src = `https://www.duranno.com/qt/view/bible.asp?qtDate=${d}&d=w`;
  const out = (code, body, cache) => ({ statusCode: code, headers: { "content-type": "application/json; charset=utf-8", "cache-control": cache || "public, max-age=1800", "netlify-cdn-cache-control": cache ? "no-store" : "public, s-maxage=3600" }, body: JSON.stringify(body) });
  try {
    const res = await fetch(src, { headers: { "user-agent": "Mozilla/5.0 (compatible; grutuegi-church-youth/1.0)" } });
    if (!res.ok) return out(502, { error: "두란노 페이지를 열지 못했어요 (" + res.status + ")", date: d }, "no-store");
    const buf = Buffer.from(await res.arrayBuffer());
    const ctype = res.headers.get("content-type") || "";
    let html = buf.toString("utf8");
    const cs = (/charset=([\w-]+)/i.exec(ctype) || /<meta[^>]+charset=["']?([\w-]+)/i.exec(html) || [])[1];
    if (cs && !/utf-?8/i.test(cs)) { try { html = new TextDecoder(cs.toLowerCase()).decode(buf); } catch (e) {} }
    let ref = null, title = "";
    // 1) 제목 줄(h1~h3): "고린도후서 1 : 8~14 <em>절망의 자리에서 의지할 하나님</em>"
    const heads = html.match(/<h[1-3][^>]*>[\s\S]*?<\/h[1-3]>/gi) || [];
    for (const hd of heads) {
      const txt = strip(hd), m = REF.exec(txt); if (!m) continue;
      ref = m;
      const em = /<(em|i|strong|span)[^>]*>([\s\S]*?)<\/\1>/i.exec(hd.replace(/^<h[1-3][^>]*>/i, ""));
      title = em ? strip(em[2]) : strip(txt.slice(txt.indexOf(m[0]) + m[0].length));
      break;
    }
    // 2) 못 찾으면 페이지 글 전체에서
    if (!ref) { const txt = strip(html); ref = REF.exec(txt); }
    if (!ref) return out(404, { error: "본문 범위를 찾지 못했어요", date: d }, "no-store");
    const book = ref[1], c1 = +ref[2], v1 = +ref[3], c2 = ref[4] ? +ref[4] : c1, v2 = +ref[5];
    return out(200, { date: d, book, c1, v1, c2, v2, ref: `${book} ${c1}:${v1}~${c2 !== c1 ? c2 + ":" : ""}${v2}`, title: title.slice(0, 60), src, from: "두란노 생명의 삶" });
  } catch (e) {
    return out(500, { error: String(e && e.message || e), date: d }, "no-store");
  }
};
