import { createHash } from 'crypto';

/**
 * Content-addressed storage key for a normalized avatar.
 *
 * Re-uploading the byte-identical image yields the same key, so a duplicate
 * upload overwrites its own object instead of leaking a new one — which is why
 * the replace path must compare keys before deleting "the old" object.
 */
export function buildAvatarPublicId(userId: string, content: Buffer): string {
  const digest = createHash('sha256')
    .update(content)
    .digest('hex')
    .slice(0, 16);

  return `avatars/${userId}/${digest}`;
}
