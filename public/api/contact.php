<?php
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  http_response_code(405);
  echo json_encode(['success' => false, 'error' => 'Method not allowed']);
  exit;
}

function escapeHtml($value) {
  return htmlspecialchars((string)($value ?? ''), ENT_QUOTES | ENT_HTML5, 'UTF-8');
}

function buildCleanEmailHtml($eyebrow, $title, $intro, $rows, $messageLabel, $messageText, $footerNote) {
  $rowsHtml = '';
  foreach ($rows as $r) {
    $val = isset($r['value']) ? trim((string)$r['value']) : '';
    if ($val === '') continue;
    $safeLabel = escapeHtml($r['label']);
    $type = isset($r['type']) ? $r['type'] : 'text';
    if ($type === 'email') {
      $safeHref = escapeHtml($val);
      $valueHtml = '<a href="mailto:' . $safeHref . '" style="color:#0d2a14;text-decoration:underline;font-weight:600;">' . $safeHref . '</a>';
    } elseif ($type === 'tel') {
      $cleanTel = escapeHtml(preg_replace('/[^0-9+]/', '', $val));
      $valueHtml = '<a href="tel:' . $cleanTel . '" style="color:#0d2a14;text-decoration:none;font-weight:600;">' . escapeHtml($val) . '</a>';
    } else {
      $valueHtml = escapeHtml($val);
    }

    $rowsHtml .= '
      <tr>
        <td style="padding:11px 0;border-bottom:1px solid #eef0f2;width:190px;vertical-align:top;font-size:13px;line-height:1.5;color:#64748b;font-weight:600;">' . $safeLabel . '</td>
        <td style="padding:11px 0 11px 16px;border-bottom:1px solid #eef0f2;vertical-align:top;font-size:14px;line-height:1.5;color:#111827;font-weight:500;word-break:break-word;">' . $valueHtml . '</td>
      </tr>';
  }

  $cleanMsg = trim((string)$messageText);
  $msgHtml = $cleanMsg !== ''
    ? nl2br(escapeHtml($cleanMsg))
    : '<span style="color:#94a3b8;">Keine zusätzlichen Angaben gemacht.</span>';

  $introHtml = $intro !== ''
    ? '<p style="margin:0 0 22px 0;font-size:14px;line-height:1.6;color:#334155;">' . escapeHtml($intro) . '</p>'
    : '';

  return '<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>' . escapeHtml($title) . '</title>
</head>
<body style="margin:0;padding:0;background-color:#FBF9F5;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FBF9F5;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background-color:#0d2a14;padding:26px 32px;border-bottom:1px solid #1c5f2e;">
              <div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#a7f3d0;font-weight:700;margin-bottom:6px;">' . escapeHtml($eyebrow) . '</div>
              <div style="font-size:21px;line-height:1.3;color:#ffffff;font-weight:700;margin:0;">' . escapeHtml($title) . '</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px;">
              ' . $introHtml . '
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #eef0f2;">' . $rowsHtml . '</table>
              <div style="margin-top:24px;">
                <div style="font-size:12px;letter-spacing:0.06em;text-transform:uppercase;color:#64748b;font-weight:700;margin-bottom:8px;">' . escapeHtml($messageLabel) . '</div>
                <div style="padding:16px 18px;background-color:#FBF9F5;border:1px solid #e2e8f0;border-radius:8px;font-size:14px;line-height:1.65;color:#111827;">' . $msgHtml . '</div>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.55;color:#64748b;">' . escapeHtml($footerNote) . '</td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>';
}

function buildCleanEmailText($title, $intro, $rows, $messageLabel, $messageText, $footerNote) {
  $lines = [$title, str_repeat('=', strlen($title)), ''];
  if ($intro !== '') {
    $lines[] = $intro;
    $lines[] = '';
  }
  foreach ($rows as $r) {
    $val = isset($r['value']) ? trim((string)$r['value']) : '';
    if ($val !== '') {
      $lines[] = $r['label'] . ': ' . $val;
    }
  }
  $lines[] = '';
  $lines[] = $messageLabel . ':';
  $lines[] = trim((string)$messageText) !== '' ? trim((string)$messageText) : 'Keine zusätzlichen Angaben gemacht.';
  $lines[] = '';
  $lines[] = '---';
  $lines[] = $footerNote;
  return implode("\n", $lines);
}

