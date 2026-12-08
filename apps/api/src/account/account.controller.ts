import { Controller, Get, HttpCode, Inject, Post, Req, UseGuards } from '@nestjs/common';
import type { AccountDeleteResponse, AccountExport } from '@irtiqa/contracts';
import { JwtGuard, type AuthedRequest } from '../auth/jwt.guard';
import { AccountService } from './account.service';

@Controller('v1/account')
@UseGuards(JwtGuard)
export class AccountController {
  constructor(@Inject(AccountService) private readonly account: AccountService) {}

  /** E31 */
  @Get('export')
  export(@Req() req: AuthedRequest): Promise<AccountExport> {
    return this.account.export(req.user.id);
  }

  /** E30 → 202 Accepted */
  @Post('delete')
  @HttpCode(202)
  delete(@Req() req: AuthedRequest): Promise<AccountDeleteResponse> {
    return this.account.delete(req.user.id);
  }
}
