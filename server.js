import express from "express";

const app = express();
const PORT = process.env.PORT || 10000;
const TMDB_API_KEY = (process.env.TMDB_API_KEY || "").trim();

const TODAY = new Date().toISOString().slice(0, 10);
const NEW_RELEASE_CUTOFF = "2025-01-01"; // সাম্প্রতিক নতুন রিলিজের শুরুর তারিখ

// Adult / 18+ জনরা IDs (TMDB-তে 18+ বা সন্দেহজনক কন্টেন্ট এড়াতে)
const BLOCKED_GENRE_IDS = new Set([10749]); // প্রয়োজনে এখান থেকে জনরা ID যোগ/বাদ দিতে পারেন

// আপনার চাওয়া ক্রম অনুযায়ী সব ক্যাটালগ রো
const CATALOGS = [
  // 1) New Release - Movies (বাংলা, ভারতীয় বাংলা, হিন্দি, হলিউড)
  {
    id: "new-rel-movie-bn",
    type: "movie",
    name: "New Release: Bangla Movies",
    query: {
      with_original_language: "bn",
      sort_by: "primary_release_date.desc",
      "primary_release_date.gte": NEW_RELEASE_CUTOFF,
      "primary_release_date.lte": TODAY,
      "vote_count.gte": "1"
    }
  },
  {
    id: "new-rel-movie-bn-in",
    type: "movie",
    name: "New Release: Indian Bangla Movies",
    query: {
      with_original_language: "bn",
      with_origin_country: "IN",
      sort_by: "primary_release_date.desc",
      "primary_release_date.gte": NEW_RELEASE_CUTOFF,
      "primary_release_date.lte": TODAY,
      "vote_count.gte": "2"
    }
  },
  {
    id: "new-rel-movie-hi",
    type: "movie",
    name: "New Release: Hindi Movies",
    query: {
      with_original_language: "hi",
      sort_by: "primary_release_date.desc",
      "primary_release_date.gte": NEW_RELEASE_CUTOFF,
      "primary_release_date.lte": TODAY,
      "vote_count.gte": "3"
    }
  },
  {
    id: "new-rel-movie-hollywood",
    type: "movie",
    name: "New Release: Hollywood Movies",
    query: {
      with_original_language: "en",
      with_origin_country: "US",
      sort_by: "primary_release_date.desc",
      "primary_release_date.gte": NEW_RELEASE_CUTOFF,
      "primary_release_date.lte": TODAY,
      "vote_count.gte": "10"
    }
  },

  // 2) New Release - Series (বাংলা, ভারতীয় বাংলা, হিন্দি, হলিউড)
  {
    id: "new-rel-series-bn",
    type: "series",
    name: "New Release: Bangla Series",
    query: {
      with_original_language: "bn",
      sort_by: "first_air_date.desc",
      "first_air_date.gte": NEW_RELEASE_CUTOFF,
      "first_air_date.lte": TODAY,
      "vote_count.gte": "1"
    }
  },
  {
    id: "new-rel-series-bn-in",
    type: "series",
    name: "New Release: Indian Bangla Series",
    query: {
      with_original_language: "bn",
      with_origin_country: "IN",
      sort_by: "first_air_date.desc",
      "first_air_date.gte": NEW_RELEASE_CUTOFF,
      "first_air_date.lte": TODAY,
      "vote_count.gte": "1"
    }
  },
  {
    id: "new-rel-series-hi",
    type: "series",
    name: "New Release: Hindi Series",
    query: {
      with_original_language: "hi",
      sort_by: "first_air_date.desc",
      "first_air_date.gte": NEW_RELEASE_CUTOFF,
      "first_air_date.lte": TODAY,
      "vote_count.gte": "2"
    }
  },
  {
    id: "new-rel-series-hollywood",
    type: "series",
    name: "New Release: Hollywood Series",
    query: {
      with_original_language: "en",
      with_origin_country: "US",
      sort_by: "first_air_date.desc",
      "first_air_date.gte": NEW_RELEASE_CUTOFF,
      "first_air_date.lte": TODAY,
      "vote_count.gte": "8"
    }
  },

  // 3) বাংলাদেশি কনটেন্ট (Movie & Series) এবং ভারতীয় বাংলা + হিন্দি কনটেন্ট (Movie & Series)
  {
    id: "bd-movies",
    type: "movie",
    name: "Bangladeshi Content (Movies)",
    query: {
      with_original_language: "bn",
      with_origin_country: "BD",
      sort_by: "popularity.desc",
      "primary_release_date.lte": TODAY,
      "vote_count.gte": "1"
    }
  },
  {
    id: "bd-series",
    type: "series",
    name: "Bangladeshi Content (Series)",
    query: {
      with_original_language: "bn",
      with_origin_country: "BD",
      sort_by: "popularity.desc",
      "first_air_date.lte": TODAY
    }
  },
  {
    id: "in-bn-hi-movies",
    type: "movie",
    name: "Indian Bangla & Hindi (Movies)",
    query: {
      with_original_language: "bn|hi",
      with_origin_country: "IN",
      sort_by: "popularity.desc",
      "primary_release_date.lte": TODAY,
      "vote_count.gte": "5"
    }
  },
  {
    id: "in-bn-hi-series",
    type: "series",
    name: "Indian Bangla & Hindi (Series)",
    query: {
      with_original_language: "bn|hi",
      with_origin_country: "IN",
      sort_by: "popularity.desc",
      "first_air_date.lte": TODAY,
      "vote_count.gte": "2"
    }
  },

  // 4) Highest Rated (বাংলা, ভারতীয় বাংলা, হিন্দি, হলিউড)
  {
    id: "top-rated-bn",
    type: "movie",
    name: "Highest Rated: Bangla",
    query: {
      with_original_language: "bn",
      sort_by: "vote_average.desc",
      "primary_release_date.lte": TODAY,
      "vote_count.gte": "15"
    }
  },
  {
    id: "top-rated-bn-in",
    type: "movie",
    name: "Highest Rated: Indian Bangla",
    query: {
      with_original_language: "bn",
      with_origin_country: "IN",
      sort_by: "vote_average.desc",
      "primary_release_date.lte": TODAY,
      "vote_count.gte": "15"
    }
  },
  {
    id: "top-rated-hi",
    type: "movie",
    name: "Highest Rated: Hindi",
    query: {
      with_original_language: "hi",
      sort_by: "vote_average.desc",
      "primary_release_date.lte": TODAY,
      "vote_count.gte": "50"
    }
  },
  {
    id: "top-rated-hollywood",
    type: "movie",
    name: "Highest Rated: Hollywood",
    query: {
      with_original_language: "en",
      with_origin_country: "US",
      sort_by: "vote_average.desc",
      "primary_release_date.lte": TODAY,
      "vote_count.gte": "300"
    }
  },

  // 5) Popular Now (বাংলা, ভারতীয় বাংলা, হিন্দি, হলিউড)
  {
    id: "popular-now-bn",
    type: "movie",
    name: "Popular Now: Bangla",
    query: {
      with_original_language: "bn",
      sort_by: "popularity.desc",
      "primary_release_date.lte": TODAY,
      "vote_count.gte": "3"
    }
  },
  {
    id: "popular-now-bn-in",
    type: "movie",
    name: "Popular Now: Indian Bangla",
    query: {
      with_original_language: "bn",
      with_origin_country: "IN",
      sort_by: "popularity.desc",
      "primary_release_date.lte": TODAY,
      "vote_count.gte": "5"
    }
  },
  {
    id: "popular-now-hi",
    type: "movie",
    name: "Popular Now: Hindi",
    query: {
      with_original_language: "hi",
      sort_by: "popularity.desc",
      "primary_release_date.lte": TODAY,
      "vote_count.gte": "10"
    }
  },
  {
    id: "popular-now-hollywood",
    type: "movie",
    name: "Popular Now: Hollywood",
    query: {
      with_original_language: "en",
      with_origin_country: "US",
      sort_by: "popularity.desc",
      "primary_release_date.lte": TODAY,
      "vote_count.gte": "25"
    }
  },

  // 6) Trending Now (সাম্প্রতিক সময়ে সক্রিয়/জনপ্রিয় — বাংলা, ভারতীয় বাংলা, হিন্দি, হলিউড)
  {
    id: "trending-now-bn",
    type: "movie",
    name: "Trending Now: Bangla",
    query: {
      with_original_language: "bn",
      sort_by: "popularity.desc",
      "primary_release_date.gte": "2024-01-01",
      "primary_release_date.lte": TODAY,
      "vote_count.gte": "2"
    }
  },
  {
    id: "trending-now-bn-in",
    type: "movie",
    name: "Trending Now: Indian Bangla",
    query: {
      with_original_language: "bn",
      with_origin_country: "IN",
      sort_by: "popularity.desc",
      "primary_release_date.gte": "2024-01-01",
      "primary_release_date.lte": TODAY,
      "vote_count.gte": "3"
    }
  },
  {
    id: "trending-now-hi",
    type: "movie",
    name: "Trending Now: Hindi",
    query: {
      with_original_language: "hi",
      sort_by: "popularity.desc",
      "primary_release_date.gte": "2024-01-01",
      "primary_release_date.lte": TODAY,
      "vote_count.gte": "8"
    }
  },
  {
    id: "trending-now-hollywood",
    type: "movie",
    name: "Trending Now: Hollywood",
    query: {
      with_original_language: "en",
      with_origin_country: "US",
      sort_by: "popularity.desc",
      "primary_release_date.gte": "2024-01-01",
      "primary_release_date.lte": TODAY,
      "vote_count.gte": "20"
    }
  }
];

