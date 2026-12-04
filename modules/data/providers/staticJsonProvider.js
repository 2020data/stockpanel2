/**
 * 靜態 JSON 資料來源（搭配 GitHub Actions 定期更新 data/）
 */
export const staticJsonProvider = {
  id: 'static-json',
  name: 'GitHub 靜態資料集',

  async getManifest() {
    const res = await fetch(`./data/manifest.json?t=${Date.now()}`);
    if (!res.ok) throw new Error('無法讀取 data/manifest.json');
    return res.json();
  },

  async fetchStock(fileUrl) {
    const res = await fetch(`${fileUrl}?t=${Date.now()}`);
    if (!res.ok) throw new Error(`無法讀取股價資料：${fileUrl}`);
    return res.json();
  }
};