function sendViaPhpMail($to, $fromEmail, $replyTo, $subject, $htmlBody, $textBody, $attachment = null) {
  $encodedSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
  $altBoundary = 'alt_' . md5(uniqid((string)mt_rand(), true));
  $mixBoundary = 'mix_' . md5(uniqid((string)mt_rand(), true));

  $headers = [];
  $headers[] = 'MIME-Version: 1.0';
  $headers[] = 'From: ' . $fromEmail;
  if ($replyTo !== '') {
    $headers[] = 'Reply-To: ' . $replyTo;
  }

  $altPart = "--{$altBoundary}\r\n"
    . "Content-Type: text/plain; charset=UTF-8\r\n"
    . "Content-Transfer-Encoding: base64\r\n\r\n"
    . chunk_split(base64_encode($textBody)) . "\r\n"
    . "--{$altBoundary}\r\n"
    . "Content-Type: text/html; charset=UTF-8\r\n"
    . "Content-Transfer-Encoding: base64\r\n\r\n"
    . chunk_split(base64_encode($htmlBody)) . "\r\n"
    . "--{$altBoundary}--\r\n";

  if ($attachment && !empty($attachment['filename']) && !empty($attachment['contentBase64'])) {
    $headers[] = 'Content-Type: multipart/mixed; boundary="' . $mixBoundary . '"';
    $safeFilename = str_replace(["\r", "\n", '"'], '', basename((string)$attachment['filename']));
    $body = "--{$mixBoundary}\r\n"
      . 'Content-Type: multipart/alternative; boundary="' . $altBoundary . '"' . "\r\n\r\n"
      . $altPart
      . "--{$mixBoundary}\r\n"
      . 'Content-Type: application/octet-stream; name="' . $safeFilename . '"' . "\r\n"
      . "Content-Transfer-Encoding: base64\r\n"
      . 'Content-Disposition: attachment; filename="' . $safeFilename . '"' . "\r\n\r\n"
      . chunk_split((string)$attachment['contentBase64']) . "\r\n"
      . "--{$mixBoundary}--\r\n";
  } else {
    $headers[] = 'Content-Type: multipart/alternative; boundary="' . $altBoundary . '"';
    $body = $altPart;
  }

  return @mail($to, $encodedSubject, $body, implode("\r\n", $headers));
}

$raw = file_get_contents('php://input');
$body = json_decode($raw, true);
if (!is_array($body)) {
  http_response_code(400);
  echo json_encode(['success' => false, 'error' => 'Ungültige Anfrage.']);
  exit;
}

// 1. Server-side Cloudflare Turnstile validation (wenn TURNSTILE_SECRET_KEY in Plesk gesetzt ist)
$turnstileSecret = getenv('TURNSTILE_SECRET_KEY');
$turnstileToken = isset($body['cf-turnstile-response'])
  ? (string)$body['cf-turnstile-response']
  : (isset($body['turnstileToken']) ? (string)$body['turnstileToken'] : '');

if ($turnstileSecret) {
  $ch = curl_init('https://challenges.cloudflare.com/turnstile/v0/siteverify');
  curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
  curl_setopt($ch, CURLOPT_POST, true);
  curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query([
    'secret' => $turnstileSecret,
    'response' => $turnstileToken
  ]));
  $verifyResp = curl_exec($ch);
  curl_close($ch);
  $verifyData = $verifyResp ? json_decode($verifyResp, true) : null;
  if (empty($verifyData['success'])) {
    http_response_code(403);
    echo json_encode([
      'success' => false,
      'error' => 'Sicherheitsprüfung (Cloudflare Turnstile) fehlgeschlagen. Bitte bestätigen Sie das Kontrollkästchen.'
    ]);
    exit;
  }
}

// 2. Validate essential fields
$type = (isset($body['type']) && $body['type'] === 'bewerbung') ? 'bewerbung' : 'projektanfrage';
$name = trim((string)($body['name'] ?? ''));
$email = trim((string)($body['email'] ?? ''));
$phone = trim((string)($body['phone'] ?? ''));
$company = trim((string)($body['company'] ?? ''));
$project = trim((string)($body['project'] ?? ''));
$position = trim((string)($body['position'] ?? ''));
$message = trim((string)($body['message'] ?? ''));
$fileName = trim((string)($body['fileName'] ?? ($body['attachment']['filename'] ?? '')));

if ($name === '' || $email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
  http_response_code(400);
  echo json_encode(['success' => false, 'error' => 'Bitte füllen Sie alle Pflichtfelder gültig aus.']);
  exit;
}

