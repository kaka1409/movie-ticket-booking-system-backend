import { IsIn } from 'class-validator';

export class UpdateCandidateDto {
  @IsIn(['pending', 'rejected'])
  status: 'pending' | 'rejected';
}
