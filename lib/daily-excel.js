import ExcelJS from './exceljs.min.cjs';

const activityColumns = [
  ['Tanggal', 14], ['Divisi', 12], ['Status', 17], ['Blok / lokasi', 23],
  ['Kegiatan', 34], ['Satuan', 10], ['Target', 13], ['Hasil hari ini', 16],
  ['Hasil SDHI', 16], ['HK rencana', 13], ['HK aktual', 12],
];
const equipmentColumns = [['Alat', 19], ['Meter awal', 13], ['Meter akhir', 13], ['Ritase', 11]];
const green = 'FF164B38';
const fill = argb => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const number = value => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);

export async function dailyDetailWorkbook({ reports, divisi, from, to, allDates = false }) {
  if (reports.some(report => report.divisi !== divisi)) throw new Error('Laporan Excel harus berasal dari satu divisi.');
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Detail Kegiatan', { views: [{ state: 'frozen', ySplit: 4, showGridLines: false }] });
  const infra = divisi === 'Infra';
  const columns = [...activityColumns, ...(infra ? equipmentColumns : []), ['Keterangan kegiatan', 68]];
  sheet.columns = columns.map(([, width]) => ({ width }));
  sheet.mergeCells(1, 1, 1, columns.length);
  sheet.getCell('A1').value = `Detail Daily Report ${divisi}`;
  sheet.getCell('A1').font = { name: 'Calibri', size: 18, bold: true, color: { argb: green } };
  sheet.getRow(1).height = 26;
  sheet.mergeCells(2, 1, 2, columns.length);
  if (allDates) {
    const earliest = reports[0]?.tanggal;
    const latest = reports.at(-1)?.tanggal;
    sheet.getCell('A2').value = earliest ? `Semua tanggal (${earliest}${earliest===latest?'':' s.d. '+latest})` : 'Semua tanggal';
  } else {
    sheet.getCell('A2').value = from === to ? `Tanggal kerja ${from}` : `Periode ${from} s.d. ${to}`;
  }
  sheet.getRow(4).values = columns.map(([label]) => label);
  sheet.getRow(4).height = 26;
  sheet.getRow(4).eachCell(cell => {
    cell.fill = fill(green);
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  });
  for (const report of reports) {
    const date = new Date(report.tanggal + 'T00:00:00Z');
    for (const item of report.items) {
      const row = sheet.addRow([
        date, report.divisi, report.status, item.blok, item.aktivitas, item.satuan,
        ...[item.target, item.realisasi, item.hasil_sdhi, item.hk_rencana, item.hk_realisasi].map(number),
        ...(infra ? [item.alat, number(item.meter_awal), number(item.meter_akhir), number(item.ritase)] : []),
        item.keterangan,
      ]);
      row.eachCell({ includeEmpty: true }, cell => {
        cell.font = { name: 'Calibri', size: 10 };
        cell.alignment = { vertical: 'top', wrapText: true };
        if (row.number % 2 === 0) cell.fill = fill('FFF0F5F2');
        if (typeof cell.value === 'number') cell.numFmt = Number.isInteger(cell.value) ? '#,##0' : '#,##0.0#####';
      });
      row.getCell(1).numFmt = 'dd/mm/yyyy';
      if (report.status === 'Draf') row.getCell(3).fill = fill('FFFFF0CC');
    }
  }
  if (sheet.rowCount === 4) sheet.getCell('A3').value = 'Belum ada rincian kegiatan untuk periode ini.';
  sheet.autoFilter = { from: { row: 4, column: 1 }, to: { row: sheet.rowCount, column: columns.length } };
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
