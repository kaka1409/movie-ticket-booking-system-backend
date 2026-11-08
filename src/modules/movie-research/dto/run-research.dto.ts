import { IsOptional, IsString, MaxLength } from 'class-validator';

export class RunResearchDto {
  /** OpenRouter model id (e.g. `google/gemini-2.0-flash-exp:free`); falls back
   *  to OPENROUTER_MODEL when omitted. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  model?: string;
}
