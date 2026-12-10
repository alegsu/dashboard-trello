import * as XLSX from 'xlsx';

const MONTH_ALIASES = [
  { month: 0, patterns: ['gennaio', 'january', 'gen', 'jan'] },
  { month: 1, patterns: ['febbraio', 'february', 'feb'] },
  { month: 2, patterns: ['marzo', 'march', 'mar'] },
  { month: 3, patterns: ['aprile', 'april', 'apr'] },
  { month: 4, patterns: ['maggio', 'may', 'mag'] },
  { month: 5, patterns: ['giugno', 'june', 'giu', 'jun'] },
  { month: 6, patterns: ['luglio', 'july', 'lug', 'jul'] },
  { month: 7, patterns: ['agosto', 'august', 'ago', 'aug'] },
  { month: 8, patterns: ['settembre', 'september', 'sett', 'set', 'sep', 'sept'] },
  { month: 9, patterns: ['ottobre', 'october', 'ott', 'oct'] },
  { month: 10, patterns: ['novembre', 'november', 'nov'] },
  { month: 11, patterns: ['dicembre', 'december', 'dic', 'dec'] }
];

const MIME_BY_EXT = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  bmp: 'image/bmp'
};

function decodeXmlEntities(str = '') {
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function bytesToUtf8(u8) {
  return new TextDecoder('utf-8').decode(u8);
}

/**
 * Inflate raw deflate stream in the browser using native DecompressionStream.
 */
export async function inflateRawBrowser(compressedBytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Browser non supportato per la lettura diretta di file .xlsx (manca DecompressionStream)');
  }
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  writer.write(compressedBytes);
  writer.close();
  const reader = ds.readable.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.byteLength;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

/**
 * Minimal pure-JS ZIP reader (works identically in Browser and Node.js).
 * @param {Uint8Array} bytes
 * @param {(u8: Uint8Array) => Promise<Uint8Array> | Uint8Array} inflateRawFn
 * @returns {Promise<Map<string, Uint8Array>>}
 */
export async function readZipEntries(bytes, inflateRawFn = inflateRawBrowser) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const view = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);

  let eocdOffset = -1;
  const minOffset = Math.max(0, u8.byteLength - 65557);
  for (let i = u8.byteLength - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('File .xlsx non valido (archivio ZIP non trovato)');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const entries = new Map();

  let pos = cdOffset;
  for (let i = 0; i < totalEntries; i++) {
    if (pos + 46 > u8.byteLength || view.getUint32(pos, true) !== 0x02014b50) break;
    const compression = view.getUint16(pos + 10, true);
    const compSize = view.getUint32(pos + 20, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localOffset = view.getUint32(pos + 42, true);
    const name = bytesToUtf8(u8.subarray(pos + 46, pos + 46 + nameLen));

    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const compData = u8.subarray(dataStart, dataStart + compSize);

    let data;
    if (compression === 0) {
      data = compData;
    } else if (compression === 8) {
      data = await inflateRawFn(compData);
    } else {
      data = compData;
    }

    entries.set(name.replace(/\\/g, '/'), data);
    pos += 46 + nameLen + extraLen + commentLen;
  }

  return entries;
}

function normalizeZipPath(baseDir, relTarget) {
  const cleanTarget = String(relTarget || '').replace(/^\/+/, '');
  if (cleanTarget.startsWith('xl/')) return cleanTarget;
  const parts = (baseDir ? baseDir.split('/') : []).concat(cleanTarget.split('/'));
  const resolved = [];
  for (const p of parts) {
    if (!p || p === '.') continue;
    if (p === '..') resolved.pop();
    else resolved.push(p);
  }
  return resolved.join('/');
}

function parseRelsMap(xmlStr) {
  const map = {};
  if (!xmlStr) return map;
  for (const m of xmlStr.matchAll(/<Relationship\b[^>]*>/g)) {
    const tag = m[0];
    const idM = tag.match(/\bId="([^"]+)"/);
    const targetM = tag.match(/\bTarget="([^"]+)"/);
    const typeM = tag.match(/\bType="([^"]+)"/);
    if (idM && targetM) {
      map[idM[1]] = {
        target: decodeXmlEntities(targetM[1]),
        type: typeM ? typeM[1] : ''
      };
    }
  }
  return map;
}

