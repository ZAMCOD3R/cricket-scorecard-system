import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { EmailJsService } from './emailjs.service.js';

describe('EmailJsService Recipient Routing & Template Parameters', () => {
  let emailJsService: EmailJsService;
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.EMAILJS_SERVICE_ID = 'service_cricket_test';
    process.env.EMAILJS_TEMPLATE_ID = 'template_test_123';
    process.env.EMAILJS_PUBLIC_KEY = 'pubkey_test_xyz';
    process.env.EMAILJS_PRIVATE_KEY = 'privkey_test_secret';
    emailJsService = new EmailJsService();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('should be configured when valid credentials are provided', () => {
    expect(emailJsService.isConfigured()).toBe(true);
  });

  it('should trim and lowercase the recipient email and dispatch to exact destination', async () => {
    let capturedPayload: any = null;

    globalThis.fetch = vi.fn().mockImplementation(async (_url: string, init: any) => {
      capturedPayload = JSON.parse(init.body);
      return {
        ok: true,
        status: 200,
        text: async () => 'OK',
      } as Response;
    });

    const result = await emailJsService.sendOtpEmail({
      toEmail: '  Admin1@Example.COM  ',
      otpCode: '852963',
      fullName: 'Admin One',
      subject: 'Your Cricket Scorecard Code',
    });

    expect(result.success).toBe(true);
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);

    expect(capturedPayload).toBeDefined();
    expect(capturedPayload.service_id).toBe('service_cricket_test');
    expect(capturedPayload.template_id).toBe('template_test_123');
    expect(capturedPayload.user_id).toBe('pubkey_test_xyz');
    expect(capturedPayload.accessToken).toBe('privkey_test_secret');

    const tp = capturedPayload.template_params;
    expect(tp).toBeDefined();

    // Verify all recipient aliases map to the EXACT normalized user-entered email
    const expectedEmail = 'admin1@example.com';
    expect(tp.to_email).toBe(expectedEmail);
    expect(tp.email).toBe(expectedEmail);
    expect(tp.toEmail).toBe(expectedEmail);
    expect(tp.to).toBe(expectedEmail);
    expect(tp.recipient).toBe(expectedEmail);
    expect(tp.recipient_email).toBe(expectedEmail);
    expect(tp.recipientEmail).toBe(expectedEmail);
    expect(tp.user_email).toBe(expectedEmail);
    expect(tp.userEmail).toBe(expectedEmail);
    expect(tp.send_to).toBe(expectedEmail);
    expect(tp.sendTo).toBe(expectedEmail);
    expect(tp.reply_to).toBe(expectedEmail);
    expect(tp.replyTo).toBe(expectedEmail);
    expect(tp.target_email).toBe(expectedEmail);
    expect(tp.dest_email).toBe(expectedEmail);
    expect(tp.to_address).toBe(expectedEmail);

    // Verify OTP code aliases
    expect(tp.otp).toBe('852963');
    expect(tp.otp_code).toBe('852963');
    expect(tp.otpCode).toBe('852963');
    expect(tp.code).toBe('852963');
    expect(tp.passcode).toBe('852963');
    expect(tp.verification_code).toBe('852963');
    expect(tp.verificationCode).toBe('852963');

    // Verify name aliases
    expect(tp.to_name).toBe('Admin One');
    expect(tp.name).toBe('Admin One');
    expect(tp.user_name).toBe('Admin One');
  });

  it('should deliver distinct emails to distinct recipients', async () => {
    const payloads: any[] = [];
    globalThis.fetch = vi.fn().mockImplementation(async (_url: string, init: any) => {
      payloads.push(JSON.parse(init.body));
      return { ok: true, status: 200, text: async () => 'OK' } as Response;
    });

    await emailJsService.sendOtpEmail({ toEmail: 'userA@test.com', otpCode: '111111' });
    await emailJsService.sendOtpEmail({ toEmail: 'userB@test.com', otpCode: '222222' });

    expect(payloads).toHaveLength(2);
    expect(payloads[0].template_params.to_email).toBe('usera@test.com');
    expect(payloads[0].template_params.otp).toBe('111111');

    expect(payloads[1].template_params.to_email).toBe('userb@test.com');
    expect(payloads[1].template_params.otp).toBe('222222');
  });
});
