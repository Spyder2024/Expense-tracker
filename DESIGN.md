# Student Money Tracker — Design System (Cut Butter)

> **Style**: Warm Editorial Minimalist — **Cut Butter** (Light) / **Browned Butter** (Dark)  
> **Typography**: `Inter` via `next/font/google` (zero FOUT, `tabular-nums` on all money & dates)  
> **Framework**: Next.js 16 + Tailwind CSS v4 + Lucide Icons + Recharts  

## Color Tokens (`src/app/globals.css`)

| Semantic Token | Light (Cut Butter) | Dark (Browned Butter) | Usage |
| :--- | :--- | :--- | :--- |
| `--color-canvas` | `#FAF2D4` | `#17130C` | Root page background |
| `--color-surface` | `#FFFDF5` | `#221C12` | Primary cards, modals, sidebar |
| `--color-surface-sunken` | `#F2E7BF` | `#2D2518` | Inputs, tab tracks, subtle chips |
| `--color-border-subtle` | `#E2D39F` | `#3D3322` | Crisp 1px borders |
| `--color-border-strong` | `#CBB878` | `#55472F` | Focus/hover borders |
| `--color-fg-primary` | `#262013` | `#FBF1CE` | Headings, balances, primary copy |
| `--color-fg-muted` | `#655A3E` | `#B8A87E` | Metadata, labels, timestamps |
| `--color-butter` | `#E8BA3C` | `#F2CE63` | Brand mark, focus rings, selection |
| `--color-butter-soft` | `#F7E9B0` | `#352B18` | Active mobile nav pill, chips, avatar tint |
| `--color-brand-accent` | `#2C2415` | `#F2CE63` | Primary buttons & active nav item |
| `--color-positive` | `#286642` | `#6EE7A0` | Receivables, confirmations, cash icon |
| `--color-negative` | `#A1352A` | `#F38679` | Expenses, payables, destructive actions |

## Key Design Principles
- **One surface hierarchy**: Cut butter canvas → whipped ivory surface → churned butter sunken inputs. Single 1px border elevation (no ghost shadows).
- **Zero fake data**: Every new account starts at `₹0.00` across Cash and Bank accounts.
- **No eyebrow kickers**: Headings speak directly without decorative uppercase labels above them.
- **Themed browser surfaces**: Selection, caret, scrollbars, focus rings, and tabular numerals all inherit from the Cut Butter palette.
- **Fast reactions**: Parallel `Promise.all` fetches, `useMemo` derived metrics/charts, atomic Postgres RPCs, and instant local UI state updates.
