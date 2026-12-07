/* global process */
// Vercel Serverless Function: Outgoing WhatsApp Cloud API Payment Request
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN || '';
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID || '';
  const apiVersion = process.env.WHATSAPP_API_VERSION || 'v21.0';
  const defaultPayerPhone = process.env.WHATSAPP_PAYER_PHONE || '';

  const {
    to,
    requestId = `REQ-${Date.now().toString().slice(-6)}`,
    amount = '',
    ttNumber = '',
    note = '',
    senderName = 'OMLV Staff',
    qrImageBase64 = ''
  } = req.body || {};

  const recipient = String(to || defaultPayerPhone).replace(/[^\d]/g, '');

  const isDummyConfig =
    !accessToken ||
    accessToken.includes('your_meta_whatsapp') ||
    !phoneNumberId ||
    phoneNumberId.includes('your_whatsapp_phone');

  if (isDummyConfig) {
    return res.status(200).json({
      ok: false,
      configured: false,
      requestId,
      message: 'WhatsApp Cloud API credentials are still dummy/not configured in Vercel Environment Variables.'
    });
  }

  if (!recipient) {
    return res.status(400).json({ ok: false, error: 'Payer WhatsApp phone number is missing.' });
  }

  const captionLines = [
    `*OMLV Payment Request*`,
    `Request ID: *${requestId}*`,
    amount ? `Amount: *₹${amount}*` : null,
    ttNumber ? `TT No: *${ttNumber}*` : null,
    note ? `Note: ${note}` : null,
    `Requested by: ${senderName}`,
    ``,
    `Please reply to this message with the payment receipt screenshot.`
  ].filter(Boolean);

  const caption = captionLines.join('\n');
  const graphBase = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}`;

  try {
    let mediaId = null;

    if (qrImageBase64 && qrImageBase64.startsWith('data:image/')) {
      const [metaPart, base64Data] = qrImageBase64.split(',');
      const mimeMatch = metaPart.match(/data:(image\/[a-zA-Z0-9+.-]+);base64/);
      const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
      const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';
      const buffer = Buffer.from(base64Data, 'base64');

      const formData = new FormData();
      formData.append('messaging_product', 'whatsapp');
      formData.append('type', mimeType);
      formData.append('file', new Blob([buffer], { type: mimeType }), `${requestId}.${ext}`);

      const mediaRes = await fetch(`${graphBase}/media`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: formData
      });
      const mediaJson = await mediaRes.json();
      if (mediaRes.ok && mediaJson?.id) {
        mediaId = mediaJson.id;
        console.log('[whatsapp-send] Uploaded mediaId:', mediaId);
      } else {
        console.error('[whatsapp-send] Media upload failed:', mediaRes.status, JSON.stringify(mediaJson));
      }
    }

    const messagePayload = mediaId
      ? {
          messaging_product: 'whatsapp',
          to: recipient,
          type: 'image',
          image: { id: mediaId, caption }
        }
      : {
          messaging_product: 'whatsapp',
          to: recipient,
          type: 'text',
          text: { body: caption }
        };

    const sendRes = await fetch(`${graphBase}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(messagePayload)
    });

    const sendJson = await sendRes.json();
    if (!sendRes.ok) {
      return res.status(sendRes.status).json({
        ok: false,
        configured: true,
        error: sendJson?.error?.message || 'Meta WhatsApp API error',
        details: sendJson
      });
    }

    return res.status(200).json({
      ok: true,
      configured: true,
      requestId,
      whatsappMessageId: sendJson?.messages?.[0]?.id || null
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Failed to send WhatsApp message' });
  }
}
