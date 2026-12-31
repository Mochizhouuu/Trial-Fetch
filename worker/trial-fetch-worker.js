// umum: proxy dibatasi hanya untuk domain platform yang didukung + CDN gambarnya.
// Ini mencegah endpoint dipakai sebagai open proxy publik (lihat bug #19/#20).
// Setiap kali menambah platform baru, tambahkan juga domain halaman chapter-nya
// DAN domain CDN gambarnya (kalau beda) di daftar ini.
// Tidak ada
// jjaptoon sengaja diperlakukan khusus: situsnya rutin pindah domain, dan
// bukan cuma nomornya yang berubah (jjaptoon003, 004, 005, 008, dst) — TLD-nya
// juga ikut berganti (sudah pernah dipakai: .com, .net; kemungkinan .vip
// juga pernah dipakai). CDN gambarnya juga ikut domain utama yang aktif
// saat itu (misal www.jjaptoon.net/comics-imported/...). Exact-match akan
// selalu ketinggalan kombinasi terbaru, jadi dicocokkan lewat pola yang
// menerima nomor opsional + salah satu TLD dari daftar yang pernah teramati.
// Kalau situsnya pindah ke TLD baru lagi di luar daftar ini, tambahkan di sini.
//
// KOREKSI Sep 2026: CDN gambar domain 008 adalah img.jjaptoon008.com
// (diverifikasi 94/94 gambar chapter dari sana) — prefix img. WAJIB diterima,
// kalau tidak unduhan gambar chapter diblokir allowlist dengan 403 padahal
// metadata-nya berhasil.
//
// UPDATE Nov 2026: CDN gambar pindah ke r2img.jjaptoon008.com (path
// /r2/watermarked/...) yang dilindungi Cloudflare Bot Management —
// request dari IP datacenter (termasuk Worker) dibalas 403 challenge.
// Regex diubah menerima subdomain apa pun (r2img., img., www., dst) supaya
// allowlist tidak jadi penghambat; kalau challenge tetap memblokir egress
// Worker, satu-satunya jalan adalah proxy browser-side atau ganti CDN lagi.
const JJAPTOON_HOST_RE = /^(?:[a-z0-9-]+\.)?jjaptoon\d*\.(?:com|net|vip|xyz|top|me)$/;

// KOREKSI 2 September 2026: sempat salah diasumsikan "jjaptoon berganti
// nama total jadi jjabtoon" — TERNYATA SALAH. jjaptoon sempat error/down
// sementara (bukan mati permanen), dan jjabtoon adalah situs LAIN yang
// ditemukan terpisah saat mencari alternatif. Keduanya hidup berdampingan
// dan dikonfirmasi user sebagai dua source berbeda. jjaptoon tetap pakai
// struktur HTML-scrape lama (regex di atas, tidak berubah). jjabtoon
// diberi regex + entri source SENDIRI di bawah ini — jangan digabung lagi.
//
// jjabtoon arsitekturnya beda total dari jjaptoon: situs punya REST JSON
// API (/api/webtoons/{id}, /api/episodes/{id}), dan CDN gambarnya di
// subdomain "cdn." terpisah dari domain utama (contoh nyata dari network
// capture user: cdn.jjabtoon001.com, beda host dari jjabtoon001.com
// halaman utamanya) — prefix cdn. wajib ada di regex ini karena gambar
// chapter di-fetch langsung dari sana lewat proxy generic di bagian bawah
// file ini.
const JJABTOON_HOST_RE = /^(www\.|cdn\.)?jjabtoon\d*\.(com|net|vip|xyz|top|me)$/;

// Baozi/TWManga merotasi domain app-nya lewat DUA sumbu berbeda sekaligus:
// (1) nama domain inti (sudah pernah: baozimh.com; sekarang juga bisa:
// bzmgapp.com) dan (2) nomor subdomain appgb (appgb, appgb1, appgb3, dst).
// Dikonfirmasi lewat network capture app Android resmi, 24 Agustus 2026 —
// contoh nyata: appgb3.baozimh.com DAN appgb1.bzmgapp.com sama-sama
// dipakai. Jangan asumsikan cuma satu domain inti yang berlaku; regex ini
// menerima kombinasi apapun dari kedua domain yang sudah terverifikasi.
// Kalau nanti muncul domain inti ketiga, tambahkan ke grup di bawah.
const APPGB_HOST_RE = /^appgb\d*\.(baozimh\.com|bzmgapp\.com)$/;

// GoodToon: tema WordPress Madara (dikonfirmasi lewat network capture user
// 3 Sep 2026 — endpoint ajax/chapters/, class wp-manga-chapter-img, dll,
// semua ciri khas Madara). Nomor domain bisa berganti seperti jjaptoon
// (dikonfirmasi user: goodtoon002, goodtoon003, dst) — dicocokkan lewat
// pola nomor opsional, bukan exact-match. Halaman utama dan CDN gambar
// ada di DUA DOMAIN BERBEDA TOTAL (bukan subdomain seperti jjabtoon):
// contoh nyata dari network capture: www.goodtoon002.com (halaman) vs
// img.goodtoon9001.top (CDN gambar) — nomor dan bahkan TLD-nya beda
// (.com vs .top), jadi diberi 2 regex terpisah, bukan satu regex dengan
// grup prefix seperti jjabtoon punya cdn.
const GOODTOON_HOST_RE = /^(www\.)?goodtoon\d*\.(com|net|top|xyz)$/;
const GOODTOON_CDN_HOST_RE = /^img\.goodtoon\d*\.(com|net|top|xyz)$/;

const ALLOWED_HOST_SUFFIXES = [
  "twmanga.com",
  "baozimh.com",
  "baozicdn.com",
  "bzcdn.net",
  // Domain inti kedua untuk app Baozi (lihat catatan APPGB_HOST_RE di
  // atas) — appgb1.bzmgapp.com sudah terverifikasi dipakai selain
   // appgb3.baozimh.com.
   "bzmgapp.com",
   "wmanhua.com",
  // HipMH (m.hipmh.com / reader.hipmh.top) — pengganti Koudaimh (Nov 2026).
  // Semua data lewat API JSON hipapi1.s3file.top; gambar di hip-tx-*.s3imgs.top
  // (tanpa Referer), cover di cover.s3imgs.top.
  "hipmh.com",
  "s3file.top",
  "s3imgs.top",
  "reader.hipmh.top",
  // Gambar chapter Rumanhua/Manwang juga memakai CDN signed *.shimolife.com.
  "shimolife.com",
  // Rumanhua (situs kembar Manwang, backend sama): halaman di rumanhua.org
  // (domain lama) ATAU rumanhua2.com (domain aktif 2026-12, CMS baru —
  // gambar chapter di-decode dari script inline + all2.js, hasil URL
  // signed shimolife; lihat handler rumanhua2 di bawah). Cover di
  // ecombdimg.com, mirror cadangan img1.baipiaoguai.org. Gambar chapter
  // umumnya di shimolife bertanda tangan (sudah di atas).
  "rumanhua.org",
  "rumanhua2.com",
  "ecombdimg.com",
  "baipiaoguai.org",
  // CDN Rumanhua (Nov 2026): gambar chapter di-host di domain numerik .xyz
  // (dmw.546457.xyz terverifikasi hidup saat ini). Domain numerik ini bisa
  // berubah mengikuti rotasi CDN, jadi izinkan pola apa pun berakhiran
  // .xyz di sini. Jika CDN pindah ke TLD lain, update suffix-nya di sini
  // dan di RUMANHUA_CDN_HOST_RE di bawah.
  "546457.xyz",
  // Manwang (situs kembar Rumanhua: ID komik sama, alur params terenkripsi
  // sama, kunci SAMA persis — terverifikasi dekripsi cocok). Halaman di
  // manwang.net, cover di ecombdimg.com (sudah di atas).
  "manwang.net",
  // Proxy gambar GoodToon fallback (Dec 2026): ketika CDN img.goodtoonNNN
  // memblokir IP egress Cloudflare, gambar diambil lewat
  // translate.google.com/translate?u=... yang 302-redirect ke
  // *.translate.goog (subdomain resmi Google yang mem-proxy byte gambar
  // apa adanya). Host tujuan redirect ini perlu masuk allowlist supaya
  // safeFetch tidak memblokir hop redirect-nya.
  "translate.goog",
  "googleusercontent.com"
];

function isHostAllowed(hostname) {
  const h = hostname.toLowerCase();
  if (JJAPTOON_HOST_RE.test(h)) return true;
  if (JJABTOON_HOST_RE.test(h)) return true;
  if (GOODTOON_HOST_RE.test(h)) return true;
  if (GOODTOON_CDN_HOST_RE.test(h)) return true;
  if (APPGB_HOST_RE.test(h)) return true;
  return ALLOWED_HOST_SUFFIXES.some((suffix) => h === suffix || h.endsWith("." + suffix));
}

// umum: rate limiting sederhana per-IP (lihat bug #2g — sebelumnya siapa
// pun bisa memakai endpoint tanpa batas, membebani kuota Worker maupun
// situs sumber). Ini in-memory (bukan KV/Durable Objects), jadi PENTING
// dipahami keterbatasannya:
//   - counter hilang tiap kali Worker instance di-restart/di-scale ulang
//     oleh Cloudflare — bukan hitungan yang benar-benar akurat/permanen;
//   - tiap instance/lokasi edge Cloudflare punya counter sendiri-sendiri
//     (tidak shared global), jadi limit efektif per pengguna bisa lebih
//     longgar dari angka yang tertulis di sini kalau request tersebar ke
//     banyak edge location;
//   - ini lapisan pertama yang menahan abuse KASAR (script yang spam
//     ratusan request per detik dari IP yang sama), bukan proteksi kuat
//     terhadap penyalahgunaan terdistribusi/serius. Untuk itu perlu
//     Durable Objects, KV dengan TTL, atau Cloudflare Rate Limiting Rules
//     di level dashboard (lebih akurat, tapi butuh setup terpisah).
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000; 
const RATE_LIMIT_MAX_REQUESTS = 500; // per IP per window
const rateLimitBuckets = new Map(); // ip -> { count, windowStart }

function checkRateLimit(ip) {
  const now = Date.now();
  const bucket = rateLimitBuckets.get(ip);

  if (!bucket || now - bucket.windowStart >= RATE_LIMIT_WINDOW_MS) {
    rateLimitBuckets.set(ip, { count: 1, windowStart: now });
    return true;
  }

  bucket.count++;
  if (bucket.count > RATE_LIMIT_MAX_REQUESTS) {
    return false;
  }
  return true;
}

// Bersihkan bucket lama sesekali supaya Map tidak tumbuh tanpa batas kalau
// Worker instance-nya hidup lama (banyak IP unik numpuk di memori).
let lastRateLimitCleanup = Date.now();
function cleanupRateLimitBuckets() {
  const now = Date.now();
  if (now - lastRateLimitCleanup < RATE_LIMIT_WINDOW_MS) return;
  lastRateLimitCleanup = now;
  for (const [ip, bucket] of rateLimitBuckets) {
    if (now - bucket.windowStart >= RATE_LIMIT_WINDOW_MS) {
      rateLimitBuckets.delete(ip);
    }
  }
}

// umum: batas ukuran file untuk mencegah body sangat besar menghabiskan memory
// Worker (lihat bug #23).
const MAX_FETCH_BYTES = 25 * 1024 * 1024; // 25 MB

/**
 * Membungkus response.body dengan TransformStream yang menghitung byte
 * secara real-time saat stream dibaca, dan menghentikan aliran begitu
 * melebihi maxBytes — bukan cuma percaya header Content-Length (yang bisa
 * tidak ada sama sekali kalau origin pakai chunked transfer, atau mewakili
 * ukuran terkompresi yang beda dari ukuran aktual setelah decompress).
 * Body baru benar-benar "membesar" saat caller memanggil .text()/
 * .arrayBuffer()/.json() — enforcement di titik itu (lewat stream), bukan
 * di titik fetch, supaya efektif untuk semua kasus di atas.
 */
function limitResponseSize(response, maxBytes) {
  if (!response.body) return response;

  let received = 0;
  const limited = new TransformStream({
    transform(chunk, controller) {
      received += chunk.byteLength;
      if (received > maxBytes) {
        controller.error(new Error(`Response too large (exceeded ${maxBytes} bytes while streaming)`));
        return;
      }
      controller.enqueue(chunk);
    }
  });

  const newBody = response.body.pipeThrough(limited);
  return new Response(newBody, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers
  });
}

// umum: timeout default untuk subrequest yang tidak menyediakan AbortSignal
// sendiri (lihat bug #2f — sebelumnya cuma handler chapter jjaptoon yang
// punya timeout, 9 titik fetch lain tidak punya sama sekali dan bisa
// menahan Worker selama origin lambat merespons).
const DEFAULT_FETCH_TIMEOUT_MS = 15000;

// umum: header yang isinya spesifik untuk origin tertentu (misal kredensial
// app baozimh) — kalau redirect berpindah origin, header-header ini harus
// dilepas dan dibangun ulang, bukan diteruskan mentah ke origin baru yang
// mungkin tidak seharusnya menerimanya (lihat bug #2d).
const ORIGIN_SPECIFIC_HEADERS = ["origin", "referer", "app-id", "device-code", "device-id", "app-version", "cookie", "authorization"];

/**
 * fetch() dengan redirect manual + validasi ulang setiap hop terhadap allowlist
 * (lihat bug #21). Redirect ke domain yang tidak diizinkan akan ditolak, bukan
 * diikuti diam-diam. Body response non-redirect dibungkus limitResponseSize()
 * supaya batas ukuran ditegakkan lewat streaming aktual, bukan cuma header.
 * Kalau caller tidak mengirim `signal` sendiri di options, dipasang timeout
 * default di sini supaya semua handler otomatis terlindungi tanpa perlu
 * ditambahkan satu-satu.
 *
 * Semantik redirect mengikuti spek HTTP (lihat bug #2c), bukan asal mengulang
 * method+body yang sama di setiap hop:
 *   - 303 selalu didowngrade ke GET tanpa body, apa pun method aslinya;
 *   - 301/302 untuk method selain GET/HEAD didowngrade ke GET tanpa body
 *     (ini juga perilaku browser/fetch spec modern, walau standar lama
 *     mengizinkan mempertahankan method untuk 301/302);
 *   - 307/308 WAJIB mempertahankan method dan body persis seperti request
 *     asal — tidak didowngrade.
 * Header yang origin-spesifik (lihat ORIGIN_SPECIFIC_HEADERS) dilepas dan
 * dibangun ulang setiap kali redirect berpindah origin.
 */
async function safeFetch(url, options = {}, maxRedirects = 5) {
  const hasOwnSignal = !!options.signal;
  const timeoutController = hasOwnSignal ? null : new AbortController();
  const timeoutId = timeoutController
    ? setTimeout(() => timeoutController.abort(), DEFAULT_FETCH_TIMEOUT_MS)
    : null;

  try {
    let currentUrl = url;
    let currentMethod = options.method || "GET";
    let currentBody = options.body;
    let currentHeaders = options.headers instanceof Headers
      ? new Headers(options.headers)
      : new Headers(options.headers || {});
    const originalOrigin = new URL(url).origin;

    for (let i = 0; i <= maxRedirects; i++) {
      let res;
      try {
        res = await fetch(currentUrl, {
          method: currentMethod,
          headers: currentHeaders,
          body: currentBody,
          redirect: "manual",
          signal: hasOwnSignal ? options.signal : timeoutController.signal
        });
      } catch (err) {
        if (err.name === "AbortError" && !hasOwnSignal) {
          throw new Error(`Request timed out after ${DEFAULT_FETCH_TIMEOUT_MS}ms: ${currentUrl}`);
        }
        throw err;
      }

      const isRedirect = res.status >= 300 && res.status < 400;
      if (!isRedirect) {
        return limitResponseSize(res, MAX_FETCH_BYTES);
      }

      // Body response redirect tidak dipakai — dibatalkan supaya koneksi
      // segera dilepas, bukan dibiarkan menggantung (lihat bug 2e).
      if (res.body) { try { await res.body.cancel(); } catch {} }

      const location = res.headers.get("location");
      if (!location) return res; // redirect tanpa Location, biarkan caller yang urus

      let nextUrl;
      try {
        nextUrl = new URL(location, currentUrl);
      } catch {
        throw new Error(`Invalid redirect Location: ${location}`);
      }

      if (!["http:", "https:"].includes(nextUrl.protocol) || !isHostAllowed(nextUrl.hostname)) {
        throw new Error(`Redirect to disallowed host blocked: ${nextUrl.hostname}`);
      }

      // Semantik method/body sesuai status code (lihat bug #2c).
      if (res.status === 303 || ((res.status === 301 || res.status === 302) && !["GET", "HEAD"].includes(currentMethod))) {
        currentMethod = "GET";
        currentBody = undefined;
        currentHeaders.delete("content-type");
      }
      // 307/308: method dan body sengaja TIDAK diubah sama sekali.

      // Origin berubah -> lepas header origin-spesifik (lihat bug #2d).
      // TIDAK membangun ulang Referer/Origin otomatis di sini — kalau
      // request awal sengaja tidak menyertakan header itu (misal untuk CDN
      // ber-signed-URL seperti shimolife.com yang memakai
      // referrerpolicy="no-referrer" di halaman aslinya), menambahkannya
      // kembali saat redirect akan membuat request berbeda dari yang
      // diharapkan upstream dan berisiko ditolak.
      if (nextUrl.origin !== originalOrigin) {
        for (const h of ORIGIN_SPECIFIC_HEADERS) currentHeaders.delete(h);
      }

      currentUrl = nextUrl.toString();
    }
    throw new Error("Too many redirects");
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

function jsonResponse(request, data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { ...corsHeaders(request), "Content-Type": "application/json" }
  });
}

async function handleSearch(request, reqUrl) {
  const source = (reqUrl.searchParams.get("source") || "").toLowerCase();
  const query = (reqUrl.searchParams.get("q") || "").trim();

  if (!query) {
    return jsonResponse(request, { error: "Missing ?q= (kata kunci pencarian)" }, 400);
  }
  if (query.length > 100) {
    return jsonResponse(request, { error: "Kata kunci terlalu panjang (maks 100 karakter)" }, 400);
  }

  try {
    if (source === "baozimh") return await searchBaozimh(request, query);
    if (source === "wmanhua") return await searchWmanhua(request, query);
    if (source === "hipmh") return await searchHipmh(request, query);
    if (source === "goodtoon") return await searchGoodtoon(request, reqUrl, query);
    if (source === "jjabtoon") return await searchJjabtoon(request, query);
    if (source === "rumanhua") return await searchRumanhua(request, query);
    if (source === "manwang") return await searchManwang(request, query);
    // sumber lama yang sudah dihapus/dinonaktifkan — balasan rapi, bukan crash
    if (source === "jjaptoon" || source === "koudaimh") {
      return jsonResponse(request, {
        error: "Sumber sudah tidak didukung lagi",
        detail: "Jjaptoon/Koudaimh tidak aktif di pencarian web; pakai HipMH atau tempel URL yang didukung.",
        source, total: 0, results: []
      }, 410);
    }
    return jsonResponse(request, {
      error: "Sumber pencarian tidak didukung",
      detail: "Pilih salah satu: baozimh, wmanhua, hipmh, goodtoon, jjabtoon, rumanhua, manwang."
    }, 400);
  } catch (err) {
    return jsonResponse(request, { error: `${source || "search"} search failed`, detail: err.message }, 502);
  }
}

// Baozimh: halaman publik GET www.baozimh.com/search?q= (tidak butuh header
// app). Tiap hasil: <a href="/comic/{slug}" title="{judul}"
// class="comics-card__poster ..."><amp-img src="{cover}"> — dicocokkan lewat
// class poster supaya tiap komik tepat satu entri (link info di bawahnya
// diduplikat di HTML, di-dedupe via slug).
async function searchBaozimh(request, query) {
  // KOREKSI: www.baozimh.com memberlakukan gatekeeper challenge untuk
  // fetch server-side (lihat catatan di handler series) — /search di sana
  // ikut 403. www.twmanga.com melayani halaman pencarian yang SAMA tanpa
  // challenge (regex di bawah cocok 1:1), jadi dicoba dulu.
  const searchBases = ["https://www.twmanga.com", "https://www.baozimh.com"];

  const headers = new Headers();
  headers.set("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36");
  headers.set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");

  let html = null;
  let lastSearchErr = null;
  for (const base of searchBases) {
    try {
      const h = new Headers(headers);
      h.set("Referer", base + "/");
      const res = await safeFetch(base + "/search?q=" + encodeURIComponent(query), { method: "GET", headers: h });
      if (res.ok) { html = await res.text(); break; }
      if (res.body) { try { await res.body.cancel(); } catch {} }
      lastSearchErr = new Error(`HTTP ${res.status} pada ${base}`);
    } catch (e) {
      lastSearchErr = e;
    }
  }
  if (html === null) throw lastSearchErr || new Error("Semua basis pencarian Baozimh gagal");

  const re = /<a href="\/comic\/([^"?#]+)"[^>]*title="([^"]+)"[^>]*class="comics-card__poster[^"]*"[\s\S]*?<amp-img[^>]*src="([^"]+)"/gi;
  const seen = new Set();
  const results = [];
  let m;
  while ((m = re.exec(html)) !== null) {
    const slug = m[1].trim();
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    results.push({
      title: m[2].trim(),
      url: `https://www.baozimh.com/comic/${slug}`,
      cover: m[3].replace(/&amp;/g, "&"),
      author: ""
    });
    if (results.length >= 30) break;
  }

  return jsonResponse(request, { source: "baozimh", query, total: results.length, results });
}

