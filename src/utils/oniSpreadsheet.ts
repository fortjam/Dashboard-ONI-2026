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

  const delimiter = detectCsvDelimiter(lines[0]);
  const headers = parseCsvLine(lines[0], delimiter);
  const rows: Record<string, unknown>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i], delimiter);
    const obj: Record<string, unknown> = {};
    headers.forEach((h, colIdx) => {
      if (h) {
        obj[h] = values[colIdx] ?? '';
      }
    });
    rows.push(obj);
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

  const headers: string[] = [];
  const rows: Record<string, unknown>[] = [];

  worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) {
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        headers[colNumber] = String(unwrapExcelCellValue(cell.value) ?? '').trim();
      });
      return;
    }

    if (rows.length >= MAX_IMPORT_ROWS) {
      throw new Error(`Le fichier dépasse la limite autorisée de ${MAX_IMPORT_ROWS} lignes.`);
    }

    const obj: Record<string, unknown> = {};
    let hasAnyValue = false;
    for (let col = 1; col < headers.length; col++) {
      const header = headers[col];
      if (!header) continue;
      const cellVal = unwrapExcelCellValue(row.getCell(col).value);
      if (String(cellVal ?? '').trim() !== '') {
        hasAnyValue = true;
      }
      obj[header] = cellVal;
    }

    if (hasAnyValue) {
      rows.push(obj);
    }
  });

  return rows;
}

export async function buildTemplateWorkbook(
  type: 'livraisons' | 'inscriptions' | 'bureaus'
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheetName =
    type === 'livraisons'
      ? 'Livraisons'
      : type === 'inscriptions'
      ? 'Inscriptions'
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
        type === 'livraisons'
          ? 'FF548235'
          : type === 'inscriptions'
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
