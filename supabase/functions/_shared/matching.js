// Fichier généré par scripts/bundle-matching.mjs depuis packages/matching : ne pas modifier à la main.

// packages/shared/src/religions.ts
var RELIGION_TREE = [
  {
    id: "christianisme",
    label: "Chr\xE9tien",
    children: [
      {
        id: "catholique",
        label: "Catholique",
        children: [
          { id: "catholique-latin", label: "Latin" },
          { id: "catholique-maronite", label: "Maronite" },
          { id: "catholique-melkite", label: "Melkite" },
          { id: "catholique-chaldeen", label: "Chald\xE9en" },
          { id: "catholique-copte", label: "Copte catholique" },
          { id: "catholique-syriaque", label: "Syriaque catholique" },
          { id: "catholique-armenien", label: "Arm\xE9nien catholique" }
        ]
      },
      {
        id: "orthodoxe",
        label: "Orthodoxe",
        children: [
          {
            id: "orthodoxe-oriental",
            label: "Orthodoxe oriental",
            children: [
              { id: "orthodoxe-copte", label: "Copte orthodoxe" },
              { id: "orthodoxe-ethiopien-erythreen", label: "\xC9thiopien / \xC9rythr\xE9en" },
              { id: "orthodoxe-syriaque", label: "Syriaque orthodoxe" },
              { id: "orthodoxe-armenien-apostolique", label: "Arm\xE9nien apostolique" }
            ]
          },
          {
            id: "orthodoxe-byzantin",
            label: "Orthodoxe byzantin",
            children: [
              { id: "orthodoxe-grec", label: "Grec" },
              { id: "orthodoxe-russe", label: "Russe" },
              { id: "orthodoxe-serbe", label: "Serbe" },
              { id: "orthodoxe-roumain", label: "Roumain" },
              { id: "orthodoxe-antiochien", label: "Antiochien" }
            ]
          }
        ]
      },
      {
        id: "protestant",
        label: "Protestant / \xC9vang\xE9lique",
        children: [
          { id: "protestant-evangelique", label: "\xC9vang\xE9lique" },
          { id: "protestant-pentecotiste", label: "Pentec\xF4tiste" },
          { id: "protestant-baptiste", label: "Baptiste" },
          { id: "protestant-reforme-lutherien", label: "R\xE9form\xE9 / Luth\xE9rien" },
          { id: "protestant-adventiste", label: "Adventiste" }
        ]
      }
    ]
  },
  {
    id: "islam",
    label: "Musulman",
    children: [
      {
        id: "sunnite",
        label: "Sunnite",
        children: [
          { id: "sunnite-malikite", label: "Malikite" },
          { id: "sunnite-hanafite", label: "Hanafite" },
          { id: "sunnite-chafeite", label: "Chaf\xE9ite" },
          { id: "sunnite-hanbalite", label: "Hanbalite" }
        ]
      },
      {
        id: "chiite",
        label: "Chiite",
        children: [
          { id: "chiite-duodecimain", label: "Duod\xE9cimain" },
          { id: "chiite-ismaelien", label: "Isma\xE9lien" }
        ]
      },
      { id: "ibadite", label: "Ibadite" }
    ]
  },
  {
    id: "judaisme",
    label: "Juif",
    children: [
      { id: "judaisme-ashkenaze", label: "Ashk\xE9naze" },
      { id: "judaisme-sefarade", label: "S\xE9farade" },
      { id: "judaisme-mizrahi", label: "Mizrahi" }
    ]
  },
  {
    id: "autres-religions",
    label: "Autre religion",
    children: [
      { id: "bouddhisme", label: "Bouddhiste" },
      { id: "hindouisme", label: "Hindou" },
      { id: "sikhisme", label: "Sikh" },
      { id: "druze", label: "Druze" },
      { id: "alaouite", label: "Alaouite" },
      { id: "yezidi", label: "Y\xE9zidi" }
    ]
  },
  { id: "sans-religion", label: "Sans religion / spirituel" }
];
function flattenReligions(tree = RELIGION_TREE) {
  const out = [];
  const walk = (nodes, parentId, level, rootId) => {
    for (const node of nodes) {
      const root = rootId ?? node.id;
      out.push({ id: node.id, label: node.label, parentId, level, rootId: root });
      if (node.children) walk(node.children, node.id, level + 1, root);
    }
  };
  walk(tree, null, 1, null);
  return out;
}
var FLAT = flattenReligions();
var BY_ID = new Map(FLAT.map((r) => [r.id, r]));
function getReligion(id) {
  return BY_ID.get(id);
}

