import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

/**
 * PDF 匯出轉接器
 * 透過離屏 HTML 排版 + html2canvas 轉高解析度圖層寫入 jsPDF，
 * 確保繁體中文、表格與 ECharts 圖表在純前端零字型檔負擔下完美呈現。
 */
export const pdfExporter = {
  id: 'pdf',
  label: '匯出 PDF',
  btnClass: 'bg-rose-600 hover:bg-rose-700 text-white',

  async export(reportDoc) {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();

    // 建立離屏渲染容器
    const stage = document.createElement('div');
    stage.style.cssText = 'position:fixed;left:-9999px;top:0;width:794px;background:#ffffff;color:#1e293b;font-family:"Noto Sans TC","Microsoft JhengHei",sans-serif;';
    document.body.appendChild(stage);

    try {
      for (let i = 0; i < reportDoc.sections.length; i++) {
        const sec = reportDoc.sections[i];
        stage.innerHTML = `
          <div style="padding:36px 40px;box-sizing:border-box;">
            ${i === 0 ? `
              <div style="border-bottom:2px solid #1e293b;padding-bottom:12px;margin-bottom:20px;">
                <h1 style="font-size:22px;font-weight:700;margin:0 0 6px 0;">${reportDoc.reportTitle}</h1>
                <div style="font-size:12px;color:#64748b;">
                  標的：${reportDoc.symbol} ${reportDoc.stockName} ｜ 最新交易日：${reportDoc.latestDate} (收盤 ${reportDoc.latestClose}) ｜ 產生時間：${reportDoc.generatedAt}
                </div>
              </div>
            ` : ''}
            <h2 style="font-size:16px;font-weight:700;color:#1d4ed8;margin:0 0 8px 0;">${i + 1}. ${sec.title}</h2>
            <p style="font-size:12px;line-height:1.6;background:#f8fafc;border-left:3px solid #3b82f6;padding:8px 12px;margin:0 0 14px 0;">
              ${sec.summary}
            </p>
            <div style="text-align:center;margin-bottom:16px;">
              <img src="${sec.chartImageBase64}" style="width:100%;max-height:360px;object-fit:contain;border:1px solid #e2e8f0;border-radius:6px;" />
            </div>
            <table style="width:100%;border-collapse:collapse;font-size:11px;">
              <thead>
                <tr style="background:#1e293b;color:#ffffff;">
                  ${sec.tableHeaders.map((h) => `<th style="padding:6px 8px;text-align:left;border:1px solid #cbd5e1;">${h}</th>`).join('')}
                </tr>
              </thead>
              <tbody>
                ${sec.tableRows.map((row, rIdx) => `
                  <tr style="background:${rIdx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
                    ${row.map((cell) => `<td style="padding:5px 8px;border:1px solid #cbd5e1;">${cell}</td>`).join('')}
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;

        const canvas = await html2canvas(stage, { scale: 2, backgroundColor: '#ffffff', useCORS: true });
        const imgData = canvas.toDataURL('image/png');
        const imgH = (canvas.height * pageW) / canvas.width;

        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, 0, pageW, Math.min(imgH, pageH));
      }

      pdf.save(`${reportDoc.fileBaseName}.pdf`);
    } finally {
      document.body.removeChild(stage);
    }
  },
};
