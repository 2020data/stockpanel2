import json
import os
from datetime import datetime
import yfinance as yf

STOCK_LIST = [
    {"symbol": "2330.TW", "name": "台積電"},
    {"symbol": "0050.TW", "name": "元大台灣50"},
    {"symbol": "00631L.TW", "name": "元大台灣50正2"},
]

OUTPUT_DIR = "data"
PERIOD = "1y"


def fetch_and_save():
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    manifest_stocks = []

    for item in STOCK_LIST:
        sym = item["symbol"]
        name = item["name"]
        print(f"Fetching {sym} ({name})...")
        ticker = yf.Ticker(sym)
        df = ticker.history(period=PERIOD)
        if df.empty:
            print(f"Warning: No data returned for {sym}")
            continue

        records = []
        for idx, row in df.iterrows():
            records.append({
                "date": idx.strftime("%Y-%m-%d"),
                "open": round(float(row["Open"]), 2),
                "high": round(float(row["High"]), 2),
                "low": round(float(row["Low"]), 2),
                "close": round(float(row["Close"]), 2),
                "volume": int(row["Volume"]),
            })

        payload = {
            "symbol": sym,
            "name": name,
            "updatedAt": now_str,
            "records": records,
        }
        out_path = os.path.join(OUTPUT_DIR, f"{sym}.json")
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)

        manifest_stocks.append({
            "symbol": sym,
            "name": name,
            "file": f"./data/{sym}.json"
        })

    manifest = {
        "updatedAt": now_str,
        "stocks": manifest_stocks
    }
    with open(os.path.join(OUTPUT_DIR, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print("Done.")


if __name__ == "__main__":
    fetch_and_save()
