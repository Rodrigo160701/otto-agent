# Finance glossary

## Basis point (bp)
A basis point is one hundredth of a percentage point: 1 bp = 0.01%. If a rate moves from 4.00% to 4.25% it has risen 25 bp. Basis points are used because saying "rates rose 6%" would be ambiguous (relative or absolute?).

## Yield curve
The yield curve plots the yields of bonds from the same issuer (here, the US Treasury) against their maturity, from 1 month to 30 years. It normally slopes upwards: lending for longer requires a higher return for inflation and interest rate risk (the term premium).

## Yield curve inversion
The curve is inverted when short maturities yield more than long ones, for example when the 2-year yield is above the 10-year yield (negative 10Y-2Y spread). It means the market expects rate cuts in the future, usually because it anticipates an economic slowdown. An inversion has preceded almost every US recession since the 1970s, with a lag of 6 to 24 months. The 2022-2024 inversion was the longest and deepest in more than 40 years.

## 10Y-2Y spread
The difference between the 10-year and the 2-year yield, in basis points. It is the most watched measure of the curve's slope. Positive: normal curve. Negative: inverted curve. Another spread the Federal Reserve follows closely is the 10Y-3M spread.

## Par yield
The rates published by the US Treasury are par yields: the coupon that would make a bond of that maturity trade at exactly 100. They are not zero-coupon rates; to discount cash flows you first need the zero-coupon curve (bootstrapping).

## Bootstrapping
A method to derive discount factors (or zero-coupon rates) from par yields. It works maturity by maturity: the first rate gives the first discount factor, and each new par bond lets you solve for the next discount factor using the previous ones.

## Duration
Macaulay duration is the average time to a bond's cash flows, weighted by their present value, in years. Modified duration measures price sensitivity to rates: if it is 8, a 1% rise in rates makes the price fall by roughly 8%. Longer maturity and lower coupon mean higher duration and more interest rate risk.

## Bond price and its relation to rates
A bond's price is the present value of its coupons and its face value. When rates go up, prices go down, and vice versa. If the coupon is higher than the market yield the bond trades at a premium (price above 100); if lower, at a discount (price below 100).

## Yield to maturity (YTM)
The single interest rate that, used to discount all of a bond's cash flows, equals its market price. It is the return of buying the bond and holding it to maturity, assuming coupons are reinvested at that same rate.

## Treasury bills, notes and bonds
Treasury bills (T-Bills) mature in one year or less and pay no coupon. Treasury notes (T-Notes) mature in 2 to 10 years and Treasury bonds (T-Bonds) in 20 or 30 years; both pay semiannual coupons. They are considered the world's benchmark risk-free asset.

## The Federal Reserve and short-term rates
The Federal Reserve (Fed) sets the target range for the federal funds rate, which anchors the shortest part of the curve (1-3 months). Long maturities depend more on expectations of growth and inflation and on the term premium. That is why, when the Fed hikes aggressively (as in 2022-2023), the short end rises more than the long end and the curve can invert.

## Key moments in US interest rates
- 2000: curve inversion before the dot-com bubble burst.
- 2006-2007: inversion before the 2008 financial crisis.
- 2008-2015 and 2020-2021: short-term rates near 0% (zero interest rate policy).
- March 2020: rates collapse with the COVID-19 pandemic; the 10-year hits record lows near 0.5%.
- 2022-2023: the Fed hikes from 0% to above 5% to fight inflation; the 10Y-2Y spread inverts in July 2022.
- October 2023: the 10-year yield tops 5% for the first time since 2007.
- 2024: the curve "un-inverts" as the Fed starts cutting rates.

## Interest rate risk and reinvestment risk
Interest rate risk is the loss in a bond's value when rates rise (larger for higher duration). Reinvestment risk is the risk of having to reinvest coupons or maturing bonds at lower rates.
