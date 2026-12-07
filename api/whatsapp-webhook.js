/* global process */
// Vercel Serverless Function: Incoming WhatsApp Cloud API Webhook (Receipts -> Daily Maintenance Chat)
export default async function handler(req, res) {
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN || 'omlv_whatsapp_verify_2026';
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN || '';
  const apiVersion = process.env.WHATSAPP_API_VERSION || 'v21.0';
  const firebaseProjectId =
    process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || 'omlv-eb837';

  // 1. Meta Webhook Verification (GET)
  if (req.method === 'GET') {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && token === verifyToken) {
      return res.status(200).send(challenge);
    }
    return res.status(403).send('Forbidden');
  }

  // 2. Incoming WhatsApp Messages & Receipt Screenshots (POST)
  if (req.method === 'POST') {
    try {
      const entry = req.body?.entry?.[0];
      const changes = entry?.changes?.[0];
      const value = changes?.value;
      const incomingMsg = value?.messages?.[0];
      const statusUpdate = value?.statuses?.[0];

      if (statusUpdate) {
        console.log('[whatsapp-webhook] Status:', JSON.stringify({
          id: statusUpdate.id,
          status: statusUpdate.status,
          recipient_id: statusUpdate.recipient_id,
          errors: statusUpdate.errors || null
        }));
      }

      if (!incomingMsg) {
        return res.status(200).json({ ok: true, ignored: true });
      }

      const senderPhone = incomingMsg.from || 'Payer';
      const contactName = value?.contacts?.[0]?.profile?.name || `WhatsApp (${senderPhone})`;
      const msgType = incomingMsg.type;
      let textBody = '';
      let attachmentImage = '';

      if (msgType === 'text') {
        textBody = incomingMsg.text?.body || '';
      } else if (msgType === 'image') {
        textBody = incomingMsg.image?.caption || `Payment Receipt from ${contactName}`;
        const mediaId = incomingMsg.image?.id;

        if (mediaId && accessToken && !accessToken.includes('your_meta_whatsapp')) {
          const metaRes = await fetch(`https://graph.facebook.com/${apiVersion}/${mediaId}`, {
            headers: { Authorization: `Bearer ${accessToken}` }
          });
          const metaJson = await metaRes.json();
          if (metaRes.ok && metaJson?.url) {
            const imgRes = await fetch(metaJson.url, {
              headers: { Authorization: `Bearer ${accessToken}` }
            });
            if (imgRes.ok) {
              const arrayBuf = await imgRes.arrayBuffer();
              const mime = imgRes.headers.get('content-type') || 'image/jpeg';
              attachmentImage = `data:${mime};base64,${Buffer.from(arrayBuf).toString('base64')}`;
            }
          }
        }
      }

      if (textBody || attachmentImage) {
        const nowIso = new Date().toISOString();
        const docId = `wa_${incomingMsg.id || Date.now()}`;
        const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${firebaseProjectId}/databases/(default)/documents/maintenanceChatMessages/${docId}`;

        const fsRes = await fetch(firestoreUrl, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fields: {
              id: { stringValue: docId },
              senderId: { stringValue: `wa_${senderPhone}` },
              senderUserId: { stringValue: senderPhone },
              senderName: { stringValue: `${contactName} (WhatsApp)` },
              senderRole: { stringValue: 'Payer (WhatsApp)' },
              text: { stringValue: textBody },
              categoryTag: { stringValue: 'Payment Receipt' },
              attachmentImage: { stringValue: attachmentImage },
              attachmentName: { stringValue: attachmentImage ? 'whatsapp-receipt.jpg' : '' },
              createdAt: { stringValue: nowIso },
              dateKey: { stringValue: nowIso.slice(0, 10) },
              source: { stringValue: 'whatsapp_webhook' }
            }
          })
        });
        if (!fsRes.ok) {
          console.error('[whatsapp-webhook] Firestore write failed:', fsRes.status, await fsRes.text());
        } else {
          console.log('[whatsapp-webhook] Saved incoming message to Firestore:', docId);
        }
      }

      return res.status(200).json({ ok: true });
    } catch (err) {
      console.error('[whatsapp-webhook] Error:', err);
      return res.status(200).json({ ok: false, error: err.message });
    }
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
}
