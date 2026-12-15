import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const design = fileURLToPath(new URL('./design/', import.meta.url));
const files = readdirSync(design, { recursive: true })
  .filter(file => /\.(html|json)$/i.test(file));

assert.ok(files.length, 'Expected HTML or JSON files under design/');

for (const file of files) {
  test(`design/${file} uses English`, () => {
    const source = readFileSync(join(design, file), 'utf8');
    const forbidden = /\p{Script=Han}|zh-CN/iu;
    if (/\.json$/i.test(file)) {
      // Check decoded strings too, including Unicode escapes.
      assert.doesNotMatch(JSON.stringify(JSON.parse(source)), forbidden);
    }
    assert.doesNotMatch(source, forbidden);
  });
}