/**
 * Extracts images mapped by sheet name:
 * Map<sheetName, Array<{ row, col, bytes, mimeType, ext, mediaPath, source }>>
 */
function extractImagesBySheet(entries) {
  const result = new Map();

  const wbXmlBytes = entries.get('xl/workbook.xml');
  const wbRelsBytes = entries.get('xl/_rels/workbook.xml.rels');
  if (!wbXmlBytes || !wbRelsBytes) return result;

  const wbXml = bytesToUtf8(wbXmlBytes);
  const wbRels = parseRelsMap(bytesToUtf8(wbRelsBytes));

  // Optional: richData in-cell images (Excel 365 / Google Sheets "Image in cell")
  const richMediaByVm = buildRichDataImageMap(entries);

  const sheets = [];
  for (const m of wbXml.matchAll(/<sheet\b[^>]*>/g)) {
    const tag = m[0];
    const nameM = tag.match(/\bname="([^"]+)"/);
    const ridM = tag.match(/\br:id="([^"]+)"/);
    if (nameM && ridM && wbRels[ridM[1]]) {
      sheets.push({
        name: decodeXmlEntities(nameM[1]),
        sheetPath: normalizeZipPath('xl', wbRels[ridM[1]].target)
      });
    }
  }

  for (const sh of sheets) {
    const images = [];
    const sheetDir = sh.sheetPath.split('/').slice(0, -1).join('/');
    const sheetFile = sh.sheetPath.split('/').pop();
    const sheetRelsPath = `${sheetDir}/_rels/${sheetFile}.rels`;
    const sheetRelsBytes = entries.get(sheetRelsPath);

    // 1. Standard drawing anchors (oneCellAnchor / twoCellAnchor)
    if (sheetRelsBytes) {
      const sheetRels = parseRelsMap(bytesToUtf8(sheetRelsBytes));
      for (const rel of Object.values(sheetRels)) {
        if (!rel.type.includes('/drawing')) continue;
        const drawingPath = normalizeZipPath(sheetDir, rel.target);
        const drawingBytes = entries.get(drawingPath);
        if (!drawingBytes) continue;

        const drawDir = drawingPath.split('/').slice(0, -1).join('/');
        const drawFile = drawingPath.split('/').pop();
        const drawRelsBytes = entries.get(`${drawDir}/_rels/${drawFile}.rels`);
        const drawRels = drawRelsBytes ? parseRelsMap(bytesToUtf8(drawRelsBytes)) : {};
        const drawXml = bytesToUtf8(drawingBytes);

        for (const m of drawXml.matchAll(/<xdr:(?:oneCellAnchor|twoCellAnchor)\b[^>]*>([\s\S]*?)<\/xdr:(?:oneCellAnchor|twoCellAnchor)>/g)) {
          const block = m[1];
          const colM = block.match(/<xdr:from>[\s\S]*?<xdr:col>(\d+)<\/xdr:col>/);
          const rowM = block.match(/<xdr:from>[\s\S]*?<xdr:row>(\d+)<\/xdr:row>/);
          const embedM = block.match(/\br:embed="([^"]+)"/);
          if (!colM || !rowM || !embedM) continue;

          const imgRel = drawRels[embedM[1]];
          if (!imgRel) continue;
          const mediaPath = normalizeZipPath(drawDir, imgRel.target);
          const imgBytes = entries.get(mediaPath);
          if (!imgBytes || imgBytes.byteLength === 0) continue;

          const ext = (mediaPath.split('.').pop() || 'png').toLowerCase();
          images.push({
            row: parseInt(rowM[1], 10),
            col: parseInt(colM[1], 10),
            bytes: imgBytes,
            ext,
            mimeType: MIME_BY_EXT[ext] || 'image/png',
            mediaPath,
            source: 'drawing'
          });
        }
      }
    }

    // 2. In-cell images via vm="N" attribute + richData
    if (richMediaByVm.size > 0) {
      const sheetBytes = entries.get(sh.sheetPath);
      if (sheetBytes) {
        const sheetXml = bytesToUtf8(sheetBytes);
        for (const m of sheetXml.matchAll(/<c\b[^>]*\br="([A-Z]+)(\d+)"[^>]*\bvm="(\d+)"[^>]*>/g)) {
          const col = XLSX.utils.decode_col(m[1]);
          const row = parseInt(m[2], 10) - 1;
          const vm = parseInt(m[3], 10);
          const mediaPath = richMediaByVm.get(vm) || richMediaByVm.get(vm - 1);
          if (!mediaPath) continue;
          const imgBytes = entries.get(mediaPath);
          if (!imgBytes || imgBytes.byteLength === 0) continue;
          const ext = (mediaPath.split('.').pop() || 'png').toLowerCase();
          images.push({
            row,
            col,
            bytes: imgBytes,
            ext,
            mimeType: MIME_BY_EXT[ext] || 'image/png',
            mediaPath,
            source: 'in-cell'
          });
        }
      }
    }

    result.set(sh.name, images);
  }

  return result;
}

