# magpie-page-usage-fork

Fork of [`@magpie-community/page-usage`](https://github.com/magpie-community/plugins/tree/main/packages/usage) (MIT), with small tweaks:

- **Cache read is its own tile** — input, output and cache read are big numbers instead of small text under Token; the cache tile also shows the hit rate.
- **Same number format as Magpie's own count** — Chinese: 亿 from 1e8, 万 from 1e4 (`2.5 亿`, `68.1 万`); English: K/M/B.
- **Model name mapping (aliases)** — a name in the plugin's `aliases` option is counted under the model it maps to, e.g. `{"deepseek/deepseek-v4.1-flash": "deepseek-v4.1-flash"}`. Nothing is merged unless you map it.

## Options

```json
{ "period": "30d", "sort": "tokens", "aliases": { "deepseek/deepseek-v4.1-flash": "deepseek-v4.1-flash" } }
```

Set them with `magpie plugin options <path or spec> '<json>'`.

Everything else (periods, sorts, the single `usage:summary` read) is the same as upstream.

## Install

```sh
magpie plugin add github:fly8848/magpie-page-usage
```

or from a checkout: `magpie plugin add <path to this folder>`.

Then turn the community original off so only one Usage glance page is listed:

```sh
magpie plugin off @magpie-community/page-usage
```

## Test

```sh
node --test test/
```