// In-Memory Cache (৬ ঘণ্টা TTL)
const cache = new Map();
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(key, value) {
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

app.use((_req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "*");
  next();
});

function decodeConfig(raw) {
  try {
    const normalized = decodeURIComponent(raw).replace(/-/g, "+").replace(/_/g, "/");
    const parsed = JSON.parse(Buffer.from(normalized, "base64").toString("utf8"));
    if (Array.isArray(parsed.selected) && parsed.selected.length > 0) {
      return parsed.selected;
    }
  } catch {
    // fallback
  }
  return CATALOGS.map((c) => c.id);
}

function createManifest(selectedIds) {
  const active = CATALOGS.filter((c) => selectedIds.includes(c.id));
  const types = [...new Set(active.map((c) => c.type))];

  return {
    id: "bd.barishal.nuvio.regional.family.catalog",
    version: "1.1.0",
    name: "Bangla, Hindi & Hollywood Catalogs",
    description: "New releases, BD/IN rows, Top Rated, Popular & Trending rows (18+ filtered)",
    resources: ["catalog"],
    types: types.length ? types : ["movie", "series"],
    catalogs: active.map((c) => ({
      id: c.id,
      type: c.type,
      name: c.name,
      extra: [{ name: "skip", isRequired: false }]
    }))
  };
}

