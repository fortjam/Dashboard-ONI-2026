import ExcelJS from 'exceljs';

const MAX_IMPORT_ROWS = 50000;

function detectCsvDelimiter(headerLine: string): string {
  const candidates = [';', ',', '\t'];
  let best = ',';
  let bestCount = -1;
  for (const delim of candidates) {
    const count = headerLine.split(delim).length - 1;
    if (count > bestCount) {
      bestCount = count;
      best = delim;
    }
  }
  return best;
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

const KNOWN_HEADER_TOKENS = new Set([
  'RESIDENCE_DEPARTMENT',
  'RESIDENCE_DEPARTEMENT',
  'RESIDENCE_COMMUNE',
  'QTY',
  'QUANTITE',
  'QUANTITY',
  'COD_DEPARTEMENT',
  'CODE_DEPARTEMENT',
  'COD_COMMUNE',
  'CODE_COMMUNE',
  'COMMUNE',
  'DEPARTEMENT',
  'DEPARTMENT',
  'FEMME',
  'FEMMES',
  'HOMME',
  'HOMMES',
  'TOTAL',
  'BUREAU',
  'ID_BUREAU',
  'ADRESSE',
  'TELEPHONE',
  'LATITUDE',
  'LONGITUDE',
  'LATITUDE_Y',
  'LONGITUDE_X',
  'TRANCHER_AGE',
  'TRANCHE_AGE',
  'TRANCHE_D_AGE',
  'SEXE',
  'GENRE',
  'AGE_GROUP',
]);

function normalizeCandidateToken(raw: unknown): string {
  return String(raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function selectHeaderRowIndex(candidateRows: string[][]): number {
  const limit = Math.min(candidateRows.length, 6);
  let bestIdx = 0;
  let bestScore = -1;

  for (let i = 0; i < limit; i++) {
    const row = candidateRows[i];
    const nonEmptyCount = row.filter((c) => c.trim() !== '').length;
    if (nonEmptyCount === 0) continue;

    let knownMatches = 0;
    for (const cell of row) {
      const token = normalizeCandidateToken(cell);
      if (token && KNOWN_HEADER_TOKENS.has(token)) {
        knownMatches++;
      }
    }

    const score = knownMatches * 100 + (nonEmptyCount >= 2 ? 10 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  return bestIdx;
}

export function parseCsvBuffer(buffer: Buffer): Record<string, unknown>[] {
  let text = buffer.toString('utf8');
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return [];
  }
  if (lines.length - 1 > MAX_IMPORT_ROWS) {
    throw new Error(`Le fichier dépasse la limite autorisée de ${MAX_IMPORT_ROWS} lignes.`);
  }

  const delimiter = detectCsvDelimiter(lines.slice(0, Math.min(5, lines.length)).join('\n'));
  const parsedLines = lines.map((line) => parseCsvLine(line, delimiter));
  const headerIdx = selectHeaderRowIndex(parsedLines);
  const headers = parsedLines[headerIdx];
  const rows: Record<string, unknown>[] = [];

  for (let i = headerIdx + 1; i < parsedLines.length; i++) {
    const values = parsedLines[i];
    const obj: Record<string, unknown> = {};
    let hasValue = false;
    headers.forEach((h, colIdx) => {
      if (h) {
        const val = values[colIdx] ?? '';
        if (String(val).trim() !== '') {
          hasValue = true;
        }
        obj[h] = val;
      }
    });
    if (hasValue) {
      rows.push(obj);
    }
  }

  return rows;
}

function unwrapExcelCellValue(val: ExcelJS.CellValue): unknown {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object') {
    if ('result' in val && val.result !== undefined) {
      return val.result;
    }
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((r) => r.text).join('');
    }
    if ('text' in val && typeof val.text === 'string') {
      return val.text;
    }
    if (val instanceof Date) {
      return val.toISOString();
    }
  }
  return val;
}

export async function extractSheetRowsFromBuffer(
  buffer: Buffer,
  fileName: string
): Promise<Record<string, unknown>[]> {
  const lower = fileName.toLowerCase();

  if (lower.endsWith('.xls')) {
    throw new Error(
      'Le format binaire .xls (Excel 97-2003) n\'est pas supporté. Veuillez enregistrer le fichier au format .xlsx ou .csv.'
    );
  }

  if (lower.endsWith('.csv') || lower.endsWith('.txt')) {
    return parseCsvBuffer(buffer);
  }

  if (!lower.endsWith('.xlsx')) {
    throw new Error('Format de fichier non supporté. Utilisez un fichier .xlsx ou .csv.');
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);

  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    throw new Error('Le classeur Excel ne contient aucune feuille.');
  }

  const rawRows: unknown[][] = [];

  worksheet.eachRow({ includeEmpty: false }, (row) => {
    if (rawRows.length > MAX_IMPORT_ROWS + 10) {
      throw new Error(`Le fichier dépasse la limite autorisée de ${MAX_IMPORT_ROWS} lignes.`);
    }
    const vals: unknown[] = [];
    let maxCol = 0;
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      vals[colNumber] = unwrapExcelCellValue(cell.value);
      if (colNumber > maxCol) maxCol = colNumber;
    });
    if (maxCol > 0) {
      rawRows.push(vals);
    }
  });

  if (rawRows.length < 2) {
    return [];
  }

  const candidatePreview = rawRows
    .slice(0, 6)
    .map((r) => r.slice(1).map((v) => String(v ?? '').trim()));
  const headerIdx = selectHeaderRowIndex(candidatePreview);
  const headerRaw = rawRows[headerIdx];
  const headers: string[] = [];
  for (let col = 1; col < headerRaw.length; col++) {
    headers[col] = String(headerRaw[col] ?? '').trim();
  }

  const rows: Record<string, unknown>[] = [];
  for (let r = headerIdx + 1; r < rawRows.length; r++) {
    if (rows.length >= MAX_IMPORT_ROWS) {
      throw new Error(`Le fichier dépasse la limite autorisée de ${MAX_IMPORT_ROWS} lignes.`);
    }
    const rawRow = rawRows[r];
    const obj: Record<string, unknown> = {};
    let hasAnyValue = false;

    for (let col = 1; col < headers.length; col++) {
      const header = headers[col];
      if (!header) continue;
      const cellVal = rawRow[col] ?? '';
      if (String(cellVal ?? '').trim() !== '') {
        hasAnyValue = true;
      }
      obj[header] = cellVal;
    }

    if (hasAnyValue) {
      rows.push(obj);
    }
  }

  return rows;
}

