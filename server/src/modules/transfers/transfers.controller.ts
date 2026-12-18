import { BadRequestException, Body, Controller, Get, Header, Post, Query, StreamableFile } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import type { AuthUser } from '../auth/auth-user.js';
import { CarryBalanceDto } from './dto/carry-balance.dto.js';
import { ImportWorkbookDto, PreviewWorkbookDto } from './dto/import-workbook.dto.js';
import { TransfersService } from './transfers.service.js';

@Controller('transfers')
export class TransfersController {
  constructor(private readonly transfers: TransfersService) {}

  @Post('preview')
  preview(@CurrentUser() user: AuthUser, @Body() dto: PreviewWorkbookDto) {
    return this.transfers.preview(user.id, dto.content);
  }

  @Post('import')
  import(@CurrentUser() user: AuthUser, @Body() dto: ImportWorkbookDto) {
    return this.transfers.import(user.id, dto);
  }

  @Post('carry')
  carry(@CurrentUser() user: AuthUser, @Body() dto: CarryBalanceDto) {
    return this.transfers.carry(user.id, dto);
  }

  @Get('export')
  @Header('Cache-Control', 'no-store')
  async export(
    @CurrentUser() user: AuthUser,
    @Query('year') year: string,
    @Query('locale') locale?: string,
  ): Promise<StreamableFile> {
    const parsed = Number(year);
    if (!Number.isInteger(parsed)) throw new BadRequestException('Year is invalid');
    const file = await this.transfers.export(user.id, parsed, locale === 'en' ? 'en' : 'fr');
    return new StreamableFile(file.buffer, {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disposition: `attachment; filename="${file.filename}"`,
    });
  }
}
