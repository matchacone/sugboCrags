import { profileError, profileFromRow, profileToColumns } from '../../src/lib/profile';

const input = { displayName: 'Ana', handle: 'ana_c', isPrivate: false };

it.each([
  [{ ...input }, null],
  [{ ...input, handle: 'Ana_C' }, null],
  [{ ...input, displayName: '   ' }, 'Enter a display name of up to 50 characters.'],
  [{ ...input, displayName: 'a'.repeat(51) }, 'Enter a display name of up to 50 characters.'],
  [{ ...input, handle: 'ab' }, 'Handle: 3 to 24 letters, numbers or underscores.'],
  [{ ...input, handle: 'ana cruz' }, 'Handle: 3 to 24 letters, numbers or underscores.'],
  [{ ...input, bio: 'a'.repeat(241) }, 'Keep the bio to 240 characters.'],
])('checks %j', (value, message) => {
  expect(profileError(value)).toBe(message);
});

it('writes emptied fields as null and tidies the rest', () => {
  expect(profileToColumns({ ...input, displayName: ' Ana ', handle: ' Ana_C ', bio: '  ' })).toEqual({
    handle: 'ana_c',
    display_name: 'Ana',
    bio: null,
    home_region: null,
    home_gym_id: null,
    home_crag_id: null,
    is_private_account: false,
  });
});

it('reads a new server row as not set up', () => {
  const profile = profileFromRow({
    id: 'u1',
    handle: 'climber_abc',
    display_name: 'Climber',
    bio: null,
    home_region: null,
    home_gym_id: null,
    home_crag_id: null,
    is_private_account: false,
    accepted_terms_at: null,
  });
  expect(profile).toMatchObject({ userId: 'u1', handle: 'climber_abc' });
  expect(profile.acceptedTermsAt).toBeUndefined();
});
