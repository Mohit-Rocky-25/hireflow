// @vitest-environment node
import { describe, expect, it } from 'vitest';
import full from '../../src/data/suite/project-briefs.json';
import index from '../../src/data/suite/project-briefs.index.json';
// @ts-expect-error plain .mjs script without types
import { toIndex } from '../../scripts/briefs/build-index.mjs';

describe('Build Briefs list file', () => {
  it('matches the full catalogue (run `npm run briefs:index` after editing project-briefs.json)', () => {
    expect(index).toEqual(toIndex(full));
  });
});
