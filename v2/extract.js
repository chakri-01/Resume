/* ResumeHealth V2 — client-side resume text extraction (DOCX + PDF + TXT), no libraries.
   Files are processed entirely in the browser: nothing is uploaded to any server. */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};

  /* ---------------- shared ---------------- */

  async function inflate(bytes, format) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('This browser cannot decompress files. Please copy your resume text and paste it instead.');
    }
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  }

  function decodeXml(s) {
    return String(s || '')
      .replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(parseInt(d, 10)))
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'")
      .replace(/&amp;/g, '&');
  }

  /* ---------------- DOCX (ZIP + word/document.xml) ---------------- */

  function findEocd(u8) {
    const min = Math.max(0, u8.length - 22 - 65535);
    for (let i = u8.length - 22; i >= min; i--) {
      if (u8[i] === 0x50 && u8[i + 1] === 0x4b && u8[i + 2] === 0x05 && u8[i + 3] === 0x06) return i;
    }
    return -1;
  }

  async function unzipEntry(u8, wanted) {
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    const eocd = findEocd(u8);
    if (eocd < 0) throw new Error('This does not look like a valid .docx file. Try saving it again from Word/Google Docs, or paste the text.');
    const count = dv.getUint16(eocd + 10, true);
    let off = dv.getUint32(eocd + 16, true);
    const dec = new TextDecoder();
    for (let i = 0; i < count && off + 46 <= u8.length; i++) {
      if (dv.getUint32(off, true) !== 0x02014b50) break;
      const method = dv.getUint16(off + 10, true);
      const compSize = dv.getUint32(off + 20, true);
      const nameLen = dv.getUint16(off + 28, true);
      const extraLen = dv.getUint16(off + 30, true);
      const commentLen = dv.getUint16(off + 32, true);
      const localOff = dv.getUint32(off + 42, true);
      const entryName = dec.decode(u8.subarray(off + 46, off + 46 + nameLen));
      off += 46 + nameLen + extraLen + commentLen;
      if (entryName !== wanted) continue;
      const lNameLen = dv.getUint16(localOff + 26, true);
      const lExtraLen = dv.getUint16(localOff + 28, true);
      const start = localOff + 30 + lNameLen + lExtraLen;
      const data = u8.subarray(start, start + compSize);
      if (method === 0) return data.slice();
      if (method === 8) return await inflate(data, 'deflate-raw');
      throw new Error('Unsupported compression inside this .docx file. Please paste the text instead.');
    }
    return null;
  }

  function docxXmlToText(xml) {
    let x = String(xml || '')
      .replace(/<w:instrText[\s\S]*?<\/w:instrText>/g, '')
      .replace(/<w:delText[\s\S]*?<\/w:delText>/g, '')
      .replace(/<w:tab\b[^>]*\/>/g, '\t')
      .replace(/<w:(br|cr)\b[^>]*\/>/g, '\n')
      .replace(/<\/w:p>/g, '\n')
      .replace(/<\/w:tc>/g, ' \t')
      .replace(/<\/w:tr>/g, '\n');
    x = x.replace(/<[^>]+>/g, '');
    return decodeXml(x).replace(/\u00a0/g, ' ').replace(/\r/g, '')
      .split('\n').map(l => l.replace(/[ \t]+$/g, '').replace(/^\s+$/g, '')).join('\n')
      .replace(/\n{3,}/g, '\n\n').trim();
  }

  async function extractDocx(u8) {
    const xmlBytes = await unzipEntry(u8, 'word/document.xml');
    if (!xmlBytes) throw new Error('No document text was found inside this .docx file. Try saving it again from Word/Google Docs.');
    return docxXmlToText(new TextDecoder('utf-8').decode(xmlBytes));
  }

  /* ---------------- PDF (content streams, text operators) ---------------- */

  function decodePdfLiteral(raw) {
    let out = '';
    for (let i = 0; i < raw.length; i++) {
      let c = raw[i];
      if (c !== '\\') { out += c; continue; }
      i++;
      const n = raw[i];
      if (n === 'n') out += '\n';
      else if (n === 'r') out += '\r';
      else if (n === 't') out += '\t';
      else if (n === 'b') out += '\b';
      else if (n === 'f') out += '\f';
      else if (n === '\n') { /* line continuation */ }
      else if (n === '\r') { if (raw[i + 1] === '\n') i++; }
      else if (n >= '0' && n <= '7') {
        let oct = n;
        for (let k = 0; k < 2 && raw[i + 1] >= '0' && raw[i + 1] <= '7'; k++) oct += raw[++i];
        out += String.fromCharCode(parseInt(oct, 8));
      } else if (n !== undefined) out += n;
    }
    return out;
  }

  function hexToText(hex) {
    let h = String(hex).replace(/[^0-9a-fA-F]/g, '');
    if (h.length % 2) h += '0';
    if (/^feff/i.test(h)) {
      let out = '';
      for (let i = 4; i + 3 < h.length; i += 4) out += String.fromCharCode(parseInt(h.slice(i, i + 4), 16));
      return out;
    }
    let out = '';
    for (let i = 0; i < h.length; i += 2) out += String.fromCharCode(parseInt(h.slice(i, i + 2), 16));
    return out;
  }

  function readLiteral(str, start) {
    /* start points at '('. Returns { raw, end } where end is index after the closing ')'. */
    let depth = 1, j = start + 1, raw = '';
    while (j < str.length) {
      const c = str[j];
      if (c === '\\') { raw += c + (str[j + 1] || ''); j += 2; continue; }
      if (c === '(') depth++;
      else if (c === ')') { depth--; if (depth === 0) return { raw: raw, end: j + 1 }; }
      raw += c; j++;
    }
    return { raw: raw, end: str.length };
  }

  function pdfContentToText(content) {
    let out = '';
    let i = 0;
    const n = content.length;
    while (i < n) {
      const ch = content[i];
      if (ch === '(') {
        const lit = readLiteral(content, i);
        out += decodePdfLiteral(lit.raw);
        i = lit.end;
        continue;
      }
      if (ch === '<' && content[i + 1] !== '<') {
        const e = content.indexOf('>', i);
        if (e < 0) break;
        out += hexToText(content.slice(i + 1, e));
        i = e + 1;
        continue;
      }
      if (ch === '[') {
        let j = i + 1, depth = 1, text = '';
        while (j < n && depth > 0) {
          const c = content[j];
          if (c === '(') {
            const lit = readLiteral(content, j);
            text += decodePdfLiteral(lit.raw);
            j = lit.end;
            continue;
          }
          if (c === '<' && content[j + 1] !== '<') {
            const e = content.indexOf('>', j);
            if (e < 0) { j = n; break; }
            text += hexToText(content.slice(j + 1, e));
            j = e + 1;
            continue;
          }
          if (c === '[') depth++;
          else if (c === ']') { depth--; if (depth === 0) { j++; break; } }
          else if ((c >= '0' && c <= '9') || c === '-' || c === '.') {
            let k = j;
            while (k < n && ((content[k] >= '0' && content[k] <= '9') || content[k] === '-' || content[k] === '.')) k++;
            const num = parseFloat(content.slice(j, k));
            if (!isNaN(num) && num < -220) text += ' ';
            j = k;
            continue;
          }
          j++;
        }
        out += text;
        i = j;
        continue;
      }
      if (ch === 'T' && (content[i + 1] === 'd' || content[i + 1] === 'D' || content[i + 1] === '*' || content[i + 1] === 'm')) {
        out += '\n'; i += 2; continue;
      }
      i++;
    }
    return out;
  }

  function tidyPdfText(text) {
    const lines = text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ')
      .split(/\n+/).map(l => l.replace(/[ \t]+/g, ' ').trim()).filter(Boolean);
    const out = [];
    const headingRe = /^[A-Z][A-Z\s&/]{3,}$/;
    const bulletRe = /^[•\-*·–—]/;
    const contactRe = /[@|]|(?:https?:\/\/|www\.|linkedin\.com|github\.com)/i;
    for (const line of lines) {
      const last = out[out.length - 1];
      /* Re-join hard-wrapped paragraph lines: only a long previous line (roughly a full
         line width) that does not end a sentence, heading or contact block is continued. */
      const canJoin = last && last.length >= 45 && !/[.:;!?)]$/.test(last) &&
        !headingRe.test(last) && !contactRe.test(last) &&
        !headingRe.test(line) && !bulletRe.test(line) && !contactRe.test(line);
      if (canJoin) {
        out[out.length - 1] = last + ' ' + line;
      } else {
        out.push(line);
      }
    }
    return out.join('\n').trim();
  }

  async function extractPdf(u8) {
    const latin1 = new TextDecoder('latin1').decode(u8);
    if (/\/Encrypt\s/.test(latin1.slice(0, 4000))) {
      throw new Error('This PDF is password-protected or encrypted, so its text cannot be read. Remove the password or paste the resume text instead.');
    }
    const chunks = [];
    let idx = 0;
    let guard = 0;
    while (guard++ < 4000) {
      const s = latin1.indexOf('stream', idx);
      if (s < 0) break;
      if (latin1.slice(s - 3, s) === 'end') { idx = s + 6; continue; }
      let dataStart = s + 6;
      if (latin1[dataStart] === '\r') dataStart++;
      if (latin1[dataStart] === '\n') dataStart++;
      const e = latin1.indexOf('endstream', dataStart);
      if (e < 0) break;
      let dataEnd = e;
      if (latin1[dataEnd - 1] === '\n') dataEnd--;
      if (latin1[dataEnd - 1] === '\r') dataEnd--;
      const dict = latin1.slice(Math.max(0, s - 800), s);
      const raw = u8.subarray(dataStart, dataEnd);
      idx = e + 9;
      if (/\/Subtype\s*\/Image|\/DCTDecode|\/JPXDecode|\/CCITTFaxDecode|\/JBIG2Decode/.test(dict)) continue;
      let bytes = raw;
      if (/\/FlateDecode/.test(dict)) {
        try { bytes = await inflate(raw, 'deflate'); }
        catch (err) {
          try { bytes = await inflate(raw, 'deflate-raw'); }
          catch (e2) { continue; }
        }
      } else if (/\/LZWDecode|\/ASCII85Decode|\/ASCIIHexDecode|\/RunLengthDecode/.test(dict)) {
        continue;
      }
      const content = new TextDecoder('latin1').decode(bytes);
      if (!/BT\b/.test(content) || !/(Tj|TJ|'|")/.test(content)) continue;
      const text = pdfContentToText(content);
      if (text.replace(/\s+/g, '').length >= 2) chunks.push(text);
    }
    return tidyPdfText(chunks.join('\n'));
  }

  /* ---------------- public API ---------------- */

  async function readResumeFile(file) {
    if (!file) throw new Error('No file selected.');
    if (file.size > 5 * 1024 * 1024) throw new Error('That file is larger than 5 MB. Please upload a smaller PDF, DOCX or TXT file.');
    const ext = (String(file.name || '').split('.').pop() || '').toLowerCase();
    const type = String(file.type || '').toLowerCase();
    const buf = new Uint8Array(await file.arrayBuffer());
    let text = '';
    if (ext === 'docx' || type.indexOf('wordprocessingml') >= 0) {
      text = await extractDocx(buf);
    } else if (ext === 'pdf' || type === 'application/pdf') {
      text = await extractPdf(buf);
    } else if (ext === 'txt' || type === 'text/plain' || type === 'text/markdown') {
      text = new TextDecoder('utf-8').decode(buf);
    } else if (ext === 'doc') {
      throw new Error('Old .doc files are not supported. Save your resume as .docx or PDF (or paste the text) and try again.');
    } else {
      throw new Error('Unsupported file type. Please upload a PDF, DOCX or TXT resume.');
    }
    text = String(text || '').replace(/\u0000/g, '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (text.length < 60) {
      throw new Error('We could not read enough text from this file (it may be a scanned image or use special fonts). Copy the text from the document and paste it instead.');
    }
    if (text.length > 60000) text = text.slice(0, 60000);
    return { text: text, fileName: file.name, kind: ext, size: file.size };
  }

  RH2.extract = { readResumeFile, extractDocx, extractPdf, docxXmlToText, pdfContentToText: pdfContentToText, tidyPdfText };
})();
