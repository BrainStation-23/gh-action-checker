import { Module } from '@nestjs/common';
import { LettersController } from './letters.controller';
import { LettersService } from './letters.service';

/** Leave letter: one HTML template rendered on demand for an approved request (LM-FR-07). */
@Module({
  controllers: [LettersController],
  providers: [LettersService],
})
export class LettersModule {}