// packages/shared/src/origins.ts
var LANGUAGES = {
  fr: "Fran\xE7ais",
  en: "Anglais",
  es: "Espagnol",
  pt: "Portugais",
  ar: "Arabe",
  tr: "Turc",
  ro: "Roumain",
  ru: "Russe",
  wo: "Wolof",
  am: "Amharique",
  hi: "Hindi",
  ur: "Ourdou"
};
var NEIGHBOUR_REGIONS = {
  "amerique-latine-hispanophone": ["lusophones"],
  lusophones: ["amerique-latine-hispanophone"],
  maghreb: ["moyen-orient"],
  "moyen-orient": ["maghreb"],
  "afrique-ouest": ["afrique-centrale-est"],
  "afrique-centrale-est": ["afrique-ouest"],
  "europe-est-balkans": ["europe-ouest"],
  "asie-sud": [],
  "europe-ouest": ["europe-est-balkans"]
};
var COUNTRIES = [
  { code: "AR", label: "Argentine", region: "amerique-latine-hispanophone" },
  { code: "BO", label: "Bolivie", region: "amerique-latine-hispanophone" },
  { code: "CL", label: "Chili", region: "amerique-latine-hispanophone" },
  { code: "CO", label: "Colombie", region: "amerique-latine-hispanophone" },
  { code: "CU", label: "Cuba", region: "amerique-latine-hispanophone" },
  { code: "DO", label: "R\xE9publique dominicaine", region: "amerique-latine-hispanophone" },
  { code: "EC", label: "\xC9quateur", region: "amerique-latine-hispanophone" },
  { code: "MX", label: "Mexique", region: "amerique-latine-hispanophone" },
  { code: "PE", label: "P\xE9rou", region: "amerique-latine-hispanophone" },
  { code: "VE", label: "Venezuela", region: "amerique-latine-hispanophone" },
  { code: "BR", label: "Br\xE9sil", region: "lusophones" },
  { code: "PT", label: "Portugal", region: "lusophones" },
  { code: "CV", label: "Cap-Vert", region: "lusophones" },
  { code: "AO", label: "Angola", region: "lusophones" },
  { code: "DZ", label: "Alg\xE9rie", region: "maghreb" },
  { code: "MA", label: "Maroc", region: "maghreb" },
  { code: "TN", label: "Tunisie", region: "maghreb" },
  { code: "LY", label: "Libye", region: "maghreb" },
  { code: "EG", label: "\xC9gypte", region: "moyen-orient" },
  { code: "IQ", label: "Irak", region: "moyen-orient" },
  { code: "JO", label: "Jordanie", region: "moyen-orient" },
  { code: "LB", label: "Liban", region: "moyen-orient" },
  { code: "PS", label: "Palestine", region: "moyen-orient" },
  { code: "SY", label: "Syrie", region: "moyen-orient" },
  { code: "TR", label: "Turquie", region: "moyen-orient" },
  { code: "IR", label: "Iran", region: "moyen-orient" },
  { code: "AM", label: "Arm\xE9nie", region: "moyen-orient" },
  { code: "BJ", label: "B\xE9nin", region: "afrique-ouest" },
  { code: "BF", label: "Burkina Faso", region: "afrique-ouest" },
  { code: "CI", label: "C\xF4te d'Ivoire", region: "afrique-ouest" },
  { code: "GN", label: "Guin\xE9e", region: "afrique-ouest" },
  { code: "ML", label: "Mali", region: "afrique-ouest" },
  { code: "NG", label: "Nigeria", region: "afrique-ouest" },
  { code: "SN", label: "S\xE9n\xE9gal", region: "afrique-ouest" },
  { code: "TG", label: "Togo", region: "afrique-ouest" },
  { code: "CM", label: "Cameroun", region: "afrique-centrale-est" },
  { code: "CD", label: "RD Congo", region: "afrique-centrale-est" },
  { code: "CG", label: "Congo", region: "afrique-centrale-est" },
  { code: "ER", label: "\xC9rythr\xE9e", region: "afrique-centrale-est" },
  { code: "ET", label: "\xC9thiopie", region: "afrique-centrale-est" },
  { code: "GA", label: "Gabon", region: "afrique-centrale-est" },
  { code: "PL", label: "Pologne", region: "europe-est-balkans" },
  { code: "RO", label: "Roumanie", region: "europe-est-balkans" },
  { code: "RS", label: "Serbie", region: "europe-est-balkans" },
  { code: "UA", label: "Ukraine", region: "europe-est-balkans" },
  { code: "RU", label: "Russie", region: "europe-est-balkans" },
  { code: "GR", label: "Gr\xE8ce", region: "europe-est-balkans" },
  { code: "BD", label: "Bangladesh", region: "asie-sud" },
  { code: "IN", label: "Inde", region: "asie-sud" },
  { code: "LK", label: "Sri Lanka", region: "asie-sud" },
  { code: "PK", label: "Pakistan", region: "asie-sud" },
  { code: "FR", label: "France", region: "europe-ouest" },
  { code: "IT", label: "Italie", region: "europe-ouest" },
  { code: "ES", label: "Espagne", region: "europe-ouest" },
  { code: "BE", label: "Belgique", region: "europe-ouest" }
];
var COUNTRY_BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]));
function regionOfCountry(code) {
  return COUNTRY_BY_CODE.get(code)?.region;
}

