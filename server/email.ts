export async function sendVerificationEmail(email: string, code: string): Promise<boolean> {
  return sendEmail({
    to: email,
    subject: 'Kode verifikasi SATURIA',
    text: `Kode verifikasi akun SATURIA Anda adalah ${code}. Kode berlaku selama 30 menit.`,
  });
}

export async function sendPasswordResetEmail(email: string, token: string): Promise<boolean> {
  return sendEmail({
    to: email,
    subject: 'Kode atur ulang kata sandi SATURIA',
    text: `Kode atur ulang kata sandi SATURIA Anda adalah ${token}. Kode berlaku selama 30 menit.`,
  });
}

async function sendEmail(message: { to: string; subject: string; text: string }): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!apiKey || !from) {
    console.warn('[email] RESEND_API_KEY atau EMAIL_FROM belum dikonfigurasi; email tidak dikirim.');
    return false;
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [message.to],
      subject: message.subject,
      text: message.text,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    console.error(`[email] Pengiriman gagal (${response.status})${detail ? `: ${detail}` : ''}`);
    return false;
  }
  return true;
}
