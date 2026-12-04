/**
 * 模組註冊表：新增、刪除或抽換任何分析模型、資料提供者或匯出器，只需在此註冊
 */
import { maStrategyModel } from '../modules/models/maStrategy.js';
import { bollingerBandsModel } from '../modules/models/bollingerBands.js';
import { volatilityModel } from '../modules/models/volatilityModel.js';
import { monteCarloModel } from '../modules/models/monteCarloModel.js';

import { pdfExporter } from '../modules/exporters/pdfExporter.js';
import { pptxExporter } from '../modules/exporters/pptxExporter.js';
import { docxExporter } from '../modules/exporters/docxExporter.js';

export const ModelRegistry = new Map([
  [maStrategyModel.id, maStrategyModel],
  [bollingerBandsModel.id, bollingerBandsModel],
  [volatilityModel.id, volatilityModel],
  [monteCarloModel.id, monteCarloModel],
]);

export const ExporterRegistry = new Map([
  [pdfExporter.id, pdfExporter],
  [pptxExporter.id, pptxExporter],
  [docxExporter.id, docxExporter],
]);

export function getAllModels() {
  return Array.from(ModelRegistry.values());
}

export function getAllExporters() {
  return Array.from(ExporterRegistry.values());
}
