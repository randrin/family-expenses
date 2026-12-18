export function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char,
  );
}

export function invitationEmail(input: { firstName: string; familyName: string; link: string }) {
  const firstName = escapeHtml(input.firstName);
  const familyName = escapeHtml(input.familyName);
  const link = escapeHtml(input.link);
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"></head><body style="margin:0;background:#f4f6fa;font-family:Arial,sans-serif;color:#182230"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:32px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:auto;background:#fff;border:1px solid #e4e7ec;border-radius:16px"><tr><td style="padding:32px"><p style="margin:0 0 24px;color:#475467;font-size:13px;font-weight:bold">FAMILY EXPENSES</p><h1 style="margin:0 0 16px;font-size:26px">Rejoindre ${familyName}</h1><p style="line-height:1.6">Bonjour ${firstName}, ${familyName} vous invite à rejoindre le foyer.</p><p style="line-height:1.6">Ce lien est valable pendant <strong>7 jours</strong>.</p><p style="margin:28px 0"><a href="${link}" style="background:#0f766e;color:#fff;padding:14px 20px;border-radius:8px;text-decoration:none;display:inline-block;font-weight:bold">Accepter l'invitation</a></p><p style="margin:0;font-size:12px;color:#667085;line-height:1.6">Si vous n'attendiez pas cette invitation, ignorez cet email.</p></td></tr></table></td></tr></table></body></html>`;
}
