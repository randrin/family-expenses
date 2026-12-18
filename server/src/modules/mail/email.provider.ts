import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';

@Injectable()
export class EmailProvider {
  private readonly resend: Resend | null;
  private readonly fromEmail: string;

  constructor(private readonly config: ConfigService) {
    const apiKey = this.config.get<string>('resend.apiKey');
    this.fromEmail = this.config.get<string>('resend.fromEmail') ?? 'onboarding@resend.dev';
    this.resend = apiKey ? new Resend(apiKey) : null;
  }

  async send(to: string, subject: string, body: string, idempotencyKey?: string) {
    if (!this.resend) {
      throw new Error('Resend is not configured');
    }

    const { data, error } = await this.resend.emails.send(
      {
        from: this.fromEmail,
        to,
        subject,
        html: body,
      },
      idempotencyKey ? { idempotencyKey } : undefined,
    );

    if (error) {
      throw new Error(error.message);
    }
    if (!data?.id) {
      throw new Error('Resend acceptance missing message id');
    }
    return { provider: 'resend' as const, messageId: data.id };
  }
}
