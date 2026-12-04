import PptxGenJS from 'pptxgenjs';

/**
 * PowerPoint (.pptx) 匯出轉接器
 */
export const pptxExporter = {
  id: 'pptx',
  label: '匯出 PPTX',
  btnClass: 'bg-amber-600 hover:bg-amber-700 text-white',

  async export(reportDoc) {
    const PptxCtor = PptxGenJS.default || PptxGenJS;
    const pptx = new PptxCtor();
    pptx.layout = 'LAYOUT_16x9';
    pptx.title = reportDoc.reportTitle;

    // 1. 封面頁
    const cover = pptx.addSlide();
    cover.background = { color: '0F172A' };
    cover.addText(reportDoc.reportTitle, {
      x: 0.8, y: 1.8, w: 8.4, h: 1.0,
      fontSize: 28, bold: true, color: 'FFFFFF', fontFace: 'Microsoft JhengHei',
    });
    cover.addText(
      `最新交易日：${reportDoc.latestDate}   |   最新收盤價：${reportDoc.latestClose}\n報表產生時間：${reportDoc.generatedAt}`,
      { x: 0.8, y: 3.1, w: 8.4, h: 0.9, fontSize: 13, color: 'CBD5E1', fontFace: 'Microsoft JhengHei' }
    );

    // 2. 各勾選分析模組投影片
    reportDoc.sections.forEach((sec, idx) => {
      const slide = pptx.addSlide();
      slide.background = { color: 'FFFFFF' };

      slide.addText(`${idx + 1}. ${sec.title}`, {
        x: 0.4, y: 0.25, w: 9.2, h: 0.45,
        fontSize: 18, bold: true, color: '1E3A8A', fontFace: 'Microsoft JhengHei',
      });
      slide.addText(sec.summary, {
        x: 0.4, y: 0.72, w: 9.2, h: 0.55,
        fontSize: 10.5, color: '334155', fill: { color: 'F1F5F9' }, fontFace: 'Microsoft JhengHei',
      });

      // 左側：高解析度圖表
      slide.addImage({
        data: sec.chartImageBase64,
        x: 0.4, y: 1.4, w: 5.7, h: 3.8,
      });

      // 右側：原生數據表格
      const tableData = [
        sec.tableHeaders.map((h) => ({
          text: h,
          options: { bold: true, color: 'FFFFFF', fill: { color: '1E293B' }, fontSize: 9 },
        })),
        ...sec.tableRows.map((row) =>
          row.map((cell) => ({ text: String(cell), options: { fontSize: 8.5, color: '1E293B' } }))
        ),
      ];

      slide.addTable(tableData, {
        x: 6.25, y: 1.4, w: 3.4,
        border: { pt: 0.5, color: 'CBD5E1' },
        fontFace: 'Microsoft JhengHei',
      });
    });

    await pptx.writeFile({ fileName: `${reportDoc.fileBaseName}.pptx` });
  },
};
