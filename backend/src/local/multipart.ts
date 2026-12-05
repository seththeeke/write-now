/**
 * A `multipart/form-data` body split into its text fields and files, for the local
 * server's blob upload route. It reads what browsers and `FormData` send; it is
 * not a general parser.
 */

export interface MultipartForm {
  fields: Record<string, string>;
  files: Record<string, { body: Buffer; contentType: string }>;
}

export function parseMultipart(contentType: string, body: Buffer): MultipartForm | undefined {
  const boundary = /boundary="?([^";]+)"?/i.exec(contentType)?.[1];
  if (!contentType.toLowerCase().startsWith("multipart/form-data") || boundary === undefined)
    return undefined;
  const delimiter = Buffer.from(`--${boundary}`);
  const form: MultipartForm = { fields: {}, files: {} };
  let start = body.indexOf(delimiter);
  if (start === -1) return undefined;
  for (;;) {
    start += delimiter.length;
    if (body.subarray(start, start + 2).toString() === "--") return form;
    const end = body.indexOf(delimiter, start);
    if (end === -1) return undefined;
    /* Each part is CRLF, headers, a blank line, the content, then CRLF before the next delimiter. */
    const part = body.subarray(start + 2, end - 2);
    const split = part.indexOf("\r\n\r\n");
    if (split === -1) return undefined;
    const headers = part.subarray(0, split).toString("utf8");
    const content = part.subarray(split + 4);
    const name = /name="([^"]*)"/i.exec(headers)?.[1];
    if (name !== undefined) {
      if (/filename="/i.test(headers)) {
        const type = /content-type:\s*([^\r\n]+)/i.exec(headers)?.[1] ?? "application/octet-stream";
        form.files[name] = { body: Buffer.from(content), contentType: type.trim() };
      } else {
        form.fields[name] = content.toString("utf8");
      }
    }
    start = end;
  }
}
