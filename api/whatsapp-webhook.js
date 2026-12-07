/* global process */
// Vercel Serverless Function: Incoming WhatsApp Cloud API Webhook -> whatsappPaymentMessages
export default async function handler(req, res) {
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN || 'omlv_whatsapp_verify_2026';
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN || '';
  const apiVersion = process.env.WHATSAPP_API_VERSION || 'v21.0';
  const firebaseProjectId =
    process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || 'omlv-366e0';

  if (req.method === 'GET') {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && token === verifyToken) {
      return res.status(200).send(challenge);
    }
    return res.status(403).send('Forbidden');
  }

  const downloadMetaMedia = async (mediaId) => {
    if (!mediaId || !accessToken || accessToken.includes('your_meta_whatsapp')) return null;
    const metaRes = await fetch(`https://graph.facebook.com/${apiVersion}/${mediaId}`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    const metaJson = await metaRes.json();
    if (!metaRes.ok || !metaJson?.url) return null;
    const fileRes = await fetch(metaJson.url, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (!fileRes.ok) return null;
    const arrayBuf = await fileRes.arrayBuffer();
    const mime = fileRes.headers.get('content-type') || 'application/octet-stream';
    return {
      dataUrl: `data:${mime};base64,${Buffer.from(arrayBuf).toString('base64')}`,
      mime
    };
  };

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
        if (statusUpdate.status === 'failed' && statusUpdate.errors?.[0]) {
          const errInfo = statusUpdate.errors[0];
          const errText = `${errInfo.code || ''}: ${errInfo.title || ''} - ${errInfo.message || errInfo.error_data?.details || ''}`;
          await fetch(
            `https://firestore.googleapis.com/v1/projects/${firebaseProjectId}/databases/(default)/documents/appSettings/whatsappConfig?updateMask.fieldPaths=lastError&updateMask.fieldPaths=lastErrorAt`,
            {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                fields: {
                  lastError: { stringValue: errText },
                  lastErrorAt: { stringValue: new Date().toISOString() }
                }
              })
            }
          ).catch(() => {});
        }
      }

      if (!incomingMsg) {
        return res.status(200).json({ ok: true, ignored: true });
      }

      const senderPhone = incomingMsg.from || 'Payer';
      const contactName = value?.contacts?.[0]?.profile?.name || `WhatsApp (${senderPhone})`;
      const msgType = incomingMsg.type;

      let textBody = '';
      let attachmentImage = '';
      let attachmentDocument = '';
      let attachmentName = '';
      let audioDataUrl = '';
      let hasAudioMemo = false;

      if (msgType === 'text') {
        textBody = incomingMsg.text?.body || '';
      } else if (msgType === 'image') {
        textBody = incomingMsg.image?.caption || `Payment Receipt from ${contactName}`;
        const media = await downloadMetaMedia(incomingMsg.image?.id);
        if (media) {
          attachmentImage = media.dataUrl;
          attachmentName = 'whatsapp-receipt.jpg';
        }
      } else if (msgType === 'document') {
        attachmentName = incomingMsg.document?.filename || 'document.pdf';
        textBody = incomingMsg.document?.caption || `Document: ${attachmentName}`;
        const media = await downloadMetaMedia(incomingMsg.document?.id);
        if (media) {
          attachmentDocument = media.dataUrl;
        }
      } else if (msgType === 'audio') {
        textBody = `Voice Note from ${contactName}`;
        const media = await downloadMetaMedia(incomingMsg.audio?.id);
        if (media) {
          audioDataUrl = media.dataUrl;
          hasAudioMemo = true;
        }
      }

      if (textBody || attachmentImage || attachmentDocument || audioDataUrl) {
        const nowIso = new Date().toISOString();
        const docId = `wa_${incomingMsg.id || Date.now()}`;
        const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${firebaseProjectId}/databases/(default)/documents/whatsappPaymentMessages/${docId}`;

        const fsRes = await fetch(firestoreUrl, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fields: {
              id: { stringValue: docId },
              direction: { stringValue: 'incoming' },
              senderId: { stringValue: `wa_${senderPhone}` },
              senderUserId: { stringValue: senderPhone },
              senderName: { stringValue: `${contactName} (WhatsApp)` },
              senderRole: { stringValue: 'Payer (WhatsApp)' },
              text: { stringValue: textBody },
              categoryTag: { stringValue: 'Payment Receipt' },
              attachmentImage: { stringValue: attachmentImage },
              attachmentDocument: { stringValue: attachmentDocument },
              attachmentName: { stringValue: attachmentName },
              audioDataUrl: { stringValue: audioDataUrl },
              hasAudioMemo: { booleanValue: hasAudioMemo },
              createdAt: { stringValue: nowIso },
              dateKey: { stringValue: nowIso.slice(0, 10) },
              source: { stringValue: 'whatsapp_webhook' }
            }
          })
        });

        if (!fsRes.ok) {
          console.error('[whatsapp-webhook] Firestore write failed:', fsRes.status, await fsRes.text());
        } else {
          console.log('[whatsapp-webhook] Saved to whatsappPaymentMessages:', docId);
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
