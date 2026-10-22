/**
 * Access-token payload. `role` is carried for guards that read it; the
 * socket gateway only needs `sub`.
 */
export interface JwtPayload {
  sub: string;
  role?: string;
}