/**
 * Maps 1-based metadata vm index -> xl/media/... path for Excel/Sheets "Image in cell".
 */
function buildRichDataImageMap(entries) {
  const map = new Map();
  const relsBytes = entries.get('xl/richData/_rels/richValueRel.xml.rels');
  const rvRelBytes = entries.get('xl/richData/richValueRel.xml');
  const rvBytes = entries.get('xl/richData/rdrichvalue.xml');
  if (!relsBytes || !rvRelBytes || !rvBytes) return map;

  try {
    const rels = parseRelsMap(bytesToUtf8(relsBytes));
    const rvRelXml = bytesToUtf8(rvRelBytes);
    const relOrder = [];
    for (const m of rvRelXml.matchAll(/<rel\b[^>]*r:id="([^"]+)"/g)) {
      const r = rels[m[1]];
      relOrder.push(r ? normalizeZipPath('xl/richData', r.target) : null);
    }

    const rvXml = bytesToUtf8(rvBytes);
    let idx = 0;
    for (const m of rvXml.matchAll(/<rv\b[^>]*>([\s\S]*?)<\/rv>/g)) {
      const firstV = m[1].match(/<v>(\d+)<\/v>/);
      if (firstV) {
        const relIdx = parseInt(firstV[1], 10);
        if (relOrder[relIdx]) {
          map.set(idx + 1, relOrder[relIdx]);
        }
      }
      idx++;
    }
  } catch {
    // ignore malformed richData
  }
  return map;
}

/**
 * Detect month (0-11) and year (4-digit) from a string like "DICEMBRE 26", "DIC2026_PE_...", "Gennaio 2027".
 */
