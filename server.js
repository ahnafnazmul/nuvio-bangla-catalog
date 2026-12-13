import express from "express";

const app = express();
const PORT = process.env.PORT || 3000;
const TMDB_API_KEY = process.env.TMDB_API_KEY || "";

// চাইলে এখানে নিজের পছন্দমতো কিউরেটেড TMDB/IMDb আইডি রাখতে পারেন (বিশেষত Dubbed বা BD/IN স্পেশাল রো-এর জন্য)
const CURATED_HINDI_DUBBED_MOVIES = [
  // উদাহরণ: { id: "tt...", name: "Movie Title", year: "2024", poster: "https://..." }
];

const CATALOGS = [
  {
    id: "bn-all-movies",
    type: "movie",
    name: "Bengali Content (Movies)",
    query: { with_original_language: "bn", sort_by: "popularity.desc", "vote_count.gte": "5" }
  },
  {
    id: "bn-bd-movies",
    type: "movie",
    name: "Bengali Bangladeshi (Movies)",
    query: { with_original_language: "bn", with_origin_country: "BD", sort_by: "primary_release_date.desc" }
  },
  {
    id: "bn-in-movies",
    type: "movie",
    name: "Bengali Indian (Movies)",
    query: { with_original_language: "bn", with_origin_country: "IN", sort_by: "popularity.desc", "vote_count.gte": "10" }
  },
  {
    id: "hi-movies",
    type: "movie",
    name: "Hindi Content (Movies)",
    query: { with_original_language: "hi", sort_by: "popularity.desc", "vote_count.gte": "20" }
  },
  {
    id: "hi-dubbed-movies",
    type: "movie",
    name: "Hindi Dubbed (Curated)",
    curated: true
  },
  {
    id: "bn-all-series",
    type: "series",
    name: "Bengali Content (Series)",
    query: { with_original_language: "bn", sort_by: "popularity.desc" }
  },
  {
    id: "bn-bd-series",
    type: "series",
    name: "Bengali Bangladeshi (Series)",
    query: { with_original_language: "bn", with_origin_country: "BD", sort_by: "first_air_date.desc" }
  },
  {
    id: "bn-in-series",
    type: "series",
    name: "Bengali Indian (Series)",
    query: { with_original_language: "bn", with_origin_country: "IN", sort_by: "popularity.desc" }
  },
  {
    id: "hi-series",
    type: "series",
    name: "Hindi Content (Series)",
    query: { with_original_language: "hi", sort_by: "popularity.desc", "vote_count.gte": "15" }
  }
];

// সহজ In-Memory Cache (৬ ঘণ্টা TTL)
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

