/**
 * 本地 CSV 上傳資料來源（支援 Date,Open,High,Low,Close,Volume 或 日期,收盤價）
 */
export const csvProvider = {
  id: 'csv-upload',
  name: '本地 CSV 匯入',

  parseCsvFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('讀取 CSV 檔案失敗'));
      reader.onload = () => {
        try {
          const text = reader.result.trim();
          const lines = text.split(/\r?\n/).filter(Boolean);
          if (lines.length < 2) throw new Error('CSV 內容不足');

          const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
          const idxDate = headers.findIndex((h) => h.includes('date') || h.includes('日期'));
          const idxClose = headers.findIndex((h) => h.includes('close') || h.includes('收盤'));
          const idxOpen = headers.findIndex((h) => h.includes('open') || h.includes('開盤'));
          const idxHigh = headers.findIndex((h) => h.includes('high') || h.includes('最高'));
          const idxLow = headers.findIndex((h) => h.includes('low') || h.includes('最低'));
          const idxVol = headers.findIndex((h) => h.includes('vol') || h.includes('成交量'));

          if (idxDate === -1 || idxClose === -1) {
            throw new Error('CSV 至少需包含 Date(日期) 與 Close(收盤) 欄位');
          }

          const records = [];
          for (let i = 1; i < lines.length; i++) {
            const cols = lines[i].split(',').map((c) => c.trim());
            const close = parseFloat(cols[idxClose]);
            if (isNaN(close)) continue;
            records.push({
              date: cols[idxDate],
              open: idxOpen !== -1 ? parseFloat(cols[idxOpen]) || close : close,
              high: idxHigh !== -1 ? parseFloat(cols[idxHigh]) || close : close,
              low: idxLow !== -1 ? parseFloat(cols[idxLow]) || close : close,
              close,
              volume: idxVol !== -1 ? parseInt(cols[idxVol], 10) || 0 : 0,
            });
          }

          const baseName = file.name.replace(/\.csv$/i, '');
          resolve({
            symbol: baseName.toUpperCase(),
            name: `${baseName} (CSV 匯入)`,
            updatedAt: new Date().toLocaleString('zh-TW'),
            records,
          });
        } catch (err) {
          reject(err);
        }
      };
      reader.readAsText(file, 'utf-8');
    });
  }
};