export function detectMonthYearFromText(text) {
  if (!text) return null;
  const norm = String(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  let foundMonth = null;
  for (const { month, patterns } of MONTH_ALIASES) {
    for (const p of patterns) {
      const re = new RegExp(`(?:^|[^a-z])${p}(?:[^a-z]|\\d|$)`, 'i');
      if (re.test(norm)) {
        foundMonth = month;
        break;
      }
    }
    if (foundMonth !== null) break;
  }

  let foundYear = null;
  const y4 = norm.match(/\b(20[2-3]\d)\b/);
  if (y4) {
    foundYear = parseInt(y4[1], 10);
  } else {
    const y2 = norm.match(/(?:^|[^0-9])(2[4-9]|3[0-9])(?:\b|[^0-9])/);
    if (y2) foundYear = 2000 + parseInt(y2[1], 10);
  }

  if (foundMonth === null && foundYear === null) return null;
  return { month: foundMonth, year: foundYear };
}

function formatYmd(year, month0, day) {
  const d = new Date(Date.UTC(year, month0, day, 12, 0, 0));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

function parseDateValue(raw, fallbackYear, fallbackMonth) {
  const str = String(raw || '').trim();
  if (!str) return '';

  // ISO YYYY-MM-DD
  const iso = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) {
    return formatYmd(parseInt(iso[1], 10), parseInt(iso[2], 10) - 1, parseInt(iso[3], 10));
  }

  // DD/MM/YYYY or DD-MM-YY
  const it = str.match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{2,4}))?/);
  if (it) {
    const d = parseInt(it[1], 10);
    const m = parseInt(it[2], 10);
    let y = it[3] ? parseInt(it[3], 10) : fallbackYear;
    if (y < 100) y += 2000;
    if (d >= 1 && d <= 31 && m >= 1 && m <= 12) {
      return formatYmd(y, m - 1, d);
    }
  }

  // "12 dic" / "12 dicembre 2026"
  const dm = str.match(/^(\d{1,2})\s+([a-zA-Zàèéìòù]+)(?:\s+(\d{2,4}))?/);
  if (dm) {
    const my = detectMonthYearFromText(`${dm[2]} ${dm[3] || ''}`);
    if (my && my.month !== null) {
      return formatYmd(my.year || fallbackYear, my.month, parseInt(dm[1], 10));
    }
  }

  return '';
}

function mapFormatToType(formatRaw = '') {
  const f = String(formatRaw).toUpperCase();
  if (f.includes('REEL')) return 'reel';
  if (f.includes('VIDEO') && !f.includes('CAROSELLO') && !f.includes('CAROUSEL')) return 'reel';
  return 'post';
}

function mapStatusToApproval(statusRaw = '') {
  const s = String(statusRaw).toUpperCase().trim();
  if (!s) return 'DRAFT';
  if (/PUBBLICAT|APPROVAT|PROGRAMMAT|CONFERMAT|\bOK\b/.test(s)) return 'APPROVED';
  if (/IN APPROVAZ|ATTESA|PENDING|REVISIONE/.test(s)) return 'PENDING';
  if (/MODIFIC|CHANGES|RIVEDER/.test(s)) return 'CHANGES';
  return 'DRAFT';
}

function hasInstagramChannel(socialRaw = '') {
  const s = String(socialRaw).trim();
  if (!s) return true;
  if (/^no$/i.test(s)) return false;
  return /(?:^|[^a-z])(ig|insta|instagram)(?:[^a-z]|$)/i.test(s);
}

function getCellTextAndLink(ws, rowIdx, colIdx) {
  const addr = XLSX.utils.encode_cell({ r: rowIdx, c: colIdx });
  const cell = ws[addr];
  if (!cell) return { text: '', link: '' };
  const text = (cell.w !== undefined ? String(cell.w) : (cell.v !== undefined ? String(cell.v) : '')).trim();
  let link = '';
  if (cell.l && cell.l.Target) {
    link = decodeXmlEntities(String(cell.l.Target)).trim();
  }
  return { text, link };
}

