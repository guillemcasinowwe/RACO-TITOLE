// Mini-servidor (Netlify Function) que fa de pont per als feeds RSS.
// Replica el que fa server.py en local: descarrega qualsevol RSS de diari
// o una cerca de Google Notícies i ho retorna amb CORS obert.
//   /api/feed?url=<RSS>   -> feed directe d'un diari
//   /api/feed?q=<text>    -> cerca a Google Notícies

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0 Safari/537.36";

exports.handler = async (event) => {
  const p = event.queryStringParameters || {};
  const lang = p.lang || "es";
  const region = p.region || "ES";
  let target = p.url || "";

  if (p.q && !target) {
    const ceid = region + ":" + lang;
    target =
      "https://news.google.com/rss/search?q=" +
      encodeURIComponent(p.q) +
      "&hl=" + lang + "&gl=" + region + "&ceid=" + encodeURIComponent(ceid);
  }

  if (!target || !/^https?:\/\//i.test(target)) {
    return { statusCode: 400, body: "Falta 'url' o 'q'" };
  }

  try {
    const resp = await fetch(target, {
      headers: {
        "User-Agent": UA,
        Accept: "application/rss+xml, application/xml, text/xml, */*",
        "Accept-Language": lang,
      },
    });
    const body = await resp.text();
    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/rss+xml; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=300",
      },
      body,
    };
  } catch (e) {
    return { statusCode: 502, body: "No s'ha pogut obtenir el feed: " + e.message };
  }
};