export type TemplateWorkbookType =
  | 'livraisons'
  | 'inscriptions'
  | 'bureaus'
  | 'inscriptions-age-sexe'
  | 'livraisons-age-sexe';

export async function buildTemplateWorkbook(
  type: TemplateWorkbookType
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheetName =
    type === 'livraisons'
      ? 'Livraisons'
      : type === 'inscriptions'
      ? 'Inscriptions'
      : type === 'inscriptions-age-sexe'
      ? 'Inscriptions_Age_Sexe'
      : type === 'livraisons-age-sexe'
      ? 'Livraisons_Age_Sexe'
      : 'Reseau_Bureaux';
  const sheet = workbook.addWorksheet(sheetName);

  if (type === 'livraisons') {
    sheet.addRow(['Residence Department', 'Residence Commune', 'QTY']);
    sheet.addRow(['OUEST', 'PORT-AU-PRINCE', 334100]);
    sheet.addRow(['OUEST', 'PETION-VILLE', 351200]);
    sheet.addRow(['ARTIBONITE', 'GONAIVES', 177500]);
  } else if (type === 'inscriptions') {
    sheet.addRow([
      'COD DEPARTEMENT',
      'COD COMMUNE',
      'COMMUNE',
      'DEPARTEMENT',
      'FEMME',
      'HOMME',
      'TOTAL',
    ]);
    sheet.addRow(['01', '0101', 'PORT-AU-PRINCE', 'OUEST', 189400, 170600, 360000]);
    sheet.addRow(['01', '0102', 'PETION-VILLE', 'OUEST', 196500, 185200, 381700]);
    sheet.addRow(['05', '0501', 'GONAIVES', 'ARTIBONITE', 107584, 89445, 197029]);
  } else if (type === 'inscriptions-age-sexe') {
    sheet.addRow(['trancher_age', 'sexe', 'quantite']);
    sheet.addRow(['18-24', 'Femme', 765000]);
    sheet.addRow(['18-24', 'Homme', 718500]);
    sheet.addRow(['25-34', 'Femme', 974000]);
    sheet.addRow(['25-34', 'Homme', 914500]);
    sheet.addRow(['35-44', 'Femme', 730000]);
    sheet.addRow(['35-44', 'Homme', 686000]);
    sheet.addRow(['45-54', 'Femme', 521000]);
    sheet.addRow(['45-54', 'Homme', 490000]);
    sheet.addRow(['55-64', 'Femme', 312000]);
    sheet.addRow(['55-64', 'Homme', 294000]);
    sheet.addRow(['65+', 'Femme', 174451]);
    sheet.addRow(['65+', 'Homme', 163163]);
  } else if (type === 'livraisons-age-sexe') {
    sheet.addRow(['trancher_age', 'sexe', 'quantite']);
    sheet.addRow(['18-24', 'Femme', 673200]);
    sheet.addRow(['18-24', 'Homme', 625100]);
    sheet.addRow(['25-34', 'Femme', 876600]);
    sheet.addRow(['25-34', 'Homme', 813900]);
    sheet.addRow(['35-44', 'Femme', 664300]);
    sheet.addRow(['35-44', 'Homme', 620800]);
    sheet.addRow(['45-54', 'Femme', 474100]);
    sheet.addRow(['45-54', 'Homme', 445900]);
    sheet.addRow(['55-64', 'Femme', 283900]);
    sheet.addRow(['55-64', 'Homme', 267500]);
    sheet.addRow(['65+', 'Femme', 156706]);
    sheet.addRow(['65+', 'Homme', 150551]);
  } else {
    sheet.addRow([
      'LONGITUDE X',
      'LATITUDE Y',
      'BUREAU',
      'DEPARTEMENT',
      'COMMUNE',
      'ID_Bureau',
      'TOTAL NOUVELLES',
      'TOTAL POSTES',
      'TOTAL LIVRES',
      'TOTAL',
      'Adresse',
      'Heure de Fonctionnement',
      'Personne de Contact',
      'Téléphone',
      'Latitude',
      'Longitude',
    ]);
    sheet.addRow([
      -72.335,
      18.5392,
      'Bureau Central ONI Port-au-Prince',
      'OUEST',
      'PORT-AU-PRINCE',
      'ONI-OUE-01',
      620,
      18,
      1152,
      1284,
      'Angle Rue Pavée & Rue du Centre, Port-au-Prince',
      '08:00 - 16:00',
      'Responsable Ouest',
      '+509 2811-0100',
      18.5392,
      -72.335,
    ]);
    sheet.addRow([
      -72.2853,
      18.5125,
      'Bureau ONI Pétion-Ville',
      'OUEST',
      'PETION-VILLE',
      'ONI-OUE-02',
      480,
      14,
      880,
      942,
      'Rue Panaméricaine #42, Pétion-Ville',
      '08:00 - 16:00',
      'Coordinateur PV',
      '+509 2811-0102',
      18.5125,
      -72.2853,
    ]);
    sheet.addRow([
      -72.6893,
      19.4475,
      'Bureau Régional ONI Gonaïves',
      'ARTIBONITE',
      'GONAIVES',
      'ONI-ART-01',
      310,
      10,
      530,
      584,
      'Avenue des Dattes, Gonaïves',
      '08:00 - 15:30',
      'Directeur Artibonite',
      '+509 2811-0501',
      19.4475,
      -72.6893,
    ]);
  }

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: {
      argb:
        type === 'livraisons' || type === 'livraisons-age-sexe'
          ? 'FF548235'
          : type === 'inscriptions' || type === 'inscriptions-age-sexe'
          ? 'FF000863'
          : 'FF475569',
    },
  };

  sheet.columns.forEach((col) => {
    col.width = 22;
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