$tz = new DateTimeZone('Europe/Berlin');
$timestamp = (new DateTime('now', $tz))->format('d.m.Y, H:i') . ' Uhr';

$isBewerbung = ($type === 'bewerbung');
$recipient = $isBewerbung
  ? (getenv('HR_EMAIL') ?: 'bewerbung@weber-kunststofftechnik.de')
  : (getenv('SALES_EMAIL') ?: 'info@weber-kunststofftechnik.de');
$fromEmail = getenv('RESEND_FROM_EMAIL') ?: 'Kunststofftechnik Weber <noreply@weber-kunststofftechnik.de>';

$internalSubject = $isBewerbung
  ? 'Bewerbung: ' . ($position !== '' ? $position : 'Initiativbewerbung') . ' – ' . $name
  : 'Projektanfrage: ' . ($project !== '' ? $project : 'Allgemeine Anfrage') . ' – ' . ($company !== '' ? $company : $name);

$internalRows = $isBewerbung
  ? [
      ['label' => 'Position / Stelle', 'value' => $position !== '' ? $position : 'Schnellbewerbung / Initiativ'],
      ['label' => 'Bewerber/in', 'value' => $name],
      ['label' => 'E-Mail', 'value' => $email, 'type' => 'email'],
      ['label' => 'Telefon', 'value' => $phone !== '' ? $phone : 'Nicht angegeben', 'type' => $phone !== '' ? 'tel' : 'text'],
      ['label' => 'Anhang', 'value' => $fileName !== '' ? $fileName : 'Kein Anhang beigefügt'],
      ['label' => 'Eingegangen am', 'value' => $timestamp]
    ]
  : [
      ['label' => 'Thema / Produktbereich', 'value' => $project !== '' ? $project : 'Allgemeine Projektanfrage'],
      ['label' => 'Unternehmen', 'value' => $company !== '' ? $company : 'Nicht angegeben'],
      ['label' => 'Ansprechpartner', 'value' => $name],
      ['label' => 'E-Mail', 'value' => $email, 'type' => 'email'],
      ['label' => 'Telefon', 'value' => $phone !== '' ? $phone : 'Nicht angegeben', 'type' => $phone !== '' ? 'tel' : 'text'],
      ['label' => 'Anhang', 'value' => $fileName !== '' ? $fileName : 'Kein Anhang beigefügt'],
      ['label' => 'Eingegangen am', 'value' => $timestamp]
    ];

$eyebrow = 'Kunststofftechnik Weber GmbH · Minden';
$internalTitle = $isBewerbung ? 'Neue Online-Bewerbung' : 'Neue Projekt- & Werkstoffanfrage';
$internalIntro = $isBewerbung
  ? 'Über das Karriereportal auf weber-kunststofftechnik.de ist eine neue Bewerbung eingegangen:'
  : 'Über das Anfrageformular auf weber-kunststofftechnik.de ist eine neue Anfrage eingegangen:';
$msgLabel = $isBewerbung ? 'Nachricht / Frühester Eintrittstermin' : 'Eckdaten / Projektbeschreibung';
$internalFooter = 'Automatisch übermittelt über weber-kunststofftechnik.de. Antworten Sie direkt auf diese E-Mail, um den Absender zu erreichen.';

$internalHtml = buildCleanEmailHtml($eyebrow, $internalTitle, $internalIntro, $internalRows, $msgLabel, $message, $internalFooter);
$internalText = buildCleanEmailText($internalTitle, $internalIntro, $internalRows, $msgLabel, $message, $internalFooter);

$confirmSubject = $isBewerbung
  ? 'Eingangsbestätigung Ihrer Bewerbung – Kunststofftechnik Weber GmbH'
  : 'Eingangsbestätigung Ihrer Projektanfrage – Kunststofftechnik Weber GmbH';
$confirmTitle = $isBewerbung ? 'Eingangsbestätigung Ihrer Bewerbung' : 'Eingangsbestätigung Ihrer Projektanfrage';
$confirmIntro = $isBewerbung
  ? "Guten Tag {$name}, vielen Dank für Ihre Bewerbung bei der Kunststofftechnik Weber GmbH. Wir haben Ihre Unterlagen erhalten und prüfen diese zeitnah in unserer Personalabteilung."
  : "Guten Tag {$name}, vielen Dank für Ihre Anfrage bei der Kunststofftechnik Weber GmbH. Unsere Projektingenieure prüfen Ihre Angaben und melden sich kurzfristig bei Ihnen.";