// Wmanhua: halaman publik GET www.wmanhua.com/search?query=. Tiap hasil:
// <a href="/comic/{id}.html"><article class="card"><img class="lazy"
// data-src="{cover}" ... alt="{judul}"> — cover di image*.wmanhua.com sudah
// tercakup allowlist (subdomain wmanhua.com).
async function searchWmanhua(request, query) {
  const headers = new Headers();
  headers.set("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36");
  headers.set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
  headers.set("Referer", "https://www.wmanhua.com/");

  const url = "https://www.wmanhua.com/search?query=" + encodeURIComponent(query);
  const res = await safeFetch(url, { method: "GET", headers });
  if (!res.ok) throw new Error(`HTTP ${res.status} pada halaman pencarian`);
  const html = await res.text();

  const re = /<a\s+class="book"\s+href="(\/comic\/[a-z0-9-]+\.html)"[\s\S]*?aria-label="([^"]+)"[\s\S]*?background-image:url\(['"]([^'"]+)['"]\)/gi;
  const reFallback = /<a\s+class="book"\s+href="(\/comic\/[a-z0-9-]+\.html)"[\s\S]*?<h3>([^<]+)<\/h3>/gi;
  const seen = new Set();
  const results = [];
  let m;
  while ((m = re.exec(html)) !== null) {
    const path = m[1];
    if (seen.has(path)) continue;
    seen.add(path);
    results.push({
      title: m[2].trim(),
      url: `https://www.wmanhua.com${path}`,
      cover: m[3].trim(),
      author: ""
    });
    if (results.length >= 30) break;
  }
  // Fallback: markup tanpa thumb/cover (cuma link + judul <h3>)
  if (results.length === 0) {
    while ((m = reFallback.exec(html)) !== null) {
      const path = m[1];
      if (seen.has(path)) continue;
      seen.add(path);
      results.push({
        title: m[2].trim(),
        url: `https://www.wmanhua.com${path}`,
        cover: "",
        author: ""
      });
      if (results.length >= 30) break;
    }
  }

  return jsonResponse(request, { source: "wmanhua", query, total: results.length, results });
}

// Jjabtoon: REST JSON GET {origin}/api/webtoons?search= (terverifikasi respon
// { success, data: [{ id, title, thumbnailUrl, authorName, genre }] }).
// URL series memakai id numerik (/webtoons/{id}) sesuai handler series yang
// sudah ada. Parameter opsional &host= untuk domain bernomor yang sedang
// aktif, divalidasi JJABTOON_HOST_RE seperti biasa.
// HipMH (m.hipmh.com) — 嬉皮漫畫, pengganti Koudaimh (Nov 2026).
// Halaman HTML situs MENOLAK client non-browser (body 0 byte), jadi semua
// data diambil lewat API JSON internal SPA: https://hipapi1.s3file.top
// (persis pendekatan ekstensi Mihon "XiPi Manhua", terverifikasi di app
// TrialFetch Android — lihat HipmhSource.kt):
//   - Search:   GET /v1/search?q=&page=&page_size=
//   - Series:   GET /v1/manga?mid={mid}
//   - Chapters: GET /v1/manga/chapters?mid={mid}&page=&per_page=50&order=desc
//   - Pages:    GET /v2/chapter?hid={api-hid} -> `images` ter-encode (marker
//     qM9/Vx/pL0/Z7 + alfabet reader + chunk ganjil dibalik) + 1 entri decoy.
//   - Gambar:   https://hip-tx-1.s3imgs.top{path} (line 9 -> hip-tx-s1),
//     boleh tanpa Referer.
// mid = base64url("m:<id>"), selalu segmen pertama slug series.
const HIPMH_BASE = "https://m.hipmh.com";
const HIPMH_API = "https://hipapi1.s3file.top";
const HIPMH_READER = "https://reader.hipmh.top";
const HIPMH_IMG_BASE = "https://hip-tx-1.s3imgs.top";
const HIPMH_IMG_BASE_S1 = "https://hip-tx-s1.s3imgs.top";
const HIPMH_COVER_BASE = "https://cover.s3imgs.top";
// Alfabet encode/decode reader HipMH (dari HipmhSource.kt, terverifikasi
// menghasilkan path gambar yang benar).
const HIPMH_ENC_ALPHABET = "_-9876543210abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const HIPMH_DEC_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

async function hipmhApiGet(path) {
  const headers = new Headers();
  headers.set("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36");
  headers.set("Accept", "application/json, text/plain, */*");
  headers.set("X-Requested-With", "XMLHttpRequest");
  headers.set("Referer", HIPMH_BASE);
  headers.set("Cache-Control", "no-cache");
  headers.set("Pragma", "no-cache");
  // Cache-buster: API HipMH di belakang CDN yang set `s-maxage=86400`
  // (terverifikasi 2026-12: respons API chapter bisa "stuck" berjam-jam
  // padahal chapter baru sudah rilis di situs). Bucket 5 menit ternyata
  // TIDAK cukup: URL per bucket ikut ter-cache CDN sampai max-age habis,
  // jadi chapter baru tetap tidak muncul sampai deploy lagi. Nilai unik
  // per request (seperti app Android: System.currentTimeMillis) memaksa
  // jalur MISS segar — `cf-cache-status: MISS` terverifikasi live.
  const sep = path.includes("?") ? "&" : "?";
  const cacheBust = Date.now();
  const res = await safeFetch(HIPMH_API + path + sep + "_t=" + cacheBust, { method: "GET", headers });
  if (!res.ok) throw new Error(`HTTP ${res.status} pada API HipMH ${path}`);
  let json;
  try { json = await res.json(); }
  catch (e) { throw new Error("API HipMH membalas bukan JSON: " + e.message); }
  if (!json || !json.data) throw new Error("API HipMH tidak mengembalikan data (" + (json && json.message || "no field") + ")");
  return json.data;
}

async function searchHipmh(request, query) {
  const d = await hipmhApiGet(`/v1/search?q=${encodeURIComponent(query)}&page=1&page_size=30`);
  const rows = Array.isArray(d.data) ? d.data : [];
  const seen = new Set();
  const results = [];
  for (const el of rows) {
    const o = el && typeof el === "object" ? el : {};
    const id = String(o.id || "").trim();
    const title = String(o.title || "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    results.push({
      title: title || id,
      // URL series yang hidup (2026-12): /works/{id}. /series/ membalas
      // 200 dengan body kosong; /v1/manga?mid= kadang 404 untuk mid yang
      // chapter-nya hidup — handler URL punya fallback SSR.
      url: `${HIPMH_BASE}/works/${id}`,
      cover: o.vertical_image_url ? HIPMH_COVER_BASE + o.vertical_image_url : "",
      author: ""
    });
    if (results.length >= 30) break;
  }
  return jsonResponse(request, { source: "hipmh", query, total: results.length, results });
}

// Buka daftar gambar HipMH yang ter-encode (persis logika HipmhSource.kt):
// payload `images` dibungkus marker qM9...Z7, dipecah jadi head/mid/tail,
// digabung (tail+head+mid), chunk-7 ganjil dibalik, alfabet diterjemahkan
// ke base64 biasa, lalu di-JSON.parse -> array path gambar.
function hipmhDecodeImages(encoded) {
  // Payload: qM9 + head + "Vx" + mid + "pL0" + tail + Z7 (persis
  // HipmhSource.kt — marker Vx/pL0 adalah posisi pemotong yang BENAR).
  // Rumus (n-5)/3 yang ada di komentar lama menghasilkan angka fraksional
  // di beberapa chapter (mis. body 62496: 20830.33), dan floor-nya di JS
  // membuat mid kehilangan 1 char -> JSON hasil decode terpotong di tengah
  // ("Unterminated string"). Jadi potong di posisi marker, bukan hitung
  // dari panjang.
  let body = encoded.replace(/^qM9/, "").replace(/Z7$/, "");
  const iVx = body.indexOf("Vx");
  const iPL = iVx >= 0 ? body.indexOf("pL0", iVx + 2) : -1;
  let head, mid, tail;
  if (iVx >= 0 && iPL >= 0) {
    head = body.slice(0, iVx);
    mid = body.slice(iVx + 2, iPL);
    tail = body.slice(iPL + 3);
  } else {
    // Fallback rumus lama (marker tidak ditemukan — payload varian lain).
    const tailLen = Math.floor((body.length - 5) / 3);
    const headLen = Math.floor((body.length - 5 - tailLen) / 2);
    head = body.slice(0, headLen);
    mid = body.slice(headLen + 2, body.length - 3 - tailLen);
    tail = body.slice(-tailLen);
  }
  let b64 = (tail + head + mid).replace(/.{7}/g, (m, i) => {
    const odd = Math.floor(i / 7) % 2 === 1;
    return odd ? [...m].reverse().join("") : m;
  });
  b64 = [...b64].map(c => {
    const idx = HIPMH_ENC_ALPHABET.indexOf(c);
    return idx >= 0 ? HIPMH_DEC_ALPHABET[idx] : c;
  }).join("");
  // base64url -> bytes -> utf8
  const b64p = b64.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64p + "=".repeat((4 - (b64p.length % 4)) % 4);
  let raw;
  try {
    raw = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
  } catch {
    raw = Buffer.from(padded, "base64");
  }
  const text = new TextDecoder("utf-8").decode(raw);
  let arr;
  try {
    arr = JSON.parse(text);
  } catch {
    // Payload kadang ter-decode jadi JSON yang terpotong di entry
    // terakhir (trailing "#" — 1 byte sisa dari modulo b64).
    // Penyelamat: buang 1 char dulu; kalau masih gagal (entry terakhir
    // memang terpotong di tengah string), buang sampai koma terakhir
    // dan tutup array — semua entry utuh tetap dipertahankan.
    try {
      arr = JSON.parse(text.slice(0, -1));
    } catch {
      const lastComma = text.lastIndexOf(",");
      if (lastComma > 0) {
        arr = JSON.parse(text.slice(0, lastComma) + "]");
      } else {
        arr = [];
      }
    }
  }
  return Array.isArray(arr) ? arr.filter((x) => typeof x === "string") : [];
}

// Buang SATU entri decoy (matematika sama dengan reader situs, lihat
// HipmhSource.kt: kunci = (sid*0x9E3779B1 xor size*0x85EBCA6B) mod size,
// index = orderId xor kunci).
function hipmhDecoyIndex(size, orderId, sid) {
  if (size <= 0) return null;
  // URUTAN PENTING — sama persis dengan HipmhSource.kt:
  // key = ((sid * 0x9E3779B1) xor (size * 0x85EBCA6B)) MOD size,
  // baru idx = order_id xor key. Versi lama mem-mod SETELAH xor,
  // sehingga indeksnya salah dan placeholder 1x1 ikut terkirim.
  const n = BigInt(size);
  const key = ((BigInt(sid) * 0x9E3779B1n) ^ (n * 0x85EBCA6Bn)) % n;
  const idx = Number(BigInt(orderId) ^ key);
  return idx >= 0 && idx < size ? idx : null;
}

// Angka Han/Kanji pada judul chapter (mis. "第七十九话" -> 79).
// Sama dengan chineseNumToInt() di frontend supaya urutan worker & UI
// konsisten — sebelumnya chapter seperti ini jadi null dan terlempar
// ke akhir daftar walaupun nomornya 79.
function hipmhHanNumber(str) {
  if (!str) return null;
  const digits = { '零':0, '一':1, '二':2, '两':2, '三':3, '四':4, '五':5, '六':6, '七':7, '八':8, '九':9 };
  const units  = { '十':10, '百':100 };
  if (str.length === 1 && str in digits) return digits[str];
  let total = 0;
  let lastDigit = null;
  for (const ch of str) {
    if (ch in digits) lastDigit = digits[ch];
    else if (ch in units) { total += (lastDigit === null ? 1 : lastDigit) * units[ch]; lastDigit = null; }
    else return null;
  }
  if (lastDigit !== null) total += lastDigit;
  return total;
}

// Metadata fallback dari halaman SSR m.hipmh.com/works/{mid} saat
// /v1/manga?mid= gagal (404 "Manga not found" untuk sebagian mid,
// terverifikasi live 2026-12-28). Halaman Nuxt SSR — respons penuh
// untuk request HTTP biasa (Python/OkHttp/worker semua 200 ~89 KB),
// memuat chapters-config (data-mid/data-title/data-cover), JSON-LD
// author, dan meta description. HANYA metadata yang dipakai dari sini;
// daftar chapter tetap dari API (SSR bisa stale: data-total-chapters
// tertinggal 1 di belakang rilis baru).
async function hipmhSsrWorks(mid) {
  const headers = new Headers();
  headers.set("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36");
  headers.set("Accept", "text/html,application/xhtml+xml,*/*;q=0.8");
  headers.set("Referer", "https://m.hipmh.com/");
  let html = "";
  try {
    const res = await safeFetch(`${HIPMH_BASE}/works/${encodeURIComponent(mid)}`, { method: "GET", headers });
    if (res.ok) html = await res.text();
  } catch { return null; }
  if (!html || html.length < 200) return null; // body 0 byte (client ditolak) -> tetap jalan tanpa metadata
  const pick = (re) => (re.exec(html) || [])[1] || "";
  const ogImage = pick(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i);
  const cover = pick(/data-cover="([^"]+)"/) || (ogImage ? (ogImage.startsWith("http") ? ogImage : `${HIPMH_BASE}${ogImage}`) : "");
  const title = pick(/data-title="([^"]+)"/) || pick(/<meta[^>]+property="og:title"[^>]+content="([^"]+)"/i).replace(/ - 嬉皮漫畫$/, "").trim();
  const author = pick(/\s*"author"\s*:\s*\{[^{}]*"name"\s*:\s*"([^"]+)"/);
  const synopsis = pick(/<meta[^>]+(?:name="description"|property="og:description")[^>]+content="([^"]+)"/i);
  return {
    title: title || mid,
    cover,
    author,
    synopsis: synopsis || ""
  };
}

// Resolve hid frontend (b64url("m:<mid>-c:<cid>")-suffix) ke api-hid
// (b64url("c:<cid>")-suffix). html reader memuat `data-api-hid`.
async function hipmhResolveApiHid(frontendHid) {
  const prefix = frontendHid.split("-")[0];
  let decoded = null;
  try {
    const b64p = prefix.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (prefix.replace(/-/g, "+").replace(/_/g, "/").length % 4)) % 4);
    decoded = new TextDecoder("utf-8").decode(Uint8Array.from(atob(b64p), (c) => c.charCodeAt(0)));
  } catch { return frontendHid; }
  // sudah api-hid (prefix decode-nya tidak mulai "m:") -> pakai apa adanya
  if (!decoded || !decoded.startsWith("m:")) return frontendHid;
  const pageHeaders = new Headers();
  pageHeaders.set("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36");
  pageHeaders.set("Accept", "text/html,application/xhtml+xml,*/*;q=0.8");
  pageHeaders.set("Referer", "https://m.hipmh.com/");
  try {
    const pageRes = await safeFetch(`${HIPMH_READER}/chapter/${frontendHid}`, { method: "GET", headers: pageHeaders });
    if (pageRes.ok) {
      const page = await pageRes.text();
      const m = page.match(/data-api-hid="([^"]+)"/);
      if (m) return m[1];
    }
  } catch { /* fallback manual di bawah */ }
  // fallback manual: bangun api-hid dari decoded ("m:<mid>-c:<cid>") + suffix
  const cidPart = decoded.split(/-c:/).pop();
  const enc = (v) => btoa(v).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  const suffix = frontendHid.includes("-") ? frontendHid.split("-").slice(1).join("-") : "";
  return enc("c:" + cidPart) + (suffix ? "-" + suffix : "");
}

// ============================================================
// HANDLER URL (series + chapter) untuk HipMH
// ============================================================
// Dipanggil dari fetch() utama, SEBELUM handler generik. Mengembalikan
// Response bila URL cocok, atau null agar diteruskan ke handler lain.
async function handleHipmhUrl(request, targetUrl) {
  const host = targetUrl.hostname.replace(/^www\./, "").toLowerCase();
  const isHipmh = host === "m.hipmh.com" || host === "hipmh.com" || host.endsWith(".hipmh.com") ||
                  host === "reader.hipmh.top" || host.endsWith(".hipmh.top");
  if (!isHipmh) return null;

  const reqUrl = new URL(request.url);
  const path = targetUrl.pathname;

  // SERIES: /series/{slug} atau /works/{slug} (slug = "<mid>-<nama>")
  const seriesM = path.match(/^\/(?:series|works)\/([^\/]+)/);
  if (seriesM) {
    const slug = seriesM[1];
    const mid = slug.split("-")[0];
    // Metadata: API /v1/manga sering 404 ("Manga not found") untuk mid yang
    // chapter-nya hidup (terverifikasi live 2026-12: mid bToxNTY1NA).
    // Fallback: halaman SSR m.hipmh.com/works/{mid} — Nuxt SSR memuat
    // data-title/data-cover/JSON-LD author/meta description untuk client
    // HTTP biasa (respons penuh, bukan shell JS). Daftar chapter tetap
    // dari API (sumber paling segar; SSR stale, s-maxage 86400).
    let title = mid;
    let authorList = "";
    let cover = "";
    let status = "";
    let synopsis = "";
    try {
      const info = await hipmhApiGet(`/v1/manga?mid=${encodeURIComponent(mid)}`);
      title = String(info.title || mid).trim();
      authorList = (info.authors || []).map((a) => a && a.name).filter(Boolean).join(", ");
      cover = info.vertical_image_url ? HIPMH_COVER_BASE + info.vertical_image_url : "";
      status = { ongoing: "ongoing", completed: "completed", hiatus: "hiatus" }[info.status] || "";
      synopsis = String(info.description || "");
    } catch (apiErr) {
      const ssr = await hipmhSsrWorks(mid);
      if (ssr) {
        title = ssr.title || title;
        authorList = ssr.author;
        cover = ssr.cover;
        synopsis = ssr.synopsis;
      }
      // Kalau API dan SSR sama-sama gagal, tetap lanjut: daftar chapter
      // (di bawah) biasanya tetap hidup dan itulah inti fitur series.
    }

    // Kumpulkan semua chapter (paginasi, 50/halaman, batas 40 hal).
    // PENTING (sesuai referensi app Android TrialFetch/HipmhSource.kt):
    // pakai `order=asc`, BUKAN `order=desc`. Endpoint desc pernah
    // "menyisakan" chapter terbaru (total_pages sudah menunjuk tapi
    // chapter baru tidak pernah muncul di hasil desc). Ambil ascending
    // lalu urutkan di sini sesuai keinginan web: ascending (chapter 1
    // dulu). Chapter tanpa nomor (番外/加更公告/预告) ditaruh di akhir.
    const chapters = [];
    const seen = new Set();
    let page = 1;
    let totalPages = 1;
    do {
      const d = await hipmhApiGet(`/v1/manga/chapters?mid=${encodeURIComponent(mid)}&page=${page}&per_page=50&order=asc`);
      totalPages = parseInt(d.total_pages, 10) || 1;
      for (const el of (d.items || [])) {
        const o = el && typeof el === "object" ? el : {};
        const hid = String(o.hid || "");
        if (!hid || seen.has(hid)) continue;
        seen.add(hid);
        const t = String(o.title || "").trim();
        // GUNAKAN NOMOR RESMI DARI API, jangan tebak dari judul.
        // Judul bisa tanpa angka ("天使，快人一步" = chapter 133) atau
        // pakai angka Han ("第七十九话" = 79). Keduanya punya field
        // chapter_number dari API. Menebak dari judul dulu membuat
        // chapter 133 terlempar ke urutan terakhir setelah 134.
        const apiNum = Number(o.chapter_number);
        const numM = t.match( /(\d+)/ );
        const hanM = !numM ? t.match( /第([零一二两三四五六七八九十百]+)[话話]/ ) : null;
        chapters.push({
          chapter_id: hid,
          chapter_title: t || `Chapter ${chapters.length + 1}`,
          chapter_num: o.chapter_number !== null && Number.isFinite(apiNum) ? apiNum
                     : (numM ? parseInt(numM[1], 10)
                     : (hanM ? hipmhHanNumber(hanM[1]) : null)),
          url: `${HIPMH_BASE}/chapter/go?hid=${encodeURIComponent(hid)}`
        });
      }
      page++;
    } while (page <= totalPages && page <= 40);

    if (chapters.length === 0) {
      return jsonResponse(request, { error: "Daftar chapter HipMH kosong", detail: mid }, 404);
    }
    // Ascending: nomor kecil dulu; chapter tanpa nomor di akhir (stable sort).
    chapters.sort((a, b) => {
      const an = a.chapter_num === null ? Number.POSITIVE_INFINITY : a.chapter_num;
      const bn = b.chapter_num === null ? Number.POSITIVE_INFINITY : b.chapter_num;
      return an - bn;
    });

    return new Response(JSON.stringify({
      source: "hipmh",
      type: "series",
      manga_id: mid,
      comic_title: title,
      author: authorList,
      cover,
      status,
      synopsis,
      total_chapters: chapters.length,
      chapters
    }, null, 2), { status: 200, headers: { ...corsHeaders(request), "Content-Type": "application/json" } });
  }

  // CHAPTER: /chapter/go?hid=... atau /chapter/{hid} (reader)
  // "go" di sini adalah PATH /chapter/go (bukan query) — query ?hid=
  // ada di URL target (targetUrl.searchParams).
  const chapM = path.match(/^\/chapter\/(go|([a-zA-Z0-9_-]+))\s*$/);
  let rawHid = "";
  if (chapM && chapM[2]) {
    rawHid = chapM[2]; // /chapter/{hid}
  } else if (targetUrl.searchParams.get("hid")) {
    rawHid = targetUrl.searchParams.get("hid"); // /chapter/go?hid=...
  }
  if (!rawHid) return null; // bukan URL chapter HipMH

  rawHid = decodeURIComponent(rawHid);
  const apiHid = await hipmhResolveApiHid(rawHid);
  const d = await hipmhApiGet(`/v2/chapter?hid=${encodeURIComponent(apiHid)}`);
  const encoded = String(d.images || "");
  if (!encoded) {
    return jsonResponse(request, { error: "Chapter HipMH tidak berisi gambar", detail: apiHid }, 404);
  }
  const images = hipmhDecodeImages(encoded);
  // Buang SATU entri decoy 1x1. order_id & susunan memang berubah tiap
  // request, tapi rumus reader (key di-mod dulu, baru xor order_id)
  // tetap menandai posisinya — terverifikasi 8/8 chapter live.
  const decoy = hipmhDecoyIndex(images.length, d.order_id, d.sid);
  if (decoy !== null) images.splice(decoy, 1);
  if (images.length === 0) {
    return jsonResponse(request, { error: "Chapter HipMH kosong" }, 404);
  }
  const imgBase = Number(d.line) === 9 ? HIPMH_IMG_BASE_S1 : HIPMH_IMG_BASE;
  const comicImages = images.map((p, i) => ({
    page: i + 1,
    url: p.startsWith("http") ? p : imgBase + (p.startsWith("/") ? "" : "/") + p
  }));

  return new Response(JSON.stringify({
    source: "hipmh",
    chapter_title: String(d.chapter_title || d.title || ""),
    comic_title: String(d.manga_title || ""),
    total_images: comicImages.length,
    image_encrypted: false,
    images: comicImages
  }, null, 2), { status: 200, headers: { ...corsHeaders(request), "Content-Type": "application/json" } });
}

// Jjabtoon: REST JSON API bersih. Domain bernomor dan CDN-nya ikut
// bernomor; API mengembalikan URL cover absolut, jadi host CDN tidak perlu
// di-hardcode. Urutan origin mengikuti Android: 002 -> 004 -> 001.
const JJABTOON_SEARCH_ORIGINS = [
  "https://jjabtoon002.com",
  "https://jjabtoon004.com",
  "https://jjabtoon001.com"
];

async function searchJjabtoon(request, query) {
  let lastError = null;
  for (const origin of JJABTOON_SEARCH_ORIGINS) {
    const headers = new Headers();
    headers.set("Accept", "application/json, text/plain, */*");
    headers.set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36");
    headers.set("Referer", origin + "/");

    let json;
    try {
      const res = await safeFetch(`${origin}/api/webtoons?search=${encodeURIComponent(query)}`, { method: "GET", headers });
      if (!res.ok) {
        if (res.body) { try { await res.body.cancel(); } catch {} }
        lastError = new Error(`HTTP ${res.status} pada API Jjabtoon ${origin}`);
        continue;
      }
      json = await res.json();
    } catch (e) {
      lastError = e;
      continue;
    }

    if (!json || json.success !== true || !Array.isArray(json.data)) {
      lastError = new Error(`Respons pencarian Jjabtoon tidak dikenali (${origin})`);
      continue;
    }

    const seen = new Set();
    const results = [];
    for (const item of json.data) {
      const id = item && item.id != null ? String(item.id).trim() : "";
      const title = item && typeof item.title === "string" ? item.title.trim() : "";
      if (!id || !title || seen.has(id)) continue;
      seen.add(id);
      results.push({
        title,
        url: `${origin}/webtoons/${id}`,
        cover: typeof item.thumbnailUrl === "string" ? item.thumbnailUrl : "",
        author: typeof item.authorName === "string" ? item.authorName : ""
      });
      if (results.length >= 30) break;
    }

    return jsonResponse(request, { source: "jjabtoon", query, total: results.length, results });
  }

  throw lastError || new Error("Semua host API Jjabtoon tidak bisa dihubungi");
}

