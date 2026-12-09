import { Controller, Get, Param, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators';
import { ApiErrors } from '../common/error-response';
import { LettersService } from './letters.service';

@ApiTags('letters')
@ApiBearerAuth()
@Controller('leave-requests')
export class LettersController {
  constructor(private readonly letters: LettersService) {}

  // Any signed-in user may call it; the service limits it to the owner and their managers.
  @Get(':id/letter')
  @ApiOperation({ summary: 'Download the letter of an approved leave request (HTML)' })
  @ApiParam({ name: 'id', description: 'Leave request id' })
  @ApiOkResponse({
    description: 'The letter',
    content: { 'text/html': { schema: { type: 'string' } } },
  })
  @ApiErrors(401, 404, 409, 422)
  async letter(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) response: Response,
  ): Promise<string> {
    const html = await this.letters.render(id, user);
    response.type('text/html; charset=utf-8').set('Cache-Control', 'no-store');
    return html;
  }
}