function isSafeFamilyItem(item) {
  if (!item || item.adult === true) return false;
  const genreIds = Array.isArray(item.genre_ids) ? item.genre_ids : [];
  if (genreIds.some((g) => BLOCKED_GENRE_IDS.has(g))) return false;

  const dateStr = item.release_date || item.first_air_date || "";
  if (dateStr && dateStr > TODAY) return false; // ভবিষ্যতের রিলিজ বাদ

  return true;
}

app.get(["/configure", "/:config/configure"], (_req, res) => {
  const checkboxes = CATALOGS.map(
    (c, idx) => `
      <label style="display:flex;align-items:center;gap:8px;margin:7px 0;cursor:pointer;">
        <input type="checkbox" name="cat" value="${c.id}" checked />
        <span><strong>${idx + 1}.</strong> ${c.name} <code>(${c.type})</code></span>
      </label>`
  ).join("\n");

  res.type("html").send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Nuvio Catalog Configure</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 680px; margin: 28px auto; padding: 0 16px; line-height: 1.45; }
    button { padding: 10px 18px; font-size: 15px; cursor: pointer; margin-top: 14px; }
    .box { margin-top: 18px; padding: 14px; background: #f4f4f6; border-radius: 8px; word-break: break-all; }
  </style>
</head>
<body>
  <h2>Nuvio Custom Catalog Builder</h2>
  <p>যে রো-গুলো চান সেগুলো রেখে বাকিগুলোর টিক তুলে দিন, তারপর লিংক জেনারেট করুন:</p>
  <form id="cfgForm">
    ${checkboxes}
    <button type="submit">Generate HTTPS Manifest Link</button>
  </form>
  <div id="out" class="box" style="display:none;"></div>
  <script>
    function toBase64Url(str) {
      const bytes = new TextEncoder().encode(str);
      let bin = "";
      for (const b of bytes) bin += String.fromCharCode(b);
      return btoa(bin).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, "");
    }
    document.getElementById("cfgForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const selected = [...document.querySelectorAll('input[name="cat"]:checked')].map((el) => el.value);
      const token = toBase64Url(JSON.stringify({ selected: selected.length ? selected : [${CATALOGS.map((c) => `"${c.id}"`).join(",")}] }));
      const url = \`\${location.origin}/\${token}/manifest.json\`;
      const out = document.getElementById("out");
      out.style.display = "block";
      out.innerHTML = \`<strong>Manifest URL:</strong><br><a href="\${url}" target="_blank">\${url}</a>\`;
    });
  </script>
</body>
</html>`);
});

