import { validate } from 'class-validator';
import { CreateContactMessageDto } from './create-contact-message.dto';

describe('CreateContactMessageDto validation', () => {
  function dto(overrides: Record<string, unknown> = {}) {
    return Object.assign(new CreateContactMessageDto(), {
      email: 'visitor@example.com',
      subject: 'Cannot find my booking',
      message: 'I booked seats but got no confirmation.',
      ...overrides,
    });
  }

  it('accepts a minimal valid submission (name optional)', async () => {
    await expect(validate(dto())).resolves.toHaveLength(0);
  });

  it('accepts a full submission', async () => {
    await expect(
      validate(dto({ name: 'Nguyen Van A', message: 'x'.repeat(5000) })),
    ).resolves.toHaveLength(0);
  });

  it('rejects a missing/invalid email', async () => {
    const errors = await validate(dto({ email: 'not-an-email' }));
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]?.property).toBe('email');
  });

  it('rejects empty subject and message', async () => {
    const errors = await validate(dto({ subject: '', message: '' }));
    const fields = errors.map((e) => e.property);
    expect(fields).toEqual(expect.arrayContaining(['subject', 'message']));
  });

  it('rejects oversized fields', async () => {
    const errors = await validate(
      dto({ name: 'n'.repeat(121), subject: 's'.repeat(201) }),
    );
    const fields = errors.map((e) => e.property);
    expect(fields).toEqual(expect.arrayContaining(['name', 'subject']));
  });
});
