# Offline AoE2 guide format

Use one UTF-8 JSON object for a single guide. Library backups use an array of these objects. A minimal guide looks like this.

```json
{
  "name": "Opening drill",
  "civilization": "Generic",
  "build_order": [
    {
      "time": "0:00",
      "age": 1,
      "villager_count": 3,
      "resources": { "wood": 0, "food": 0, "gold": 0, "stone": 0, "builder": 3 },
      "notes": ["Build two houses.", "Queue villagers."]
    }
  ]
}
```

## Schema and limits

The executable schema is `orders.js`. Both input and compact normalized output must fit in 262,144 UTF-8 bytes. A leading BOM is accepted. Each object is limited to 48 unique fields, and nesting is limited to eight arrays or objects. Duplicate names, Object.prototype property names, `prototype` and `toJSON` are rejected at every level. Text limits count UTF-16 code units. Text excludes isolated surrogates, C0/C1 controls except tab, LF and CR, DEL, directional embeddings, overrides and isolates.

| Field | Accepted values |
| --- | --- |
| name | Required nonblank text up to 160 units |
| civilization | Nonblank text up to 80 units or 1–80 such names. Defaults to Generic. Spelling is open for new civilizations. |
| author | Optional text up to 160 units |
| source, description, video | Optional text up to 2,048 units each |
| map, difficulty, team, role, version | Optional text up to 80 units each. A finite numeric version is converted to text. |
| build_order | Array of 1–512 step objects in display order |
| step.age | Required integer from -1 through 4. Values 1–4 mean Dark, Feudal, Castle and Imperial. Values below 1 leave the age unspecified. |
| step.villager_count | Required integer from -1 through 1,000 |
| step.resources | Required object with wood, food, gold and stone, plus optional builder defaulting to 0. Integers from -1 through 1,000 indicate worker assignments. A count of -1 leaves the field unspecified. |
| step.notes | Required array of 0–32 strings, up to 1,024 units each |
| step.time | Optional blank or minutes and seconds, with 1–4 minute digits and 1–2 second digits from 0 through 59. Normalized to M:SS. |

Names and civilizations are trimmed. Other absent text fields default to empty strings. Unknown fields are discarded on import. Keep originals if you rely on custom metadata. The parser treats markup, URLs and upstream `@folder/icon.webp@` references as inert strings. Render data via text nodes. Never interpret it as HTML, a URL, a filesystem path or code. Exporting plain text does not make a guide safe to load in an older HTML-based renderer.

The supported subset follows the AoE2 template in CraftySalamander/RTS_Overlay at `65daf98060bfbef0fdffb28868c7e425e2ed4888`. A name, bounded counts and well-formed time strings are stricter requirements here. Other games and arbitrary extensions are outside this schema. Compatibility tests use the template, constructed examples and a separate pinned sample of 41 community orders. No exhaustive corpus verification is implied.

## Library backups

`Orders.parseLibrary(raw)` accepts one UTF-8 JSON array containing 1–50 custom guides in display order. Names must be unique after trimming, with case preserved. The complete input may contain up to 6,000,000 bytes including whitespace and an optional leading BOM. Each guide from its opening to closing brace must independently satisfy all the limits above, including the 256 KiB limit before and after normalization.

The normalized array must fit in 2,000,000 UTF-16 code units when serialized with compact `JSON.stringify`, including brackets and commas. If any guide is invalid, the whole backup is rejected. Pass the original JSON text to the parser for both backups and saved libraries so that duplicate fields remain detectable. Backups contain plaintext notes and metadata. Review their contents before sharing.

## Timing estimates

Only use a timed sequence when all timestamps are present and nondecreasing. Manual guides may omit times or include out-of-order targets. `Orders.estimate(guide)` returns a new guide, replacing its timestamps with planning estimates in game seconds. It assumes one continuously producing Town Center, no idle time and no lost villagers. A blank villager count of -1 uses the sum of positive assignments. Like the upstream model, it recognizes exact Town Center icon tokens for Loom, Wheelbarrow, Handcart, TownWatch and TownPatrol once each, for example `@town_center/LoomDE.webp@`.

The estimate adapts the upstream civilization bonuses for single selections. It accounts for skipped ages, never reverses elapsed time, credits free Bengali villagers toward future production, and separates tied final steps by one second. Multiple civilizations use generic rates. Balance updates, alternative starts and multi-center production may change actual timings. Check and adjust targets during practice.

## Team interchange for the v0.2 preview

Use Team → Export team JSON. The file is one UTF-8 JSON object up to 16 KiB. All listed fields are required. Additional, duplicate and reserved keys are rejected. The build parser's nesting and text safety limits apply. Text lengths count UTF-16 code units. Only notes allow multiple lines.

- "format" is "rts-team/1". "slots" contains 2–4 allied players. Slot order pairs flanks with pockets for suggestions.
- "time" is empty or 1–3 minute digits followed by a colon and two second digits from 00 to 59. "target" is 0 for none or a non-allied player number from 1 to 8.
- "rally" and "fallback" are up to 120 units each. "notes" allows 2,048 units.
- Each slot contains a unique integer "number" from 1 to 8, "controller" (Human or AI), "role" (Flank or Pocket), nonblank "civilization" (80), "alias" (32), "assignment" (120) and "command". Use 0 for no request. Only AI slots may use a nonzero command from the bundled catalog. Set player targets at team level.

Imported content is plain text. Confirm the preview to replace the saved plan. This file neither includes nor imports builds, clock state, pinned reminders, history or settings.
