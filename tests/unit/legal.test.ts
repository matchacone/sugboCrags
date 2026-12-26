/** The terms shown in the app must be the ones in the docs. */
import { readFileSync } from 'fs';
import { join } from 'path';
import { TERMS } from '../../src/data/legal';

it('shows the same terms as docs/terms-of-use.md', () => {
  const doc = readFileSync(join(__dirname, '../../docs/terms-of-use.md'), 'utf8').replace(/\r\n/g, '\n');
  const sections = doc
    .split('\n## ')
    .slice(1)
    .map((block) => {
      const [title, ...body] = block.split('\n');
      return { title, body: body.join('\n').trim() };
    });
  expect(TERMS).toEqual(sections);
});
