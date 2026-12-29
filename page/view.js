// What the page shows, worked out from usage:summary and usage:day without
// the DOM, so a test can check it. A classic script: it sets globalThis.UsageView.
(() => {
  const TEXT = {
    en: {
      title: "Usage", today: "Today", "7d": "7 days", "30d": "30 days", models: "Models",
      tokens: "Tokens", input: "Input", output: "Output", cacheRead: "cache read", hitRate: "hit rate",
      cache: "cache", cacheRate: "cache rate", since: "Since", noCalls: "No calls in this period.", failed: "Couldn't read usage",
    },
    zh: {
      title: "用量", today: "今天", "7d": "7 天", "30d": "30 天", models: "模型",
      tokens: "Token", input: "输入", output: "输出", cacheRead: "缓存读取", hitRate: "命中率",
      cache: "缓存", cacheRate: "缓存率", since: "起始于", noCalls: "这段时间没有调用。", failed: "读取用量失败",
    },
  };
  const PERIODS = ["today", "7d", "30d"];

  function text(lang) {
    return String(lang || "").toLowerCase().startsWith("zh") ? TEXT.zh : TEXT.en;
  }

  // Magpie's own count (app.js fmtN): in Chinese 249800000 → "2.5 亿",
  // 681000 → "68.1 万"; in English 1.2M, 12M, 2.50B.
  function count(n, lang) {
    n = Number(n) || 0;
    if (String(lang || "").toLowerCase().startsWith("zh")) {
      if (n >= 1e8) return +(n / 1e8).toFixed(2) + " 亿";
      if (n >= 1e4) return +(n / 1e4).toFixed(1) + " 万";
      return String(n);
    }
    if (n >= 1e9) return (n / 1e9).toFixed(2) + "B";
    if (n >= 1e7) return Math.round(n / 1e6) + "M";
    if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
    if (n >= 1e5) return Math.round(n / 1e3) + "K";
    if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
    return String(n);
  }

  function percent(part, whole) {
    if (!whole) return "0%";
    const p = (part / whole) * 100;
    return (p < 1 && p > 0 ? p.toFixed(1) : Math.round(p)) + "%";
  }

  // tiles are the token totals: [{ key, label, value, sub }]
  function tiles(s, lang) {
    const t = text(lang);
    const input = Number(s.input) || 0;
    const output = Number(s.output) || 0;
    const cache = Number(s.cacheRead) || 0;
    return [
      { key: "tokens", label: t.tokens, value: count(input + output, lang), sub: "" },
      { key: "input", label: t.input, value: count(input, lang), sub: "" },
      { key: "output", label: t.output, value: count(output, lang), sub: "" },
      { key: "cacheRead", label: t.cacheRead, value: count(cache, lang), sub: cache ? `${t.hitRate} ${percent(cache, cache + input)}` : "" },
    ];
  }

  // aliases is the user's mapping of one model name to the model it is
  // counted under, from the plugin's options: { "deepseek/deepseek-v4.1-flash":
  // "deepseek-v4.1-flash" }. A name without one is its own row. Keys match
  // without regard to case; an empty target is ignored.
  function aliasMap(aliases) {
    const map = new Map();
    if (aliases && typeof aliases === "object" && !Array.isArray(aliases)) {
      for (const [from, to] of Object.entries(aliases)) {
        if (typeof to === "string" && to.trim() && from.trim()) map.set(from.trim().toLowerCase(), to.trim());
      }
    }
    return map;
  }

  // models is one entry a model name: usage:summary has an entry for each
  // provider a model went through (and each place a provider went to), each
  // named by the model alone, so a model served by two providers came twice
  // under one name (#1580). They are summed into one.
  function models(s, aliases) {
    const list = Array.isArray(s.models) ? s.models : [];
    const map = aliasMap(aliases);
    const by = new Map();
    for (const m of list) {
      const name = String(m?.model || "?");
      const model = map.get(name.toLowerCase()) || name;
      const one = by.get(model) || { model, input: 0, output: 0 };
      one.input += Number(m?.input) || 0;
      one.output += Number(m?.output) || 0;
      by.set(model, one);
    }
    return [...by.values()];
  }

  // cacheReads is each model's cache read from usage:day (usage:summary
  // gives no cache read for a model): every agent's models of one name are
  // summed, under the same alias mapping as the rows.
  function cacheReads(day, aliases) {
    const map = aliasMap(aliases);
    const by = new Map();
    for (const a of Array.isArray(day?.agents) ? day.agents : []) {
      for (const m of Array.isArray(a?.models) ? a.models : []) {
        const name = String(m?.model || "?");
        const model = map.get(name.toLowerCase()) || name;
        by.set(model, (by.get(model) || 0) + (Number(m?.cacheRead) || 0));
      }
    }
    return by;
  }

  // rows are the models, by tokens: [{ name, input, output, cache, cacheRate, share }],
  // share being the bar's width, 0–1, of the first row's
  function rows(s, day, lang, aliases) {
    const cache = cacheReads(day, aliases);
    const of = (m) => m.input + m.output;
    const list = models(s, aliases).filter((m) => of(m) > 0).sort((a, b) => of(b) - of(a) || a.model.localeCompare(b.model));
    const top = list.length ? of(list[0]) : 0;
    return list.map((m) => {
      const c = cache.has(m.model) ? cache.get(m.model) : null;
      return {
        name: String(m.model || "?"),
        input: count(m.input, lang),
        output: count(m.output, lang),
        cache: c == null ? "—" : count(c, lang),
        cacheRate: c == null ? "—" : percent(c, c + m.input),
        share: top > 0 ? of(m) / top : 0,
      };
    });
  }

  // since is when the period starts, in the reader's own words
  function since(s, lang) {
    const t = text(lang);
    const d = new Date(s.since);
    if (!s.since || isNaN(d)) return "";
    const day = d.toLocaleDateString(lang || "en", { year: "numeric", month: "short", day: "numeric" });
    return `${t.since} ${day}`;
  }

  globalThis.UsageView = { PERIODS, text, count, percent, tiles, rows, since };
})();
