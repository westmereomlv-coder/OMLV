/* global process */
// Vercel Serverless Function: Outgoing WhatsApp Cloud API (Text, Image, Document/PDF, Voice Audio)
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN || '';
  const primaryPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID || '';
  const secondaryPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID_2 || '1537246492803716';
  const apiVersion = process.env.WHATSAPP_API_VERSION || 'v21.0';
  const defaultPayerPhone = process.env.WHATSAPP_PAYER_PHONE || '';

  const {
    to,
    text = '',
    senderKey = 'primary',
    phoneNumberId: explicitPhoneId = '',
    requestId = `REQ-${Date.now().toString().slice(-6)}`,
    amount = '',
    ttNumber = '',
    companyName = '',
    note = '',
    senderName = 'OMLV Staff',
    mediaBase64 = '',
    mediaName = '',
    mediaKind = '', // 'image' | 'document' | 'audio'
    qrImageBase64 = '', // backwards compatibility
    templateName = '',
    templateLanguage = 'en_US',
    templateParams = []
  } = req.body || {};

  const phoneNumberId = explicitPhoneId || (senderKey === 'secondary' ? secondaryPhoneId : primaryPhoneId);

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
      message: 'WhatsApp Cloud API credentials are not configured in Vercel Environment Variables.'
    });
  }

  if (!recipient) {
    return res.status(400).json({ ok: false, error: 'Payer WhatsApp phone number is missing.' });
  }

  const captionLines = text
    ? [text]
    : [
        amount ? `*${companyName ? `${companyName} ` : ''}Payment Request*` : null,
        amount ? `Amount: *₹${amount}*` : null,
        ttNumber ? `TT No: *${ttNumber}${companyName ? ` (${companyName})` : ''}*` : null,
        note ? note : null,
        `— ${senderName}`
      ].filter(Boolean);

  const caption = captionLines.join('\n') || `Message from ${senderName}`;
  const graphBase = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}`;

  const effectiveMedia = mediaBase64 || qrImageBase64;

  try {
    let mediaId = null;
    let resolvedKind = mediaKind || '';

    if (effectiveMedia && effectiveMedia.startsWith('data:')) {
      const [metaPart, base64Data] = effectiveMedia.split(',');
      const mimeMatch = metaPart.match(/data:([^;]+);base64/);
      let mimeType = mimeMatch ? mimeMatch[1] : 'application/octet-stream';

      if (!resolvedKind) {
        if (mimeType.startsWith('image/')) resolvedKind = 'image';
        else if (mimeType.startsWith('audio/')) resolvedKind = 'audio';
        else resolvedKind = 'document';
      }

      // Meta WhatsApp audio supports audio/ogg, audio/mpeg, audio/aac, audio/mp4, audio/amr (NOT audio/webm)
      if (resolvedKind === 'audio' && mimeType.includes('webm')) {
        resolvedKind = 'document';
      }

      const extMap = {
        'image/png': 'png',
        'image/webp': 'webp',
        'image/jpeg': 'jpg',
        'application/pdf': 'pdf',
        'audio/ogg': 'ogg',
        'audio/mpeg': 'mp3',
        'audio/mp4': 'm4a'
      };
      const ext = extMap[mimeType] || (resolvedKind === 'image' ? 'jpg' : resolvedKind === 'audio' ? 'ogg' : 'pdf');
      const fileName = mediaName || `${requestId}.${ext}`;
      const buffer = Buffer.from(base64Data, 'base64');

      const formData = new FormData();
      formData.append('messaging_product', 'whatsapp');
      formData.append('type', mimeType);
      formData.append('file', new Blob([buffer], { type: mimeType }), fileName);

      const mediaRes = await fetch(`${graphBase}/media`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: formData
      });
      const mediaJson = await mediaRes.json();
      if (mediaRes.ok && mediaJson?.id) {
        mediaId = mediaJson.id;
      } else {
        console.error('[whatsapp-send] Media upload failed:', mediaRes.status, JSON.stringify(mediaJson));
        return res.status(400).json({
          ok: false,
          configured: true,
          error: mediaJson?.error?.message || `Media upload failed (${mediaRes.status}) for ${mimeType}`
        });
      }
    }

    let messagePayload;
    if (mediaId && resolvedKind === 'image') {
      messagePayload = {
        messaging_product: 'whatsapp',
        to: recipient,
        type: 'image',
        image: { id: mediaId, caption }
      };
    } else if (mediaId && resolvedKind === 'document') {
      messagePayload = {
        messaging_product: 'whatsapp',
        to: recipient,
        type: 'document',
        document: { id: mediaId, caption, filename: mediaName || `${requestId}.pdf` }
      };
    } else if (mediaId && resolvedKind === 'audio') {
      messagePayload = {
        messaging_product: 'whatsapp',
        to: recipient,
        type: 'audio',
        audio: { id: mediaId }
      };
    } else if (templateName) {
      const cleanParams = (Array.isArray(templateParams) ? templateParams : [])
        .map((p) => String(p ?? '').replace(/[\r\n\t]+/g, ' | ').trim().slice(0, 1000))
        .filter(Boolean);
      messagePayload = {
        messaging_product: 'whatsapp',
        to: recipient,
        type: 'template',
        template: {
          name: String(templateName).trim(),
          language: { code: String(templateLanguage || 'en_US').trim() },
          ...(cleanParams.length > 0
            ? {
                components: [
                  {
                    type: 'body',
                    parameters: cleanParams.map((val) => ({ type: 'text', text: val }))
                  }
                ]
              }
            : {})
        }
      };
    } else {
      messagePayload = {
        messaging_product: 'whatsapp',
        to: recipient,
        type: 'text',
        text: { body: caption }
      };
    }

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

    // If audio was sent with text/note, follow up with the text note so nothing is lost
    if (mediaId && resolvedKind === 'audio' && (amount || note)) {
      await fetch(`${graphBase}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: recipient,
          type: 'text',
          text: { body: caption }
        })
      }).catch(() => {});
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
