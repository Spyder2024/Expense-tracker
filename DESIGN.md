# Student Money Tracker — Design System (Apple Wallet / HIG)

> **Style**: Clean Apple Wallet / Card HIG — layered neutral surfaces, hairline dividers, frosted chrome only on sticky nav bars  
> **Typography**: `Inter` via `next/font/google` with Apple SF Pro fallback (`tabular-nums` on all money & dates)  
> **Framework**: Next.js 16 + Tailwind CSS v4 + Lucide Icons + Recharts  

## Color Tokens (`src/app/globals.css`)

| Semantic Token | Light Mode | Dark Mode (OLED) | Usage |
| :--- | :--- | :--- | :--- |
| `--canvas` | `#F5F5F7` | `#000000` | Grouped page background |
| `--surface` | `#FFFFFF` | `#1C1C1E` | Cards, modals, list groups |
| `--surface-sunken` | `#F2F2F7` | `#2C2C2E` | Inputs, segmented tracks, quick chips |
| `--border-subtle` | `#E5E5EA` | `#38383A` | 1px hairline dividers |
| `--border-strong` | `#D1D1D6` | `#48484A` | Hover/emphasis borders |
| `--fg-primary` | `#1D1D1F` | `#F5F5F7` | Headings, balances, primary copy |
| `--fg-muted` | `#6E6E73` | `#98989D` | Labels, metadata, timestamps |
| `--brand-accent` | `#0071E3` | `#0A84FF` | Primary actions, active nav, trend line |
| `--butter-soft` | `#E5F1FC` | `#13263C` | Soft blue active tint & selection |
| `--positive` | `#1F8A3A` | `#30D158` | Accessible positive/receivable ink |
| `--negative` | `#D70015` | `#FF453A` | Accessible negative/payable ink |

## Radii & Elevation
- Cards: `rounded-[20px]`–`rounded-[22px]`, 1px hairline border, no heavy drop shadows.
- Controls & inputs: `rounded-xl` (`12px`), `active:scale-[0.98]` press feedback.
- Pills & quick-log chips: `rounded-full`.
- Frosted `backdrop-blur-xl` reserved strictly for sticky header/sidebar/tab bar chrome.
