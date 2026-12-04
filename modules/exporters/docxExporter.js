import * as docx from 'docx';

function base64ToUint8Array(dataUrl) {
  const base64 = dataUrl.split(',')[1];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Microsoft Word (.docx) 匯出轉接器
 */
export const docxExporter = {
  id: 'docx',
  label: '匯出 Word',
  btnClass: 'bg-blue-600 hover:bg-blue-700 text-white',

  async export(reportDoc) {
    const {
      Document, Packer, Paragraph, TextRun, HeadingLevel,
      Table, TableRow, TableCell, WidthType, ImageRun, AlignmentType,
    } = docx;

    const children = [
      new Paragraph({
        text: reportDoc.reportTitle,
        heading: HeadingLevel.TITLE,
        spacing: { after: 120 },
      }),
      new Paragraph({
        children: [
          new TextRun({
            text: `標的：${reportDoc.symbol} ${reportDoc.stockName} ｜ 最新日期：${reportDoc.latestDate} (收盤 ${reportDoc.latestClose}) ｜ 產生時間：${reportDoc.generatedAt}`,
            size: 20,
            color: '64748B',
          }),
        ],
        spacing: { after: 300 },
      }),
    ];

    reportDoc.sections.forEach((sec, idx) => {
      children.push(
        new Paragraph({
          text: `${idx + 1}. ${sec.title}`,
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 240, after: 120 },
        }),
        new Paragraph({
          children: [new TextRun({ text: sec.summary, size: 22 })],
          spacing: { after: 180 },
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new ImageRun({
              data: base64ToUint8Array(sec.chartImageBase64),
              transformation: { width: 560, height: 300 },
            }),
          ],
          spacing: { after: 180 },
        })
      );

      const headerRow = new TableRow({
        children: sec.tableHeaders.map(
          (h) =>
            new TableCell({
              shading: { fill: '1E293B' },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: String(h), bold: true, color: 'FFFFFF', size: 18 })],
                }),
              ],
            })
        ),
      });

      const bodyRows = sec.tableRows.map(
        (row) =>
          new TableRow({
            children: row.map(
              (cell) =>
                new TableCell({
                  children: [new Paragraph({ children: [new TextRun({ text: String(cell), size: 18 })] })],
                })
            ),
          })
      );

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [headerRow, ...bodyRows],
        }),
        new Paragraph({ text: '', spacing: { after: 200 } })
      );
    });

    const doc = new Document({
      sections: [{ properties: {}, children }],
    });

    const blob = await Packer.toBlob(doc);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${reportDoc.fileBaseName}.docx`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
