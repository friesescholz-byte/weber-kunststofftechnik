const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024; // 4 MB Limit für Resend / Worker-Payload

export function readAttachmentFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      resolve(null);
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      reject(new Error('Die angehängte Datei darf maximal 4 MB groß sein.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : '';
      resolve({
        filename: file.name,
        contentBase64: base64
      });
    };
    reader.onerror = () => {
      reject(new Error('Die ausgewählte Datei konnte nicht gelesen werden.'));
    };
    reader.readAsDataURL(file);
  });
}
