import { plainToInstance } from 'class-transformer';
import { CreateTransferDto } from './create-transfer.dto';

describe('CreateTransferDto.recipientEmail', () => {
  it('lowercases a mixed-case address so it matches the stored user', () => {
    // `user.email` is stored lowercase and the column is case-sensitive —
    // "User@Example.com" must resolve the same row as "user@example.com".
    const dto = plainToInstance(CreateTransferDto, {
      recipientEmail: 'User@Example.com',
    });

    expect(dto.recipientEmail).toBe('user@example.com');
  });

  it('leaves an already-lowercase address untouched', () => {
    const dto = plainToInstance(CreateTransferDto, {
      recipientEmail: 'user@example.com',
    });

    expect(dto.recipientEmail).toBe('user@example.com');
  });

  it('does not touch non-string input (validation rejects it later)', () => {
    const dto = plainToInstance(CreateTransferDto, {
      recipientEmail: 42 as unknown as string,
    });

    expect(dto.recipientEmail).toBe(42);
  });
});
