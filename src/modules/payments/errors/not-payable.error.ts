/**
 * Internal signal only — never surfaces as a response. It rolls the attempt
 * back when the settle guard refuses, so the caller can re-read the booking
 * and answer from the real state (paid → replay, pending → window closed).
 */
export class NotPayableError extends Error {}