app.get("/manifest.json", (_req, res) => {
  res.json(createManifest(CATALOGS.map((c) => c.id)));
});

app.get("/:config/manifest.json", (req, res) => {
  res.json(createManifest(decodeConfig(req.params.config)));
});

async function resolveImdbId(tmdbId, mediaType) {
  if (!TMDB_API_KEY) return null;
  const key = `imdb:${mediaType}:${tmdbId}`;
  const cached = getCached(key);
  if (cached !== null) return cached || null;

  try {
    const kind = mediaType === "series" ? "tv" : "movie";
    const r = await fetch(`https://api.themoviedb.org/3/${kind}/${tmdbId}/external_ids?api_key=${TMDB_API_KEY}`);
    if (!r.ok) {
      setCached(key, "");
      return null;
    }
    const data = await r.json();
    const imdbId = typeof data.imdb_id === "string" && data.imdb_id.startsWith("tt") ? data.imdb_id : "";
    setCached(key, imdbId);
    return imdbId || null;
  } catch {
    setCached(key, "");
    return null;
  }
}

app.get("/:config/catalog/:type/:id.json", async (req, res) => {
  const { type, id } = req.params;
  const catalog = CATALOGS.find((c) => c.id === id && c.type === type);
  if (!catalog) return res.json({ metas: [] });

  if (!TMDB_API_KEY) {
    return res.status(500).json({ metas: [], error: "TMDB_API_KEY is not set" });
  }

  const skip = Math.max(0, Number(req.query.skip || 0));
  const page = Math.floor(skip / 20) + 1;
  const cacheKey = `cat:${type}:${id}:p${page}`;
  const cachedMetas = getCached(cacheKey);
  if (cachedMetas) return res.json({ metas: cachedMetas });

  const endpoint = type === "series" ? "discover/tv" : "discover/movie";
  const params = new URLSearchParams({
    api_key: TMDB_API_KEY,
    include_adult: "false",
    page: String(page),
    ...catalog.query
  });

  const apiRes = await fetch(`https://api.themoviedb.org/3/${endpoint}?${params.toString()}`);
  if (!apiRes.ok) return res.json({ metas: [] });

  const data = await apiRes.json();
  const safeItems = (Array.isArray(data.results) ? data.results : [])
    .filter(isSafeFamilyItem)
    .slice(0, 20);

  const resolved = await Promise.all(
    safeItems.map(async (item) => {
      const imdbId = await resolveImdbId(item.id, type);
      if (!imdbId) return null; // IMDb ID না থাকলে মেটাডাটা/স্ট্রিম মিস হওয়ার ঝুঁকি কমাতে বাদ দেওয়া হয়েছে

      const title = item.title || item.name || "Untitled";
      const dateStr = item.release_date || item.first_air_date || "";
      const year = dateStr ? dateStr.slice(0, 4) : undefined;
      const poster = item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : undefined;

      return {
        id: imdbId,
        type,
        name: title,
        poster,
        releaseInfo: year,
        description: item.overview || undefined
      };
    })
  );

  const metas = resolved.filter(Boolean);
  setCached(cacheKey, metas);
  res.json({ metas });
});

app.listen(PORT, () => {
  console.log(`Catalog addon running on port ${PORT}`);
});
