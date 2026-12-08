import * as XLSX from 'xlsx';

export const excelHelper = {
  // Parse an uploaded Excel file (.xlsx, .xls, .csv) into array of row objects
  parseFile: (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array', cellDates: true, dateNF: 'dd-mm-yyyy' });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const jsonRows = XLSX.utils.sheet_to_json(worksheet, { defval: '', raw: false, dateNF: 'dd-mm-yyyy' });
          resolve({
            sheetName: firstSheetName,
            headers: jsonRows.length > 0 ? Object.keys(jsonRows[0]) : [],
            rows: jsonRows
          });
        } catch (err) {
          reject(new Error(`Failed to parse Excel file: ${err.message}`));
        }
      };

      reader.onerror = (err) => reject(err);
      reader.readAsArrayBuffer(file);
    });
  },

  // Export array of objects to Excel file download
  exportToExcel: (data, fileName = 'export.xlsx', sheetName = 'Data') => {
    if (!data || data.length === 0) {
      alert('No data available to export.');
      return;
    }
    try {
      const worksheet = XLSX.utils.json_to_sheet(data);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
      XLSX.writeFile(workbook, fileName);
    } catch (err) {
      console.error('Excel export error:', err);
      alert('Failed to export to Excel: ' + err.message);
    }
  }
};
