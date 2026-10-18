import type { NotificationType } from './constants';

/** Rendered notification content (English only — these producers carry no `lang`). */
export interface NotificationContent {
  type: NotificationType;
  title: string;
  message: string;
  href: string | null;
  actionLabel: string | null;
  meta?: Record<string, unknown>;
}

const VIEW_TICKET = 'View ticket';
const VIEW_MY_TICKETS = 'View my tickets';
const UNKNOWN_PERSON = 'Someone';
const UNKNOWN_MOVIE = 'your movie';

const ticketHref = (ticketId: string) => `/tickets/${ticketId}`;

export function paymentSuccessNotice(
  ticketId: string,
  movieTitle: string,
): NotificationContent {
  return {
    type: 'success',
    title: 'Payment successful',
    message: `Your booking for ${movieTitle} is confirmed. Your tickets are ready.`,
    href: ticketHref(ticketId),
    actionLabel: VIEW_TICKET,
    meta: { ticketId },
  };
}

export function transferReceivedNotice(
  senderName: string,
  movieTitle: string,
  ticketId: string,
): NotificationContent {
  return {
    type: 'info',
    title: 'Ticket transfer received',
    message: `${senderName} sent you tickets for ${movieTitle}.`,
    href: ticketHref(ticketId),
    actionLabel: VIEW_TICKET,
    meta: { ticketId },
  };
}

export function transferAcceptedNotice(
  recipientName: string,
  movieTitle: string,
  ticketId: string,
): NotificationContent {
  return {
    type: 'success',
    title: 'Transfer accepted',
    message: `${recipientName} accepted your transfer of ${movieTitle} tickets.`,
    // Ownership moved: the sender can no longer open this ticket (would 404),
    // so the CTA points at their own ticket list.
    href: '/tickets',
    actionLabel: VIEW_MY_TICKETS,
    meta: { ticketId },
  };
}

export function transferDeclinedNotice(
  recipientName: string,
  movieTitle: string,
  ticketId: string,
): NotificationContent {
  return {
    type: 'warning',
    title: 'Transfer declined',
    message: `${recipientName} declined your transfer of ${movieTitle} tickets.`,
    href: ticketHref(ticketId),
    actionLabel: VIEW_TICKET,
    meta: { ticketId },
  };
}

export function transferCancelledNotice(
  senderName: string,
  movieTitle: string,
  ticketId: string,
): NotificationContent {
  return {
    type: 'info',
    title: 'Transfer cancelled',
    message: `${senderName} cancelled the transfer of ${movieTitle} tickets.`,
    // The recipient never owned the ticket — there is nothing to open.
    href: null,
    actionLabel: null,
    meta: { ticketId },
  };
}

export function ticketCancelledNotice(
  movieTitle: string,
  ticketId: string,
): NotificationContent {
  return {
    type: 'warning',
    title: 'Ticket cancelled',
    message: `Your ticket for ${movieTitle} was cancelled. Your refund is being processed.`,
    href: ticketHref(ticketId),
    actionLabel: VIEW_TICKET,
    meta: { ticketId },
  };
}

export const notificationText = {
  unknownPerson: UNKNOWN_PERSON,
  unknownMovie: UNKNOWN_MOVIE,
};
