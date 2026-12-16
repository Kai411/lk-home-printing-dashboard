# LK Home Printing dashboard

Sales, stock, price menu, printer ink and the 4R print tools for LK Home Printing.
Runs on your own Windows laptop, private to your devices. No hosted database: your data is in `data/lk.db` in this folder.

## Set it up on the Windows laptop

1. Install **Node.js LTS** from nodejs.org (accept the defaults).
2. Unzip this folder somewhere that stays put, for example `C:\LK Dashboard`.
3. Double-click `windows\setup.bat` and say Yes to the administrator prompt. It will:
   - install and build the dashboard (a few minutes the first time),
   - ask you to choose a sign-in password (saved in `.env`),
   - let your own devices reach it through the firewall (this Wi-Fi and Tailscale only),
   - make it start by itself, with no window, whenever you sign in to Windows,
   - start it now and open http://localhost:4180.

It uses about 80 MB of memory and almost no CPU while idle. The printer check is one small request every 15 minutes.

Keep the laptop from sleeping: Settings → System → Power → Screen and sleep → "When plugged in, put my device to sleep after" → **Never**
(the screen can still turn off). Windows needs to be signed in for the dashboard to start after a restart.

Other scripts in `windows\`: `stop.bat` stops it, `run-hidden.vbs` starts it again, `update.bat` rebuilds after you
replace the app files with a newer version (your `data` folder and `.env` are kept).
`autostart.ps1 -Remove` takes it out of start-up. Logs are in `data\server.log`.

## Automatic updates

New versions are built on GitHub (private repo `Kai411/lk-home-printing-dashboard`) and the laptop installs them by
itself: it checks every hour, downloads the ready-made build, and restarts in a few seconds. Nothing is rebuilt on the
laptop. Your data and settings are not touched. The installed version is shown at the bottom of the sidebar, with a
"Check for updates" button.

It needs a read-only GitHub token, entered during setup (or double-click `windows\set-update-token.bat` later, then `windows\update.bat`):
github.com → Settings → Developer settings → Fine-grained tokens → Generate new token →
Repository access: Only select repositories → `lk-home-printing-dashboard` → Permissions: Contents → **Read-only**.
Set the expiry as long as you like (when it expires, updates stop until you add a new one).

## Open it from your phone (private, no domain needed)

Use **Tailscale** (free for personal use). It links your own devices privately, so the dashboard is never on the
public internet.

1. Install Tailscale on the laptop (tailscale.com/download) and sign in.
2. Install the Tailscale app on your phone and sign in with the same account.
3. On the phone, open `http://<laptop name>:4180` (the name shown for the laptop in the Tailscale app),
   for example `http://lk-laptop:4180`. Add it to your home screen.

On the same Wi-Fi as the laptop you can also use `http://<laptop IP>:4180` without Tailscale.

## Printer ink check (Brother DCP-T530DW and other Wi-Fi printers)

1. Find the printer's IP: on the printer, Menu → Network → WLAN → TCP/IP → IP Address, or print the network
   configuration report.
2. In your router, reserve that IP for the printer so it doesn't change (often called "DHCP reservation").
3. In the dashboard: Printers → edit (pencil) → Network address → enter the IP → **Test** → Save.

The laptop then asks the printer for its ink levels every 15 minutes (set `LK_PRINTER_POLL_MIN` in `.env`
to change that), and shows if the printer is offline, out of paper or jammed. If Test says the printer doesn't report
ink levels, keep updating them by hand on the Printers page.

## Mac or Linux (for testing)

`npm run setup` once, then `npm start`, or double-click `start-mac.command`. Add `LK_PASSWORD=...` to `.env`
to require sign-in.

## What's in it

- **Home:** total nett profit, sales/profit/orders for 30 days, 12 weeks or 12 months, the order trend chart,
  latest orders with nett profit, printer ink status, and stock running low.
- **Orders:** enter orders by hand. Pick items from the price menu (or a custom item), and the dashboard works out
  total, material cost, ink cost and nett profit, and takes the paper out of stock. Editing or deleting an order
  puts stock back. Search, filter by month and paid/unpaid, export CSV.
- **Price menu:** your services, selling price, and the stock each one uses per item (for example
  "ID photo, Standard (4 pcs)" uses 1 sheet of 4R Photo Paper). Optional ink cost per item.
- **Inventory:** paper and supplies with cost price (pack price ÷ pack size), stock count and low-stock level.
  Restock records what you bought and updates the cost price.
- **Printers:** ink levels read from the printer over Wi-Fi every 15 minutes (or entered by hand), plus online,
  out-of-paper and jam status. Link a tank to an ink bottle in Inventory and "refilled" takes a bottle out of stock.
- **4R print tools:** ID photo tiling and Photo mix, with a Record sale button that opens a prefilled order.

Nett profit = order total − discount − materials (at cost price when sold) − ink cost.

**Ink cost** is estimated per item from your bottle prices and rated yields (Printers → Printer setup) and the kind of
print set on each service (black text, colour document, or full-colour photo/sticker, and the size). The laptop also
measures how much ink the printer really used from the tank levels, compares it with what orders estimated, and
corrects the estimate automatically.

## Backups

Sidebar → **Download backup** saves everything to a .json file. **Restore backup** replaces everything with a file.
You can also copy `data\lk.db` (stop the dashboard first). Worth doing weekly to a USB stick or Google Drive,
since everything lives on the laptop.

## Changing the look

Colours and fonts live in `app/assets/css/tokens.css` (and the font link in `nuxt.config.ts`).
Current scheme: Forest, with Instrument Sans + IBM Plex Mono.

## Settings (`.env`)

- `LK_PORT` port for the dashboard (default 4180; 3000 is left free for other projects)
- `LK_PASSWORD` sign-in password (no password = no sign-in, only for use on a closed network)
- `LK_PRINTER_POLL_MIN` minutes between printer checks (default 15, 0 = off)
- `LK_UPDATE_REPO`, `LK_UPDATE_TOKEN` automatic updates from GitHub; `LK_UPDATE_MIN` minutes between checks (default 60)

## For later

The database is libSQL (SQLite). To move to Turso, set `LK_DB_URL` and `LK_DB_TOKEN`.
`LK_DB_URL=file:/path/to/other.db` uses a different local file.