// packages/shared/src/countdown.ts
var MINUTE = 6e4;
var HOUR = 60 * MINUTE;
var DAY = 24 * HOUR;

// packages/shared/src/index.ts
var TABLE_SIZE = 6;
var TABLE_MIN_SIZE = 4;

// packages/matching/src/index.ts
var DEFAULT_WEIGHTS = {
  sameRegion: 3,
  neighbourRegion: 1,
  sameReligion: 2,
  sameReligionBranch: 1,
  closeAge: 1,
  closeAgeYears: 8,
  metBefore: -5,
  mutualWantsToSeeAgain: 2
};
var IDEAL_PER_GENDER = TABLE_SIZE / 2;
var RELAXED_PER_GENDER = IDEAL_PER_GENDER + 1;
function isBlocked(a, b) {
  return Boolean(a.blocked?.includes(b.id) || b.blocked?.includes(a.id));
}
function religionBranch(religionId) {
  let node = getReligion(religionId);
  while (node && node.level > 2 && node.parentId) node = getReligion(node.parentId);
  return node?.id;
}
function pairScore(a, b, w = DEFAULT_WEIGHTS) {
  let score = 0;
  const ra = regionOfCountry(a.countryCode);
  const rb = regionOfCountry(b.countryCode);
  if (ra && rb) {
    if (ra === rb) score += w.sameRegion;
    else if (NEIGHBOUR_REGIONS[ra].includes(rb)) score += w.neighbourRegion;
  }
  if (a.religionId === b.religionId) score += w.sameReligion;
  else if (religionBranch(a.religionId) === religionBranch(b.religionId)) score += w.sameReligionBranch;
  if (Math.abs(a.age - b.age) <= w.closeAgeYears) score += w.closeAge;
  const met = a.metBefore?.includes(b.id) || b.metBefore?.includes(a.id);
  if (met) {
    const mutual = a.wantsToSeeAgain?.includes(b.id) && b.wantsToSeeAgain?.includes(a.id);
    score += mutual ? w.mutualWantsToSeeAgain : w.metBefore;
  }
  return score;
}
function commonLanguages(members) {
  const [first, ...rest] = members;
  const common = new Set(first?.languages ?? []);
  for (const m of rest) for (const l of [...common]) if (!m.languages.includes(l)) common.delete(l);
  return common;
}
function canJoin(table, c, maxPerGender) {
  if (table.some((m) => isBlocked(m, c))) return false;
  if (commonLanguages([...table, c]).size === 0) return false;
  if (maxPerGender !== null && table.filter((m) => m.gender === c.gender).length >= maxPerGender) return false;
  return true;
}
function tableScore(members, w) {
  let s = 0;
  for (let i = 0; i < members.length; i++)
    for (let j = i + 1; j < members.length; j++) s += pairScore(members[i], members[j], w);
  return s;
}
function difficulty(c, pool) {
  const region = regionOfCountry(c.countryCode);
  return pool.filter((o) => o.id !== c.id && regionOfCountry(o.countryCode) === region).length;
}
function matchPool(pool, w, result) {
  const remaining = [...pool].sort((a, b) => difficulty(a, pool) - difficulty(b, pool));
  const genderLimited = pool[0]?.queue === "general";
  while (remaining.length >= TABLE_MIN_SIZE) {
    const seed = remaining.shift();
    const table = [seed];
    for (const cap of genderLimited ? [IDEAL_PER_GENDER, RELAXED_PER_GENDER] : [null]) {
      while (table.length < TABLE_SIZE) {
        let best;
        let bestGain = -Infinity;
        for (const c of remaining) {
          if (!canJoin(table, c, cap)) continue;
          const gain = table.reduce((s, m) => s + pairScore(m, c, w), 0);
          if (gain > bestGain) {
            bestGain = gain;
            best = c;
          }
        }
        if (!best) break;
        table.push(best);
        remaining.splice(remaining.indexOf(best), 1);
      }
    }
    if (table.length < TABLE_MIN_SIZE) {
      for (const m of table.slice(1)) remaining.push(m);
      result.unplaced.push({ id: seed.id, reason: "no-compatible-table" });
      continue;
    }
    const warnings = [];
    if (table.length < TABLE_SIZE) warnings.push(`table de ${table.length} personnes`);
    if (genderLimited) {
      const women = table.filter((m) => m.gender === "femme").length;
      const men = table.length - women;
      if (women !== men) warnings.push(`\xE9quilibre ${women} femmes / ${men} hommes`);
    }
    result.tables.push({ memberIds: table.map((m) => m.id), score: tableScore(table, w), warnings });
  }
  for (const c of remaining) result.unplaced.push({ id: c.id, reason: "pool-too-small" });
}
function matchSlot(candidates, weights = DEFAULT_WEIGHTS) {
  const result = { tables: [], unplaced: [] };
  const pools = /* @__PURE__ */ new Map();
  for (const c of candidates) {
    const key = `${c.queue}|${c.wantedReligionRoot}`;
    const pool = pools.get(key) ?? [];
    pool.push(c);
    pools.set(key, pool);
  }
  for (const pool of pools.values()) matchPool(pool, weights, result);
  return result;
}

// packages/matching/src/pool.ts
var KNOWN_LANGUAGES = new Set(Object.keys(LANGUAGES));
function toCandidate(row) {
  return {
    id: row.id,
    gender: row.gender,
    queue: row.queue,
    religionId: row.religion_id,
    wantedReligionRoot: row.wanted_religion_root,
    countryCode: row.country_code,
    languages: (row.languages ?? []).filter((l) => KNOWN_LANGUAGES.has(l)),
    age: row.age,
    blocked: row.blocked ?? [],
    metBefore: row.met_before ?? [],
    wantsToSeeAgain: row.wants_to_see_again ?? []
  };
}
function matchEvent(rows, weights = DEFAULT_WEIGHTS) {
  return matchSlot(rows.map(toCandidate), weights);
}
function summarize(result) {
  return {
    tables: result.tables.length,
    placed: result.tables.reduce((n, t) => n + t.memberIds.length, 0),
    unplaced: result.unplaced.length
  };
}
export {
  matchEvent,
  summarize,
  toCandidate
};
