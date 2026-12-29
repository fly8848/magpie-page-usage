import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const dir = dirname(fileURLToPath(import.meta.url))
const page = join(dir, "..", "page")
const scope = {}
new Function("globalThis", readFileSync(join(page, "view.js"), "utf8"))(scope)
const V = scope.UsageView

const summary = {
  period: "30d", since: "2026-11-30T00:00:00+08:00", calls: 40212, errors: 804,
  input: 217800000, output: 32000000, cacheRead: 4260000000, cost: 70.79,
  models: [
    { model: "deepseek-v4.1-flash", calls: 19232, input: 100000000, output: 12600000, cost: 0 },
    { model: "deepseek/deepseek-v4.1-flash", calls: 10709, input: 80000000, output: 7900000, cost: 32.48 },
    { model: "hy4.1-flash", calls: 3456, input: 16000000, output: 1500000, cost: 0 },
  ],
}

const day = {
  agents: [
    { id: "omp", models: [
      { model: "deepseek-v4.1-flash", input: 100000000, output: 12600000, cacheRead: 3000000000 },
      { model: "hy4.1-flash", input: 16000000, output: 1500000, cacheRead: 400000 },
    ] },
    { id: "codex", models: [
      { model: "deepseek/deepseek-v4.1-flash", input: 80000000, output: 7900000, cacheRead: 1000000000 },
    ] },
  ],
}

test("numbers follow Magpie's built-in count (fmtN): 万/亿 in Chinese, K/M/B in English", () => {
  assert.deepEqual(
    [999, 12345, 123456, 1234567, 12345678, 127000000, 249800000, 4260000000].map((n) => V.count(n, "zh-CN")),
    ["999", "1.2 万", "12.3 万", "123.5 万", "1234.6 万", "1.27 亿", "2.5 亿", "42.6 亿"],
  )
  assert.deepEqual(
    [999, 12345, 123456, 1234567, 12345678, 2.5e9].map((n) => V.count(n, "en")),
    ["999", "12.3K", "123K", "1.2M", "12M", "2.50B"],
  )
})

test("tiles are the token side only: Token, Input, Output and cache read", () => {
  const zh = V.tiles(summary, "zh-CN")
  assert.deepEqual(zh.map((t) => [t.key, t.label, t.value]), [
    ["tokens", "Token", "2.5 亿"],
    ["input", "输入", "2.18 亿"],
    ["output", "输出", "3200 万"],
    ["cacheRead", "缓存读取", "42.6 亿"],
  ])
  assert.equal(zh[3].sub, "命中率 95%")
  assert.equal(zh[0].sub, "")
})

test("rows show Input, Output and cache rate; aliases merge one model's names", () => {
  // without the mapping the prefixed name is its own row
  assert.deepEqual(V.rows(summary, day, "zh-CN").map((r) => r.name), ["deepseek-v4.1-flash", "deepseek/deepseek-v4.1-flash", "hy4.1-flash"])
  const aliases = { "deepseek/deepseek-v4.1-flash": "deepseek-v4.1-flash" }
  const rows = V.rows(summary, day, "zh-CN", aliases)
  assert.deepEqual(rows.map((r) => r.name), ["deepseek-v4.1-flash", "hy4.1-flash"])
  assert.deepEqual(
    rows.map((r) => [r.input, r.output, r.cache, r.cacheRate]),
    [
      // input 1.8e8, cache read 4e9 (both agents' entries summed) → 4e9/(4e9+1.8e8) = 96%
      ["1.8 亿", "2050 万", "40 亿", "96%"],
      // input 1.6e7, cache read 4e5 → 2.4%
      ["1600 万", "150 万", "40 万", "2%"],
    ],
  )
  // keys match without regard to case; an empty target is ignored
  const upper = V.rows(summary, day, "en", { "DEEPSEEK/deepseek-v4.1-flash": "deepseek-v4.1-flash", "hy4.1-flash": " " })
  assert.deepEqual(upper.map((r) => r.name), ["deepseek-v4.1-flash", "hy4.1-flash"])
  // no mapping, no merge
  const other = V.rows({ models: [{ model: "vendor-x/some-model", input: 10, output: 5 }] }, null, "en")
  assert.equal(other[0].name, "vendor-x/some-model")
  // no day data → cache amount and rate unknown, not 0
  assert.equal(other[0].cache, "—")
  assert.equal(other[0].cacheRate, "—")
  // a model with no tokens is left out
  assert.equal(V.rows({ models: [{ model: "idle", input: 0, output: 0 }] }, null, "en").length, 0)
})

test("an empty period has nothing to divide by", () => {
  const t = V.tiles({ input: 0, output: 0, cacheRead: 0, models: [] }, "zh")
  assert.deepEqual(t.map((x) => x.value), ["0", "0", "0", "0"])
  assert.equal(V.rows({ models: [] }, null, "zh").length, 0)
})
