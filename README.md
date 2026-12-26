# Faultline

**Does optimising for crashes beat plain minimum variance? In a 28-year walk-forward test on 20 US stocks, no. This site lets you check that, and test a US and Japan portfolio of your own.**

Live: https://aziztsuk-arch.github.io/faultline/

![The portfolio desk](preview.png)

By **Azizbek Izzatullaev**.

## What it shows

**1. Aiming at the crash didn't beat plain variance.** Walk-forward, Dec 1994 to Dec 2022, 5-year window, quarterly rebalancing, 0.10% cost:

| Strategy | Return a year | Volatility | CVaR 95% (daily) | Worst drawdown | Turnover a year |
|---|---|---|---|---|---|
| Equal weight | 16.8% | 19.2% | 2.79% | -48.4% | 20% |
| Min variance | 13.4% | 15.5% | 2.22% | -35.3% | 25% |
| Min CVaR | 13.6% | 15.7% | 2.25% | -36.1% | 42% |
| Risk parity | 15.9% | 17.8% | 2.58% | -45.2% | 18% |
| Max Sharpe | 20.7% | 22.3% | 3.17% | -46.9% | 70% |

The CVaR gap is +0.034 percentage points a day in favour of min variance (95% block-bootstrap range +0.005 to +0.060, 5,000 samples).

How far that goes (`tests/robust.js`):

- Bootstrap blocks from 5 to 63 days give the same answer.
- Removing all trading costs leaves the gap unchanged, so extra turnover doesn't explain it.
- With a limit of 10%, 15% or 25% a stock, or using the worst 1% of days, the gap is no longer clear.
- With US stocks, Treasuries and gold (monthly, 1973 to 2026), there is no clear difference either.

So the fair claim is: min CVaR was never clearly better here. It is not that min variance always wins.

**2. Similar days predict storminess, not direction.** For each of 298 months, the app finds the 25 past days closest in VIX level, VIX change, oil trend and oil volatility. Their next three months guess realised volatility with a 19% smaller error than one long-run average, but no better than simply using the last month's volatility. The rank correlation with actual returns is only 0.11.

## What you can do

- **Portfolio desk:** create portfolios in yen or dollars, buy and sell 200 big US companies, 20 Japanese ones and 5 funds with practice money, record past trades at the exact date and price you paid, with your reason, and come back later. Trading costs, real dividends and an estimate of Japanese tax are included, and each holding can be opened in the chart with its trades marked. It works out Sharpe, Sortino, beta, alpha, drawdown, CVaR, risk contributions, P/E, EV/Sales, EV/EBITDA, free cash flow yield and more. Each one says what it means and how it's calculated.
- **Crash test and Price a company:** a crash test for your portfolio, and a two-stage DCF for the companies in the S&P 500 plus the 20 Japanese ones. Set growth g and the return r (CAPM), read the growth rate today's price needs, and see a sensitivity table.
- **Savings plan:** mix US stocks, US bonds, gold and cash, add monthly savings and a goal, and see how that plan would have done from every start month since 1973, in yen or dollars, with NISA or with tax.
- **Living market:** twenty US stocks are creatures that eat your money. Replay any day from 1990 to 2022, watch today's market, or survive a hidden year.
- **The maths:** efficient frontiers, crash tests and a 28-year walk-forward test.

## Run it

Open `index.html`. There is no build step. To host it, go to repository Settings > Pages > Deploy from a branch > `main`, `/ (root)`.

## Live data

| Feed | Key needed | Updates |
|---|---|---|
| Crypto trades, Coinbase | No | Every trade |
| VIX and Brent, `datasets` repositories | No | Daily |
| Desk prices, dividends and company results, `desk-data.js` | No | Weekdays, by `.github/workflows/market.yml` |
| Living market closes, `market.json` | No | Weekdays, same workflow |
| US stock trades, Finnhub | Free key, typed in by each visitor and never stored in this repository | Every trade while the market is open |