// Jjaptoon: halaman publik GET {origin}/search?q= (form method GET,
// input name="q", maxlength 100 — batas 100 karakter di handleSearch
// konsisten dengan itu). Tiap hasil:
//   <a href="/comics/{id}" class="group relative block aspect-[5/8] ...">
//   ...<img src="{cover}" ... alt="{judul}">
// Domain default adalah yang terakhir dikonfirmasi hidup (008 per Sep 2026);
// kalau situsnya pindah lagi, update default ini ATAU kirim &host= yang
// divalidasi JJAPTOON_HOST_RE.
async function searchJjaptoon(request, reqUrl, query) {
  let origin = "https://www.jjaptoon008.com";
  const hostParam = (reqUrl.searchParams.get("host") || "").trim().toLowerCase();
  if (hostParam) {
    if (!JJAPTOON_HOST_RE.test(hostParam)) {
      return jsonResponse(request, { error: "Parameter host tidak diizinkan", detail: hostParam }, 400);
    }
    origin = `https://${hostParam}`;
  }

  const headers = new Headers();
  headers.set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36");
  headers.set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
  headers.set("Accept-Language", "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7");
  headers.set("Referer", origin + "/");

  const url = `${origin}/search?q=` + encodeURIComponent(query);
  const res = await safeFetch(url, { method: "GET", headers });
  if (!res.ok) throw new Error(`HTTP ${res.status} pada halaman pencarian`);
  const html = await res.text();

  const re = /<a href="(\/comics\/\d+)" class="group relative block aspect-\[5\/8\][\s\S]*?<img[^>]*src="([^"]+)"[^>]*alt="([^"]*)"/gi;
  const seen = new Set();
  const results = [];
  let m;
  while ((m = re.exec(html)) !== null) {
    const path = m[1];
    if (seen.has(path)) continue;
    seen.add(path);
    results.push({
      title: (m[3] || "").trim() || path,
      url: `${origin}${path}`,
      cover: m[2].trim(),
      author: ""
    });
    if (results.length >= 30) break;
  }

  return jsonResponse(request, { source: "jjaptoon", query, total: results.length, results });
}

// GoodToon: pencarian memakai parameter WordPress ?s=, TAPI entry point-nya
// lewat redirector https://goodtoon.top/ (milik pengelola, selalu redirect
// 301 ke domain web aktif — terverifikasi goodtoon.top/?s=... →
// www.goodtoon004.com/?s=... → hasil). safeFetch mengikuti redirect-nya
// otomatis (kedua hop lolos allowlist), jadi pencarian tetap jalan walau
// domain web-nya pindah lagi tanpa update kode. Fallback:
// www.goodtoon018.com (domain aktif 2026-12-24; 016 kini relay 301 ke 018)
// kalau redirectornya mati. Parameter &host= opsional
// (divalidasi GOODTOON_HOST_RE) untuk memaksa domain tertentu.
// Tiap hasil: <a href=".../manga/{slug}/" ... class="card"> — judul diambil
// dari alt cover, fallback ke <div class="subject"> karena kartu pertama
// memakai ikon platform (alt kosong) sebelum cover aslinya.
// GoodToon sering menolak IP egress Cloudflare (403/502 — terverifikasi
// 2026-12: semua domain goodtoonNNN balas 403 dari egress worker, padahal
// browser user normal). Fallback utama: penerjemah Google —
// https://{host-tanpa-titik}.translate.goog mem-proxy halaman apa adanya
// (200, konten lengkap; terverifikasi live untuk search /?s=, halaman
// series, DAN fragment AJAX chapter). HTML hasil penerjemah menuliskan
// host translate.goog + query _x_tr_*, jadi goodtoonTranslateNormalize()
// memulihkannya ke origin native sebelum di-parse. Jina Reader tetap
// dipertahankan sebagai fallback terakhir. Gambar dari CDN img.goodtoon*
// juga sering 403 (IP egress diblokir) — saat itu di-proxy lewat
// translate.google.com/translate?u=... (lihat allowlist translate.goog /
// googleusercontent.com dan fallback di proxy gambar).
const GOODTOON_HTML_CACHE = new Map(); // URL -> { text, at }

// "https://www.goodtoon018.com/x" -> "https://www-goodtoon018-com.translate.goog/x"
// Query asli dipertahankan, lalu param _x_tr_* disisipkan (dibutuhkan
// penerjemah untuk membalas 200; tanpa _x_tr_* balas 400).
function goodtoonTranslateUrl(url) {
  const u = new URL(url);
  const host = u.host.replace(/^www\./, "www-").replace(/\./g, "-");
  const qs = u.search || "";
  const trParams = "_x_tr_sl=auto&_x_tr_tl=zh-CN&_x_tr_hl=zh-CN";
  const sep = qs ? "&" : "?";
  return `https://${host}.translate.goog${u.pathname}${qs}${sep}${trParams}`;
}

