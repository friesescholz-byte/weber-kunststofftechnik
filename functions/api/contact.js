const DEFAULT_HR_EMAIL = 'bewerbung@weber-kunststofftechnik.de';
const DEFAULT_SALES_EMAIL = 'info@weber-kunststofftechnik.de';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatGermanTimestamp() {
  try {
    return new Intl.DateTimeFormat('de-DE', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Europe/Berlin'
    }).format(new Date()) + ' Uhr';
  } catch {
    return new Date().toISOString();
  }
}

function buildCleanEmailHtml({
  eyebrow,
  title,
  intro,
  rows,
  messageLabel,
  messageText,
  footerNote
}) {
  const rowsHtml = rows
    .filter((r) => r.value !== undefined && r.value !== null && String(r.value).trim() !== '')
    .map((r) => {
      const safeLabel = escapeHtml(r.label);
      const rawVal = String(r.value).trim();
      let valueHtml = escapeHtml(rawVal);

      if (r.type === 'email') {
        const safeHref = escapeHtml(rawVal);
        valueHtml = `<a href="mailto:${safeHref}" style="color:#0d2a14;text-decoration:underline;font-weight:600;">${safeHref}</a>`;
      } else if (r.type === 'tel') {
        const cleanTel = escapeHtml(rawVal.replace(/[^0-9+]/g, ''));
        valueHtml = `<a href="tel:${cleanTel}" style="color:#0d2a14;text-decoration:none;font-weight:600;">${escapeHtml(rawVal)}</a>`;
      }

      return `
        <tr>
          <td style="padding:11px 0;border-bottom:1px solid #eef0f2;width:190px;vertical-align:top;font-size:13px;line-height:1.5;color:#64748b;font-weight:600;">
            ${safeLabel}
          </td>
          <td style="padding:11px 0 11px 16px;border-bottom:1px solid #eef0f2;vertical-align:top;font-size:14px;line-height:1.5;color:#111827;font-weight:500;word-break:break-word;">
            ${valueHtml}
          </td>
        </tr>`;
    })
    .join('');

  const cleanMsg = String(messageText || '').trim();
  const msgHtml = cleanMsg
    ? escapeHtml(cleanMsg).replace(/\r?\n/g, '<br />')
    : '<span style="color:#94a3b8;">Keine zusätzlichen Angaben gemacht.</span>';

  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#FBF9F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FBF9F5;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background-color:#0d2a14;padding:26px 32px;border-bottom:1px solid #1c5f2e;">
              <div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#a7f3d0;font-weight:700;margin-bottom:6px;">
                ${escapeHtml(eyebrow)}
              </div>
              <div style="font-size:21px;line-height:1.3;color:#ffffff;font-weight:700;margin:0;">
                ${escapeHtml(title)}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px;">
              ${intro ? `<p style="margin:0 0 22px 0;font-size:14px;line-height:1.6;color:#334155;">${escapeHtml(intro)}</p>` : ''}
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #eef0f2;">
                ${rowsHtml}
              </table>
              ${messageLabel ? `
              <div style="margin-top:24px;">
                <div style="font-size:12px;letter-spacing:0.06em;text-transform:uppercase;color:#64748b;font-weight:700;margin-bottom:8px;">
                  ${escapeHtml(messageLabel)}
                </div>
                <div style="padding:16px 18px;background-color:#FBF9F5;border:1px solid #e2e8f0;border-radius:8px;font-size:14px;line-height:1.65;color:#111827;">
                  ${msgHtml}
                </div>
              </div>` : ''}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.55;color:#64748b;">
              ${escapeHtml(footerNote)}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildCleanEmailText({ title, intro, rows, messageLabel, messageText, footerNote }) {
  const lines = [title, '='.repeat(title.length), ''];
  if (intro) {
    lines.push(intro, '');
  }
  for (const r of rows) {
    if (r.value !== undefined && r.value !== null && String(r.value).trim() !== '') {
      lines.push(`${r.label}: ${String(r.value).trim()}`);
    }
  }
  if (messageLabel) {
    lines.push('', `${messageLabel}:`, String(messageText || '').trim() || 'Keine zusätzlichen Angaben gemacht.');
  }
  if (footerNote) {
    lines.push('', '---', footerNote);
  }
  return lines.join('\n');
}

async function sendViaResend(apiKey, payload) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Resend HTTP ${res.status}: ${errText}`);
  }
  return res.json();
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json();
    const turnstileToken = body['cf-turnstile-response'] || body.turnstileToken || '';

    // 1. Server-side Cloudflare Turnstile validation
    if (env.TURNSTILE_SECRET_KEY) {
      const formData = new FormData();
      formData.append('secret', env.TURNSTILE_SECRET_KEY);
      formData.append('response', turnstileToken);

      const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body: formData
      });
      const verifyJson = await verifyRes.json();
      if (!verifyJson.success) {
        return new Response(
          JSON.stringify({
            success: false,
            error:
              'Sicherheitsprüfung (Cloudflare Turnstile) fehlgeschlagen. Bitte bestätigen Sie das Kontrollkästchen.'
          }),
          { status: 403, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }

    // 2. Validate essential fields
    const type = body.type === 'bewerbung' ? 'bewerbung' : 'projektanfrage';
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim();
    const phone = String(body.phone || '').trim();
    const company = String(body.company || '').trim();
    const project = String(body.project || '').trim();
    const position = String(body.position || '').trim();
    const message = String(body.message || '').trim();
    const fileName = String(body.fileName || body.attachment?.filename || '').trim();
    const timestamp = formatGermanTimestamp();

    if (!name || !email) {
      return new Response(
        JSON.stringify({ success: false, error: 'Bitte füllen Sie alle Pflichtfelder aus.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // 3. Build clean, icon-free B2B emails for both Bewerbung & Projektanfrage
    const isBewerbung = type === 'bewerbung';
    const recipient = isBewerbung
      ? env.HR_EMAIL || DEFAULT_HR_EMAIL
      : env.SALES_EMAIL || DEFAULT_SALES_EMAIL;
    const fromEmail =
      env.RESEND_FROM_EMAIL || 'Kunststofftechnik Weber <noreply@weber-kunststofftechnik.de>';

    const internalSubject = isBewerbung
      ? `Bewerbung: ${position || 'Initiativbewerbung'} – ${name}`
      : `Projektanfrage: ${project || 'Allgemeine Anfrage'} – ${company || name}`;

    const internalRows = isBewerbung
      ? [
          { label: 'Position / Stelle', value: position || 'Schnellbewerbung / Initiativ' },
          { label: 'Bewerber/in', value: name },
          { label: 'E-Mail', value: email, type: 'email' },
          { label: 'Telefon', value: phone || 'Nicht angegeben', type: phone ? 'tel' : 'text' },
          { label: 'Anhang', value: fileName || 'Kein Anhang beigefügt' },
          { label: 'Eingegangen am', value: timestamp }
        ]
      : [
          { label: 'Thema / Produktbereich', value: project || 'Allgemeine Projektanfrage' },
          { label: 'Unternehmen', value: company || 'Nicht angegeben' },
          { label: 'Ansprechpartner', value: name },
          { label: 'E-Mail', value: email, type: 'email' },
          { label: 'Telefon', value: phone || 'Nicht angegeben', type: phone ? 'tel' : 'text' },
          { label: 'Anhang', value: fileName || 'Kein Anhang beigefügt' },
          { label: 'Eingegangen am', value: timestamp }
        ];

    const internalConfig = {
      eyebrow: 'Kunststofftechnik Weber GmbH · Minden',
      title: isBewerbung ? 'Neue Online-Bewerbung' : 'Neue Projekt- & Werkstoffanfrage',
      intro: isBewerbung
        ? 'Über das Karriereportal auf weber-kunststofftechnik.de ist eine neue Bewerbung eingegangen:'
        : 'Über das Anfrageformular auf weber-kunststofftechnik.de ist eine neue Anfrage eingegangen:',
      rows: internalRows,
      messageLabel: isBewerbung
        ? 'Nachricht / Frühester Eintrittstermin'
        : 'Eckdaten / Projektbeschreibung',
      messageText: message,
      footerNote:
        'Automatisch übermittelt über weber-kunststofftechnik.de. Antworten Sie direkt auf diese E-Mail, um den Absender zu erreichen.'
    };

    const confirmConfig = {
      eyebrow: 'Kunststofftechnik Weber GmbH · Minden',
      title: isBewerbung
        ? 'Eingangsbestätigung Ihrer Bewerbung'
        : 'Eingangsbestätigung Ihrer Projektanfrage',
      intro: isBewerbung
        ? `Guten Tag ${name}, vielen Dank für Ihre Bewerbung bei der Kunststofftechnik Weber GmbH. Wir haben Ihre Unterlagen erhalten und prüfen diese zeitnah in unserer Personalabteilung.`
        : `Guten Tag ${name}, vielen Dank für Ihre Anfrage bei der Kunststofftechnik Weber GmbH. Unsere Projektingenieure prüfen Ihre Angaben und melden sich kurzfristig bei Ihnen.`,
      rows: isBewerbung
        ? [
            { label: 'Position / Stelle', value: position || 'Schnellbewerbung' },
            { label: 'Name', value: name },
            { label: 'Telefon', value: phone },
            { label: 'Anhang', value: fileName || 'Kein Anhang' },
            { label: 'Ansprechpartnerin', value: 'Charline Ahnefeld · +49 (0) 571 95605-269' }
          ]
        : [
            { label: 'Thema / Produktbereich', value: project || 'Allgemeine Anfrage' },
            { label: 'Unternehmen', value: company },
            { label: 'Ansprechpartner', value: name },
            { label: 'Telefon', value: phone },
            { label: 'Anhang', value: fileName || 'Kein Anhang' },
            { label: 'Technischer Vertrieb', value: '+49 (0) 571 95605-0 · info@weber-kunststofftechnik.de' }
          ],
      messageLabel: isBewerbung ? 'Ihre übermittelte Nachricht' : 'Ihre übermittelte Projektbeschreibung',
      messageText: message,
      footerNote:
        'Kunststofftechnik Weber GmbH · Mitteldamm 65a, D-32429 Minden · www.weber-kunststofftechnik.de'
    };

    const attachments =
      body.attachment?.filename && body.attachment?.contentBase64
        ? [
            {
              filename: String(body.attachment.filename),
              content: String(body.attachment.contentBase64)
            }
          ]
        : undefined;

    // 4. Send via Resend if API key is configured
    if (env.RESEND_API_KEY) {
      await sendViaResend(env.RESEND_API_KEY, {
        from: fromEmail,
        to: [recipient],
        reply_to: email,
        subject: internalSubject,
        html: buildCleanEmailHtml(internalConfig),
        text: buildCleanEmailText(internalConfig),
        ...(attachments ? { attachments } : {})
      });

      // Bestätigungs-E-Mail an Absender (best-effort, bricht bei Fehler nicht die Hauptübermittlung ab)
      try {
        await sendViaResend(env.RESEND_API_KEY, {
          from: fromEmail,
          to: [email],
          reply_to: recipient,
          subject: isBewerbung
            ? 'Eingangsbestätigung Ihrer Bewerbung – Kunststofftechnik Weber GmbH'
            : 'Eingangsbestätigung Ihrer Projektanfrage – Kunststofftechnik Weber GmbH',
          html: buildCleanEmailHtml(confirmConfig),
          text: buildCleanEmailText(confirmConfig)
        });
      } catch (confirmErr) {
        console.warn('Auto-reply failed:', confirmErr?.message || confirmErr);
      }
    } else {
      console.warn('RESEND_API_KEY not configured – skipping live email dispatch for:', internalSubject);
    }

    return new Response(
      JSON.stringify({
        success: true,
        emailDispatched: Boolean(env.RESEND_API_KEY),
        message: 'Anfrage erfolgreich empfangen.'
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('Contact API error:', err);
    return new Response(
      JSON.stringify({
        success: false,
        error: 'Die Übermittlung ist fehlgeschlagen. Bitte versuchen Sie es erneut oder schreiben Sie uns direkt per E-Mail.'
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