`market.json` appears after the workflow first runs. Until then the stocks sleep in the live view.

## What is inside

| File | What it does |
|---|---|
| `index.html`, `desk.js`, `desk-engine.js`, `desk-data.js` | The portfolio desk: ledger, risk, valuation and DCF |
| `plan.html`, `plan.js`, `plan-engine.js`, `money.js` | The savings plan and its monthly data |
| `site.css` | Shared look |
| `data/` | The list of companies, and everything fetched for the desk |
| `main.js`, `market.html` | The creatures, the game and the live view |
| `market.js` | Data feeds and the similar-days search |
| `engine.js` | Exact min CVaR (cutting planes with a revised simplex), mean-variance, max Sharpe, risk parity, walk-forward test and block bootstrap |
| `lab.html`, `lab.js` | The maths page |
| `data.js`, `macro.js`, `walk.js` | Bundled prices, VIX and oil, and the saved walk-forward test |
| `tests/` | Checks against CVXPY, a Python repeat of the walk-forward test, and the similar-days test |
| `tools/` | Scripts that build the data |

    pip install skfolio cvxpy pandas
    python tests/desk_check.py    # recomputes the desk's numbers with pandas
    node tests/desk_fuzz.js       # thousands of random trades
    python tests/check.py
    python tests/walk_check.py
    node tests/ghosts.js
    node tests/robust.js

## Limits

- **Survivorship bias.** The 20 stocks were all still large in 2022, so every return is too high. Compare strategies with each other only.
- The living market and the maths page use US stocks only. The savings plan adds bonds, gold and cash.
- The desk uses up to five years of month-end prices. Dividends are the real ones, before tax, paid in the month they went ex-dividend. Cash earns no interest there. Saved trades are corrected for later share splits.
- Portfolios live in the browser. There are no accounts: move them with a backup file or a link that carries the portfolio.
- Trading costs are one plausible setting: 0.5% of a US trade up to $22, and 0.25 yen a dollar to change currency, plus 0.05% for the gap between buying and selling prices. The After tax tab estimates Japanese tax for a normal account and for NISA, but doesn't take it from the cash.
- The companies are the largest of today, chosen with hindsight, so past results look better than a fair guess. Sharpe ratios from five years have a wide margin of error, and the page shows it.
- Company results are 12-month figures from Yahoo Finance, refreshed about weekly. Figures that are out of date or don't fit together are left blank. EBITDA is Yahoo's own adjusted figure. Yen totals are converted at the latest rate.
- The savings plan uses monthly averages, which hide some of the worst days. Its start months overlap, and US stocks were a lucky pick with hindsight.
- The crash dates are peaks and lows chosen with hindsight.
- Costs are a flat rate. There are no taxes or market impact. The maths page's Sharpe uses a zero cash rate; the desk uses the 3-month T-bill rate.
- The bootstrap doesn't account for trying several settings.

## Sources

- Rockafellar, R. T. and Uryasev, S. (2000). Optimization of conditional value-at-risk. *Journal of Risk* 2(3), 21-41.
- Stock prices: sample dataset of [skfolio](https://github.com/skfolio/skfolio), adjusted closes, 1990 to 2022.
- Portfolio desk: prices, dividends and company results from Yahoo Finance; the list of companies from [datasets/s-and-p-500-companies](https://github.com/datasets/s-and-p-500-companies).
- Savings plan: S&P 500 with dividends (Robert Shiller), 10-year Treasury yields, gold and USD/JPY, through [datasets](https://github.com/datasets).
- Oil: Brent spot, US EIA, through [datasets/oil-prices](https://github.com/datasets/oil-prices).
- VIX: Cboe, through [datasets/finance-vix](https://github.com/datasets/finance-vix).
- Recent stock closes: Yahoo Finance chart data. Live trades: Coinbase Exchange and Finnhub.

For education, not investment advice.
