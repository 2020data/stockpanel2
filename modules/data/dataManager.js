import { staticJsonProvider } from './providers/staticJsonProvider.js';
import { csvProvider } from './providers/csvProvider.js';

/**
 * 資料管理器：統一對外提供資料讀取與更新介面，可隨時擴充 API Proxy Provider
 */
export class DataManager {
  constructor() {
    this.providers = {
      static: staticJsonProvider,
      csv: csvProvider,
    };
  }

  async loadManifest() {
    return this.providers.static.getManifest();
  }

  async loadFromStatic(fileUrl) {
    return this.providers.static.fetchStock(fileUrl);
  }

  async loadFromCsv(file) {
    return this.providers.csv.parseCsvFile(file);
  }
}
