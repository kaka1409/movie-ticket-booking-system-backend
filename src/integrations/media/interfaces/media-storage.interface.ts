/** A binary object to publish. `publicId` is the storage key (no extension). */
export interface MediaUpload {
  publicId: string;
  buffer: Buffer;
  /** Declared type of `buffer`; adapters that need it (S3) send it verbatim. */
  contentType: string;
}

export interface MediaObject {
  /** Absolute, publicly fetchable URL — the value stored in the database. */
  url: string;
}

/**
 * Object-storage port. The database stores the returned URL, never a local
 * path, so swapping the adapter (Cloudinary today, S3 later) needs neither a
 * schema change nor an API change.
 */
export interface MediaStorage {
  put(upload: MediaUpload): Promise<MediaObject>;
  /** Best-effort: a missing object is not an error. */
  delete(publicId: string): Promise<void>;
}
