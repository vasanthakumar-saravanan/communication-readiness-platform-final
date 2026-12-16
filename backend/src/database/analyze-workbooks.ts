/**
 * Analyze Excel workbooks to understand structure before bulk import
 */
import * as fs from 'fs';
import * as path from 'path';
import { readXlsx } from '../shared/xlsx/readXlsx';

async function analyzeWorkbooks() {
  const rootDir = path.resolve(__dirname, '../../..');

  // Read HOPE workbook
  console.log('\n=== ANALYZING HOPE WORKBOOK ===\n');
  const hopeFile = path.join(rootDir, 'III Year HOPE Elite, HOPE Non Elite Training Details (Individual Student wise).xlsx');
  const hopeSheets = await readXlsx(fs.readFileSync(hopeFile));

  console.log('Sheet names:', Array.from(hopeSheets.keys()).join(', '));

  for (const [sheetName, rows] of hopeSheets) {
    if (rows.length > 0) {
      console.log(`\n--- Sheet: "${sheetName}" ---`);
      console.log(`Total rows: ${rows.length}`);
      console.log('Headers:', JSON.stringify(rows[0], null, 2));

      if (rows.length > 1) {
        console.log('\nSample row 1:', JSON.stringify(rows[1], null, 2));
      }

      if (rows.length > 2) {
        console.log('\nSample row 2:', JSON.stringify(rows[2], null, 2));
      }
    }
  }

  // Read PEP workbook
  console.log('\n\n=== ANALYZING PEP WORKBOOK ===\n');
  const pepFile = path.join(rootDir, 'III Year PEP Training Details (Individual Student wise) - Slot 2.xlsx');
  const pepSheets = await readXlsx(fs.readFileSync(pepFile));

  console.log('Sheet names:', Array.from(pepSheets.keys()).join(', '));

  for (const [sheetName, rows] of pepSheets) {
    if (rows.length > 0) {
      console.log(`\n--- Sheet: "${sheetName}" ---`);
      console.log(`Total rows: ${rows.length}`);
      console.log('Headers:', JSON.stringify(rows[0], null, 2));

      if (rows.length > 1) {
        console.log('\nSample row 1:', JSON.stringify(rows[1], null, 2));
      }

      if (rows.length > 2) {
        console.log('\nSample row 2:', JSON.stringify(rows[2], null, 2));
      }
    }
  }

  console.log('\n=== ANALYSIS COMPLETE ===\n');
}

analyzeWorkbooks().catch((err) => {
  console.error('Error analyzing workbooks:', err);
  process.exit(1);
});
