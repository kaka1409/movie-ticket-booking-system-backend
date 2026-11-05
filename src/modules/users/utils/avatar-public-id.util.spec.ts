import { buildAvatarPublicId } from './avatar-public-id.util';

describe('buildAvatarPublicId', () => {
  const userId = '9f1c2b64-0000-4000-8000-000000000001';

  it('namespaces the object by user and content hash', () => {
    const publicId = buildAvatarPublicId(userId, Buffer.from('avatar'));

    expect(publicId.startsWith(`avatars/${userId}/`)).toBe(true);
    expect(publicId.slice(`avatars/${userId}/`.length)).toMatch(
      /^[0-9a-f]{16}$/,
    );
  });

  it('is stable for identical bytes (same avatar never leaks a second object)', () => {
    expect(buildAvatarPublicId(userId, Buffer.from('a'))).toBe(
      buildAvatarPublicId(userId, Buffer.from('a')),
    );
  });

  it('changes with the content and with the user', () => {
    const a = buildAvatarPublicId(userId, Buffer.from('a'));
    const b = buildAvatarPublicId(userId, Buffer.from('b'));
    const other = buildAvatarPublicId(
      '9f1c2b64-0000-4000-8000-000000000002',
      Buffer.from('a'),
    );

    expect(a).not.toBe(b);
    expect(a).not.toBe(other);
  });
});
