import QRCode from "qrcode";

/** A PNG QR code of a letter's URL (section 2.5 rule 4). */
export const qrPng = (url: string): Promise<Buffer> =>
  QRCode.toBuffer(url, { type: "png", errorCorrectionLevel: "M", margin: 2, width: 512 });
