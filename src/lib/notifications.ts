import { db } from '../db/index.ts';
import { notificationsLog } from '../db/schema.ts';

export interface NotificationResult {
  channel: 'whatsapp' | 'email';
  sent: boolean;
  configured: boolean;
  status: 'sent' | 'not_configured' | 'failed';
  detail: string;
  fallbackUrl?: string;
}

export function formatWhatsappNumber(raw: string): string {
  return raw.replace(/[^\d]/g, '');
}

export function buildWhatsappClickToChat(phone: string, message: string): string {
  const digits = formatWhatsappNumber(phone);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export async function dispatchEmailNotification(params: {
  to: string;
  subject: string;
  html: string;
  eventType: string;
  referenceCode: string;
}): Promise<NotificationResult> {
  const resendKey = process.env['RESEND_API_KEY'];
  const fromEmail = process.env['RESEND_FROM_EMAIL'] || 'JDB Bakery <onboarding@resend.dev>';

  if (!resendKey || !params.to) {
    const detail = !params.to
      ? 'No recipient email address provided.'
      : 'Resend API key is not configured in server environment.';
    await db.insert(notificationsLog).values({
      channel: 'email',
      recipient: params.to || 'none',
      eventType: params.eventType,
      referenceCode: params.referenceCode,
      status: 'not_configured',
      details: detail,
    });
    return {
      channel: 'email',
      sent: false,
      configured: Boolean(resendKey),
      status: 'not_configured',
      detail,
    };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [params.to],
        subject: params.subject,
        html: params.html,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      await db.insert(notificationsLog).values({
        channel: 'email',
        recipient: params.to,
        eventType: params.eventType,
        referenceCode: params.referenceCode,
        status: 'failed',
        details: `Resend HTTP ${response.status}: ${errText.slice(0, 200)}`,
      });
      return {
        channel: 'email',
        sent: false,
        configured: true,
        status: 'failed',
        detail: `Resend API error (${response.status})`,
      };
    }

    await db.insert(notificationsLog).values({
      channel: 'email',
      recipient: params.to,
      eventType: params.eventType,
      referenceCode: params.referenceCode,
      status: 'sent',
      details: `Email dispatched via Resend (${params.subject})`,
    });
    return {
      channel: 'email',
      sent: true,
      configured: true,
      status: 'sent',
      detail: 'Email sent successfully.',
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown email error';
    await db.insert(notificationsLog).values({
      channel: 'email',
      recipient: params.to,
      eventType: params.eventType,
      referenceCode: params.referenceCode,
      status: 'failed',
      details: msg,
    });
    return {
      channel: 'email',
      sent: false,
      configured: true,
      status: 'failed',
      detail: msg,
    };
  }
}

export async function dispatchWhatsappNotification(params: {
  recipientPhone: string;
  businessWhatsapp: string;
  message: string;
  eventType: string;
  referenceCode: string;
}): Promise<NotificationResult> {
  const token = process.env['WHATSAPP_CLOUD_API_TOKEN'];
  const phoneNumberId = process.env['WHATSAPP_PHONE_NUMBER_ID'];
  const fallbackUrl = buildWhatsappClickToChat(params.businessWhatsapp, params.message);

  if (!token || !phoneNumberId) {
    const detail =
      'WhatsApp Cloud API credentials are not connected; click-to-chat WhatsApp link provided instead.';
    await db.insert(notificationsLog).values({
      channel: 'whatsapp',
      recipient: params.recipientPhone || params.businessWhatsapp,
      eventType: params.eventType,
      referenceCode: params.referenceCode,
      status: 'not_configured',
      details: detail,
    });
    return {
      channel: 'whatsapp',
      sent: false,
      configured: false,
      status: 'not_configured',
      detail,
      fallbackUrl,
    };
  }

  try {
    const toDigits = formatWhatsappNumber(params.recipientPhone || params.businessWhatsapp);
    const response = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: toDigits,
          type: 'text',
          text: { body: params.message },
        }),
      },
    );

    if (!response.ok) {
      const errText = await response.text();
      await db.insert(notificationsLog).values({
        channel: 'whatsapp',
        recipient: toDigits,
        eventType: params.eventType,
        referenceCode: params.referenceCode,
        status: 'failed',
        details: `WhatsApp API ${response.status}: ${errText.slice(0, 200)}`,
      });
      return {
        channel: 'whatsapp',
        sent: false,
        configured: true,
        status: 'failed',
        detail: `WhatsApp Cloud API error (${response.status})`,
        fallbackUrl,
      };
    }

    await db.insert(notificationsLog).values({
      channel: 'whatsapp',
      recipient: toDigits,
      eventType: params.eventType,
      referenceCode: params.referenceCode,
      status: 'sent',
      details: 'Automated WhatsApp message dispatched via Meta Cloud API.',
    });
    return {
      channel: 'whatsapp',
      sent: true,
      configured: true,
      status: 'sent',
      detail: 'WhatsApp message sent via Cloud API.',
      fallbackUrl,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown WhatsApp error';
    await db.insert(notificationsLog).values({
      channel: 'whatsapp',
      recipient: params.recipientPhone,
      eventType: params.eventType,
      referenceCode: params.referenceCode,
      status: 'failed',
      details: msg,
    });
    return {
      channel: 'whatsapp',
      sent: false,
      configured: true,
      status: 'failed',
      detail: msg,
      fallbackUrl,
    };
  }
}
