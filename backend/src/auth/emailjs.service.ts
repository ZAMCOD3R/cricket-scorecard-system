import { Injectable, Logger } from '@nestjs/common';

export interface SendEmailParams {
  toEmail: string;
  otpCode: string;
  fullName?: string;
  subject?: string;
}

@Injectable()
export class EmailJsService {
  private readonly logger = new Logger(EmailJsService.name);

  getCredentials() {
    const serviceId =
      process.env.EMAILJS_SERVICE_ID ||
      process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID ||
      '';
    const templateId =
      process.env.EMAILJS_TEMPLATE_ID ||
      process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID ||
      '';
    const publicKey =
      process.env.EMAILJS_PUBLIC_KEY ||
      process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY ||
      process.env.EMAILJS_USER_ID ||
      '';
    const privateKey =
      process.env.EMAILJS_PRIVATE_KEY ||
      process.env.EMAILJS_SERVICE_KEY ||
      '';

    return { serviceId, templateId, publicKey, privateKey };
  }

  isConfigured(): boolean {
    const { serviceId, templateId, publicKey } = this.getCredentials();
    return (
      !!serviceId &&
      !serviceId.includes('your-emailjs') &&
      !!templateId &&
      !templateId.includes('your-emailjs') &&
      !!publicKey &&
      !publicKey.includes('your-emailjs')
    );
  }

  async sendOtpEmail(params: SendEmailParams): Promise<{ success: boolean; error?: string }> {
    const { serviceId, templateId, publicKey, privateKey } = this.getCredentials();

    if (!this.isConfigured()) {
      return {
        success: false,
        error: 'EmailJS is not configured. Please provide EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, and EMAILJS_PUBLIC_KEY in backend/.env',
      };
    }

    const normalizedToEmail = (params.toEmail || '').trim().toLowerCase();
    const recipientName = (params.fullName || '').trim() || 'Cricket Academy Admin';
    const otp = (params.otpCode || '').trim();
    const subject = params.subject || 'Your Cricket Scorecard Verification Code';
    const message = `Your Cricket Scorecard System verification code is: ${otp}. It is valid for 10 minutes.`;

    const payload: Record<string, unknown> = {
      service_id: serviceId,
      template_id: templateId,
      user_id: publicKey,
      template_params: {
        // Recipient email aliases (ensures delivery to exact user-entered address regardless of EmailJS variable naming):
        to_email: normalizedToEmail,
        email: normalizedToEmail,
        toEmail: normalizedToEmail,
        to: normalizedToEmail,
        recipient: normalizedToEmail,
        recipient_email: normalizedToEmail,
        recipientEmail: normalizedToEmail,
        user_email: normalizedToEmail,
        userEmail: normalizedToEmail,
        send_to: normalizedToEmail,
        sendTo: normalizedToEmail,
        reply_to: normalizedToEmail,
        replyTo: normalizedToEmail,
        target_email: normalizedToEmail,
        dest_email: normalizedToEmail,
        to_address: normalizedToEmail,

        // Recipient name aliases:
        to_name: recipientName,
        name: recipientName,
        user_name: recipientName,
        userName: recipientName,
        recipient_name: recipientName,

        // OTP code aliases:
        otp,
        otp_code: otp,
        otpCode: otp,
        code: otp,
        passcode: otp,
        verification_code: otp,
        verificationCode: otp,

        // Content:
        message,
        subject,
      },
    };

    if (privateKey && !privateKey.includes('your-emailjs')) {
      payload.accessToken = privateKey;
    }

    try {
      this.logger.log(`Dispatching real OTP email via EmailJS to ${normalizedToEmail}...`);
      const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Origin': process.env.FRONTEND_URL || 'http://localhost:3000',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error');
        this.logger.error(`EmailJS delivery failed (${response.status}): ${errorText}`);
        return {
          success: false,
          error: `EmailJS dispatch failed (${response.status}): ${errorText}`,
        };
      }

      this.logger.log(`EmailJS successfully delivered OTP email to ${normalizedToEmail}`);
      return { success: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error';
      this.logger.error(`EmailJS connection error: ${msg}`);
      return { success: false, error: `EmailJS network error: ${msg}` };
    }
  }
}
