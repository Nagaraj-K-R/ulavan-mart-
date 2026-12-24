/**
 * Send a 6-digit OTP to an Indian (+91) mobile number.
 * Priority:
 *  1. Android SMS Gateway Cloud Mode (SMS_GATE_USER + SMS_GATE_PASS) -> 100% free via own SIM
 *  2. Traccar SMS Gateway Local Mode (TRACCAR_SMS_URL + TRACCAR_SMS_TOKEN) -> 100% free via own SIM
 *  3. Fast2SMS (FAST2SMS_API_KEY)
 *  4. 2Factor.in (TWOFACTOR_API_KEY)
 * @param {{ phone10: string, otp: string }} params
 * @returns {Promise<{ provider: string, sessionId: string }>}
 */
export const sendOtpSms = async ({ phone10, otp }) => {
  const smsText = `Your Ulavan Santhai mobile verification OTP is ${otp}. Valid for 15 minutes.`;

  // 1. Android SMS Gateway (https://sms-gate.app) - Cloud Mode (Free via your Android SIM)
  const smsGateUser = String(process.env.SMS_GATE_USER || '').trim();
  const smsGatePass = String(process.env.SMS_GATE_PASS || '').trim();
  if (smsGateUser && smsGatePass) {
    const basicAuth = Buffer.from(`${smsGateUser}:${smsGatePass}`).toString('base64');
    const response = await fetch('https://api.sms-gate.app/3rdparty/v1/messages', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        textMessage: {
          text: smsText,
        },
        phoneNumbers: [`+91${phone10}`],
      }),
    });

    const data = await response.json().catch(() => null);
    if (!response.ok) {
      console.error('[SMS_OTP_SMSGATE_ERROR]', response.status, data);
      const detail = data?.message || data?.error || `HTTP ${response.status}`;
      const error = new Error(`Failed to send SMS OTP via Android SMS Gateway: ${detail}`);
      error.statusCode = 502;
      throw error;
    }

    return {
      provider: 'sms-gate',
      sessionId: String(data?.id || ''),
    };
  }

  // 2. Traccar SMS Gateway - Local Wi-Fi Mode (Free via your Android SIM)
  const traccarUrl = String(process.env.TRACCAR_SMS_URL || '').trim();
  if (traccarUrl) {
    const traccarToken = String(process.env.TRACCAR_SMS_TOKEN || '').trim();
    const response = await fetch(traccarUrl, {
      method: 'POST',
      headers: {
        ...(traccarToken ? { Authorization: traccarToken } : {}),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: `+91${phone10}`,
        message: smsText,
      }),
    });

    const text = await response.text().catch(() => '');
    if (!response.ok) {
      console.error('[SMS_OTP_TRACCAR_ERROR]', response.status, text);
      const error = new Error(`Failed to send SMS OTP via Traccar Gateway: HTTP ${response.status}`);
      error.statusCode = 502;
      throw error;
    }

    return {
      provider: 'traccar',
      sessionId: text || 'sent',
    };
  }

  // 3. Fast2SMS (Quick SMS route)
  const fast2smsKey = String(process.env.FAST2SMS_API_KEY || '').trim();
  if (fast2smsKey) {
    const response = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: fast2smsKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        route: 'q',
        message: smsText,
        numbers: phone10,
      }),
    });

    const data = await response.json().catch(() => null);
    if (!response.ok || data?.return === false) {
      const detail =
        (Array.isArray(data?.message) ? data.message.join(', ') : data?.message) ||
        `HTTP ${response.status}`;
      console.error('[SMS_OTP_FAST2SMS_ERROR]', response.status, data);
      const error = new Error(`Failed to send SMS OTP via Fast2SMS: ${detail}`);
      error.statusCode = 502;
      throw error;
    }

    return {
      provider: 'fast2sms',
      sessionId: String(data?.request_id || ''),
    };
  }

  // 4. 2Factor.in fallback
  const twoFactorKey = String(process.env.TWOFACTOR_API_KEY || '').trim();
  if (!twoFactorKey) {
    const error = new Error(
      'SMS OTP service is not configured. Set SMS_GATE_USER/SMS_GATE_PASS or TWOFACTOR_API_KEY.'
    );
    error.statusCode = 500;
    throw error;
  }

  const url = `https://2factor.in/API/V1/${encodeURIComponent(twoFactorKey)}/SMS/${encodeURIComponent(`+91${phone10}`)}/${encodeURIComponent(otp)}`;
  const response = await fetch(url, { method: 'GET' });
  const data = await response.json().catch(() => null);

  if (!response.ok || String(data?.Status || '').toLowerCase() !== 'success') {
    const detail = data?.Details || data?.message || `HTTP ${response.status}`;
    const error = new Error(`Failed to send SMS OTP: ${detail}`);
    error.statusCode = 502;
    throw error;
  }

  return {
    provider: '2factor',
    sessionId: String(data?.Details || ''),
  };
};
