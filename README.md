# magpie-page-usage-fork

Fork of [`@magpie-community/page-usage`](https://github.com/magpie-community/plugins/tree/main/packages/usage) (MIT), with small tweaks:

- **Token side only** — the top tiles are Token, Input, Output and cache read (with hit rate); calls, errors and cost are gone.
- **Each model shows Input, Output, cache read and cache rate** — rows are sorted by tokens; no sort tabs. Cache read comes from `usage:day` (the summary has none per model).
- **Same number format as Magpie's own count** — Chinese: 亿 from 1e8, 万 from 1e4 (`2.5 亿`, `68.1 万`); English: K/M/B.
- **Model name mapping (aliases)** — a name in the plugin's `aliases` option is counted under the model it maps to, e.g. `{"deepseek/deepseek-v4.1-flash": "deepseek-v4.1-flash"}`. Nothing is merged unless you map it.

## Options

```json
{ "period": "30d", "aliases": { "deepseek/deepseek-v4.1-flash": "deepseek-v4.1-flash" } }
```

Set them with `magpie plugin options <path or spec> '<json>'`.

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
