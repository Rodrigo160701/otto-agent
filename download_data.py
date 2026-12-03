"""
Download the full history of US Treasury par yield curves (1990 - today)
from the official U.S. Department of the Treasury website and store it as
data/us_treasury_curves.csv in the same long format as treasury_rates.csv
(Date, Term, Rate). Run once; the agent then works fully offline.

    python download_data.py
"""

import datetime
import io
import urllib.request
from pathlib import Path

import pandas as pd

URL = (
    "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/"
    "daily-treasury-rates.csv/{year}/all?type=daily_treasury_yield_curve"
    "&field_tdr_date_value={year}&page&_format=csv"
)
OUT = Path(__file__).resolve().parent / "data" / "us_treasury_curves.csv"

# Column name -> term in years
TERMS = {
    "1 Mo": 1 / 12, "1.5 Month": 1.5 / 12, "2 Mo": 2 / 12, "3 Mo": 3 / 12,
    "4 Mo": 4 / 12, "6 Mo": 6 / 12, "1 Yr": 1, "2 Yr": 2, "3 Yr": 3,
    "5 Yr": 5, "7 Yr": 7, "10 Yr": 10, "20 Yr": 20, "30 Yr": 30,
}


def download_year(year: int) -> pd.DataFrame:
    with urllib.request.urlopen(URL.format(year=year), timeout=60) as resp:
        wide = pd.read_csv(io.StringIO(resp.read().decode("utf-8")))
    wide["Date"] = pd.to_datetime(wide["Date"], format="%m/%d/%Y")
    wide = wide.rename(columns=TERMS)[["Date"] + [t for t in TERMS.values() if t in wide.rename(columns=TERMS)]]
    return wide.melt(id_vars="Date", var_name="Term", value_name="Rate").dropna()


def main():
    frames = []
    for year in range(1990, datetime.date.today().year + 1):
        df = download_year(year)
        print(f"{year}: {df['Date'].nunique()} days")
        frames.append(df)
    data = pd.concat(frames).sort_values(["Date", "Term"])
    data["Term"] = data["Term"].astype(float).round(4)
    data.to_csv(OUT, index=False, date_format="%Y-%m-%d")
    print(f"Saved {len(data)} rows to {OUT}")


if __name__ == "__main__":
    main()
