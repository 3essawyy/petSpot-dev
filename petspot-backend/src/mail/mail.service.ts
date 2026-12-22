import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private transporter: nodemailer.Transporter | null = null;
  private readonly logger = new Logger(MailService.name);
  private initPromise: Promise<void>;

  constructor(private configService: ConfigService) {
    this.initPromise = this.initializeTransporter();
  }

  private async initializeTransporter(): Promise<void> {
    const host = this.configService.get<string>('SMTP_HOST');
    const user = this.configService.get<string>('SMTP_USER');
    const pass = this.configService.get<string>('SMTP_PASS');
    const port = Number(this.configService.get('SMTP_PORT')) || 587;

    if (host && user && pass) {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });
      this.logger.log(`MailService initialized with SMTP host: ${host}:${port}`);
    } else {
      this.logger.warn('No SMTP credentials found in .env. Falling back to Ethereal Email for testing.');
      const testAccount = await nodemailer.createTestAccount();
      this.transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
    }
  }

  private getFromHeader(): string {
    return this.configService.get<string>('EMAIL_FROM') || '"PetSpot Team" <onboarding@resend.dev>';
  }

  private getAppUrl(): string {
    return this.configService.get<string>('APP_URL') || 'http://localhost:3000';
  }

  async sendVerificationEmail(email: string, token: string) {
    await this.initPromise;
    if (!this.transporter) throw new Error('Mail transporter is not initialized');

    const appUrl = this.getAppUrl();
    const url = `${appUrl}/verify-email?token=${token}`;
    const info = await this.transporter.sendMail({
      from: this.getFromHeader(),
      to: email,
      subject: 'Verify your PetSpot Account',
      html: `
        <h2>Welcome to PetSpot!</h2>
        <p>Please verify your email by clicking the link below:</p>
        <a href="${url}">${url}</a>
      `,
    });

    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) {
      this.logger.log(`📧 Preview Verification Email: ${previewUrl}`);
    }
  }

  async sendPasswordResetEmail(email: string, token: string) {
    await this.initPromise;
    if (!this.transporter) throw new Error('Mail transporter is not initialized');

    const appUrl = this.getAppUrl();
    const url = `${appUrl}/reset-password?token=${token}`;
    const info = await this.transporter.sendMail({
      from: this.getFromHeader(),
      to: email,
      subject: 'Reset your PetSpot Password',
      html: `
        <h2>Password Reset</h2>
        <p>You requested a password reset. Click the link below to set a new password:</p>
        <a href="${url}">${url}</a>
      `,
    });

    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) {
      this.logger.log(`📧 Preview Password Reset Email: ${previewUrl}`);
    }
  }
}
