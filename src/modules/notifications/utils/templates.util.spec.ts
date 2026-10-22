import { NOTIFICATION_CODES } from '../types/notification-code.type';
import { isNotificationCode, renderNotice } from './templates.util';

describe('renderNotice', () => {
  const params = {
    ticketId: 't-1',
    movieTitle: 'Dune: Part Two',
    personName: 'Minh',
  };

  it.each(NOTIFICATION_CODES)(
    'renders %s in both locales with the shared shape',
    (code) => {
      const en = renderNotice(code, params, 'en');
      const vn = renderNotice(code, params, 'vn');

      expect(en.title).toBeTruthy();
      expect(en.message).toBeTruthy();
      expect(vn.title).toBeTruthy();
      expect(vn.message).toBeTruthy();
      expect(vn.title).not.toBe(en.title);
      expect(vn.type).toBe(en.type);
      expect(vn.href).toBe(en.href);
    },
  );

  it('interpolates the movie title and the person name', () => {
    const content = renderNotice('transfer_received', params, 'vn');

    expect(content.message).toContain('Minh');
    expect(content.message).toContain('Dune: Part Two');
  });

  it('falls back per locale when the display data is missing', () => {
    const en = renderNotice('ticket_cancelled', { ticketId: 't-1' }, 'en');
    const vn = renderNotice('ticket_cancelled', { ticketId: 't-1' }, 'vn');

    expect(en.message).toContain('your movie');
    expect(vn.message).toContain('phim của bạn');
  });

  it('points the accepted-transfer CTA at the sender\u2019s own list', () => {
    // Ownership moved away from the sender, so the ticket link would 404.
    const content = renderNotice('transfer_accepted', params, 'en');

    expect(content.href).toBe('/tickets');
    expect(content.actionLabel).toBe('View my tickets');
  });

  it('never links to a ticket for the cancelled transfer', () => {
    const content = renderNotice('transfer_cancelled', params, 'en');

    expect(content.href).toBeNull();
    expect(content.actionLabel).toBeNull();
  });

  it('drops the ticket link when the params carry no ticket id', () => {
    expect(renderNotice('payment_success', {}, 'en').href).toBeNull();
  });

  it('recognises only the declared codes', () => {
    expect(isNotificationCode('payment_success')).toBe(true);
    expect(isNotificationCode('legacy_code')).toBe(false);
  });
});
