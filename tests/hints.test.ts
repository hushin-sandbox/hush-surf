import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { generateHintLabels } from '../src/content/actions/hints-core.ts';

describe('generateHintLabels', () => {
  it('returns empty array for 0 targets', () => {
    assert.deepEqual(generateHintLabels(0, 'asdfg'), []);
  });

  it('generates exact count of unique, prefix-free labels for various sizes', () => {
    const chars = 'asdfgyuiowertnm';
    for (const count of [1, 5, 15, 16, 50, 200]) {
      const labels = generateHintLabels(count, chars);
      assert.equal(labels.length, count);

      const unique = new Set(labels);
      assert.equal(unique.size, count);

      for (const label of labels) {
        assert.ok(
          label.length > 0,
          `Label must be non-empty (count=${count})`,
        );
      }

      // Prefix-free invariant: no label may be a prefix of any other label
      for (let i = 0; i < labels.length; i += 1) {
        for (let j = 0; j < labels.length; j += 1) {
          if (i === j) continue;
          const a = labels[i]!;
          const b = labels[j]!;
          assert.equal(
            b.startsWith(a),
            false,
            `Label "${a}" should not be a prefix of "${b}" (count=${count})`,
          );
        }
      }
    }
  });

  it('deduplicates characters and falls back safely if fewer than 2 unique chars', () => {
    const labels = generateHintLabels(5, 'aaaa');
    assert.equal(labels.length, 5);
    assert.equal(new Set(labels).size, 5);
  });
});
