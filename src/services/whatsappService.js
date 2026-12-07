export const whatsappService = {
  /**
   * Triggers a WhatsApp Cloud API payment request via /api/whatsapp-send.
   * Falls back gracefully if Meta credentials are still dummy/not configured.
   */
  sendPaymentRequest: async ({
    to = '',
    requestId,
    amount,
    ttNumber = '',
    note = '',
    senderName = 'OMLV Staff',
    qrImageBase64 = ''
  }) => {
    try {
      const response = await fetch('/api/whatsapp-send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to,
          requestId,
          amount,
          ttNumber,
          note,
          senderName,
          qrImageBase64
        })
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        return {
          ok: false,
          configured: data?.configured ?? true,
          error: data?.error || 'Failed to send WhatsApp payment request.'
        };
      }
      return data;
    } catch (err) {
      return {
        ok: false,
        configured: false,
        error: err.message || 'Network error calling /api/whatsapp-send'
      };
    }
  }
};
