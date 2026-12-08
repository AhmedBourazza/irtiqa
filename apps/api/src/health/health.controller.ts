import { Controller, Get, Inject } from '@nestjs/common';
import type { Health } from '@irtiqa/contracts';
import { API_CONFIG, type ApiConfig } from '../config';

/** E44 — GET /health : renvoie le SHA du commit déployé (DoD-2). */
@Controller()
export class HealthController {
  constructor(@Inject(API_CONFIG) private readonly config: ApiConfig) {}

  @Get('health')
  health(): Health {
    return { status: 'ok', sha: this.config.sha, version: this.config.version, env: this.config.env };
  }
}