function extractUrls(text = '') {
  const matches = String(text).match(/https?:\/\/[^\s"'<>]+/gi);
  return matches ? [...new Set(matches)] : [];
}

/**
 * Detects if a row is a weekly calendar day-number row (e.g. cols B..H = [30,1,2,3,4,5,6]).
 * Returns { startCol } if matched, else null.
 */
function detectWeeklyDaysRow(rows, r) {
  const row = rows[r];
  if (!row || row.length < 5) return null;

  // Check standard startCol = 1 (B..H) or startCol = 0 (A..G)
  for (const startCol of [1, 0]) {
    if (row.length < startCol + 7) continue;
    let validCount = 0;
    let nonEmptyNonNum = 0;
    for (let c = startCol; c < startCol + 7; c++) {
      const val = String(row[c] ?? '').trim();
      if (!val) continue;
      if (/^\d{1,2}$/.test(val)) {
        const n = parseInt(val, 10);
        if (n >= 1 && n <= 31) validCount++;
        else nonEmptyNonNum++;
      } else {
        nonEmptyNonNum++;
      }
    }
    if (validCount >= 4 && nonEmptyNonNum === 0) {
      return { startCol };
    }
  }
  return null;
}

/**
 * Parse a single worksheet in Weekly Calendar format (SLCF / agency PED layout).
 */
function parseWeeklyCalendarSheet(ws, rows, sheetImages, sheetName, baseYear, baseMonth) {
  const weekRows = [];
  for (let r = 0; r < rows.length; r++) {
    const det = detectWeeklyDaysRow(rows, r);
    if (det) {
      weekRows.push({ r, startCol: det.startCol });
    }
  }
  if (weekRows.length === 0) return null;

  // Header logo: any image above the first week days row
  const firstWeekR = weekRows[0].r;
  const headerImages = sheetImages
    .filter(img => img.row < firstWeekR)
    .sort((a, b) => a.row - b.row || a.col - b.col);
  const logoImage = headerImages[0] || null;

  // Determine initial monthOffset (e.g. if week 1 starts with "30, 1, 2, 3, 4, 5, 6", day 30 belongs to monthOffset = -1)
  let monthOffset = 0;
  const firstRowNums = [];
  for (let c = weekRows[0].startCol; c < weekRows[0].startCol + 7; c++) {
    const n = parseInt(String(rows[weekRows[0].r][c] || '').trim(), 10);
    if (!isNaN(n) && n >= 1 && n <= 31) firstRowNums.push(n);
  }
  if (firstRowNums.length > 0 && firstRowNums[0] > 20) {
    monthOffset = -1;
  }

  let lastDaySeen = 0;
  const posts = [];

  for (let w = 0; w < weekRows.length; w++) {
    const { r: daysR, startCol } = weekRows[w];
    const nextDaysR = w + 1 < weekRows.length ? weekRows[w + 1].r : Math.min(rows.length, daysR + 20);
    const labelCol = startCol > 0 ? startCol - 1 : 0;

    // Identify row roles inside this week block
    const roleRows = {
      eventi: -1,
      topic: -1,
      obiettivo: -1,
      formato: -1,
      foto: -1,
      contenuto: -1,
      stories: -1,
      social: -1,
      socialStatus: -1,
      drive: -1,
      note: -1
    };

    for (let rr = daysR + 1; rr < nextDaysR; rr++) {
      const lbl = String(rows[rr]?.[labelCol] || '').trim().toUpperCase();
      if (!lbl) continue;
      if (roleRows.eventi === -1 && lbl.includes('EVENT')) roleRows.eventi = rr;
      else if (roleRows.topic === -1 && (lbl.includes('TOPIC') || lbl.includes('RUBRIC') || lbl.includes('PILAR'))) roleRows.topic = rr;
      else if (roleRows.obiettivo === -1 && lbl.includes('OBIETTIV')) roleRows.obiettivo = rr;
      else if (roleRows.formato === -1 && (lbl.includes('FORMAT') || lbl === 'TIPO' || lbl.includes('TIPOLOG'))) roleRows.formato = rr;
      else if (roleRows.foto === -1 && (lbl.includes('FOTO') || lbl.includes('IMMAGIN') || lbl.includes('VISUAL') || lbl.includes('MEDIA') || lbl.includes('COVER'))) roleRows.foto = rr;
      else if (roleRows.contenuto === -1 && (lbl.includes('CONTENUT') || lbl.includes('COPY') || lbl.includes('CAPTION') || lbl.includes('TESTO') || lbl.includes('TITOL'))) roleRows.contenuto = rr;
      else if (roleRows.stories === -1 && (lbl.includes('STORIES') || lbl.includes('STORIE'))) roleRows.stories = rr;
      else if (roleRows.social === -1 && (lbl.includes('SOCIAL') || lbl.includes('CANAL') || lbl === 'IG/FB' || lbl === 'IG')) roleRows.social = rr;
      else if (roleRows.socialStatus === -1 && (lbl.includes('STATUS') || lbl.includes('STATO')) && roleRows.social !== -1) {
        // Only bind the Status row that immediately follows Social (before BLOG e DEM)
        roleRows.socialStatus = rr;
      } else if (roleRows.drive === -1 && (lbl.includes('DRIVE') || lbl.includes('LINK') || lbl.includes('CARTELL') || lbl.includes('ASSET'))) roleRows.drive = rr;
      else if (roleRows.note === -1 && lbl.includes('NOTE')) roleRows.note = rr;
    }

    // Fallback: if Status appeared before Social or without Social row
    if (roleRows.socialStatus === -1) {
      for (let rr = daysR + 1; rr < nextDaysR; rr++) {
        const lbl = String(rows[rr]?.[labelCol] || '').trim().toUpperCase();
        if (lbl.includes('STATUS') || lbl.includes('STATO')) {
          roleRows.socialStatus = rr;
          break;
        }
      }
    }

    for (let c = startCol; c < startCol + 7; c++) {
      const dayStr = String(rows[daysR]?.[c] || '').trim();
      const dayNum = parseInt(dayStr, 10);
      if (isNaN(dayNum) || dayNum < 1 || dayNum > 31) continue;

      if (lastDaySeen >= 20 && dayNum < lastDaySeen) {
        monthOffset++;
      }
      lastDaySeen = dayNum;

      const scheduledDate = formatYmd(baseYear, baseMonth + monthOffset, dayNum);

      const getRole = (rowIdx) => (rowIdx >= 0 ? getCellTextAndLink(ws, rowIdx, c) : { text: '', link: '' });

      const eventi = getRole(roleRows.eventi).text;
      const topic = getRole(roleRows.topic).text;
      const objective = getRole(roleRows.obiettivo).text;
      const formatRaw = getRole(roleRows.formato).text;
      const contentCell = getRole(roleRows.contenuto);
      const stories = getRole(roleRows.stories).text;
      const socialRaw = getRole(roleRows.social).text;
      const statusRaw = getRole(roleRows.socialStatus).text;
      const driveCell = getRole(roleRows.drive);
      const noteCell = getRole(roleRows.note);

      // Find embedded image in this day's column within this week block
      let matchedImage = null;
      if (roleRows.foto >= 0) {
        matchedImage = sheetImages.find(img => img.row === roleRows.foto && img.col === c) || null;
      }
      if (!matchedImage) {
        matchedImage = sheetImages.find(
          img => img.col === c && img.row > daysR && img.row < nextDaysR
        ) || null;
      }

      const hasPostSignal = Boolean(
        matchedImage ||
        formatRaw ||
        contentCell.text ||
        (socialRaw && !/^no$/i.test(socialRaw))
      );
      if (!hasPostSignal) continue;

      const driveLink = driveCell.link || extractUrls(driveCell.text)[0] || '';
      const driveLabel = driveCell.text && driveCell.text !== driveLink ? driveCell.text : '';
      const inspoLinks = [...new Set([
        ...(contentCell.link ? [contentCell.link] : []),
        ...extractUrls(contentCell.text)
      ])];

      const hasIg = hasInstagramChannel(socialRaw);
      const type = mapFormatToType(formatRaw);
      const approvalStatus = mapStatusToApproval(statusRaw);

      posts.push({
        tempId: `${sheetName}_${scheduledDate}_${c}_${posts.length}`,
        sheetName,
        scheduledDate,
        dayNum,
        formatRaw,
        type,
        socialRaw,
        hasInstagram: hasIg,
        statusRaw,
        approvalStatus,
        topic,
        objective,
        eventi,
        content: contentCell.text,
        stories,
        driveLink,
        driveLabel,
        inspoLinks,
        note: noteCell.text,
        image: matchedImage
      });
    }
  }

  return { layout: 'weekly_calendar', posts, logoImage };
}

/**
 * Fallback parser for classic tabular spreadsheets (1 row = 1 post).
 */
function parseTabularSheet(ws, rows, sheetImages, sheetName, baseYear, baseMonth) {
  let headerRowIdx = -1;
  const colMap = {
    date: -1,
    format: -1,
    content: -1,
    captionEn: -1,
    social: -1,
    status: -1,
    topic: -1,
    objective: -1,
    drive: -1,
    note: -1,
    foto: -1
  };

  for (let r = 0; r < Math.min(rows.length, 12); r++) {
    const row = rows[r] || [];
    const candidate = { ...colMap };
    let score = 0;
    for (let c = 0; c < row.length; c++) {
      const h = String(row[c] || '').trim().toLowerCase();
      if (!h) continue;
      if (candidate.date === -1 && /\b(data|date|giorno|pubblicaz)\b/.test(h)) { candidate.date = c; score++; }
      else if (candidate.format === -1 && /\b(formato|format|tipo|tipologia)\b/.test(h)) { candidate.format = c; score++; }
      else if (candidate.captionEn === -1 && /\b(copy en|caption en|english|inglese)\b/.test(h)) { candidate.captionEn = c; score++; }
      else if (candidate.content === -1 && /\b(copy|caption|contenuto|testo|titolo|argomento)\b/.test(h)) { candidate.content = c; score++; }
      else if (candidate.social === -1 && /\b(social|canale|canali|piattaforma|network)\b/.test(h)) { candidate.social = c; score++; }
      else if (candidate.status === -1 && /\b(stato|status|approvaz)\b/.test(h)) { candidate.status = c; score++; }
      else if (candidate.topic === -1 && /\b(topic|rubrica|pillar|tema)\b/.test(h)) { candidate.topic = c; score++; }
      else if (candidate.objective === -1 && /\b(obiettivo|goal|kpi)\b/.test(h)) { candidate.objective = c; score++; }
      else if (candidate.drive === -1 && /\b(drive|link|materiali|cartella|asset)\b/.test(h)) { candidate.drive = c; score++; }
      else if (candidate.note === -1 && /\b(note|commenti|appunti)\b/.test(h)) { candidate.note = c; score++; }
      else if (candidate.foto === -1 && /\b(foto|immagine|visual|media|anteprima|cover)\b/.test(h)) { candidate.foto = c; score++; }
    }
    if (score >= 2) {
      headerRowIdx = r;
      Object.assign(colMap, candidate);
      break;
    }
  }

  if (headerRowIdx === -1) return null;

  const headerImages = sheetImages.filter(img => img.row < headerRowIdx);
  const logoImage = headerImages[0] || null;
  const posts = [];

  for (let r = headerRowIdx + 1; r < rows.length; r++) {
    const getC = (cIdx) => (cIdx >= 0 ? getCellTextAndLink(ws, r, cIdx) : { text: '', link: '' });
    const dateCell = getC(colMap.date);
    const formatRaw = getC(colMap.format).text;
    const contentCell = getC(colMap.content);
    const captionEn = getC(colMap.captionEn).text;
    const socialRaw = getC(colMap.social).text;
    const statusRaw = getC(colMap.status).text;
    const topic = getC(colMap.topic).text;
    const objective = getC(colMap.objective).text;
    const driveCell = getC(colMap.drive);
    const note = getC(colMap.note).text;

    const matchedImage = colMap.foto >= 0
      ? (sheetImages.find(img => img.row === r && img.col === colMap.foto) || sheetImages.find(img => img.row === r) || null)
      : (sheetImages.find(img => img.row === r) || null);

    if (!matchedImage && !contentCell.text && !formatRaw && !dateCell.text) continue;

    const scheduledDate = parseDateValue(dateCell.text, baseYear, baseMonth);
    const driveLink = driveCell.link || extractUrls(driveCell.text)[0] || '';
    const driveLabel = driveCell.text && driveCell.text !== driveLink ? driveCell.text : '';

    posts.push({
      tempId: `${sheetName}_row_${r}_${posts.length}`,
      sheetName,
      scheduledDate,
      dayNum: scheduledDate ? parseInt(scheduledDate.slice(8, 10), 10) : null,
      formatRaw,
      type: mapFormatToType(formatRaw),
      socialRaw,
      hasInstagram: hasInstagramChannel(socialRaw),
      statusRaw,
      approvalStatus: mapStatusToApproval(statusRaw),
      topic,
      objective,
      eventi: '',
      content: contentCell.text,
      captionEn,
      stories: '',
      driveLink,
      driveLabel,
      inspoLinks: extractUrls(contentCell.text),
      note,
      image: matchedImage
    });
  }

  return { layout: 'tabular', posts, logoImage };
}

/**
 * Builds a clean caption string from a parsed sheet post depending on selected mode.
 */
export function buildSheetCaption(post, { includeMeta = false } = {}) {
  const parts = [];
  if (post.content && post.content.trim()) {
    parts.push(post.content.trim());
  }
  if (includeMeta) {
    const meta = [];
    if (post.formatRaw) meta.push(`Formato: ${post.formatRaw}`);
    if (post.topic) meta.push(`Topic: ${post.topic.replace(/\s+/g, ' ')}`);
    if (post.objective) meta.push(`Obiettivo: ${post.objective}`);
    if (post.driveLink) meta.push(`Materiali: ${post.driveLink}`);
    if (post.note) meta.push(`Note: ${post.note}`);
    if (meta.length > 0) {
      parts.push(meta.join('\n'));
    }
  }
  return parts.join('\n\n').trim();
}

/**
 * Main entrypoint: parses an XLSX ArrayBuffer / Uint8Array (with embedded images).
 * Works in both Browser (default inflateRawBrowser) and Node.js (pass zlib.inflateRawSync).
 */
export async function parseEditorialXlsx(arrayBufferOrU8, { fileName = '', inflateRawFn = inflateRawBrowser } = {}) {
  const u8 = arrayBufferOrU8 instanceof Uint8Array ? arrayBufferOrU8 : new Uint8Array(arrayBufferOrU8);
  const wb = XLSX.read(u8, { type: 'array', cellDates: false });
  const zipEntries = await readZipEntries(u8, inflateRawFn);
  const imagesBySheet = extractImagesBySheet(zipEntries);

  const now = new Date();
  const fileMonthYear = detectMonthYearFromText(fileName);

  const sheets = [];
  let firstLogo = null;

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    if (!ws) continue;
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' });
    const sheetImages = imagesBySheet.get(sheetName) || [];

    // Detect month/year from sheet name -> header rows -> filename -> current date
    let my = detectMonthYearFromText(sheetName);
    if (!my || my.month === null || my.year === null) {
      const headerText = rows.slice(0, 8).flat().filter(Boolean).join(' ');
      const headerMy = detectMonthYearFromText(headerText);
      my = {
        month: my?.month ?? headerMy?.month ?? fileMonthYear?.month ?? now.getMonth(),
        year: my?.year ?? headerMy?.year ?? fileMonthYear?.year ?? now.getFullYear()
      };
    }

    const parsed =
      parseWeeklyCalendarSheet(ws, rows, sheetImages, sheetName, my.year, my.month) ||
      parseTabularSheet(ws, rows, sheetImages, sheetName, my.year, my.month) ||
      { layout: 'unknown', posts: [], logoImage: null };

    if (!firstLogo && parsed.logoImage) {
      firstLogo = parsed.logoImage;
    }

    sheets.push({
      name: sheetName,
      layout: parsed.layout,
      baseYear: my.year,
      baseMonth: my.month,
      postsCount: parsed.posts.length,
      igPostsCount: parsed.posts.filter(p => p.hasInstagram).length,
      imagesCount: parsed.posts.filter(p => p.image).length,
      logoImage: parsed.logoImage,
      posts: parsed.posts
    });
  }

  return {
    fileName,
    sheetNames: wb.SheetNames,
    sheets,
    logoImage: firstLogo
  };
}

/**
 * Extracts Google Spreadsheet ID from any Google Sheets URL.
 */
export function extractGoogleSheetId(url = '') {
  const m = String(url).trim().match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  return m ? m[1] : null;
}