$confirmRows = $isBewerbung
  ? [
      ['label' => 'Position / Stelle', 'value' => $position !== '' ? $position : 'Schnellbewerbung'],
      ['label' => 'Name', 'value' => $name],
      ['label' => 'Telefon', 'value' => $phone],
      ['label' => 'Anhang', 'value' => $fileName !== '' ? $fileName : 'Kein Anhang'],
      ['label' => 'Ansprechpartnerin', 'value' => 'Charline Ahnefeld · +49 (0) 571 95605-269']
    ]
  : [
      ['label' => 'Thema / Produktbereich', 'value' => $project !== '' ? $project : 'Allgemeine Anfrage'],
      ['label' => 'Unternehmen', 'value' => $company],
      ['label' => 'Ansprechpartner', 'value' => $name],
      ['label' => 'Telefon', 'value' => $phone],
      ['label' => 'Anhang', 'value' => $fileName !== '' ? $fileName : 'Kein Anhang'],
      ['label' => 'Technischer Vertrieb', 'value' => '+49 (0) 571 95605-0 · info@weber-kunststofftechnik.de']
    ];
$confirmMsgLabel = $isBewerbung ? 'Ihre übermittelte Nachricht' : 'Ihre übermittelte Projektbeschreibung';
$confirmFooter = 'Kunststofftechnik Weber GmbH · Mitteldamm 65a, D-32429 Minden · www.weber-kunststofftechnik.de';

$confirmHtml = buildCleanEmailHtml($eyebrow, $confirmTitle, $confirmIntro, $confirmRows, $confirmMsgLabel, $message, $confirmFooter);
$confirmText = buildCleanEmailText($confirmTitle, $confirmIntro, $confirmRows, $confirmMsgLabel, $message, $confirmFooter);

$attachment = (isset($body['attachment']) && is_array($body['attachment']) && !empty($body['attachment']['filename']) && !empty($body['attachment']['contentBase64']))
  ? $body['attachment']
  : null;

// 3. Versand über Resend (falls RESEND_API_KEY in Plesk gesetzt) ODER direkt über Plesk PHP mail()
$resendKey = getenv('RESEND_API_KEY');
if ($resendKey) {
  $payload = [
    'from' => $fromEmail,
    'to' => [$recipient],
    'reply_to' => $email,
    'subject' => $internalSubject,
    'html' => $internalHtml,
    'text' => $internalText
  ];
  if ($attachment) {
    $payload['attachments'] = [[
      'filename' => (string)$attachment['filename'],
      'content' => (string)$attachment['contentBase64']
    ]];
  }
  $ch = curl_init('https://api.resend.com/emails');
  curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
  curl_setopt($ch, CURLOPT_POST, true);
  curl_setopt($ch, CURLOPT_HTTPHEADER, [
    'Authorization: Bearer ' . $resendKey,
    'Content-Type: application/json'
  ]);
  curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload));
  curl_exec($ch);
  $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);

  if ($httpCode < 200 || $httpCode >= 300) {
    http_response_code(502);
    echo json_encode(['success' => false, 'error' => 'E-Mail-Versand über Resend fehlgeschlagen.']);
    exit;
  }

  // Eingangsbestätigung (best-effort)
  $ch2 = curl_init('https://api.resend.com/emails');
  curl_setopt($ch2, CURLOPT_RETURNTRANSFER, true);
  curl_setopt($ch2, CURLOPT_POST, true);
  curl_setopt($ch2, CURLOPT_HTTPHEADER, [
    'Authorization: Bearer ' . $resendKey,
    'Content-Type: application/json'
  ]);
  curl_setopt($ch2, CURLOPT_POSTFIELDS, json_encode([
    'from' => $fromEmail,
    'to' => [$email],
    'reply_to' => $recipient,
    'subject' => $confirmSubject,
    'html' => $confirmHtml,
    'text' => $confirmText
  ]));
  curl_exec($ch2);
  curl_close($ch2);
} else {
  $sent = sendViaPhpMail($recipient, $fromEmail, $email, $internalSubject, $internalHtml, $internalText, $attachment);
  if (!$sent) {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'E-Mail konnte über den Server nicht versendet werden.']);
    exit;
  }
  @sendViaPhpMail($email, $fromEmail, $recipient, $confirmSubject, $confirmHtml, $confirmText, null);
}

echo json_encode([
  'success' => true,
  'message' => 'Anfrage erfolgreich übermittelt.'
]);