// Pulihkan URL native dari HTML hasil penerjemah Google: host
// translate.goog -> origin asli, buang query _x_tr_* yang disisipkan.
function goodtoonTranslateNormalize(html, nativeOrigin) {
  const host = nativeOrigin.replace(/^https?:\/\//, "").replace(/^www\./, "www-").replace(/\./g, "-");
  const transHost = `https://${host}.translate.goog`;
  let out = html.split(transHost).join(nativeOrigin.replace(/\/$/, ""));
  out = out
    .replace(/_x_tr_[a-z]+=[^&"<>\\s]*/gi, "")
    .replace(/(&amp;){2,}/g, "&amp;")
    .replace(/\?&amp;(?=")/g, "")
    .replace(/\?(&+)(?=")/g, "");
  return out;
}

async function fetchGoodtoonHtml(url, headers, method = "GET") {
  // Cache 5 menit supaya halaman yang sama tidak berulang kali meminta
  // ke fallback (egress Cloudflare sering kena 403/429).
  const cached = GOODTOON_HTML_CACHE.get(url);
  if (cached && Date.now() - cached.at < 300000) return cached.text;
  let lastStatus = 0;

  // 1) Langsung ke origin (403 lazim dari egress Cloudflare).
  try {
    const res = await safeFetch(url, { method, headers });
    if (res.ok) {
      const text = await res.text();
      GOODTOON_HTML_CACHE.set(url, { text, at: Date.now() });
      return text;
    }
    lastStatus = res.status;
    if (res.body) { try { await res.body.cancel(); } catch (_) {} }
  } catch (e) { /* lanjut ke fallback */ }

  // 2) Penerjemah Google (hanya GET — fragment AJAX chapter pun bisa
  // diambil GET ?t=1, terverifikasi 200).
  if (method === "GET") {
    try {
      const native = new URL(url).origin;
      const res = await safeFetch(goodtoonTranslateUrl(url), {
        method: "GET",
        headers: new Headers({ "User-Agent": headers.get("User-Agent") || "Mozilla/5.0" })
      });
      if (res.ok) {
        const text = goodtoonTranslateNormalize(await res.text(), native);
        GOODTOON_HTML_CACHE.set(url, { text, at: Date.now() });
        return text;
      }
      lastStatus = res.status;
      if (res.body) { try { await res.body.cancel(); } catch (_) {} }
    } catch (e) { /* lanjut ke Jina */ }
  }

  // 3) Jina Reader (fallback terakhir, kuota terbatas).
  const raw = url.replace(/^https?:\/\//, "");
  const targets = [
    "https://r.jina.ai/http://" + raw,
    "https://r.jina.ai/https://" + raw,
  ];
  const jinaHeaders = new Headers();
  jinaHeaders.set("x-return-format", "html");
  jinaHeaders.set("User-Agent", "Mozilla/5.0");
  for (let attempt = 0; attempt < 5; attempt++) {
    const suffix = attempt > 1 ? "?_t=" + Date.now() : "";
    const target = targets[attempt % 2] + suffix;
    try {
      // Cache API lintas isolate di colo yang sama: kalau halaman ini
      // pernah berhasil diambil, pakai salinan itu dulu.
      const cacheKey = new Request(target, { method: "GET" });
      const cachedHit = await caches.default.match(cacheKey);
      if (cachedHit) {
        const text = await cachedHit.text();
        GOODTOON_HTML_CACHE.set(url, { text, at: Date.now() });
        return text;
      }
      const fallback = await safeFetch(target, { method: "GET", headers: jinaHeaders });
      if (fallback.ok) {
        const text = await fallback.text();
        GOODTOON_HTML_CACHE.set(url, { text, at: Date.now() });
        try {
          const toCache = new Response(text, {
            headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" }
          });
          await caches.default.put(cacheKey, toCache);
        } catch (_) {}
        return text;
      }
      lastStatus = fallback.status;
    } catch (e) { lastStatus = 0; }
    await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
  }
  throw new Error(`HTTP ${lastStatus || "?"} pada GoodToon dan semua fallback`);
}

async function searchGoodtoon(request, reqUrl, query) {
  const bases = [];
  const hostParam = (reqUrl.searchParams.get("host") || "").trim().toLowerCase();
  if (hostParam) {
    if (!GOODTOON_HOST_RE.test(hostParam)) {
      return jsonResponse(request, { error: "Parameter host tidak diizinkan", detail: hostParam }, 400);
    }
    bases.push(`https://${hostParam}`);
  } else {
    bases.push("https://goodtoon.top", "https://www.goodtoon018.com");
  }

  const headers = new Headers();
  headers.set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36");
  headers.set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
  headers.set("Referer", bases[0] + "/");

  let html = null;
  let lastError = null;
  for (const base of bases) {
    try {
      html = await fetchGoodtoonHtml(`${base}/?s=` + encodeURIComponent(query), headers);
      break;
    } catch (e) {
      lastError = e;
    }
  }
  if (html === null) throw lastError || new Error("Semua basis pencarian GoodToon gagal");

  // Atribut lain bisa menyusul setelah class (live: data-adult/data-bl),
  // jadi jangan syaratkan class sebagai atribut terakhir sebelum `>`.
  const cardRe = /<a href="(https?:\/\/[^/]*goodtoon[^/]*\/manga\/[^"?#]+\/?)"[^>]*class="card(?:\s[^"]*)?"[^>]*>([\s\S]*?)<\/a>/gi;
  const seen = new Set();
  const results = [];
  let m;
  while ((m = cardRe.exec(html)) !== null) {
    const pageUrl = m[1];
    if (seen.has(pageUrl)) continue;
    seen.add(pageUrl);
    const inner = m[2];
    const coverMatch = inner.match(/<img src="(https:\/\/img\.goodtoon[^"]+)" alt="([^"]*)"/i);
    const subjectMatch = inner.match(/<div class="subject">([^<]+)<\/div>/i);
    const title = ((coverMatch && coverMatch[2].trim()) || (subjectMatch && subjectMatch[1].trim()) || "");
    if (!title) continue;
    results.push({
      title,
      url: pageUrl,
      cover: coverMatch ? coverMatch[1] : "",
      author: ""
    });
    if (results.length >= 30) break;
  }

  return jsonResponse(request, { source: "goodtoon", query, total: results.length, results });
}

// Rumanhua: dekripsi blob `params` halaman chapter (lihat catatan di
// handler chapter). Base64 -> AES-128-CBC, kunci statis, IV = 16 byte
// pertama. Host check bawaan situs dilewati pemanggil (blob diambil dari
// halaman itu sendiri).
const RUMANHUA_PARAMS_KEY = "9S8$vJnU2ANeSRoF";
const RUMANHUA_IMAGE_KEY = "my2ecret782ecret";

// ===== Rumanhua2 (CMS baru, domain aktif 2026-12) =======================
// Domain lama rumanhua.org mati (530). rumanhua2: halaman chapter TIDAK
// memuat URL gambar langsung — ada <div class="readerContainer"
// data-id="N"> + <input id="secretData"> dan script inline Packer
// (jsjiami v6) yang menghasilkan var __c0rst96. Script statis
// /static/js/all2.js lalu menjalankan pipeline (diverifikasi byte-identik
// dengan eksekusi all2.js asli di Node, 3 chapter live, 2026-12-28):
//   key  = base64decode(KEYS[dataId])
//   s1   = b64decode(__c0rst96)
//   x    = s1 XOR key (siklus)
//   urls = JSON.parse(b64decode(x))
// Hasilnya URL signed p?-zhuxiaobang-sign.shimolife.com (boleh
// di-fetch langsung tanpa Referer — sudah teruji).
// data-id berbeda tiap halaman muat (rotasi acak 0–9 memilih kunci).
const RUMAN2_BASE = "http://www.rumanhua2.com";
const RUMAN2_KEY_B64 = [
  "c21raHkyNTg=", "c21rZDk1ZnY=", "bWQ0OTY5NTI=", "Y2Rjc2R3cQ==",
  "dmJmc2EyNTY=", "Y2F3ZjE1MWM=", "Y2Q1NmN2ZGE=", "OGtpaG50OQ==",
  "ZHNvMTV0bG8=", "NWtvNnBsaHk="
];
const RUMAN2_B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";

// Unpacker Packer (jsjiami) standar v4 — replikasi decoder on-page tanpa
// eval/new Function (dilarang di Workers).
function rumPackerUnpack(p, a, c, keys) {
  function enc(x) {
    let out = "";
    let v = x;
    for (;;) {
      const r = v % a;
      out += r > 35 ? String.fromCharCode(r + 29) : "0123456789abcdefghijklmnopqrstuvwxyz"[r];
      v = Math.floor(v / a);
      if (v === 0) break;
    }
    return out.split("").reverse().join("");
  }
  const map = Object.create(null);
  for (let i = 0; i < c; i++) {
    const k = i < keys.length ? keys[i] : "";
    map[enc(i)] = k || enc(i);
  }
  return p.replace(/\b\w+\b/g, (w) => (map[w] !== undefined ? map[w] : w));
}

// Escape string single-quoted JS literal di HTML (data live 2026-12 bebas
// escape, tapi tetap ditangani supaya varian halaman berikutnya aman).
function rumUnescJs(s) {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "\\" && i + 1 < s.length) {
      const nx = s[i + 1];
      if (nx === "\\" || nx === "'") { out += nx; i++; continue; }
      if (nx === "n") { out += "\n"; i++; continue; }
      if (nx === "t") { out += "\t"; i++; continue; }
    }
    out += ch;
  }
  return out;
}

// Base64 decode ala all2.js: blok 4 char, posisi '=' menandai sisa byte.
function rumB64Decode(s) {
  let out = "";
  for (let i = 0; i < s.length; i += 4) {
    const idx = (j) => (j < s.length ? RUMAN2_B64.indexOf(s[j]) : 0);
    const c1 = idx(i), c2 = idx(i + 1), c3 = idx(i + 2), c4 = idx(i + 3);
    const v = (c1 << 18) | (c2 << 12) | (c3 << 6) | c4;
    if (c3 === 0x40) out += String.fromCharCode((v >> 16) & 0xff);
    else if (c4 === 0x40) out += String.fromCharCode((v >> 8) & 0xff, v & 0xff);
    else out += String.fromCharCode((v >> 16) & 0xff, (v >> 8) & 0xff, v & 0xff);
  }
  return out;
}

// Dari HTML chapter rumanhua2 → daftar URL gambar (lihat catatan di atas).
function rumDecodeChapterImages(html) {
  const didM = /readerContainer[^>]*data-id="(\d+)"/.exec(html);
  if (!didM) throw new Error("Rumanhua2: data-id chapter tidak ditemukan — struktur halaman berubah.");
  const dataId = parseInt(didM[1], 10);
  if (dataId >= RUMAN2_KEY_B64.length) {
    throw new Error(`Rumanhua2: data-id ${dataId} di luar tabel kunci (0–${RUMAN2_KEY_B64.length - 1}) — all2.js mungkin ter-update.`);
  }
  const scriptRe = /<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g;
  let payload = null;
  let m;
  while ((m = scriptRe.exec(html)) !== null) {
    if (!m[1].trimStart().startsWith("eval(")) continue;
    const pm = /\}\('(.*)',(\d+),(\d+),'(.*)'\.split\('\|'\),0,\{\}\)/.exec(m[1]);
    if (!pm) continue;
    const unpacked = rumPackerUnpack(
      rumUnescJs(pm[1]),
      parseInt(pm[2], 10),
      parseInt(pm[3], 10),
      rumUnescJs(pm[4]).split("|")
    );
    const km = /__c0rst96="([^"]+)"/.exec(unpacked);
    if (km) { payload = km[1]; break; }
  }
  if (!payload) throw new Error("Rumanhua2: payload __c0rst96 tidak ditemukan.");
  const key = atob(RUMAN2_KEY_B64[dataId]);
  const s1 = rumB64Decode(payload);
  let x = "";
  for (let i = 0; i < s1.length; i++) x += String.fromCharCode(s1.charCodeAt(i) ^ key.charCodeAt(i % key.length));
  const urls = JSON.parse(rumB64Decode(x));
  if (!Array.isArray(urls) || urls.length === 0) {
    throw new Error("Rumanhua2: daftar gambar kosong setelah decode.");
  }
  return urls;
}

async function decryptRumanhuaParams(paramsBase64) {
  // Situs menyimpan blob base64 dengan escape JS literal: \/ dan \uXXXX
  // (mis. \u002b = '+'). atob() menolak karakter '\' -> "Invalid character".
  // Urutan penting: \/ dulu, baru \uXXXX (sama seperti bug Koudaimh dulu).
  const unescaped = paramsBase64
    .replace(/\\\//g, "/")
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  const clean = unescaped.replace(/\s+/g, "");
  const padded = clean + "=".repeat((4 - (clean.length % 4)) % 4);
  const raw = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
  if (raw.length <= 16) throw new Error("Payload terlalu pendek");
  const keyBytes = new TextEncoder().encode(RUMANHUA_PARAMS_KEY);
  const cryptoKey = await crypto.subtle.importKey("raw", keyBytes, { name: "AES-CBC" }, false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-CBC", iv: raw.slice(0, 16) },
    cryptoKey,
    raw.slice(16)
  );
  return JSON.parse(new TextDecoder("utf-8").decode(plain));
}

async function handleRumanhuaImage(request, reqUrl) {
  const target = reqUrl.searchParams.get("url") || "";
  let targetUrl;
  try {
    targetUrl = new URL(target);
  } catch {
    return jsonResponse(request, { error: "Invalid ?url=" }, 400);
  }
  if (!["http:", "https:"].includes(targetUrl.protocol) || !isHostAllowed(targetUrl.hostname)) {
    return jsonResponse(request, { error: "Host not allowed", hostname: targetUrl.hostname }, 403);
  }

  const imgHeaders = new Headers();
  imgHeaders.set("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36");
  imgHeaders.set("Referer", "https://www.rumanhua.org/");

  try {
    const imgRes = await safeFetch(targetUrl.toString(), { method: "GET", headers: imgHeaders });
    if (!imgRes.ok) throw new Error(`HTTP ${imgRes.status}`);

    const encryptedBuffer = await imgRes.arrayBuffer();

    const keyBytes = new TextEncoder().encode(RUMANHUA_IMAGE_KEY);
    const cryptoKey = await crypto.subtle.importKey("raw", keyBytes, { name: "AES-CBC" }, false, ["decrypt"]);
    const decryptedBuffer = await crypto.subtle.decrypt({ name: "AES-CBC", iv: keyBytes }, cryptoKey, encryptedBuffer);

    return new Response(decryptedBuffer, {
      status: 200,
      headers: { ...corsHeaders(request), "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400" }
    });
  } catch (err) {
    return jsonResponse(request, { error: "rumanhua image decrypt failed", detail: err.message }, 502);
  }
}

// Rumanhua: halaman publik GET /index.php/search?key=. Tiap hasil:
// <div class="item ib">...<a href="/news/{id}">...<img class="cover"
// src="{cover}">...<p class="title"><a>...</a></p>
async function searchRumanhua(request, query) {
  // Domain aktif rumanhua2.com (2026-12): pencarian = POST /s field k=.
  // Domain lama rumanhua.org sudah mati (HTTP 530). Kartu hasil:
  // <a href="/{kode}/"><div class="edit-top"><img data-src="{cover}">
  // <p class="e-title">{judul}</p><p class="tip">{author}</p></a>
  // (diverifikasi live 2026-12-28: k=斗罗 18 kartu; k tanpa hasil balas
  // 200 tanpa kartu — bukan error).
  const headers = new Headers();
  headers.set("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36");
  headers.set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
  headers.set("Accept-Language", "zh-CN,zh;q=0.9");
  headers.set("Referer", RUMAN2_BASE + "/");
  headers.set("Content-Type", "application/x-www-form-urlencoded; charset=utf-8");

  const res = await safeFetch(RUMAN2_BASE + "/s", {
    method: "POST",
    headers,
    body: "k=" + encodeURIComponent(query)
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} pada halaman pencarian Rumanhua2`);
  const html = await res.text();

  const re = /<a href="\/([A-Za-z0-9]{5,10})\/">[\s\S]{0,600}?data-src="([^"]+)"[^>]*>[\s\S]{0,200}?<p class="e-title">([^<]+)<\/p>[\s\S]{0,200}?<p class="tip">([^<]*)<\/p>/gi;
  const seen = new Set();
  const results = [];
  let m;
  while ((m = re.exec(html)) !== null) {
    const code = m[1].trim();
    if (!code || seen.has(code)) continue;
    seen.add(code);
    results.push({
      title: m[3].trim(),
      url: `${RUMAN2_BASE}/${code}/`,
      cover: m[2].trim().replace(/&amp;/g, "&"),
      author: (m[4] || "").trim()
    });
    if (results.length >= 30) break;
  }

  return jsonResponse(request, { source: "rumanhua", query, total: results.length, results });
}

// Manwang: halaman publik GET /index.php/search?key=. Dua template hasil
// (baru: comic-item + h2 + data-src; lama: booktitle + commandDes) —
// Manwang memblokir IP egress Cloudflare secara INTERMITEN (403/520 sesaat,
// lalu normal lagi). Untuk Maximkan peluang tembus, tiap percobaan memakai
// User-Agent berbeda + cache-buster, bukan mengulang request yang identik.
const MANWANG_UA_POOL = [
  "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Linux; Android 13; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36"
];

// Manwang search DINONAKTIFKAN: manwang.net memblokir IP egress Cloudflare
// secara permanen untuk endpoint search (series + chapter masih works).
// Pengguna tetap bisa akses Manwang dengan paste URL series/chapter langsung.
async function searchManwang(request, query) {
  return jsonResponse(request, {
    source: "manwang",
    query,
    total: 0,
    results: [],
    debug: {
      note: "Manwang search is blocked by the origin (Cloudflare IP blocking). Series and chapter endpoints still work."
    }
  });
}

// ============================================================
// Jjaptoon: helper kripto untuk API daftar chapter resmi
// ============================================================
// `GET /api/toons/itemlist?toonId={id}&offset={n}&limit=100&sort=ord`
// mewajibkan header `sign` = RSA-PKCS1v15("cartoon", pubkey situs) + `os: pc`;
// respons `{code, data: base64(AES-128-CBC({data:{rows,total}}))}`.
// WebCrypto TIDAK punya RSA PKCS1v15-encrypt, jadi enkripsi RSA dihitung
// manual dengan BigInt (modulus/eksponen di-parse dari DER SPKI base64).
// Live 2026-12: /comics/2531 punya 220 chapter; payload Nuxt halaman hanya
// memuat 100 chapter terbaru (ord 121..223), jadi API ini satu-satunya jalur
// yang lengkap.
function jjapB64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function jjapBytesToB64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

function jjapBytesToBigInt(bytes) {
  let v = 0n;
  for (const b of bytes) v = (v << 8n) | BigInt(b);
  return v;
}

function jjapBigIntToBytes(value, len) {
  const out = new Uint8Array(len);
  let v = value;
  for (let i = len - 1; i >= 0; i--) {
    out[i] = Number(v & 0xffn);
    v >>= 8n;
  }
  return out;
}

function jjapModPow(base, exp, mod) {
  let result = 1n;
  let b = base % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % mod;
    b = (b * b) % mod;
    e >>= 1n;
  }
  return result;
}

function jjapDerTlv(bytes, off) {
  const tag = bytes[off];
  let len = bytes[off + 1];
  let p = off + 2;
  if (len & 0x80) {
    const n = len & 0x7f;
    len = 0;
    for (let i = 0; i < n; i++) len = (len << 8) | bytes[p + i];
    p += n;
  }
  return { tag, value: bytes.subarray(p, p + len), next: p + len };
}

function jjapRsaSign(pubB64, message) {
  const der = jjapB64ToBytes(pubB64);
  const seq = jjapDerTlv(der, 0);
  const inner = seq.value;
  const alg = jjapDerTlv(inner, 0);
  const bitStr = jjapDerTlv(inner, alg.next);
  // BIT STRING diawali 1 byte jumlah unused-bits (= 0).
  const rsaSeq = jjapDerTlv(bitStr.value.subarray(1), 0);
  const nTlv = jjapDerTlv(rsaSeq.value, 0);
  const eTlv = jjapDerTlv(rsaSeq.value, nTlv.next);
  let nBytes = nTlv.value;
  if (nBytes[0] === 0) nBytes = nBytes.subarray(1);
  let eBytes = eTlv.value;
  if (eBytes[0] === 0) eBytes = eBytes.subarray(1);
  const n = jjapBytesToBigInt(nBytes);
  const e = jjapBytesToBigInt(eBytes);
  const size = nBytes.length;

  const msg = new TextEncoder().encode(message);
  const psLen = size - 3 - msg.length;
  if (psLen < 8) throw new Error("RSA key terlalu pendek");
  const ps = new Uint8Array(psLen);
  let filled = 0;
  while (filled < psLen) {
    const rnd = new Uint8Array(psLen - filled + 8);
    crypto.getRandomValues(rnd);
    for (const b of rnd) {
      if (b !== 0 && filled < psLen) ps[filled++] = b;
    }
  }
  const em = new Uint8Array(size);
  em[0] = 0x00;
  em[1] = 0x02;
  em.set(ps, 2);
  em[2 + psLen] = 0x00;
  em.set(msg, 3 + psLen);
  const c = jjapModPow(jjapBytesToBigInt(em), e, n);
  return jjapBytesToB64(jjapBigIntToBytes(c, size));
}

async function jjapAesDecryptB64(keyB64, ivB64, dataB64) {
  const key = await crypto.subtle.importKey(
    "raw", jjapB64ToBytes(keyB64), { name: "AES-CBC" }, false, ["decrypt"]
  );
  const plain = await crypto.subtle.decrypt(
    { name: "AES-CBC", iv: jjapB64ToBytes(ivB64) },
    key,
    jjapB64ToBytes(dataB64)
  );
  return new TextDecoder().decode(plain);
}

async function jjapFetchChapters(origin, pageHtml, comicId) {
  const pub = (pageHtml.match(/pubkey:\s*"([^"]+)/) || [])[1];
  const aesKey = (pageHtml.match(/aesKey:\s*"([^"]+)/) || [])[1];
  const aesIv = (pageHtml.match(/aesIv:\s*"([^"]+)/) || [])[1];
  if (!pub || !aesKey || !aesIv) throw new Error("config kripto tidak ditemukan");
  const sign = jjapRsaSign(pub, "cartoon");

  const byOrd = new Map();
  let offset = 0;
  let total = Infinity;
  for (let guard = 0; guard < 30; guard++) {
    const headers = new Headers();
    headers.set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36");
    headers.set("Accept", "application/json, text/plain, */*");
    headers.set("Accept-Language", "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7");
    headers.set("Referer", `${origin}/comics/${comicId}`);
    headers.set("os", "pc");
    headers.set("sign", sign);
    const res = await safeFetch(
      `${origin}/api/toons/itemlist?toonId=${encodeURIComponent(comicId)}&offset=${offset}&limit=100&sort=ord`,
      { method: "GET", headers }
    );
    if (!res.ok) throw new Error(`itemlist HTTP ${res.status}`);
    const body = await res.json();
    if (!body || typeof body.data !== "string") throw new Error("itemlist response tak terduga");
    const plain = await jjapAesDecryptB64(aesKey, aesIv, body.data);
    const root = JSON.parse(plain);
    const payload = root && root.data;
    const rows = payload && Array.isArray(payload.rows) ? payload.rows : [];
    if (payload && Number.isFinite(Number(payload.total))) total = Number(payload.total);
    for (const row of rows) {
      const ord = parseInt(row && row.ord, 10);
      if (!Number.isFinite(ord) || byOrd.has(ord)) continue;
      byOrd.set(ord, {
        chapter_id: ord,
        chapter_title: String(row.name || `${ord}화`).trim(),
        chapter_num: ord,
        url: `${origin}/reader/${comicId}/${ord}`
      });
    }
    offset += rows.length;
    if (rows.length === 0 || offset >= total) break;
  }
  return [...byOrd.values()].sort((a, b) => a.chapter_num - b.chapter_num);
}

// Fallback bila API gagal: baca payload devalue `__NUXT_DATA__` (hanya
// berisi 100 chapter terbaru). Resolusi SATU hop, sama seperti app Kotlin.
function jjapNuxtChapters(html, origin, comicId) {
  const m = /<script[^>]*id="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  if (!m) return [];
  let data;
  try { data = JSON.parse(m[1]); } catch { return []; }
  if (!Array.isArray(data)) return [];
  const resolve = (v) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < data.length ? data[v] : v);
  const textOf = (v) => { const r = resolve(v); return typeof r === "string" ? r : ""; };
  const intOf = (v) => { const r = resolve(v); const n = Number(r); return Number.isInteger(n) ? n : null; };
  let best = null;
  for (const v of data) {
    if (!Array.isArray(v) || v.length <= 1) continue;
    const first = resolve(v[0]);
    if (!first || typeof first !== "object" || Array.isArray(first)) continue;
    if (!("id" in first) || !("ord" in first) || !("name" in first)) continue;
    if (!best || v.length > best.length) best = v;
  }
  if (!best) return [];
  const out = [];
  const seen = new Set();
  for (const ref of best) {
    const o = resolve(ref);
    if (!o || typeof o !== "object" || Array.isArray(o)) continue;
    const ord = intOf(o.ord);
    if (ord === null || seen.has(ord)) continue;
    seen.add(ord);
    out.push({
      chapter_id: ord,
      chapter_title: textOf(o.name).trim() || `${ord}화`,
      chapter_num: ord,
      url: `${origin}/reader/${comicId}/${ord}`
    });
  }
  out.sort((a, b) => a.chapter_num - b.chapter_num);
  return out;
}

export default {
  async fetch(request, env) {
    const reqUrl = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    // Rate limit dicek sebelum logic lain (kecuali OPTIONS preflight, yang
    // otomatis dikirim browser tiap request CORS sungguhan dan bukan
    // permintaan terpisah dari pengguna) — lihat bug #2g.
    cleanupRateLimitBuckets();
    const clientIp = request.headers.get("CF-Connecting-IP") || "unknown";
    if (!checkRateLimit(clientIp)) {
      return new Response(
        JSON.stringify({ error: "Too many requests", detail: `Limit: ${RATE_LIMIT_MAX_REQUESTS} requests per ${RATE_LIMIT_WINDOW_MS / 1000}s` }),
        { status: 429, headers: { ...corsHeaders(request), "Content-Type": "application/json", "Retry-After": String(RATE_LIMIT_WINDOW_MS / 1000) } }
      );
    }

    if (request.method === "HEAD") {
      return new Response(null, { status: 200, headers: corsHeaders(request) });
    }

    const target = reqUrl.searchParams.get("url") || reqUrl.searchParams.get("u");
    const referer = reqUrl.searchParams.get("referer") || reqUrl.searchParams.get("ref") || "";

    // PENCARIAN JUDUL (fitur baru, dipakai panel "Cari Judul" di frontend):
    //   ?action=search&source={baozimh|wmanhua|jjabtoon|koudaimh|jjaptoon|goodtoon|rumanhua|manwang}&q={kata kunci}[&host=...]
    // Mengembalikan daftar SERIES (bukan chapter) supaya hasilnya bisa
    // langsung dibuka lewat alur series picker yang sudah ada:
    //   { source, query, total, results: [{ title, url, cover, author }] }
    // Hanya sumber yang endpoint pencariannya sudah terverifikasi manual yang
    // didukung (baozimh: GET /search?q=, wmanhua: GET /search?query=,
    // jjabtoon: GET /api/webtoons?search=, koudaimh: 2 langkah
    // GET /search lalu GET /search?q=&__searchtoken__=,
    // jjaptoon: GET /search?q=, goodtoon: GET /?s= via goodtoon.top yang
    // redirect otomatis ke domain aktif [fallback translate.goog],
    // rumanhua: POST /s field k= di rumanhua2.com [domain aktif 2026-12;
    // rumanhua.org lama sudah mati]).
    // Manwa SENGAJA tidak disediakan:
    // situsnya memang tidak punya menu pencarian sama sekali (diverifikasi
    // user dari akses langsung + 403 dari probe luar) — daripada
    // mengembalikan hasil palsu/rusak.
    if ((reqUrl.searchParams.get("action") || "").toLowerCase() === "search") {
      return handleSearch(request, reqUrl);
    }

    // Dekripsi gambar chapter Rumanhua source_id==12 (lihat catatan di
    // handler chapter rumanhua): bytes yang diambil terenkripsi AES-128-CBC
    // (kunci sama dengan Manwa), didekripsi di sini lalu disajikan sebagai
    // gambar biasa. Dipakai frontend hanya untuk chapter bertanda
    // image_encrypted; chapter lain lewat generic proxy seperti biasa.
    // Manwang memakai backend + kunci yang sama persis, jadi endpoint ini
    // melayani kedua sumber (validasi host allowlist berlaku sama).
    if ((reqUrl.searchParams.get("action") || "").toLowerCase() === "rumanhua-img") {
      return handleRumanhuaImage(request, reqUrl);
    }

    if (!target) {
      return new Response("Missing ?url=", { status: 400, headers: corsHeaders(request) });
    }

    // URLSearchParams.get() sudah mendecode query parameter sekali.
    // Jangan memanggil decodeURIComponent() lagi: signed URL gambar Koudaimh
    // dapat berisi %2F, %3D, %26, atau signature lain yang akan berubah bila
    // didecode untuk kedua kalinya.
    let targetUrl;
    try {
      targetUrl = new URL(target);
    } catch {
      return new Response("Invalid URL: " + String(target).substring(0, 100), { status: 400, headers: corsHeaders(request) });
    }

    if (!["http:", "https:"].includes(targetUrl.protocol)) {
      return new Response("Only http/https", { status: 400, headers: corsHeaders(request) });
    }

    // HipMH (m.hipmh.com / reader.hipmh.top): API-nya butuh headers khusus
    // (X-Requested-With + Referer) dan URL chapter-nya tidak boleh lewat
    // proxy umum — handleHipmhUrl mengurunginya di sini, sebelum check umum.
    const hipmhResp = await handleHipmhUrl(request, targetUrl);
    if (hipmhResp) return hipmhResp;

    // umum: proteksi SSRF — blok alamat internal terlebih dulu
    const hostname = targetUrl.hostname.toLowerCase();
    if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "0.0.0.0" || hostname === "::1" ||
        /^10\./.test(hostname) || /^192\.168\./.test(hostname) || /^172\.(1[6-9]|2\d|3[01])\./.test(hostname) ||
        hostname.endsWith(".internal") || hostname.endsWith(".local")) {
      return new Response("Forbidden", { status: 403, headers: corsHeaders(request) });
    }

    // umum: proxy dibatasi hanya untuk domain platform yang didukung + CDN gambarnya
    if (!isHostAllowed(hostname)) {
      return new Response(
        JSON.stringify({ error: "Host not allowed", hostname }),
        { status: 403, headers: { ...corsHeaders(request), "Content-Type": "application/json" } }
      );
    }

    // jjaptoon: situs LAMA, tetap hidup (sempat error/down sementara 2 Sep
    // 2026, TAPI itu bukan migrasi permanen — dikonfirmasi user situs ini
    // masih dipakai dan strukturnya TIDAK berubah). Gambar sudah ada
    // langsung di <img src> HTML, jadi kita scrape URL-nya langsung —
    // JANGAN diganti ke JSON API seperti jjabtoon, situs ini beda dan
    // masih HTML-scrape based.
    const jjaptoonMatch = targetUrl.href.match(/^https?:\/\/[^/]*jjaptoon[^/]*\/reader\/(\d+)\/(\d+)/);
    if (jjaptoonMatch) {
      const comicId = jjaptoonMatch[1];
      const chapterId = jjaptoonMatch[2];

      // Domain jjaptoon berubah dari waktu ke waktu (003, 004, 008, dst, dan
      // bisa juga TLD beda). Coba URL asli tempelan user dulu (paling mungkin
      // domain aktif), baru fallback ke domain terakhir yang dikonfirmasi
      // hidup. Update fallback ini kalau domain pindah lagi.
      const urlsToTry = [
        targetUrl.toString(),
        `https://prod.jjaptoon009.com/reader/${comicId}/${chapterId}`,
        `https://prod.jjaptoon010.com/reader/${comicId}/${chapterId}`
      ].filter((v, i, a) => a.indexOf(v) === i);

      let lastError = null;
      let html = null;
      let successUrl = null;

      // Timeout per domain: kalau satu domain jjaptoon sedang mati/lambat,
      // jangan menunggu sampai batas timeout Cloudflare (bisa puluhan detik).
      // Beri 8 detik per percobaan, lalu segera pindah ke domain fallback berikutnya.
      const FETCH_TIMEOUT_MS = 8000;

      for (const url of urlsToTry) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

        try {
          const pageHeaders = new Headers();
          pageHeaders.set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36");
          pageHeaders.set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
          pageHeaders.set("Accept-Language", "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7");
          pageHeaders.set("Referer", new URL(url).origin + "/");

          const pageRes = await safeFetch(url, { method: "GET", headers: pageHeaders, signal: controller.signal });

          if (pageRes.ok) {
            html = await pageRes.text();
            successUrl = url;
            break;
          } else {
            lastError = `HTTP ${pageRes.status} for ${url}`;
          }
        } catch (e) {
          lastError = e.name === "AbortError" ? `Timeout (${FETCH_TIMEOUT_MS}ms) for ${url}` : e.message;
        } finally {
          clearTimeout(timeoutId);
        }
      }

      if (!html) {
        return new Response(
          JSON.stringify({
            error: "Jjaptoon chapter not found",
            detail: lastError || "All URLs failed",
            tried: urlsToTry
          }),
          { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
        );
      }

      const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
      const pageTitle = titleMatch ? titleMatch[1].trim() : "";

      let comicTitle = "";
      let chapterTitle = "";

      if (pageTitle.includes(" - ")) {
        const parts = pageTitle.split(" - ");
        comicTitle = parts[0].trim();
        chapterTitle = parts[1].trim();
      }

      // Gambar di-render langsung di HTML. JANGAN whitelist path CDN
      // tertentu (comics-imported, attachment/scraping, dst) — situs ini
      // sering ganti domain/path CDN gambar tanpa pemberitahuan. Kalau path
      // baru muncul, whitelist lama akan salah membuang semua gambar
      // chapter. Sebaliknya: setiap <img> di halaman ini punya alt text
      // berpola "{judul komik} {judul chapter} {nomor halaman}". Itu ciri
      // konten chapter yang stabil, apa pun domain/path file gambarnya.
      // Logo situs, ikon UI, dsb tidak punya alt text berpola begini, jadi
      // otomatis tersaring.
      const imgTagRegex = /<img\b[^>]*>/gi;
      const allImgTags = html.match(imgTagRegex) || [];

      const comicImages = [];
      let idx = 0;
      for (const tag of allImgTags) {
        const srcMatch = tag.match(/\bsrc="([^"]+)"/i);
        const altMatch = tag.match(/\balt="([^"]*)"/i);
        if (!srcMatch) continue;
        const alt = altMatch ? altMatch[1] : "";
        // Alt konten chapter selalu diakhiri nomor halaman (contoh: "... 182화 1", "... 182화 2")
        if (!/\s\d+$/.test(alt.trim())) continue;
        const rawSrc = srcMatch[1].replace(/&amp;/g, "&");
        const absolute = /^https?:\/\//i.test(rawSrc) ? rawSrc : new URL(rawSrc, successUrl).toString();
        // Situs menyajikan versi ber-watermark di /_reader/{w}/prod-obj/....
        // Untuk unduhan pakai URL raw di CDN (terverifikasi 200 image/jpeg).
        const imgUrl = absolute.replace(/^https?:\/\/[^/]+/, "https://image-e9a3dae.jjaptoon.net")
          .replace(/\/_reader\/\d+(?:\/r2)?(?:\/tile\/\d+)?(?:\/info)?(?=\/prod-obj\/)/, "");
        idx++;
        comicImages.push({ page: idx, url: imgUrl, alt });
      }

      if (comicImages.length === 0) {
        return new Response(
          JSON.stringify({
            error: "No comic images found in jjaptoon chapter page",
            note: "Expected <img alt=\"...{page number}\"> tags matching the chapter's page numbering. The site may have changed its markup entirely (not just the CDN path).",
            debug: { chapterId, comicTitle, chapterTitle, pageTitle, url: successUrl, totalImgTagsFound: allImgTags.length }
          }),
          { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
        );
      }

      // GUARD lazy-load (2026-12): situs mengganti reader ke Nuxt yang hanya
      // me-SSR halaman PERTAMA — setiap <img> konten berikutnya di-load via
      // JS + signed URL visitsign (mirip protokol app TrialFetch). Scrape SSR
      // jadi hanya menangkap 1 dari N halaman. Daripada diam-diam membalas
      // "1 gambar" (hasil unduhan rusak), balikan error eksplisit. Terverifikasi
      // live: reader/78/1, /78/2, /1779/1, /6304/1 semuanya SSR 1 img + __NUXT__.
      if (/__NUXT__/.test(html) && comicImages.length < 10) {
        return new Response(
          JSON.stringify({
            error: "Jjaptoon reader kini lazy-load; hanya halaman pertama ada di HTML",
            note: "Situs mengganti reader ke Nuxt yang memuat halaman lewat JS + signed URL (protokol visitsign), bukan SSR penuh. Scrape hanya menangkap " + comicImages.length + " halaman. Sumber Jjaptoon nonaktif di web sejak Nov 2026 - buka lewat aplikasi TrialFetch (mengikuti protokol visitsign) atau pakai sumber lain.",
            debug: { chapterId, comicId, comicTitle, chapterTitle, url: successUrl, imagesFound: comicImages.length, nuxtLazyReader: true }
          }),
          { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
        );
      }

      const result = {
        source: "jjaptoon",
        chapter_id: parseInt(chapterId),
        comic_title: comicTitle,
        chapter_title: chapterTitle,
        page_title: pageTitle,
        total_images: comicImages.length,
        images: comicImages.map((img) => ({
          page: img.page,
          url: img.url,
          alt: img.alt
        }))
      };

      return new Response(JSON.stringify(result, null, 2), {
        status: 200,
        headers: { ...corsHeaders(request), "Content-Type": "application/json" }
      });
    }

    // jjabtoon: situs BEDA yang ditemukan terpisah dari jjaptoon (bukan
    // situs pengganti — keduanya hidup berdampingan, dikonfirmasi user 2
    // Sep 2026). Punya REST JSON API bersih di /api/episodes/{id} — TIDAK
    // perlu scrape HTML <img alt> seperti jjaptoon. Path URL chapter-nya
    // /episodes/{id} (beda dari jjaptoon yang /chapters/{id}). Diberi label
    // source "jjabtoon" sendiri, TIDAK dicampur dengan "jjaptoon" lagi.
    const jjabtoonMatch = targetUrl.href.match(/^https?:\/\/[^/]*jjabtoon[^/]*\/episodes\/(\d+)/);
    if (jjabtoonMatch) {
      const episodeId = jjabtoonMatch[1];

      // Domain jjabtoon bernomor (jjabtoon001.com, dst) dan bisa berubah
      // dari waktu ke waktu. Coba origin dari URL asli dulu (paling mungkin
      // domain yang sedang aktif untuk user), baru fallback ke
      // jjabtoon001.com kalau gagal — bukan hardcode satu nomor saja,
      // supaya tahan kalau nomor default berubah lagi nanti.
      const origin = targetUrl.origin;
      const apiUrlsToTry = [
        `${origin}/api/episodes/${episodeId}`,
        `https://jjabtoon002.com/api/episodes/${episodeId}`,
        `https://jjabtoon004.com/api/episodes/${episodeId}`,
        `https://jjabtoon001.com/api/episodes/${episodeId}`
      ].filter((v, i, a) => a.indexOf(v) === i);

      // Timeout per domain: kalau satu domain jjabtoon sedang mati/lambat,
      // jangan menunggu sampai batas timeout Cloudflare. Beri 8 detik per
      // percobaan, lalu segera pindah ke fallback berikutnya.
      const FETCH_TIMEOUT_MS = 8000;

      let lastError = null;
      let apiData = null;
      let successUrl = null;

      for (const apiUrl of apiUrlsToTry) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

        try {
          const apiHeaders = new Headers();
          apiHeaders.set("Accept", "application/json, text/plain, */*");
          apiHeaders.set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36");
          apiHeaders.set("Referer", new URL(apiUrl).origin + "/");

          const apiRes = await safeFetch(apiUrl, { method: "GET", headers: apiHeaders, signal: controller.signal });

          if (apiRes.ok) {
            const json = await apiRes.json();
            if (json && json.success && json.data) {
              apiData = json.data;
              successUrl = apiUrl;
              break;
            } else {
              lastError = `API returned success=false or missing data for ${apiUrl}`;
            }
          } else {
            lastError = `HTTP ${apiRes.status} for ${apiUrl}`;
          }
        } catch (e) {
          lastError = e.name === "AbortError" ? `Timeout (${FETCH_TIMEOUT_MS}ms) for ${apiUrl}` : e.message;
        } finally {
          clearTimeout(timeoutId);
        }
      }

      if (!apiData) {
        return new Response(
          JSON.stringify({
            error: "Jjabtoon chapter not found",
            detail: lastError || "All API URLs failed",
            tried: apiUrlsToTry
          }),
          { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
        );
      }

      // API sudah kasih images terurut sortOrder ascending — tidak perlu
      // sorting ulang. comic_title tidak tersedia langsung di respons
      // episode (cuma webtoonId, tanpa nama komiknya) — chapter_title
      // dipakai episodeNo/title yang memang ada di sini.
      const images = apiData.images || [];

      if (images.length === 0) {
        return new Response(
          JSON.stringify({
            error: "No images found in jjabtoon episode API response",
            note: "API responded successfully but data.images is empty. The site may have changed its API shape.",
            debug: { episodeId, url: successUrl, apiKeys: Object.keys(apiData) }
          }),
          { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
        );
      }

      const sortedImages = [...images].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
      const chapterTitle = apiData.title || (apiData.episodeNo != null ? `${apiData.episodeNo}화` : `Episode ${episodeId}`);

      const result = {
        source: "jjabtoon",
        chapter_id: parseInt(episodeId),
        comic_title: "",
        chapter_title: chapterTitle,
        webtoon_id: apiData.webtoonId,
        episode_no: apiData.episodeNo,
        total_images: sortedImages.length,
        images: sortedImages.map((img, i) => ({
          page: i + 1,
          url: img.url
        }))
      };

      return new Response(JSON.stringify(result, null, 2), {
        status: 200,
        headers: { ...corsHeaders(request), "Content-Type": "application/json" }
      });
    }

    // GoodToon: tema WordPress Madara — HTML server-side render biasa,
    // TIDAK ada JSON API untuk chapter (beda dari jjabtoon). Gambar
    // di-lazyload lewat atribut data-src (bukan src langsung), jadi harus
    // ambil dari data-src, bukan src. URL chapter TIDAK konsisten satu
    // pola: kadang /{nomor}/ polos (misal /58/), kadang /chapter-{nomor}/
    // (misal /chapter-56/) — dikonfirmasi dari network capture user, kedua
    // pola ini hidup berdampingan di comic yang sama. Regex path menerima
    // keduanya sekaligus.
    const goodtoonMatch = targetUrl.href.match(/^https?:\/\/[^/]*goodtoon[^/]*\/manga\/([^/?#]+)\/(?:chapter-)?(\d+)\/?(?:[?#].*)?$/);
    if (goodtoonMatch) {
      const comicSlug = goodtoonMatch[1];
      const chapterNum = goodtoonMatch[2];

      const pageHeaders = new Headers();
      pageHeaders.set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36");
      pageHeaders.set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
      pageHeaders.set("Accept-Language", "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7");
      pageHeaders.set("Referer", targetUrl.origin + "/");

      try {
        let html;
        try {
          html = await fetchGoodtoonHtml(targetUrl.toString(), pageHeaders);
        } catch (e) {
          // HTML chapter besar & sering kena 429 di Jina. Versi markdown
          // jauh lebih kecil tapi tetap memuat semua URL gambar.
          const mdUrl = "https://r.jina.ai/http://" + targetUrl.href.replace(/^https?:\/\//, "");
          let mdRes = null;
          for (let attempt = 0; attempt < 3; attempt++) {
            try {
              mdRes = await safeFetch(mdUrl + (attempt ? "?_t=" + Date.now() : ""), {
                method: "GET", headers: new Headers({ "User-Agent": "Mozilla/5.0" })
              });
              if (mdRes.ok) break;
            } catch (_) { mdRes = null; }
            await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
          }
          if (!mdRes || !mdRes.ok) throw e;
          const md = await mdRes.text();
          const urls = [...new Set([...md.matchAll(/https:\/\/img\.goodtoon[^"'\s)]+/g)].map((m) => m[0]))];
          if (!urls.length) throw e;
          const titleM = md.match(/^Title:\s*(.+)$/m);
          const safeTitle = titleM ? titleM[1].replace(/</g, "&lt;").replace(/>/g, "&gt;") : "";
          html = `<title>${safeTitle}</title>` +
            urls.map((u) => `<img class="wp-manga-chapter-img" data-src="${u}">`).join("");
        }

        const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
        const pageTitle = titleMatch ? titleMatch[1].trim() : "";

        let comicTitle = "";
        let chapterTitle = "";
        if (pageTitle.includes(" - ")) {
          const parts = pageTitle.split(" - ");
          comicTitle = parts[0].trim();
          chapterTitle = parts[1].trim();
        } else {
          chapterTitle = pageTitle;
        }

        // Gambar chapter di-lazyload: URL asli ada di data-src, bukan src.
        // Class wp-manga-chapter-img dikonfirmasi cuma dipakai untuk gambar
        // konten chapter (bukan logo/ikon situs) — lihat verifikasi manual
        // di sampel chapter 58 (141 gambar, semua dari domain img.goodtoon*
        // yang sama, tidak ada gambar decoy tercampur).
        const imgTagRegex = /<img\b[^>]*class="[^"]*\bwp-manga-chapter-img\b[^"]*"[^>]*>/gi;
        const allImgTags = html.match(imgTagRegex) || [];

        const comicImages = [];
        for (const tag of allImgTags) {
          const srcMatch = tag.match(/\bdata-src="([^"]+)"/i);
          if (!srcMatch) continue;
          comicImages.push(srcMatch[1]);
        }

        if (comicImages.length === 0) {
          return new Response(
            JSON.stringify({
              error: "No comic images found in goodtoon chapter page",
              note: "Expected <img class=\"...wp-manga-chapter-img...\" data-src=\"...\"> tags. The site may have changed its markup (e.g. switched away from lazyload, or renamed the class).",
              debug: { comicSlug, chapterNum, comicTitle, chapterTitle, pageTitle, totalImgTagsFound: allImgTags.length }
            }),
            { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
          );
        }

        const result = {
          source: "goodtoon",
          chapter_id: parseInt(chapterNum),
          comic_slug: comicSlug,
          comic_title: comicTitle,
          chapter_title: chapterTitle,
          page_title: pageTitle,
          total_images: comicImages.length,
          images: comicImages.map((url, i) => ({ page: i + 1, url }))
        };

        return new Response(JSON.stringify(result, null, 2), {
          status: 200,
          headers: { ...corsHeaders(request), "Content-Type": "application/json" }
        });
      } catch (err) {
        return new Response(JSON.stringify({ error: "goodtoon chapter fetch failed", detail: err.message }), { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      }
    }
    // Halaman series (Livewire/PHP, server-side rendered) menampilkan SEMUA
    // chapter langsung di satu halaman HTML — sudah diverifikasi manual
    // pakai sampel 49 chapter dan 193 chapter, keduanya cocok persis dengan
    // jumlah "총 N화" yang tertulis di halaman, tanpa pagination/load-more
    // dan tanpa duplikat. Tiap chapter link berpola:
    //   <a href="/chapters/{id}" data-chapter-list-id="{id}" ...>
    //     ...<p class="truncate text-sm font-black text-zinc-100">{judul}</p>
    // Domain jjaptoon sering berganti (003, 005, dst, dan bisa juga TLD
    // beda) — dicocokkan lewat pola generik yang sama dengan handler
    // chapter di atas, bukan hardcode satu domain.
    //
    // Catatan: format judul chapter TIDAK seragam (kadang pakai judul komik
    // di depan, kadang cuma nomor, kadang ada prefix angka lama seperti
    // "0037 - 37화 : ..."), tapi semua format itu tetap punya digit yang
    // konsisten dengan nomor chapter aslinya, jadi tidak perlu normalisasi
    // khusus di sini — biarkan title apa adanya, ekstraksi nomor (kalau
    // dibutuhkan fitur rentang) sudah ditangani generik di sisi frontend.
    const jjaptoonSeriesMatch = targetUrl.href.match(/^https?:\/\/[^/]*jjaptoon[^/]*\/comics\/(\d+)/);
    if (jjaptoonSeriesMatch) {
      const comicId = jjaptoonSeriesMatch[1];

      const pageHeaders = new Headers();
      pageHeaders.set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36");
      pageHeaders.set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
      pageHeaders.set("Accept-Language", "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7");
      pageHeaders.set("Referer", targetUrl.origin + "/");

      try {
        const pageRes = await safeFetch(targetUrl.toString(), { method: "GET", headers: pageHeaders });
        if (!pageRes.ok) throw new Error(`HTTP ${pageRes.status}`);
        const html = await pageRes.text();
        const origin = targetUrl.origin;

        // Jalur utama: API itemlist resmi (semua halaman). Fallback: payload
        // Nuxt (maks 100 chapter). Regex lama `/chapters/{id}` sudah tidak
        // cocok dengan markup live (daftar dirender dari data, URL /reader/).
        let chapters = [];
        let chaptersVia = "api";
        try {
          chapters = await jjapFetchChapters(origin, html, comicId);
        } catch {
          chapters = [];
        }
        if (chapters.length === 0) {
          chapters = jjapNuxtChapters(html, origin, comicId);
          chaptersVia = "nuxt";
        }

        if (chapters.length === 0) {
          return new Response(
            JSON.stringify({
              error: "No chapters found in jjaptoon series page",
              note: "API itemlist (sign+AES) dan payload Nuxt tidak menghasilkan chapter. Protokol situs mungkin berubah.",
              debug: { comicId }
            }),
            { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
          );
        }

        // Cover: halaman series tidak punya tag og:image — heuristik yang
        // terverifikasi: gambar /attachment/scraping/ yang paling sering
        // muncul adalah poster komiknya (di-render 2×: background + poster),
        // sedangkan logo/ikon platform hanya 1× dan beda path. Best-effort:
        // kalau tidak ketemu, cover dikosongkan (frontend tampilkan placeholder).
        let seriesCover = "";
        try {
          const imgUrls = [...html.matchAll(/<img[^>]*src="([^"]+)"/gi)].map((x) => x[1]);
          const freq = new Map();
          for (const u of imgUrls) {
            if (!u.includes("/attachment/scraping/")) continue;
            freq.set(u, (freq.get(u) || 0) + 1);
          }
          let bestCount = 1;
          for (const [u, n] of freq) {
            if (n > bestCount) { bestCount = n; seriesCover = u; }
          }
        } catch {}

        return new Response(JSON.stringify({
          source: "jjaptoon",
          type: "series",
          comic_id: comicId,
          cover: seriesCover,
          chapters_via: chaptersVia,
          total_chapters: chapters.length,
          chapters
        }, null, 2), { status: 200, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      } catch (err) {
        return new Response(JSON.stringify({ error: "jjaptoon series fetch failed", detail: err.message }), { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      }
    }

    // jjabtoon: URL SERIES (bukan chapter), situs BEDA dari jjaptoon (lihat
    // catatan lengkap di handler chapter jjabtoon di atas). Punya REST JSON
    // API bersih — TIDAK perlu scrape HTML. Path series-nya /webtoons/{id}
    // (beda dari jjaptoon yang /comics/{id}). Dua panggilan API dibutuhkan:
    // metadata series (/api/webtoons/{id}) dan daftar episode
    // (/api/webtoons/{id}/episodes) — dikonfirmasi lewat network capture
    // manual, list episode dari API sudah terurut terbaru->terlama
    // (episodeNo turun), tidak perlu sorting ulang.
    const jjabtoonSeriesMatch = targetUrl.href.match(/^https?:\/\/[^/]*jjabtoon[^/]*\/webtoons\/(\d+)/);
    if (jjabtoonSeriesMatch) {
      const webtoonId = jjabtoonSeriesMatch[1];
      const origin = targetUrl.origin;

      const apiHeaders = new Headers();
      apiHeaders.set("Accept", "application/json, text/plain, */*");
      apiHeaders.set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36");
      apiHeaders.set("Referer", origin + "/");

      try {
        const [metaRes, episodesRes] = await Promise.all([
          safeFetch(`${origin}/api/webtoons/${webtoonId}`, { method: "GET", headers: apiHeaders }),
          safeFetch(`${origin}/api/webtoons/${webtoonId}/episodes`, { method: "GET", headers: apiHeaders })
        ]);

        if (!metaRes.ok) throw new Error(`HTTP ${metaRes.status} on webtoon metadata`);
        if (!episodesRes.ok) throw new Error(`HTTP ${episodesRes.status} on episode list`);

        const metaJson = await metaRes.json();
        const episodesJson = await episodesRes.json();

        if (!metaJson || !metaJson.success || !metaJson.data) {
          throw new Error("webtoon metadata API returned success=false or missing data");
        }
        if (!episodesJson || !episodesJson.success || !Array.isArray(episodesJson.data)) {
          throw new Error("episode list API returned success=false or missing data array");
        }

        const meta = metaJson.data;
        const episodes = episodesJson.data;

        if (episodes.length === 0) {
          return new Response(
            JSON.stringify({
              error: "No chapters found in jjabtoon episode list API",
              note: "API responded successfully but data array is empty. The site may have changed its API shape.",
              debug: { webtoonId }
            }),
            { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
          );
        }

        const chapters = episodes.map((ep) => ({
          chapter_id: ep.id,
          chapter_title: ep.title || (ep.episodeNo != null ? `${ep.episodeNo}화` : `Episode ${ep.id}`),
          // episodeNo = nomor urut resmi API. Judul episode tidak bisa
          // diandalkan: bisa tanpa angka ("결정") atau memuat angka lain
          // ("선택받지 못한 자(2)").
          chapter_num: typeof ep.episodeNo === "number" && Number.isFinite(ep.episodeNo) ? ep.episodeNo : null,
          url: `${origin}/episodes/${ep.id}`
        }));

        return new Response(JSON.stringify({
          source: "jjabtoon",
          type: "series",
          comic_title: meta.title || "",
          cover: meta.thumbnailUrl || "",
          author: meta.authorName || "",
          status: meta.isCompleted ? "completed" : "ongoing",
          webtoon_id: webtoonId,
          total_chapters: chapters.length,
          chapters
        }, null, 2), { status: 200, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      } catch (err) {
        return new Response(JSON.stringify({ error: "jjabtoon series fetch failed", detail: err.message }), { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      }
    }

    // GoodToon: URL SERIES (bukan chapter). Tema Madara TIDAK menaruh daftar
    // chapter di HTML halaman series langsung — daftar chapter di-load lewat
    // endpoint AJAX terpisah (POST {origin}/manga/{slug}/ajax/chapters/?t=1),
    // dikonfirmasi dari network capture user. Response-nya HTML fragment
    // (bukan JSON!), tetap perlu di-scrape tapi dari fragment yang jauh
    // lebih kecil & bersih daripada halaman utama. List sudah terurut
    // terbaru->terlama dan sudah lengkap dalam satu response (tombol
    // "더보기"/load-more di akhir fragment ternyata kosmetik saja — total
    // <li class="wp-manga-chapter"> yang muncul sudah cocok dengan jumlah
    // chapter asli, diverifikasi manual pakai sampel 58 chapter).
    //
    // Method HARUS POST dengan header X-Requested-With: XMLHttpRequest,
    // kalau tidak Madara akan balas halaman HTML penuh atau reject —
    // dikonfirmasi lewat requestHeaders di network capture.
    //
    // URL chapter dalam fragment ini TIDAK konsisten satu pola (kadang
    // /{nomor}/, kadang /chapter-{nomor}/) — sama seperti yang sudah
    // ditangani goodtoonMatch di atas, jadi cukup dipakai apa adanya dari
    // href tanpa perlu normalisasi ulang di sini.
    const goodtoonSeriesMatch = targetUrl.href.match(/^https?:\/\/[^/]*goodtoon[^/]*\/manga\/([^/?#]+)\/?(?:[?#].*)?$/);
    if (goodtoonSeriesMatch) {
      const comicSlug = goodtoonSeriesMatch[1];
      const origin = targetUrl.origin;
      const ajaxUrl = `${origin}/manga/${comicSlug}/ajax/chapters/?t=1`;

      const ajaxHeaders = new Headers();
      ajaxHeaders.set("Accept", "*/*");
      ajaxHeaders.set("X-Requested-With", "XMLHttpRequest");
      ajaxHeaders.set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36");
      ajaxHeaders.set("Referer", targetUrl.toString());

      // Metadata series (cover, author, status) HANYA ada di halaman utama
      // series, TIDAK ada di fragment AJAX chapter list — jadi dua request
      // paralel dibutuhkan: satu untuk fragment chapter, satu untuk halaman
      // utama (metadata).
      const pageHeaders = new Headers();
      pageHeaders.set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36");
      pageHeaders.set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
      pageHeaders.set("Referer", origin + "/");

      try {
        const pageHtml = await fetchGoodtoonHtml(targetUrl.toString(), pageHeaders);
        let chaptersHtml = "";
        try {
          // POST adalah bentuk asli endpoint Madara.
          const ajaxRes = await safeFetch(ajaxUrl, { method: "POST", headers: ajaxHeaders });
          if (!ajaxRes.ok) throw new Error(`HTTP ${ajaxRes.status}`);
          chaptersHtml = await ajaxRes.text();
        } catch (postErr) {
          // Endpoint yang sama membalas GET ?t=1 dengan fragment IDENTIK
          // (terverifikasi live 2026-12: 200, isi sama dengan POST) — dan
          // lewat fetchGoodtoonHtml ia ikut dapat fallback translate.goog
          // saat egress langsung diblokir 403.
          try {
            chaptersHtml = await fetchGoodtoonHtml(ajaxUrl, ajaxHeaders, "GET");
          } catch (getErr) {
            // AJAX total diblokir: daftar chapter ada di <option
            // value="..."> pada halaman chapter terbaru.
            const latestM = pageHtml.match(/class="btn-latest-ep"[^>]*href="([^"]+)"/i) ||
                            pageHtml.match(/href="([^"]+)"[^>]*class="btn-latest-ep"/i);
            const fallbackUrl = latestM ? latestM[1] : targetUrl.toString();
            const chapHtml = await fetchGoodtoonHtml(fallbackUrl, pageHeaders);
            const optRe = /<option value="([^"]+)"[^>]*>([^<]*)<\/option>/gi;
            let om;
            const opts = [];
            while ((om = optRe.exec(chapHtml)) !== null) {
              if (om[1].includes("/manga/")) {
                opts.push(`<a href="${om[1]}">${om[2].trim()}</a>`);
              }
            }
            chaptersHtml = opts.join("\n");
          }
        }

        const chapterLinkRe = /<a href="([^"]+)">\s*(?:<span class="up-badge-inline">UP<\/span>)?([^<]*)<\/a>/g;
        const chapters = [];
        let m;
        while ((m = chapterLinkRe.exec(chaptersHtml)) !== null) {
          const [, chapterUrl, rawTitle] = m;
          // href chapter GoodToon berpola /manga/{slug}/{nomor}/ atau
          // /manga/{slug}/chapter-{nomor}/ — dipakai buat chapter_id numerik.
          // Toleran query/fragment di akhir href (?x=1, #anchor).
          const idMatch = chapterUrl.match(/\/(?:chapter-)?(\d+)\/?(?:[?#].*)?$/);
          if (!idMatch) continue;
          chapters.push({
            chapter_id: parseInt(idMatch[1]),
            // Nomor chapter = nomor di URL (/manga/{slug}/{n}/ atau
            // /chapter-{n}/); live: id 336..1 sejajar dengan urutan chapter.
            chapter_num: parseInt(idMatch[1]),
            chapter_title: rawTitle.trim(),
            url: chapterUrl
          });
        }

        if (chapters.length === 0) {
          return new Response(
            JSON.stringify({
              error: "No chapters found in goodtoon ajax chapter list",
              note: "Expected <li class=\"wp-manga-chapter\"><a href=\"...\">...</a></li> entries. The site may have changed its markup or the ajax endpoint.",
              debug: { comicSlug, ajaxUrl }
            }),
            { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
          );
        }

        // Metadata dari halaman utama (opsional — kalau gagal, tetap balas
        // daftar chapter tanpa metadata daripada gagal total).
        let comicTitle = "";
        let cover = "";
        let author = "";
        let status = "";

        if (pageHtml) {
          const titleMatch = pageHtml.match(/<h1 class="summary-title">([^<]+)<\/h1>/i);
          if (titleMatch) comicTitle = titleMatch[1].trim();

          const coverMatch = pageHtml.match(/<div class="manga-summary-cover">[\s\S]*?<img src="([^"]+)"/i);
          if (coverMatch) cover = coverMatch[1];

          const authorMatch = pageHtml.match(/<span class="author-text">([^<]+)<\/span>/i);
          if (authorMatch) author = authorMatch[1].trim();

          const statusMatch = pageHtml.match(/<span class="meta-value">([^<]+)<\/span>/i);
          if (statusMatch) {
            const rawStatus = statusMatch[1].trim();
            // "연재중" (ongoing) / "완결" (completed) — sejauh ini cuma dua
            // nilai yang teramati, nilai lain dibiarkan apa adanya kalau
            // situs menambah status baru nanti.
            status = rawStatus === "완결" ? "completed" : rawStatus === "연재중" ? "ongoing" : rawStatus;
          }
        }

        return new Response(JSON.stringify({
          source: "goodtoon",
          type: "series",
          comic_slug: comicSlug,
          comic_title: comicTitle,
          cover,
          author,
          status,
          total_chapters: chapters.length,
          chapters
        }, null, 2), { status: 200, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      } catch (err) {
        return new Response(JSON.stringify({ error: "goodtoon series fetch failed", detail: err.message }), { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      }
    }

    // baozimh/twmanga: chapter diakses lewat www.twmanga.com, tapi datanya diambil dari appgb3.baozimh.com pakai header app khusus
    const baoziMatch = targetUrl.href.match(/(?:twmanga\.com|baozimh\.com)\/(?:comic\/chapter|baozimhapp\/comic\/chapter)\/([^/]+)\/([^/?#]+)\.html/);
    if (baoziMatch) {
      const comicSlug = baoziMatch[1];
      const chapterFile = baoziMatch[2];

      // Baozi merotasi host app-nya secara RANDOM per-chapter, bukan sekadar
      // 1-2 host tetap — dikonfirmasi lewat observasi lintas kategori
      // (manhua mainland, manga, manhwa, komik barat) per 24 Agustus 2026.
      // Kombinasi yang aktif: nomor subdomain 1-3 × dua domain inti
      // (baozimh.com, bzmgapp.com) = 6 kandidat. Dicoba berurutan (fallback
      // chain), bukan paralel, supaya tidak boros request kalau kandidat
      // pertama sudah berhasil.
      // URUTAN 20 Sep 2026: baozimh.com DULU, bzmgapp.com belakangan.
      // Alasannya: sertifikat TLS yang disajikan host appgb*.bzmgapp.com
      // saat ini hanya CN=*.baozimh.com (tanpa SAN bzmgapp), sehingga fetch
      // dengan verifikasi TLS strict (seperti di Cloudflare Workers) selalu
      // gagal untuk ketiga host bzmgapp — diverifikasi langsung via curl
      // (strict => 000/TLS error, insecure -k => 200). Kalau sertifikatnya
      // diperbaiki di masa depan, kandidat bzmgapp otomatis bisa menang lagi
      // tanpa perubahan kode, tapi untuk sekarang menaruhnya di depan hanya
      // membuang 3x percobaan gagal sebelum sampai ke host yang hidup.
      // PENTING: Referer di bawah SENGAJA TIDAK ikut mengikuti kandidat
      // mana yang dipakai — app resmi tetap kirim Referer ke host generik
      // "appgb.baozimh.com" (tanpa angka) apa pun kombinasi yang berhasil,
      // jadi jangan disamakan otomatis.
      // Kalau nanti nomor subdomain lain (mis. appgb4) mulai kelihatan di
      // network capture, cukup tambahkan ke BAOZI_APP_SUBDOMAIN_NUMBERS —
      // APPGB_HOST_RE di atas sudah general (appgb\d*) jadi allowlist tidak
      // perlu ikut diubah.
      const BAOZI_APP_SUBDOMAIN_NUMBERS = [1, 2, 3];
      const BAOZI_APP_CORE_DOMAINS = ["baozimh.com", "bzmgapp.com"];
      const BAOZI_APP_HOST_CANDIDATES = BAOZI_APP_CORE_DOMAINS.flatMap((domain) =>
        BAOZI_APP_SUBDOMAIN_NUMBERS.map((n) => `appgb${n}.${domain}`)
      );

      // Kredensial app baozimh: diambil dari environment bila ada
      // (Settings > Variables and Secrets), fallback ke nilai bawaan yang
      // terbaca dari worker baozi-downloader lama. Env selalu menang supaya
      // rotasi kredensial tidak butuh deploy ulang kode.
      // CATATAN: device-code di bawah dipakai BERSAMA semua pengguna worker
      // ini — kalau Baozi me-rate-limit/memblokirnya, isi env var dengan
      // kredensial segar (atau putar beberapa worker) tanpa ubah kode.
      const BAOZI_DEFAULTS = {
        BAOZI_APP_ID: "cn.sts.xiaoyun.ordermeals",
        BAOZI_DEVICE_CODE: "6ca052067aa9833084daaa6ffeba0913",
        BAOZI_DEVICE_ID: "RKQ1.201217.002",
        BAOZI_USER_AGENT: "baozimh_android/1.0.31/gb/adset",
        BAOZI_APP_VERSION: "1.0.31"
      };
      const baoziEnv = (key) => (env && env[key]) || BAOZI_DEFAULTS[key];

      const baoziHeaders = new Headers();
      baoziHeaders.set("Referer", "https://appgb.baozimh.com/");
      baoziHeaders.set("app-id", baoziEnv("BAOZI_APP_ID"));
      baoziHeaders.set("device-code", baoziEnv("BAOZI_DEVICE_CODE"));
      baoziHeaders.set("device-id", baoziEnv("BAOZI_DEVICE_ID"));
      baoziHeaders.set("user-agent", baoziEnv("BAOZI_USER_AGENT"));
      baoziHeaders.set("app-version", baoziEnv("BAOZI_APP_VERSION"));
      baoziHeaders.set("Accept-Encoding", "gzip");
      baoziHeaders.set("Connection", "Keep-Alive");

      // apiUrl dibangun per-kandidat di dalam loop fallback di bawah, bukan
      // nilai tunggal — lihat catatan BAOZI_APP_HOST_CANDIDATES di atas.
      let apiRes = null;
      let lastFetchErr = null;
      for (const candidateHost of BAOZI_APP_HOST_CANDIDATES) {
        const candidateUrl = `https://${candidateHost}/baozimhapp/comic/chapter/${comicSlug}/${chapterFile}.html`;
        try {
          const res = await safeFetch(candidateUrl, { method: "GET", headers: baoziHeaders });
          if (res.ok) { apiRes = res; break; }
          lastFetchErr = new Error(`HTTP ${res.status} dari ${candidateHost}`);
        } catch (e) {
          lastFetchErr = e;
        }
      }
      if (!apiRes) {
        return new Response(
          JSON.stringify({
            error: "Semua kandidat host app Baozi gagal",
            detail: lastFetchErr ? lastFetchErr.message : "unknown",
            candidatesTried: BAOZI_APP_HOST_CANDIDATES
          }),
          { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" } }
        );
      }

      try {
        const html = await apiRes.text();

        const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
        const pageTitle = titleMatch ? titleMatch[1].trim() : "";
        const titleParts = pageTitle.split(" - ");
        const chapterTitle = titleParts[0]?.trim() || "";
        const comicTitle = titleParts[1]?.trim() || "";

        const imgRegex = /<img\b[^>]*\bclass="comic-contain__item"[^>]*>/gi;
        const imgTags = html.match(imgRegex) || [];

        const comicImages = imgTags.map((tag, idx) => {
          const srcMatch = tag.match(/data-src="([^"]+)"/i);
          const idxMatch = tag.match(/data-index="(\d+)"/i);
          const wMatch = tag.match(/data-w="(\d+)"/i);
          const hMatch = tag.match(/data-h="(\d+)"/i);
          return {
            page: idxMatch ? parseInt(idxMatch[1]) + 1 : idx + 1,
            url: srcMatch ? srcMatch[1] : null,
            width: wMatch ? parseInt(wMatch[1]) : null,
            height: hMatch ? parseInt(hMatch[1]) : null
          };
        }).filter(img => img.url);

        if (comicImages.length === 0) {
          return new Response(
            JSON.stringify({
              error: "No comic images found in baozimh chapter page",
              note: "Expected <img class=\"comic-contain__item\" data-src=\"...\"> tags. The site may have changed its markup.",
              debug: { comicSlug, chapterFile, pageTitle, hostUsed: apiRes.url }
            }),
            { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
          );
        }

        return new Response(JSON.stringify({
          source: "baozimh",
          comic_slug: comicSlug,
          chapter_file: chapterFile,
          comic_title: comicTitle,
          chapter_title: chapterTitle,
          page_title: pageTitle,
          total_images: comicImages.length,
          images: comicImages
        }, null, 2), { status: 200, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      } catch (err) {
        return new Response(JSON.stringify({ error: "Baozimh failed", detail: err.message }), { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      }
    }

    // baozimh: URL SERIES (bukan chapter). Halaman series adalah AMP page
    // yang server-side rendered, jadi daftar chapter sudah langsung ada di
    // HTML, tidak perlu API terpisah seperti wmanhua. Tiap link chapter
    // berpola:
    //   /user/page_direct?comic_id={slug}&section_slot={S}&chapter_slot={C}
    // yang mengarah ke halaman chapter format:
    //   twmanga.com/comic/chapter/{slug}/{S}_{C}.html
    // (sudah dikenali handler chapter di atas, yang otomatis redirect ke
    // app.baozimh.com — jadi tidak perlu khawatir soal chapter panjang
    // terpotong per 50 gambar, itu cuma masalah kalau scraping twmanga
    // langsung tanpa lewat app.baozimh.com).
    //
    // PENTING: HTML-nya merender link chapter DUA KALI (kemungkinan preview
    // "chapter terbaru" + daftar lengkap), jadi WAJIB dedupe berdasarkan
    // (section_slot, chapter_slot) sebelum dipakai, dan diurutkan ulang
    // secara eksplisit (bukan andalkan urutan HTML apa adanya, yang
    // ternyata tidak selalu strictly berurutan) — sudah diverifikasi
    // manual pakai sampel 402-chapter, hasilnya tetap benar setelah
    // dedupe+sort meski HTML mentahnya berantakan.
    const baoziSeriesMatch = targetUrl.href.match(/^https?:\/\/(?:www\.)?(?:baozimh\.com|twmanga\.com)\/comic\/([^/?#]+)\/?(?:[?#].*)?$/i);
    if (baoziSeriesMatch) {
      const comicSlug = baoziSeriesMatch[1];

      const pageHeaders = new Headers();
      pageHeaders.set("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36");
      pageHeaders.set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
      pageHeaders.set("Referer", "https://www.baozimh.com/");

      // KOREKSI: www.baozimh.com memberlakukan gatekeeper challenge
      // (HTTP 403 {"error":"challenge_required"}) untuk fetch server-side —
      // terverifikasi: homepage, /search, dan /comic/{slug} semua ditolak
      // walau UA diganti. Solusinya: halaman series yang SAMA (struktur AMP
      // identik, regex chapter di bawah cocok 1:1) dilayani tanpa challenge
      // oleh www.twmanga.com — jadi itu dicoba DULU. baozimh.com tetap
      // disimpan sebagai fallback kalau challenge-nya dicabut nanti.
      // (Catatan: host app appgb*.baozimh.com memang tidak di-challenge,
      // tapi halaman series-nya ber-markup beda sehingga tidak bisa dipakai
      // sebagai fallback drop-in — hanya twmanga yang struktur HTML-nya sama.)
      const seriesCandidates = [
        { url: `https://www.twmanga.com/comic/${comicSlug}`, referer: "https://www.twmanga.com/" },
        { url: `https://www.baozimh.com/comic/${comicSlug}`, referer: "https://www.baozimh.com/" }
      ];

      let pageRes = null;
      let lastSeriesErr = null;
      for (const candidate of seriesCandidates) {
        try {
          const headers = new Headers(pageHeaders);
          headers.set("Referer", candidate.referer);
          const res = await safeFetch(candidate.url, { method: "GET", headers });
          if (res.ok) { pageRes = res; break; }
          if (res.body) { try { await res.body.cancel(); } catch {} }
          lastSeriesErr = new Error(`HTTP ${res.status} dari ${candidate.url}`);
        } catch (e) {
          lastSeriesErr = e;
        }
      }
      if (!pageRes) throw lastSeriesErr || new Error("Semua kandidat halaman series gagal");

      try {
        const html = await pageRes.text();

        const chapterLinkRe = /href="\/user\/page_direct\?comic_id=([^&]+)&amp;section_slot=(\d+)&amp;chapter_slot=(\d+)"[^>]*class="comics-chapters__item"[^>]*><div[^>]*><span[^>]*>([^<]+)<\/span>/g;

        const seen = new Set();
        const chapters = [];
        let m;
        while ((m = chapterLinkRe.exec(html)) !== null) {
          const [, slug, sectionSlot, chapterSlot, title] = m;
          const key = `${sectionSlot}_${chapterSlot}`;
          if (seen.has(key)) continue;
          seen.add(key);
          // chapter_slot bukan nomor tampilan (slot 421 = 第426話).
          // Slot situs 0-based (live: "第四章" di slot 3) -> fallback +1.
          // Judul bisa memakai 话/話/回/章 atau angka Han (第四章).
          const titleNum = title.match(/第\s*(\d+(?:\.\d+)?)\s*[话話回章]/);
          const titleHan = titleNum ? null : title.match(/第\s*([零一二两三四五六七八九十百]+)\s*[话話回章]/);
          const visibleNumber = titleNum
            ? parseInt(titleNum[1], 10)
            : (titleHan ? hipmhHanNumber(titleHan[1]) : null);
          chapters.push({
            section_slot: parseInt(sectionSlot, 10),
            chapter_slot: parseInt(chapterSlot, 10),
            chapter_number: visibleNumber !== null ? visibleNumber : parseInt(chapterSlot, 10) + 1,
            chapter_title: title.trim(),
            url: `https://www.twmanga.com/comic/chapter/${slug}/${sectionSlot}_${chapterSlot}.html`
          });
        }

        // Urut ulang eksplisit terbaru -> terlama (section_slot lalu
        // chapter_slot, keduanya descending), jangan andalkan urutan HTML.
        chapters.sort((a, b) => (b.section_slot - a.section_slot) || (b.chapter_slot - a.chapter_slot));

        if (chapters.length === 0) {
          return new Response(
            JSON.stringify({
              error: "No chapters found in baozimh series page",
              note: "Expected <a href=\"/user/page_direct?...\" class=\"comics-chapters__item\"> links. The site may have changed its markup.",
              debug: { comicSlug }
            }),
            { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
          );
        }

        // Cover: <amp-img> pertama di halaman adalah poster komiknya
        // (terverifikasi; yang kedua dst. cuma placeholder). Abaikan kalau
        // isinya cover default generik — frontend tampilkan placeholder saja.
        let seriesCover = "";
        const coverMatch = html.match(/<amp-img[^>]*src="([^"]+)"/i);
        if (coverMatch && !coverMatch[1].includes("default_cover")) {
          seriesCover = coverMatch[1].replace(/&amp;/g, "&");
        }

        return new Response(JSON.stringify({
          source: "baozimh",
          type: "series",
          comic_slug: comicSlug,
          cover: seriesCover,
          total_chapters: chapters.length,
          chapters
        }, null, 2), { status: 200, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      } catch (err) {
        return new Response(JSON.stringify({ error: "baozimh series fetch failed", detail: err.message }), { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      }
    }

    // wmanhua.com: tidak ada enkripsi/signing sama sekali. Chapter HTML embed dua
    // variabel JS polos: `var num = eval("239")` (total halaman, isinya cuma angka
    // literal, eval() di sini kosmetik) dan `var pasd = "https://.../{uuid}/"` (base
    // folder gambar chapter ini). URL gambar tinggal `${pasd}${i}.webp` untuk i=1..num.
    // URL-nya TIDAK signed/expiring, beda dari CDN manwa/dumanwu — jadi aman dipakai
    // kapan saja setelah di-resolve, tidak perlu buru-buru.
    // wmanhua.com: URL CHAPTER. contentId di URL bisa NUMERIK (2890-...)
    // maupun SLUG (doupocangqiong-...) sejak rotasi CMS 2026 — regex
    // [a-z0-9-]+ menerima keduanya (sama dengan seriesIdFromChapterUrl
    // di app Android).
    const wmanhuaMatch = targetUrl.href.match(/^https?:\/\/(?:www\.)?wmanhua\.com\/chapter\/([a-z0-9-]+)-([a-z0-9-]+)\.html/i);
    if (wmanhuaMatch) {
      const comicId = wmanhuaMatch[1];
      const chapterId = wmanhuaMatch[2];

      const pageHeaders = new Headers();
      pageHeaders.set("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36");
      pageHeaders.set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
      pageHeaders.set("Accept-Language", "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7");
      pageHeaders.set("Referer", "https://www.wmanhua.com/");

      try {
        const pageRes = await safeFetch(targetUrl.toString(), { method: "GET", headers: pageHeaders });
        if (!pageRes.ok) throw new Error(`HTTP ${pageRes.status}`);
        const html = await pageRes.text();

        // Pola lama: `var num = eval("5")` + `var pasd = "https://..."`.
        // Pola baru (Nov 2026): `var totalPages = parseInt('5')` +
        // `var imgBaseUrl = 'https://image4.wmanhua.com/mh/{uuid}/' + ('{ch}' || '{ch}') + '/';`
        const numMatch =
          html.match(/var\s+num\s*=\s*eval\(\s*["'](\d+)["']\s*\)/) ||
          html.match(/var\s+totalPages\s*=\s*parseInt\(\s*["'](\d+)["']\s*\)/);
        let pasdMatch =
          html.match(/var\s+pasd\s*=\s*["']([^"']+)["']/);
        // Pola baru (Nov 2026): imgBaseUrl di-define lewat
        //   var imgBaseUrl = 'https://image4.wmanhua.com/mh/{uuid}/' + ('{uuid}' || '{judul}') + '/';
        // regex pasd di atas tidak cocok; fallback: ambil URL https:// pertama
        // di baris imgBaseUrl (sudah termasuk sub-folder {uuid}, diakhiri '/').
        if (!pasdMatch) {
          // Pola baru (Nov 2026): baris imgBaseUrl dipecah jadi dua —
          //   var imgBaseUrl = 'https://image4.wmanhua.com/mh/{uuid}/' + ('' || '{judul chapter}') + '/';
          // Sub-folder KEDUA sekarang berupa JUMLAH JUDUL CHAPTER (bukan
          // selalu UUID hex seperti dulu). Regex lama /[a-f0-9-]+/ hanya
          // cocok UUID sehingga sub-folder judul terlewat -> semua gambar
          // 404. Ambil alternatif pertama yang tidak kosong dari `a || b`
          // lalu encodeURIComponent sebagai satu segmen path.
          const imgBaseLine = html.match(/var\s+imgBaseUrl\s*=\s*[^;]+/);
          if (imgBaseLine) {
            const prefixMatch = imgBaseLine[0].match(/https?:\/\/[^\s'"]+/);
            const altMatch = imgBaseLine[0].match(/\(\s*['"]([^'"]*)['"]\s*\|\|\s*['"]([^'"]*)['"]\s*\)/);
            if (prefixMatch) {
              let b = prefixMatch[0];
              if (altMatch) {
                const seg = altMatch[1] || altMatch[2];
                if (seg) b += encodeURIComponent(seg) + '/';
              }
              if (!b.endsWith('/')) b += '/';
              pasdMatch = [null, b];
            }
          }
        }

        if (!numMatch || !pasdMatch) {
          return new Response(
            JSON.stringify({
              error: "No comic images found in wmanhua chapter page",
              note: "Expected `var num/totalPages` and `var pasd/imgBaseUrl` in the page script. The site may have changed its markup.",
              debug: { comicId, chapterId }
            }),
            { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
          );
        }

        const pageCount = parseInt(numMatch[1], 10);
        let baseUrl = pasdMatch[1];
        // Pola baru: imgBaseUrl di-set ke `base + ('{judul}' || '{judul}') + '/'` di
        // dalam string template JS; worker cuma membaca string-nya (belum
        // dieval), jadi perlu pastikan diakhiri slash.
        if (!baseUrl.endsWith("/")) baseUrl += "/";

        if (!Number.isFinite(pageCount) || pageCount <= 0) {
          return new Response(
            JSON.stringify({ error: "Invalid page count parsed from wmanhua chapter page", detail: numMatch[1] }),
            { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
          );
        }

        const titleMatch = html.match(/<title>\s*([\s\S]*?)\s*<\/title>/i);
        const h1Match = html.match(/<h1[^>]*>\s*([\s\S]*?)\s*<\/h1>/i);
        const rawTitle = (titleMatch && titleMatch[1]) || (h1Match && h1Match[1]) || "";
        const pageTitle = rawTitle
          .replace(/\s*(?:[-|]\s*)?W漫画\s*$/i, "")
          .replace(/\s+/g, " ").trim();

        // Format Judul: "{judul seri} 第137话:... - W漫画".
        // Pisahkan dengan pola nomor chapter, BUKAN spasi pertama:
        // judul CJK bisa mengandung spasi sebelum "第N话", sehingga
        // parse lama tertukar (comic_title <- judul chapter, dan sebaliknya).
        let comicTitle = "";
        let chapterTitle = "";
        const chapterMatch = pageTitle.match(/^(.*?)\s*(第\s*\d+\s*[话話回章][\s\S]*?)$/);
        if (chapterMatch) {
          comicTitle = chapterMatch[1].trim();
          chapterTitle = chapterMatch[2].trim();
        } else {
          comicTitle = pageTitle;
        }

        // Pola baru (Nov 2026): imgBaseUrl di-set ke
        //   `https://image4.wmanhua.com/mh/{uuid}/` + `('{uuid}' || '{judul}') + '/'`
        // Loop JS menggunakan `imgBaseUrl` yang sudah termasuk sub-folder {uuid},
        // jadi URL gambar yang benar adalah `{baseUrl}{n}.webp` (pola lama
        // tetap berlaku — baseUrl sudah diakhiri `/{uuid}/`).
        const comicImages = Array.from({ length: pageCount }, (_, i) => ({
          page: i + 1,
          url: `${baseUrl}${i + 1}.webp`
        }));

        const safeId = (v) => (v && /^\d+$/.test(v) ? parseInt(v, 10) : (v || null));
        return new Response(JSON.stringify({
          source: "wmanhua",
          comic_id: safeId(comicId),
          chapter_id: safeId(chapterId),
          comic_title: comicTitle,
          chapter_title: chapterTitle,
          page_title: pageTitle,
          total_images: comicImages.length,
          images: comicImages
        }, null, 2), { status: 200, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      } catch (err) {
        return new Response(JSON.stringify({ error: "wmanhua failed", detail: err.message }), { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      }
    }

    // wmanhua.com: URL SERIES (bukan chapter). Halaman series render maksimal
    // 24 chapter langsung di HTML, sisanya baru muncul lewat tombol "Load
    // More" di browser yang manggil endpoint JSON internal:
    //   POST https://www.wmanhua.com/comic/{comicId}
    //   Content-Type: application/json
    //   Body: {}
    // Respons: { code: 0, data: { chapters: [{ contentId, id, chapterName }, ...] } }
    // Endpoint ini balikin SEMUA chapter sekaligus dalam satu panggilan (sudah
    // diverifikasi manual, bukan perlu pagination berulang), jadi kita panggil
    // endpoint ini langsung dan skip scraping HTML sama sekali — lebih ringan
    // dan tidak akan pernah "ketinggalan" chapter yang di luar 24 pertama.
    const wmanhuaSeriesMatch = targetUrl.href.match(/^https?:\/\/(?:www\.)?wmanhua\.com\/comic\/([a-z0-9-]+)\.html/i);
    if (wmanhuaSeriesMatch) {
      const comicId = wmanhuaSeriesMatch[1];

      const apiHeaders = new Headers();
      apiHeaders.set("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36");
      apiHeaders.set("Content-Type", "application/json");
      apiHeaders.set("Accept", "application/json, text/plain, */*");
      apiHeaders.set("Referer", targetUrl.toString());

      try {
        // API series hanya menerima comicId NUMERIK (slug → {"code":50,
        // "message":"路由参数错误！"}). Comic berslug (varian "高清版") punya
        // contentId numerik sendiri: ambil dari link chapter di halaman
        // HTML-nya (/chapter/{contentId}-{chapterId}.html), lalu pakai
        // contentId itu untuk POST API + URL chapter.
        let apiId = comicId;
        let seriesPageHtml = null;
        const fetchSeriesPage = async () => {
          const pageHeaders = new Headers();
          pageHeaders.set("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36");
          pageHeaders.set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
          pageHeaders.set("Referer", "https://www.wmanhua.com/");
          const pageRes = await safeFetch(`https://www.wmanhua.com/comic/${comicId}.html`, { method: "GET", headers: pageHeaders });
          return pageRes.ok ? await pageRes.text() : null;
        };
        if (!/^\d+$/.test(comicId)) {
          seriesPageHtml = await fetchSeriesPage();
          const idMatch = seriesPageHtml && seriesPageHtml.match(/\/chapter\/(\d+)-[a-z0-9-]+\.html/i);
          if (idMatch) apiId = idMatch[1];
        }

        const apiUrl = `https://www.wmanhua.com/comic/${apiId}`;
        const apiRes = await safeFetch(apiUrl, { method: "POST", headers: apiHeaders, body: "{}" });
        if (!apiRes.ok) throw new Error(`HTTP ${apiRes.status}`);

        const data = await apiRes.json();

        if (data.code !== 0 || !data.data || !Array.isArray(data.data.chapters)) {
          return new Response(
            JSON.stringify({
              error: "No chapters found in wmanhua series API response",
              note: "Expected { code: 0, data: { chapters: [...] } }. The site may have changed its API response shape.",
              debug: { comicId, apiId, responseCode: data.code }
            }),
            { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
          );
        }

        const chapters = data.data.chapters.map((ch) => {
          const title = ch.chapterName || "";
          // chapter_num dari judul ("第133话" -> 133, "第51.2话" -> 51.2).
          // Judul tanpa angka / desimal (mis. "联动番外", "第35.5话") yang
          // tak terbaca dibiarkan null dulu, lalu diisi peringkat id di bawah.
          const numMatch = title.match(/第\s*(\d+(?:\.\d+)?)\s*[话話回章]/) || title.match(/^\s*(\d+(?:\.\d+)?)[话話回章：:\s]/);
          return {
            chapter_id: ch.id,
            chapter_title: title,
            chapter_num: numMatch ? parseFloat(numMatch[1]) : null,
            url: `https://www.wmanhua.com/chapter/${ch.contentId}-${ch.id}.html`
          };
        });
        // Isi chapter_num yang kosong dari peringkat chapter_id (id API
        // menaik mengikuti urutan chapter). Tanpa ini chapter tanpa angka
        // meloncat ke paling atas saat urutan "terbaru dulu".
        [...chapters]
          .sort((a, b) => (Number(a.chapter_id) || 0) - (Number(b.chapter_id) || 0))
          .forEach((c, i) => { if (c.chapter_num == null) c.chapter_num = i + 1; });

        // Cover TIDAK ada di respons API (cuma chapters) — ambil best-effort
        // dari halaman HTML series (<img class="cover lazy" data-src>).
        // Kegagalan di sini tidak menggagalkan daftar chapter.
        let seriesCover = "";
        try {
          const pageHtml = seriesPageHtml || await fetchSeriesPage();
          if (pageHtml) {
            const coverMatch = pageHtml.match(/class="cover"[^>]*style="background-image:\s*url\(['"]([^'"]+)['"]\)/i) ||
              pageHtml.match(/<img[^>]*class="cover lazy"[^>]*data-src="([^"]+)"/i) ||
              pageHtml.match(/<img[^>]*data-src="([^"]+)"[^>]*class="cover lazy"/i) ||
              pageHtml.match(/property="og:image"[^>]*content="([^"]+)"/i);
            if (coverMatch) seriesCover = coverMatch[1];
          }
        } catch {}

        const safeSeriesId = (v) => (v && /^\d+$/.test(v) ? parseInt(v, 10) : (v || null));
        return new Response(JSON.stringify({
          source: "wmanhua",
          type: "series",
          comic_id: safeSeriesId(comicId),
          cover: seriesCover,
          total_chapters: chapters.length,
          chapters
        }, null, 2), { status: 200, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      } catch (err) {
        return new Response(JSON.stringify({ error: "wmanhua series fetch failed", detail: err.message }), { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      }
    }

    // koudaimh.com: URL CHAPTER. Halaman chapter tidak menaruh URL gambar
    // langsung di <img> — semua data (judul, daftar gambar, dst) dikemas jadi
    // satu blob terenkripsi AES-128-CBC di variabel JS `params = '...'` pada
    // HTML halaman. Key statis (sudah diverifikasi manual lewat simulasi
    // Python terhadap chapter asli): "5V&RoR%Jf@pJPydF" (16 byte -> AES-128).
    // IV BUKAN key seperti manwa.me — di sini IV adalah 16 byte PERTAMA dari
    // hasil base64-decode blob, dan sisanya (byte ke-17 dst) adalah ciphertext
    // sesungguhnya. Setelah didekripsi, hasilnya JSON dengan field
    // `chapter_title`, `comic_name`, `chapter_images` (array URL gambar,
    // di-host di CDN terpisah *.shimolife.com, bukan di koudaimh.com sendiri
    // — makanya shimolife.com juga perlu ada di ALLOWED_HOST_SUFFIXES).
    // crypto.subtle AES-CBC otomatis meng-unpad PKCS7 sendiri saat decrypt,
    // jadi tidak perlu unpad manual seperti port CryptoJS aslinya.
    const koudaimhChapterMatch = targetUrl.href.match(/^https?:\/\/(?:www\.|m\.)?koudaimh\.com\/manhua\/([^/]+)\/(\d+)\.html/);
    if (koudaimhChapterMatch) {
      const seriesSlug = koudaimhChapterMatch[1];
      const chapterId = koudaimhChapterMatch[2];

      const pageHeaders = new Headers();
      pageHeaders.set("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36");
      pageHeaders.set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
      pageHeaders.set("Referer", "https://m.koudaimh.com/");

      try {
        const pageRes = await safeFetch(targetUrl.toString(), { method: "GET", headers: pageHeaders });
        if (!pageRes.ok) throw new Error(`HTTP ${pageRes.status}`);
        const html = await pageRes.text();

        const paramsMatch = html.match(/params\s*=\s*['"]([^'"]+)/);
        if (!paramsMatch) {
          return new Response(
            JSON.stringify({
              error: "No params blob found in koudaimh chapter page",
              note: "Expected a `params = '...'` JS variable containing base64-encoded encrypted data. The site may have changed its markup.",
              debug: { seriesSlug, chapterId }
            }),
            { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
          );
        }

        const KOUDAIMH_AES_KEY = "5V&RoR%Jf@pJPydF";

        let data;
        try {
          // Per Nov 2026, blob `params` menyimpan `\/` (slash) dan
          // `\uXXXX` escape sebelum base64 — ururannya sudah benar:
          //   1. \/ -> /
          //   2. decode \uXXXX jadi karakter aslinya
          // Barulah setelah itu base64-nya valid (char +, /, =).
          // Sebelumnnya hanya base64url (-/_ -> +/ ), jadi string
          // "terburuk" seperti di atas gagal di `atob` dengan
          // "Invalid character".
          const rawParams = paramsMatch[1]
            .replace(/\\\//g, "/")
            .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
            .replace(/\s+/g, "");
          const base64 = rawParams
            .replace(/-/g, "+")
            .replace(/_/g, "/");
          const paddedBase64 = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
          const rawBytes = Uint8Array.from(atob(paddedBase64), (c) => c.charCodeAt(0));
          const iv = rawBytes.slice(0, 16);
          const ciphertext = rawBytes.slice(16);

          const keyBytes = new TextEncoder().encode(KOUDAIMH_AES_KEY);
          const cryptoKey = await crypto.subtle.importKey("raw", keyBytes, { name: "AES-CBC" }, false, ["decrypt"]);
          const decryptedBuffer = await crypto.subtle.decrypt({ name: "AES-CBC", iv }, cryptoKey, ciphertext);

          const plaintext = new TextDecoder("utf-8").decode(decryptedBuffer);
          data = JSON.parse(plaintext);
        } catch (decryptErr) {
          return new Response(
            JSON.stringify({ error: "koudaimh params decrypt failed", detail: decryptErr.message }),
            { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
          );
        }

        // `chapter_images` memakai URL signed lama (x-expires 2025) -> 403.
        // Jalur utama: images_hosts[0] + chapter_local_images (masih segar).
        const localHosts = Array.isArray(data.images_hosts) ? data.images_hosts : [];
        const localPaths = (Array.isArray(data.chapter_local_images)
          ? data.chapter_local_images : []).filter((p) => typeof p === "string" && p.trim());
        const preferredImages = localHosts.length && localPaths.length
          ? localPaths.map((p) => `${String(localHosts[0]).replace(/\/+$/, "")}${p.startsWith("/") ? "" : "/"}${p}`)
          : [];
        const rawImages = preferredImages.length ? preferredImages : ([
          data.chapter_images,
          data.chapterImages,
          data.images,
          data.image_list
        ].find(Array.isArray) || []);

        // Format payload Koudaimh tidak selalu konsisten: versi lama mengirim
        // string URL, sedangkan beberapa chapter baru mengirim object
        // {url/src/image_url}. URL juga kadang berupa protocol-relative atau
        // berisi escape JSON/HTML. Normalisasi di Worker agar frontend tidak
        // menerima URL yang tampak valid tetapi gagal saat download.
        const comicImages = rawImages
          .map((entry, i) => {
            const rawUrl = typeof entry === "string"
              ? entry
              : entry && (entry.url || entry.src || entry.image_url || entry.imageUrl);
            if (!rawUrl || typeof rawUrl !== "string") return null;
            const normalized = rawUrl
              .replaceAll("\\/", "/")
              .replace(/&amp;/gi, "&")
              .replace(/\\u0026/gi, "&")
              .trim();
            let absolute;
            try {
              absolute = new URL(normalized, targetUrl.origin).toString();
            } catch {
              return null;
            }
            if (!["http:", "https:"].includes(new URL(absolute).protocol)) return null;
            return { page: i + 1, url: absolute };
          })
          .filter(Boolean);

        if (comicImages.length === 0) {
          return new Response(
            JSON.stringify({
              error: "No comic images found in koudaimh chapter data",
              note: "Decrypted successfully but chapter_images was empty/missing. The site may have changed its JSON shape.",
              debug: { seriesSlug, chapterId, decryptedKeys: Object.keys(data) }
            }),
            { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
          );
        }

        return new Response(JSON.stringify({
          source: "koudaimh",
          comic_id: data.comic_id ?? null,
          chapter_id: data.chapter_id ?? parseInt(chapterId),
          comic_title: data.comic_name || "",
          chapter_title: data.chapter_title || "",
          total_images: comicImages.length,
          images: comicImages
        }, null, 2), { status: 200, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      } catch (err) {
        return new Response(JSON.stringify({ error: "koudaimh chapter failed", detail: err.message }), { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      }
    }

    // koudaimh.com: URL SERIES (bukan chapter). Semua chapter (bisa ratusan)
    // sudah dirender langsung di HTML halaman series dalam satu blok
    // "章节目录" (daftar chapter), TIDAK ada pagination/lazy-load/API
    // tersembunyi (sudah diverifikasi manual: chapter 1 s.d. terbaru semuanya
    // ada di HTML sekali fetch). Urutan aslinya di HTML adalah lama -> baru;
    // dibalik di sini supaya konsisten dengan konvensi worker ini (chapter
    // terbaru ditampilkan duluan di modal pemilih chapter, lihat wmanhua).
    const koudaimhSeriesMatch = targetUrl.href.match(/^https?:\/\/(?:www\.|m\.)?koudaimh\.com\/manhua\/([^/]+)\/?(?:[?#].*)?$/);
    if (koudaimhSeriesMatch) {
      const seriesSlug = koudaimhSeriesMatch[1];

      const pageHeaders = new Headers();
      pageHeaders.set("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36");
      pageHeaders.set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
      pageHeaders.set("Referer", "https://m.koudaimh.com/");

      try {
        const pageRes = await safeFetch(targetUrl.toString(), { method: "GET", headers: pageHeaders });
        if (!pageRes.ok) throw new Error(`HTTP ${pageRes.status}`);
        const html = await pageRes.text();

        const titleMatch = html.match(/<h1[^>]*>\s*([\s\S]*?)\s*<\/h1>/i);
        const comicTitle = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : "";

        const coverMatch = html.match(/<img[^>]+src="([^"]+)"[^>]*alt="[^"]*"/i);
        const cover = coverMatch ? coverMatch[1] : "";

        const authorMatch = html.match(/作者[:：]\s*<\/?[^>]*>?\s*([^<\n]+)/i) || html.match(/作者[:：]\s*([^<\n]+)/i);
        const author = authorMatch ? authorMatch[1].trim() : "";

        const statusMatch = html.match(/状态[:：]\s*<\/?[^>]*>?\s*([^<\n]+)/i) || html.match(/状态[:：]\s*([^<\n]+)/i);
        const status = statusMatch ? statusMatch[1].trim() : "";

        const descMatch = html.match(/简介[:：]\s*<\/?[^>]*>?\s*([^<\n]+)/i) || html.match(/简介[:：]\s*([^<\n]+)/i);
        const description = descMatch ? descMatch[1].trim() : "";

        // Daftar chapter: link berpola /manhua/{slug}/{id}.html dengan teks
        // judulnya. Dua blok tampil di halaman ("最新章节" ringkas + "章节目录"
        // lengkap) — hasilnya sama-sama valid tapi bisa duplikat, jadi
        // dedupe berdasarkan chapter_id di akhir.
        const linkRegex = new RegExp(
          `<a[^>]+href="(?:https?://(?:www\\.|m\\.)?koudaimh\\.com)?/manhua/${seriesSlug}/(\\d+)\\.html"[^>]*>\\s*([\\s\\S]*?)\\s*<\\/a>`,
          "gi"
        );

        const byId = new Map();
        const numberedTitle = (s) => /第\d+\s*[话話回章]/.test(s);
        let m;
        while ((m = linkRegex.exec(html)) !== null) {
          const chId = m[1];
          const chTitle = m[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim() || `Chapter ${chId}`;
          // ID sama bisa muncul dua kali: CTA "开始阅读" (live: id 1) dan
          // judul asli di daftar chapter — menangkan yang bernomor chapter.
          const prev = byId.get(chId);
          if (prev && !(!numberedTitle(prev.chapter_title) && numberedTitle(chTitle))) continue;
          byId.set(chId, {
            chapter_id: parseInt(chId, 10),
            // ID numerik bukan nomor chapter (live: id 1012 = "第451回",
            // id 1040 = "第479回") dan nomor judul tidak konsisten antar-
            // bagian; ID naik mengikuti kronologi, jadi dipakai sebagai kunci
            // urut (range/label frontend tetap dari judul).
            chapter_num: parseInt(chId, 10),
            chapter_title: chTitle,
            url: `https://m.koudaimh.com/manhua/${seriesSlug}/${chId}.html`
          });
        }
        const chapters = [...byId.values()];

        if (chapters.length === 0) {
          return new Response(
            JSON.stringify({
              error: "No chapters found in koudaimh series page",
              note: "Expected <a href=\"/manhua/{slug}/{id}.html\">...</a> links. The site may have changed its markup.",
              debug: { seriesSlug }
            }),
            { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
          );
        }

        // Urutan asli di HTML lama -> baru; dibalik supaya terbaru -> terlama.
        chapters.sort((a, b) => b.chapter_id - a.chapter_id);

        return new Response(JSON.stringify({
          source: "koudaimh",
          type: "series",
          comic_title: comicTitle,
          cover,
          author,
          status,
          description,
          total_chapters: chapters.length,
          chapters
        }, null, 2), { status: 200, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      } catch (err) {
        return new Response(JSON.stringify({ error: "koudaimh series fetch failed", detail: err.message }), { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      }
    }

    // rumanhua2.com (domain aktif 2026-12): URL CHAPTER ({kode}/{ch}.html).
    // Halaman memuat daftar gambar lewat JS (lihat rumDecodeChapterImages)
    // — URL signed shimolife, image_encrypted: false sehingga frontend
    // memakai generic proxy (shimolife.com sudah di allowlist).
    const rumanhua2ChapterMatch = targetUrl.href.match(/^https?:\/\/(?:www\.)?rumanhua2\.com\/([A-Za-z0-9]{5,10})\/([A-Za-z0-9]{5,10})\.html(?:[?#].*)?$/);
    if (rumanhua2ChapterMatch) {
      const bookCode = rumanhua2ChapterMatch[1];
      const chapCode = rumanhua2ChapterMatch[2];

      const pageHeaders = new Headers();
      pageHeaders.set("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36");
      pageHeaders.set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
      pageHeaders.set("Accept-Language", "zh-CN,zh;q=0.9");
      pageHeaders.set("Referer", RUMAN2_BASE + "/");

      try {
        const pageRes = await safeFetch(targetUrl.toString(), { method: "GET", headers: pageHeaders });
        if (!pageRes.ok) throw new Error(`HTTP ${pageRes.status}`);
        const html = await pageRes.text();

        let comicTitle = "";
        const crumb = new RegExp(`<a href="/${bookCode}/"[^>]*title="([^"]+)"`).exec(html);
        if (crumb) comicTitle = crumb[1].trim();
        const chapH1 = /<h1 class="chaptername_title"[^>]*>([^<]+)<\/h1>/.exec(html);
        const chapterTitle = chapH1 ? chapH1[1].trim() : chapCode;

        let images;
        try {
          images = rumDecodeChapterImages(html);
        } catch (decodeErr) {
          return new Response(JSON.stringify({
            error: "rumanhua2 chapter decode failed",
            detail: decodeErr.message,
            note: "Pipeline decode (script Packer inline + all2.js) gagal — struktur halaman atau versi all2.js mungkin berubah.",
            debug: { bookCode, chapCode, decodeError: decodeErr.message }
          }), { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" } });
        }

        return new Response(JSON.stringify({
          source: "rumanhua",
          type: "chapter",
          chapter_code: chapCode,
          comic_code: bookCode,
          comic_title: comicTitle,
          chapter_title: chapterTitle,
          image_encrypted: false,
          referer: targetUrl.toString(),
          total_images: images.length,
          images: images.map((u, i) => ({ page: i + 1, url: u }))
        }, null, 2), { status: 200, headers: { ...corsHeaders(request), "Content-Type": "application/json" } });
      } catch (err) {
        return new Response(JSON.stringify({ error: "rumanhua2 chapter fetch failed", detail: err.message }), { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" } });
      }
    }

    // rumanhua2.com: URL SERIES ({kode}/). Halaman memuat ±28 chapter
    // TERBARU; daftar lengkap via POST /morechapter {id} (JSON
    // {code:"200", data:[{chapterid,chaptername}]}). Metadata: h1.name_mh,
    // meta og:image/og:author, og:novel:latest_chapter_name.
    const rumanhua2SeriesMatch = targetUrl.href.match(/^https?:\/\/(?:www\.)?rumanhua2\.com\/([A-Za-z0-9]{5,10})\/?(?:[?#].*)?$/);
    if (rumanhua2SeriesMatch) {
      const bookCode = rumanhua2SeriesMatch[1];

      const pageHeaders = new Headers();
      pageHeaders.set("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36");
      pageHeaders.set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
      pageHeaders.set("Accept-Language", "zh-CN,zh;q=0.9");
      pageHeaders.set("Referer", RUMAN2_BASE + "/");

      try {
        const pageRes = await safeFetch(targetUrl.toString(), { method: "GET", headers: pageHeaders });
        if (!pageRes.ok) throw new Error(`HTTP ${pageRes.status}`);
        const html = await pageRes.text();

        const comicTitle =
          /<h1[^>]*class="name_mh"[^>]*>([^<]+)<\/h1>/i.exec(html)?.[1]?.trim() ||
          /property="og:title"[^>]*content="([^"]+)"/i.exec(html)?.[1]?.split("_")[0]?.trim() || bookCode;
        const cover =
          /property="og:image"[^>]*content="([^"]+)"/i.exec(html)?.[1]?.replace(/&amp;/g, "&") || "";
        const author =
          /property="og:author"[^>]*content="([^"]+)"/i.exec(html)?.[1]?.trim() || "";

        // Chapter dari halaman (±28 terbaru, urut menurun) + merge
        // /morechapter (sisa chapter sampai prolog). Kegagalan
        // /morechapter tidak fatal — daftar pendek tetap berguna.
        const chapters = [];
        const seen = new Set();
        const pageChapRe = new RegExp(`<a href="/${bookCode}/([A-Za-z0-9]{5,10})\\.html">\\s*<li>([^<]+)</li>`, "gi");
        let m2;
        while ((m2 = pageChapRe.exec(html)) !== null) {
          if (seen.has(m2[1])) continue;
          seen.add(m2[1]);
          chapters.push({
            chapter_id: m2[1],
            chapter_title: m2[2].trim(),
            url: `${RUMAN2_BASE}/${bookCode}/${m2[1]}.html`
          });
        }
        try {
          const moreHeaders = new Headers(pageHeaders);
          moreHeaders.set("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8");
          moreHeaders.set("X-Requested-With", "XMLHttpRequest");
          moreHeaders.set("Referer", targetUrl.toString());
          const moreRes = await safeFetch(RUMAN2_BASE + "/morechapter", {
            method: "POST", headers: moreHeaders, body: "id=" + encodeURIComponent(bookCode)
          });
          if (moreRes.ok) {
            const more = await moreRes.json();
            if (String(more.code) === "200" && Array.isArray(more.data)) {
              for (const row of more.data) {
                const code = String(row.chapterid || "");
                if (!code || seen.has(code)) continue;
                seen.add(code);
                chapters.push({
                  chapter_id: code,
                  chapter_title: String(row.chaptername || "").trim() || `Chapter ${code}`,
                  url: `${RUMAN2_BASE}/${bookCode}/${code}.html`
                });
              }
            }
          }
        } catch { /* /morechapter down: daftar halaman tetap dipakai */ }

        // Nomor di judul tidak konsisten (live: "番外06", "第626话 480
        // 天煞噬魂丹", "公告" tanpa angka) sehingga angka pertama judul bukan
        // nomor urut aman. Urutan situs (halaman + /morechapter) konsisten
        // terbaru -> terlama, jadi chapter_num diisi peringkat kronologis
        // menaik (entri terakhir = 1) khusus sebagai kunci urut frontend.
        chapters.forEach((ch, i) => { ch.chapter_num = chapters.length - i; });

        if (chapters.length === 0) {
          return new Response(
            JSON.stringify({
              error: "No chapters found in rumanhua2 series page",
              note: "Expected <a href=\"/{kode}/{ch}.html\"><li>…</li></a> entries. The site may have changed its markup.",
              debug: { bookCode }
            }),
            { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" } }
          );
        }

        return new Response(JSON.stringify({
          source: "rumanhua",
          type: "series",
          book_id: bookCode,
          comic_code: bookCode,
          comic_title: comicTitle,
          cover,
          author,
          total_chapters: chapters.length,
          chapters
        }, null, 2), { status: 200, headers: { ...corsHeaders(request), "Content-Type": "application/json" } });
      } catch (err) {
        return new Response(JSON.stringify({ error: "rumanhua2 series fetch failed", detail: err.message }), { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" } });
      }
    }

    // rumanhua.org: URL CHAPTER (/show/{kode}.html). Halaman tidak memuat
    // URL gambar polos — ada blob `params='...'` (base64) yang didekripsi
    // AES-128-CBC menjadi JSON { host, source_id, comic_id, chapter_id,
    // images[], lazy }. Kunci statis "9S8$vJnU2ANeSRoF", IV = 16 byte
    // pertama (terverifikasi identik lewat crypto-js maupun WebCrypto).
    // Host check bawaan situs dilewati pemanggil (blob diambil dari
    // halaman itu sendiri).
    // CATATAN OPERASIONAL: origin (satu IP langsung, tanpa CDN) memblokir
    // IP egress Cloudflare Workers dengan 403 (terverifikasi dari worker
    // production; dari IP lain 200 normal). Handler tetap dipertahankan —
    // akan jalan lagi kalau blokir dibuka atau worker dipindah egress.
    // Cabang source_id: "12" = tiap gambar terenkripsi lagi (kunci Manwa)
    // dan harus lewat ?action=rumanhua-img; selain itu URL langsung.
    const rumanhuaChapterMatch = targetUrl.href.match(/^https?:\/\/(?:www\.)?rumanhua\.org\/show\/([^/?#]+)\.html/);
    if (rumanhuaChapterMatch) {
      const showCode = rumanhuaChapterMatch[1];

      const pageHeaders = new Headers();
      pageHeaders.set("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36");
      pageHeaders.set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
      pageHeaders.set("Referer", "https://www.rumanhua.org/");

      try {
        const pageRes = await safeFetch(targetUrl.toString(), { method: "GET", headers: pageHeaders });
        if (!pageRes.ok) throw new Error(`HTTP ${pageRes.status}`);
        const html = await pageRes.text();

        const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
        const pageTitle = titleMatch ? titleMatch[1].trim() : "";
        // Format: "{komik}漫画-{chapter}在线阅读-{situs}"
        let comicTitle = "";
        let chapterTitle = "";
        const titleParts = pageTitle.match(/^(.*?)漫画-(.*?)在线阅读/);
        if (titleParts) {
          comicTitle = titleParts[1].trim();
          chapterTitle = titleParts[2].trim();
        } else {
          chapterTitle = pageTitle;
        }

        const paramsMatch = html.match(/params\s*=\s*['"]([^'"]{100,})/);
        if (!paramsMatch) {
          return new Response(
            JSON.stringify({
              error: "No params blob found in rumanhua chapter page",
              note: "Expected a `params = '...'` JS variable with encrypted data. The site may have changed its markup.",
              debug: { showCode }
            }),
            { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
          );
        }

        let data;
        try {
          data = await decryptRumanhuaParams(paramsMatch[1]);
        } catch (decryptErr) {
          return new Response(
            JSON.stringify({ error: "rumanhua params decrypt failed", detail: decryptErr.message }),
            { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
          );
        }

        const rawImages = Array.isArray(data.images) ? data.images : [];
        const comicImages = rawImages
          .map((entry, i) => {
            const rawUrl = typeof entry === "string" ? entry : entry && (entry.url || entry.src);
            if (!rawUrl || typeof rawUrl !== "string") return null;
            let absolute;
            try {
              absolute = new URL(rawUrl.trim(), targetUrl.origin).toString();
            } catch {
              return null;
            }
            if (!["http:", "https:"].includes(new URL(absolute).protocol)) return null;
            return { page: i + 1, url: absolute };
          })
          .filter(Boolean);

        if (comicImages.length === 0) {
          return new Response(
            JSON.stringify({
              error: "No comic images found in rumanhua chapter data",
              note: "Decrypted successfully but images was empty/missing. The site may have changed its JSON shape.",
              debug: { showCode, decryptedKeys: data && typeof data === "object" ? Object.keys(data) : [] }
            }),
            { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
          );
        }

        const imageEncrypted = String(data.source_id || "") === "12";
        // Per Nov 2026, gambar Rumanhua chapter umumnya di-host di CDN numerik
        // (mis. dmw.546457.xyz) yang menolak request tanpa Referer dari
        // rumanhua.org. Selalu kirim refererChapter (URL halaman chapter ini)
        // — frontend sudah tahu cara meneruskan `referer` ke proxy generik
        // lewat parameter ?referer=.
        const refererChapter = targetUrl.toString();

        return new Response(JSON.stringify({
          source: "rumanhua",
          chapter_code: showCode,
          comic_id: data.comic_id ?? null,
          chapter_id: data.chapter_id ?? null,
          comic_title: comicTitle,
          chapter_title: chapterTitle,
          page_title: pageTitle,
          image_encrypted: imageEncrypted,
          referer: refererChapter,
          total_images: comicImages.length,
          images: comicImages
        }, null, 2), { status: 200, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      } catch (err) {
        return new Response(JSON.stringify({ error: "rumanhua chapter failed", detail: err.message }), { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      }
    }

    // rumanhua.org: URL SERIES (/news/{id}). Daftar chapter server-rendered:
    // <a href="/show/{kode}">第N话...</a> (terurut tertua->terbaru di HTML).
    // Cover: <img src alt="{judul komik}">. Author dari meta description
    // ("...是一部由{author}创作的...").
    const rumanhuaSeriesMatch = targetUrl.href.match(/^https?:\/\/(?:www\.)?rumanhua\.org\/news\/(\d+)/);
    if (rumanhuaSeriesMatch) {
      const bookId = rumanhuaSeriesMatch[1];

      const pageHeaders = new Headers();
      pageHeaders.set("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36");
      pageHeaders.set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
      pageHeaders.set("Referer", "https://www.rumanhua.org/");

      try {
        const pageRes = await safeFetch(targetUrl.toString(), { method: "GET", headers: pageHeaders });
        if (!pageRes.ok) throw new Error(`HTTP ${pageRes.status}`);
        const html = await pageRes.text();

        const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
        const pageTitle = titleMatch ? titleMatch[1].trim() : "";
        const comicTitle = (pageTitle.split("漫画")[0] || "").trim();

        let cover = "";
        if (comicTitle) {
          const escaped = comicTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const coverMatch = html.match(new RegExp(`<img src="([^"]+)" alt="${escaped}"`, "i"));
          if (coverMatch) cover = coverMatch[1];
        }

        let author = "";
        const authorMatch = html.match(/是一部由([^创<]+)创作/);
        if (authorMatch) author = authorMatch[1].trim();

        const linkRe = /<a href="(\/show\/[^"]+)"[^>]*>([^<]*第\d+[^<]*)<\/a>/g;
        const chapters = [];
        const seen = new Set();
        let m;
        while ((m = linkRe.exec(html)) !== null) {
          const path = m[1];
          if (seen.has(path)) continue;
          seen.add(path);
          const codeMatch = path.match(/\/show\/([^/?#.]+)/);
          chapters.push({
            chapter_id: codeMatch ? codeMatch[1] : path,
            chapter_title: m[2].trim(),
            url: `https://www.rumanhua.org${path}`
          });
        }

        if (chapters.length === 0) {
          return new Response(
            JSON.stringify({
              error: "No chapters found in rumanhua series page",
              note: "Expected <a href=\"/show/{code}\">第N话...</a> links. The site may have changed its markup.",
              debug: { bookId }
            }),
            { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
          );
        }

        return new Response(JSON.stringify({
          source: "rumanhua",
          type: "series",
          book_id: bookId,
          comic_title: comicTitle,
          cover,
          author,
          total_chapters: chapters.length,
          chapters
        }, null, 2), { status: 200, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      } catch (err) {
        return new Response(JSON.stringify({ error: "rumanhua series fetch failed", detail: err.message }), { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      }
    }

    // manwang.net: URL CHAPTER (/chapter/{bookId}-{chapterId}.html). Situs
    // kembar Rumanhua (ID komik identik) — alur params terenkripsi + kunci
    // AES SAMA persis (terverifikasi dekripsi cocok di chapter 121 asli),
    // jadi dipakai decryptRumanhuaParams yang sama. Judul:
    // "{komik}-{chapter}免费阅读-{situs}".
    const manwangChapterMatch = targetUrl.href.match(/^https?:\/\/(?:www\.)?manwang\.net\/chapter\/(\d+)-(\d+)\/?(?:[?#].*)?$/);
    if (manwangChapterMatch) {
      const manwangBookId = manwangChapterMatch[1];
      const manwangChapterId = manwangChapterMatch[2];

      const pageHeaders = new Headers();
      pageHeaders.set("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36");
      pageHeaders.set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
      pageHeaders.set("Referer", "https://manwang.net/");
      pageHeaders.set("Sec-Fetch-Dest", "document");

      try {
        // Sama seperti handler series: blokir 403/520 di origin muncul-tentu,
        // jadi 4 percobaan dengan jeda memanjang + rotasi User-Agent +
        // cache-buster.Chapter読む punya payload params terenkripsi, jadi
        // satu gagal fetch = satu chapter hilang untuk pengguna.
        let chHtml;
        let chErr;
        for (let attempt = 1; attempt <= 4; attempt++) {
          const attemptHeaders = new Headers(pageHeaders);
          attemptHeaders.set("User-Agent", MANWANG_UA_POOL[(attempt - 1) % MANWANG_UA_POOL.length]);
          const tryUrl = new URL(targetUrl.toString());
          if (attempt > 1) tryUrl.searchParams.set("_tf", String(attempt));
          try {
            const pageRes = await safeFetch(tryUrl.toString(), { method: "GET", headers: attemptHeaders });
            if (!pageRes.ok) throw new Error(`HTTP ${pageRes.status}`);
            chHtml = await pageRes.text();
            break;
          } catch (e) {
            chErr = e;
          }
          if (attempt < 4) await new Promise((r) => setTimeout(r, 900 * attempt));
        }
        if (!chHtml) throw chErr;
        const html = chHtml;

        const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
        const pageTitle = titleMatch ? titleMatch[1].trim() : "";
        let comicTitle = "";
        let chapterTitle = "";
        const titleParts = pageTitle.match(/^(.*?)-(第.*?)免费阅读/);
        if (titleParts) {
          comicTitle = titleParts[1].trim();
          chapterTitle = titleParts[2].trim();
        } else {
          chapterTitle = pageTitle;
        }

        const paramsMatch = html.match(/params\s*=\s*['"]([^'"]{100,})/);
        if (!paramsMatch) {
          return new Response(
            JSON.stringify({
              error: "No params blob found in manwang chapter page",
              note: "Expected a `params = '...'` JS variable with encrypted data. The site may have changed its markup.",
              debug: { manwangBookId, manwangChapterId }
            }),
            { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
          );
        }

        let data;
        try {
          data = await decryptRumanhuaParams(paramsMatch[1]);
        } catch (decryptErr) {
          return new Response(
            JSON.stringify({ error: "manwang params decrypt failed", detail: decryptErr.message }),
            { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
          );
        }

        const rawImages = Array.isArray(data.images) ? data.images : [];
        const comicImages = rawImages
          .map((entry, i) => {
            const rawUrl = typeof entry === "string" ? entry : entry && (entry.url || entry.src);
            if (!rawUrl || typeof rawUrl !== "string") return null;
            let absolute;
            try {
              absolute = new URL(rawUrl.trim(), targetUrl.origin).toString();
            } catch {
              return null;
            }
            if (!["http:", "https:"].includes(new URL(absolute).protocol)) return null;
            return { page: i + 1, url: absolute };
          })
          .filter(Boolean);

        if (comicImages.length === 0) {
          return new Response(
            JSON.stringify({
              error: "No comic images found in manwang chapter data",
              note: "Decrypted successfully but images was empty/missing. The site may have changed its JSON shape.",
              debug: { manwangBookId, manwangChapterId, decryptedKeys: data && typeof data === "object" ? Object.keys(data) : [] }
            }),
            { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
          );
        }

        const imageEncrypted = String(data.source_id || "") === "12";

        return new Response(JSON.stringify({
          source: "manwang",
          book_id: manwangBookId,
          chapter_id: data.chapter_id ?? manwangChapterId,
          comic_title: comicTitle,
          chapter_title: chapterTitle,
          page_title: pageTitle,
          image_encrypted: imageEncrypted,
          total_images: comicImages.length,
          images: comicImages
        }, null, 2), { status: 200, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      } catch (err) {
        return new Response(JSON.stringify({ error: "manwang chapter failed", detail: err.message }), { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      }
    }

    // manwang.net: URL SERIES (/book/{id}). Dua template hidup
    // berdampingan (baru: li[data-chapter] + h1 detail-title; lama:
    // w50 + title underscore) — keduanya diparse + digabung.
    const manwangSeriesMatch = targetUrl.href.match(/^https?:\/\/(?:www\.)?manwang\.net\/book\/(\d+)/);
    if (manwangSeriesMatch) {
      const bookId = manwangSeriesMatch[1];

      const pageHeaders = new Headers();
      pageHeaders.set("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36");
      pageHeaders.set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
      pageHeaders.set("Referer", "https://manwang.net/");
      pageHeaders.set("Sec-Fetch-Dest", "document");

      try {
        // Origin memblokir IP egress Cloudflare SECARA INTERMITEN (403/520
        // muncul-tentu — halaman & chapter bisa normal di detik yang sama),
        // jadi coba beberapa kali: jeda memanjang + ganti User-Agent +
        // cache-buster tiap percobaan. Tanpa ini satu 403 langsung
        // menggagalkan seluruh alur series di sisi pengguna.
        let html;
        let lastErr;
        for (let attempt = 1; attempt <= 4; attempt++) {
          const attemptHeaders = new Headers(pageHeaders);
          attemptHeaders.set("User-Agent", MANWANG_UA_POOL[(attempt - 1) % MANWANG_UA_POOL.length]);
          const tryUrl = new URL(targetUrl.toString());
          if (attempt > 1) tryUrl.searchParams.set("_tf", String(attempt));
          try {
            const pageRes = await safeFetch(tryUrl.toString(), { method: "GET", headers: attemptHeaders });
            if (!pageRes.ok) throw new Error(`HTTP ${pageRes.status}`);
            html = await pageRes.text();
            break;
          } catch (e) {
            lastErr = e;
          }
          if (attempt < 4) await new Promise((r) => setTimeout(r, 900 * attempt));
        }
        if (!html) throw lastErr || new Error("Semua percobaan fetch gagal");

        const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
        const pageTitle = titleMatch ? titleMatch[1].trim() : "";
        // Judul komik: template baru "<h1 class=detail-title>", lama
        // "{komik}_{komik}漫画_...".
        let comicTitle = "";
        const h1Match = html.match(/<h1 class="detail-title[^"]*"[^>]*>([^<]+)<\/h1>/i);
        if (h1Match) {
          comicTitle = h1Match[1].trim();
        } else {
          comicTitle = (pageTitle.split("_")[0] || "").trim();
        }

        // Cover: template baru lazyload data-src, lama background-image.
        // Ambil yang pertama ketemu.
        let cover = "";
        const coverMatch = html.match(/data-src="(https:\/\/[^"]*ecombdimg[^"]+)"/i) ||
          html.match(/background-image:\s*url\((https:\/\/[^)]*ecombdimg[^)]+)\)/i) ||
          html.match(/<img[^>]*src="(https:\/\/[^"]*ecombdimg[^"]+)"[^>]*>/i);
        if (coverMatch) cover = coverMatch[1];

        // Author + latest: template baru (<p class="author">,
        // <span>更新至:...), lama (meta "是一部由...创作", titleBar).
        let author = "";
        const authorMatch = html.match(/<p class="author">([^<]+)<\/p>/i) ||
          html.match(/是一部由([^创<]+)创作/);
        if (authorMatch) author = authorMatch[1].trim();

        let status = "";
        let latest = "";
        const updateMatch = html.match(/<span>更新至:(.+?)<\/span>/);
        if (updateMatch) {
          latest = updateMatch[1].trim();
        } else {
          const headerMatch = html.match(/<i class="fl"[^>]*>([\s\S]*?)\|([\s\S]*?)<\/i>/);
          if (headerMatch) {
            const stripTags = (s) => s.replace(/<[^>]+>/g, "").trim();
            status = stripTags(headerMatch[1]);
            latest = stripTags(headerMatch[2]);
          }
        }

        // Dua pola daftar chapter (situs menyajikan template berbeda ke
        // klien berbeda — terverifikasi keduanya live):
        //  A (baru): <li ... data-chapter="{ch}"><a title="{t}" href="/chapter/{book}-{ch}">
        //  B (lama): <a href="/chapter/{book}-{ch}">...<div class="w50">{t}</div>
        const chapters = [];
        const seen = new Set();
        const pushChapter = (book, ch, title, ord) => {
          const url = `https://manwang.net/chapter/${book}-${ch}`;
          if (seen.has(url)) return;
          seen.add(url);
          const numMatch = (title || "").match(/第(\d+)/);
          chapters.push({
            chapter_id: `${book}-${ch}`,
            chapter_num: numMatch ? parseInt(numMatch[1]) : null,
            chapter_title: (title || "").trim(),
            url,
            _ord: ord !== undefined ? ord : null
          });
        };

        let m;
        const linkReA = /<li[^>]*data-chapter="(\d+)"[^>]*>[\s\S]*?<a[^>]*title="([^"]+)"[^>]*href="(\/chapter\/(\d+)-(\d+))"/g;
        while ((m = linkReA.exec(html)) !== null) {
          const orderMatch = m[0].match(/data-id="(\d+)"/);
          // URL chapter memakai nomor dari href asli (group 5), bukan
          // data-chapter (group 1) yang bisa berbeda.
          pushChapter(m[4], m[5], m[2], orderMatch ? parseInt(orderMatch[1]) : null);
        }
        const linkReB = /href="(\/chapter\/(\d+)-(\d+))"[^>]*>[\s\S]*?<div class="w50">([^<]+)/g;
        while ((m = linkReB.exec(html)) !== null) {
          pushChapter(m[2], m[3], m[4], null);
        }

        // Urutkan terbaru->terlama: pakai nomor chapter bila lengkap, kalau
        // tidak pakai urutan data-id, terakhir pertahankan urutan HTML.
        if (chapters.length > 0 && chapters.every((c) => c.chapter_num !== null)) {
          chapters.sort((a, b) => b.chapter_num - a.chapter_num);
        } else if (chapters.length > 0 && chapters.every((c) => c._ord !== null)) {
          chapters.sort((a, b) => b._ord - a._ord);
        }
        for (const c of chapters) delete c._ord;

        if (chapters.length === 0) {
          return new Response(
            JSON.stringify({
              error: "No chapters found in manwang series page",
              note: "Expected chapter links (/show pattern A or w50 pattern B). The site may have changed its markup.",
              debug: { bookId, pageTitle: pageTitle.slice(0, 120), htmlSample: html.slice(0, 500) }
            }),
            { status: 404, headers: { ...corsHeaders(request), "Content-Type": "application/json" }}
          );
        }

        return new Response(JSON.stringify({
          source: "manwang",
          type: "series",
          book_id: bookId,
          comic_title: comicTitle,
          cover,
          status,
          latest,
          total_chapters: chapters.length,
          chapters
        }, null, 2), { status: 200, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      } catch (err) {
        return new Response(JSON.stringify({ error: "manwang series fetch failed", detail: err.message }), { status: 502, headers: { ...corsHeaders(request), "Content-Type": "application/json" }});
      }
    }

    // umum: fallback proxy generic — dimaksudkan HANYA untuk mengambil file
    // media (gambar/video) dari CDN yang sudah di-allowlist, bukan endpoint
    // HTML/JSON sembarangan di domain yang sama (lihat bug #2l — sebelumnya
    // pembatasan cuma berdasarkan hostname, jadi seluruh path di host itu
    // ikut bisa diproksi). Content-Type dari response dicek setelah fetch:
    // kalau bukan media, ditolak — ini lebih reliable daripada menebak dari
    // pola URL, karena banyak CDN manga tidak selalu punya ekstensi jelas
    // di path-nya.
    const isShimolife = targetUrl.hostname === "shimolife.com" || targetUrl.hostname.endsWith(".shimolife.com");
    // CDN Rumanhua / Manwang (Nov 2026): host numerik .xyz (mis. dmw.546457.xyz).
    // Pola: {subdomain}.{nomor}.xyz — tidak butuh referer, tapi kalau 403
    // coba fallback dengan referer https://www.rumanhua.org/.
    // Pola {subdomain}.{nomor}.xyz (mis. dmw.546457.xyz). Test kedua
    // (endsWith) yang benar; test pertama (fullmatch tanpa subdomain)
    // sengaja longgar karena host numerik murni juga boleh.
    const isNumeralCdn = targetUrl.hostname.match(/\d+\.\d+\.xyz$/i) !== null;

    const headers = new Headers();
    // Koudaimh memuat gambar chapter-nya dengan referrerpolicy="no-referrer"
    // di HTML aslinya — artinya browser asli memang TIDAK mengirim header
    // Referer/Origin sama sekali saat memuat gambar dari *.shimolife.com.
    // Meniru itu di sini (skip kedua header untuk host ini) supaya request
    // proxy terlihat sama seperti request asli yang diizinkan CDN; mengirim
    // Referer/Origin yang sebenarnya tidak pernah ada pada request asli bisa
    // membuat CDN menganggapnya request mencurigakan dan menolak dengan 403.
    const isKoudaimhCdn = isShimolife ||
      targetUrl.hostname === "koudaimg.com" || targetUrl.hostname.endsWith(".koudaimg.com") ||
      targetUrl.hostname === "koudaimh.com" || targetUrl.hostname.endsWith(".koudaimh.com");
    // GoodToon CDN: gambar diambil dari halaman situs goodtoonNNN.com, jadi
    // header Referer/Origin HARUS dari situs (bukan dari host CDN) — origin
    // dari URL gambar = img.goodtoonNNN.top ditolak CDN dengan 403.
    const isGoodtoonCdn = GOODTOON_CDN_HOST_RE.test(targetUrl.hostname);
    if (isGoodtoonCdn) {
      headers.set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36");
      headers.set("Accept", "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8");
      headers.set("Accept-Language", "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7");
      // Referer/Origin dari situs, bukan dari host CDN.
      let refOrigin = "https://www.goodtoon018.com/";
      if (referer) {
        try {
          const r = new URL(referer);
          refOrigin = r.origin + "/";
          headers.set("Origin", r.origin);
        } catch (_) {}
      }
      headers.set("Referer", refOrigin);
      if (!headers.get("Origin")) headers.set("Origin", refOrigin.replace(/\/$/, ""));
    } else if (isKoudaimhCdn) {
      headers.set("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36");
      headers.set("Accept", "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8");
      headers.set("Accept-Language", "zh-CN,zh;q=0.9,en;q=0.8");
    } else {
      let effectiveReferer = targetUrl.origin + "/";
      let effectiveOrigin = targetUrl.origin;
      if (referer) { try { const r = new URL(referer); effectiveReferer = referer; effectiveOrigin = r.origin; } catch {} }

      headers.set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36");
      headers.set("Accept", "text/html,*/*;q=0.8");
      headers.set("Referer", effectiveReferer);
      headers.set("Origin", effectiveOrigin);
    }

    try {
      let response = await safeFetch(targetUrl.toString(), { method: "GET", headers });

      // CDN Koudaimh / Rumanhua tidak selalu konsisten soal hotlink policy.
      // Coba permintaan tanpa referer terlebih dahulu (sesuai referrerpolicy
      // asli), lalu satu fallback dengan referer halaman jika CDN membalas
      // 401/403/429. Keduanya tetap dibatasi host allowlist dan timeout safeFetch.
      if (!response.ok && (isKoudaimhCdn || isNumeralCdn) && [401, 403, 429].includes(response.status)) {
        if (response.body) { try { await response.body.cancel(); } catch {} }
        const fallbackRef = isKoudaimhCdn ? "https://m.koudaimh.com/" : "https://www.rumanhua.org/";
        headers.set("Referer", fallbackRef);
        response = await safeFetch(targetUrl.toString(), { method: "GET", headers });
      }

      // CDN GoodToon memblokir IP egress Cloudflare (403) — header/origin
      // tidak berpengaruh, jadi satu-satunya jalur alternatif adalah proxy
      // pihak ketiga. translate.google.com/translate?u= 302-redirect ke
      // *.translate.goog (subdomain resmi Google) yang mengembalikan byte
      // gambar apa adanya (JPEG valid, sudah diverifikasi). safeFetch ikut
      // redirect-nya dan memvalidasi tiap hop terhadap allowlist (lihat
      // "translate.goog" di ALLOWED_HOST_SUFFIXES).
      //
      // CATATAN RUMANHUA (dmw.*.xyz): CDN-nya di belakang Cloudflare +
      // CAPTCHA (sudah diverifikasi: fetch langsung, Google Translate, Jina,
      // allorigins, corsproxy, weserv SEMUA ditolak 403/400). Tidak ada
      // jalur proxy pihak ketiga yang bisa menembus — gambar Rumanhua hanya
      // bisa diunduh kalau IP egress Cloudflare tidak sedang diblokir
      // (intermitten). 403 Rumanhua = masalah upstream, bukan bug kode.
      if (!response.ok && isGoodtoonCdn && [401, 403, 429].includes(response.status)) {
        if (response.body) { try { await response.body.cancel(); } catch {} }
        const proxyRes = await safeFetch(
          "https://translate.google.com/translate?u=" + encodeURIComponent(targetUrl.toString()),
          { method: "GET", headers: new Headers({ "User-Agent": "Mozilla/5.0" }) }
        );
        if (proxyRes.ok) response = proxyRes;
      }

      // Cek status upstream DULU sebelum menilai content-type. Sebelumnya,
      // sebuah 403 dari CDN (yang biasanya membalas halaman HTML kecil
      // berisi pesan error, bukan gambar) langsung jatuh ke pengecekan
      // isMedia di bawah dan dilaporkan sebagai 415 "Generic proxy only
      // serves media" — pesan itu menyesatkan karena masalah sebenarnya
      // adalah upstream menolak requestnya (403/429/dst), bukan proxy ini
      // yang pilih-pilih tipe konten. Membedakan ini penting untuk
      // diagnosis: 403 upstream nunjuk ke soal header/signed-URL, sedangkan
      // 415 asli nunjuk ke soal proxy dipakai untuk endpoint non-media.
      if (!response.ok) {
        if (response.body) { try { await response.body.cancel(); } catch {} }
        return new Response(
          JSON.stringify({
            error: "Upstream media request failed",
            upstreamStatus: response.status,
            upstreamStatusText: response.statusText,
            hostname: targetUrl.hostname
          }),
          { status: response.status, headers: { ...corsHeaders(request), "Content-Type": "application/json", "X-Upstream-Status": String(response.status) } }
        );
      }

      const contentType = (response.headers.get("content-type") || "").toLowerCase();
      // Sebagian edge CDN Koudaimh mengirim image bytes sebagai
      // application/octet-stream atau tanpa Content-Type. Host-nya tetap
      // sudah lolos allowlist, jadi izinkan tipe generik hanya untuk CDN
      // Koudaimh; host lain tetap wajib mengiklankan media type.
      const isMedia = contentType.startsWith("image/") || contentType.startsWith("video/") || contentType.startsWith("audio/") ||
        (isKoudaimhCdn && (!contentType || contentType === "application/octet-stream"));
      if (!isMedia) {
        if (response.body) { try { await response.body.cancel(); } catch {} }
        return new Response(
          JSON.stringify({ error: "Generic proxy only serves media (image/video/audio)", contentType: contentType || null, hostname: targetUrl.hostname }),
          { status: 415, headers: { ...corsHeaders(request), "Content-Type": "application/json" } }
        );
      }

        const responseHeaders = new Headers(response.headers);
      const cors = corsHeaders(request);
      responseHeaders.set("Access-Control-Allow-Origin", cors["Access-Control-Allow-Origin"]);
      responseHeaders.set("Access-Control-Allow-Methods", cors["Access-Control-Allow-Methods"]);
      responseHeaders.set("Access-Control-Allow-Headers", cors["Access-Control-Allow-Headers"]);
      responseHeaders.set("Cross-Origin-Resource-Policy", "cross-origin");
      responseHeaders.delete("content-security-policy");
      responseHeaders.delete("x-frame-options");
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers: responseHeaders });
    } catch (error) {
      return new Response("Proxy error: " + error.message, { status: 502, headers: corsHeaders(request) });
    }
  }
};

// umum: jika frontend sudah punya domain tetap, isi di sini untuk membatasi CORS
// (lihat bug #22). Biarkan null untuk tetap mengizinkan semua origin ("*").
//
// DIMATIKAN SEMENTARA (null) — worker ini dipakai buat percobaan fitur URL
// series di akun Cloudflare terpisah dari yang production, jadi belum ada
// satu domain frontend tetap yang pasti dipakai buat tes. Nyalakan lagi
// (isi domain frontend-nya) begitu fitur ini sudah matang dan mau dipindah
// ke worker production.
// Frontend memanggil /proxy di origin yang SAMA, jadi tidak perlu CORS
// lintas-origin. Sebelumnya ACAO="*" membuat endpoint ini bisa dipakai
// situs mana pun (open proxy). Sekarang hanya origin trialfetch.pages.dev
// (production & preview) yang diizinkan; server-side (tanpa Origin) tetap
// bisa lewat Service Binding.
function corsHeaders(request) {
  const headers = {
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS,HEAD",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Expose-Headers": "*",
    "Cache-Control": "no-store"
  };
  if (request) {
    const origin = request.headers.get("Origin") || "";
    try {
      const host = new URL(origin).hostname;
      if (host === "trialfetch.pages.dev" ||
          host.endsWith(".trialfetch.pages.dev") ||
          /-trialfetch\.pages\.dev$/.test(host)) {
        headers["Access-Control-Allow-Origin"] = origin;
      }
    } catch { /* Origin bukan URL valid -> abaikan */ }
  }
  return headers;
}