function encodeConfig(obj) {
  return Buffer.from(JSON.stringify(obj), "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function decodeConfig(raw) {
  try {
    const normalized = decodeURIComponent(raw).replace(/-/g, "+").replace(/_/g, "/");
    const parsed = JSON.parse(Buffer.from(normalized, "base64").toString("utf8"));
    if (Array.isArray(parsed.selected) && parsed.selected.length > 0) {
      return parsed.selected;
    }
  } catch {
    // fallback to all catalogs
  }
  return CATALOGS.map((c) => c.id);
}

function createManifest(selectedIds) {
  const active = CATALOGS.filter((c) => selectedIds.includes(c.id));
  const types = [...new Set(active.map((c) => c.type))];

  return {
    id: "bd.barishal.nuvio.custom.regional.catalog",
    version: "1.0.0",
    name: "Custom Bangla & Hindi Catalogs",
    description: "Custom rows for Bengali, Bangladeshi, Indian Bengali, Hindi, and Hindi Dubbed content",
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

app.get(["/configure", "/:config/configure"], (_req, res) => {
  const inputs = CATALOGS.map(
    (c, idx) => `
      <label style="display:flex;align-items:center;gap:8px;margin:8px 0;cursor:pointer;">
        <input type="checkbox" name="cat" value="${c.id}" checked />
        <span><strong>${idx + 1}.</strong> ${c.name} <code>(${c.type})</code></span>
      </label>`
  ).join("\n");

  res.type("html").send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Nuvio Custom Catalog Builder</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 640px; margin: 32px auto; padding: 0 16px; line-height: 1.5; }
    button { padding: 10px 16px; font-size: 15px; cursor: pointer; margin-top: 12px; }
    .box { margin-top: 20px; padding: 14px; background: #f4f4f6; border-radius: 8px; word-break: break-all; }
  </style>
</head>
<body>
  <h2>Nuvio Custom Catalog Row Builder</h2>
  <p>আপনার পছন্দের রো-গুলো সিলেক্ট করে <code>manifest.json</code> লিংক তৈরি করুন (ক্রম অনুযায়ী সাজাতে চাইলে নিচের লিস্ট/কোড কাস্টমাইজ করুন):</p>
  <form id="builderForm">
    ${inputs}
    <button type="submit">Generate HTTPS Manifest Link</button>
  </form>
  <div id="result" class="box" style="display:none;"></div>
  <script>
    function toBase64Url(str) {
      const bytes = new TextEncoder().encode(str);
      let bin = "";
      for (const b of bytes) bin += String.fromCharCode(b);
      return btoa(bin).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, "");
    }
    document.getElementById("builderForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const selected = [...document.querySelectorAll('input[name="cat"]:checked')].map((el) => el.value);
      const token = toBase64Url(JSON.stringify({ selected: selected.length ? selected : [${CATALOGS.map((c) => `"${c.id}"`).join(",")}] }));
      const url = \`\${location.origin}/\${token}/manifest.json\`;
      const box = document.getElementById("result");
      box.style.display = "block";
      box.innerHTML = \`<strong>Manifest URL:</strong><br><a href="\${url}" target="_blank">\${url}</a>\`;
    });
  </script>
</body>
</html>`);
});

app.get("/manifest.json", (_req, res) => {
  res.json(createManifest(CATALOGS.map((c) => c.id)));
});

app.get("/:config/manifest.json", (req, res) => {
  const selected = decodeConfig(req.params.config);
  res.json(createManifest(selected));
});

async function resolveExternalId(tmdbId, mediaType) {
  if (!TMDB_API_KEY) return `tmdb:${tmdbId}`;
  const cacheKey = `ext:${mediaType}:${tmdbId}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  try {
    const kind = mediaType === "series" ? "tv" : "movie";
    const res = await fetch(`https://api.themoviedb.org/3/${kind}/${tmdbId}/external_ids?api_key=${TMDB_API_KEY}`);
    if (!res.ok) return `tmdb:${tmdbId}`;
    const data = await res.json();
    const resolved = data.imdb_id ? data.imdb_id : `tmdb:${tmdbId}`;
    setCached(cacheKey, resolved);
    return resolved;
  } catch {
    return `tmdb:${tmdbId}`;
  }
}

app.get("/:config/catalog/:type/:id.json", async (req, res) => {
  const { type, id } = req.params;
  const catalog = CATALOGS.find((c) => c.id === id && c.type === type);
  if (!catalog) return res.json({ metas: [] });

  const skip = Math.max(0, Number(req.query.skip || 0));

  if (catalog.curated) {
    const slice = CURATED_HINDI_DUBBED_MOVIES.slice(skip, skip + 20);
    return res.json({
      metas: slice.map((m) => ({
        id: m.id,
        type: "movie",
        name: m.name,
        poster: m.poster,
        releaseInfo: m.year
      }))
    });
  }

  if (!TMDB_API_KEY) {
    return res.status(500).json({ metas: [], error: "TMDB_API_KEY missing" });
  }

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
  const rawItems = Array.isArray(data.results) ? data.results.slice(0, 20) : [];

  const metas = await Promise.all(
    rawItems.map(async (item) => {
      const title = item.title || item.name || "Untitled";
      const dateField = item.release_date || item.first_air_date || "";
      const year = dateField ? dateField.slice(0, 4) : undefined;
      const poster = item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : undefined;
      const resolvedId = await resolveExternalId(item.id, type);

      return {
        id: resolvedId,
        type,
        name: title,
        poster,
        releaseInfo: year,
        description: item.overview || undefined
      };
    })
  );

  setCached(cacheKey, metas);
  res.json({ metas });
});

app.listen(PORT, () => {
  console.log(`Catalog addon running on http://localhost:${PORT}/configure`);
});
