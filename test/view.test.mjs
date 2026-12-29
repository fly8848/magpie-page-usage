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

test("tiles show cache read as its own tile, not in small text", () => {
  const zh = V.tiles(summary, "zh-CN")
  assert.deepEqual(zh.map((t) => [t.key, t.label, t.value]), [
    ["calls", "调用", "4 万"],
    ["errors", "错误", "804"],
    ["tokens", "Token", "2.5 亿"],
    ["input", "输入", "2.18 亿"],
    ["output", "输出", "3200 万"],
    ["cacheRead", "缓存读取", "42.6 亿"],
    ["cost", "费用", "$70.79"],
  ])
  assert.equal(zh[1].sub, "2% 的调用")
  assert.equal(zh[5].sub, "命中率 95%")
  assert.equal(zh[2].sub, "")
})

test("aliases option maps one model name to the model it is counted under", () => {
  // without the mapping the prefixed name is its own row
  assert.deepEqual(V.rows(summary, "tokens", "zh-CN").map((r) => r.name), ["deepseek-v4.1-flash", "deepseek/deepseek-v4.1-flash", "hy4.1-flash"])
  const aliases = { "deepseek/deepseek-v4.1-flash": "deepseek-v4.1-flash" }
  const rows = V.rows(summary, "tokens", "zh-CN", aliases)
  assert.deepEqual(rows.map((r) => r.name), ["deepseek-v4.1-flash", "hy4.1-flash"])
  assert.equal(rows[0].value, "2 亿")
  assert.equal(rows[0].detail, "3 万 调用")
  // keys match without regard to case; an empty target is ignored
  const upper = V.rows(summary, "tokens", "en", { "DEEPSEEK/deepseek-v4.1-flash": "deepseek-v4.1-flash", "hy4.1-flash": " " })
  assert.deepEqual(upper.map((r) => r.name), ["deepseek-v4.1-flash", "hy4.1-flash"])
  // no mapping, no merge
  const other = V.rows({ models: [{ model: "vendor-x/some-model", calls: 2, input: 10, output: 5, cost: 0 }] }, "tokens", "en")
  assert.equal(other[0].name, "vendor-x/some-model")
})

test("an empty period has nothing to divide by", () => {
  const t = V.tiles({ calls: 0, errors: 0, input: 0, output: 0, cacheRead: 0, cost: 0, models: [] }, "zh")
  assert.deepEqual(t.map((x) => x.value), ["0", "0", "0", "0", "0", "0", "$0"])
  assert.equal(V.rows({ models: [] }, "tokens", "zh").length, 0)
})
