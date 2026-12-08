import cantabaco from '../../src/data/crags/cantabaco.json';
import danao from '../../src/data/crags/danao.json';
import mansorela from '../../src/data/crags/mansorela.json';
import poog from '../../src/data/crags/poog.json';
import gyms from '../../src/data/gyms.json';
import philippines from '../../src/data/philippines.json';

describe('SugboCrags scaffold smoke test', () => {
  it('loads all bundled Cebu crag datasets, gyms, and Philippines overview', () => {
    expect(cantabaco.id).toBe('cantabaco');
    expect(poog.id).toBe('poog');
    expect(mansorela.id).toBe('mansorela');
    expect(danao.id).toBe('danao');
    expect(gyms.gyms.length).toBeGreaterThanOrEqual(3);
    expect(philippines.crags.length).toBeGreaterThanOrEqual(20);
  });
});
