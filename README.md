# StockPing

Upload your stock list → get email alerts before items run out.

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Set up environment variables:**
   Create a `.env.local` file in the root directory:
   ```env
   DATABASE_URL="mysql://user:password@localhost:3306/stockping"
   CRON_SECRET="your-secret-key"
   
   # SMTP Configuration (for email alerts)
   SMTP_HOST="smtp.gmail.com"
   SMTP_PORT="587"
   SMTP_SECURE="false"
   SMTP_USER="your-email@gmail.com"
   SMTP_PASS="your-app-password"
   SMTP_FROM="your-email@gmail.com"
   SMTP_FROM_NAME="StockPing"
   ```

   **SMTP Configuration Examples:**
   
   **Gmail:**
   - Use an [App Password](https://support.google.com/accounts/answer/185833) (not your regular password)
   - `SMTP_HOST="smtp.gmail.com"`
   - `SMTP_PORT="587"`
   - `SMTP_SECURE="false"`
   
   **Outlook/Hotmail:**
   - `SMTP_HOST="smtp-mail.outlook.com"`
   - `SMTP_PORT="587"`
   - `SMTP_SECURE="false"`
   
   **Custom SMTP:**
   - Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASS` according to your provider

3. **Set up the database:**
   ```bash
   npx prisma migrate dev --name init
   npx prisma generate
   ```

4. **Run the development server:**
   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) with your browser.

## CSV Format

The CSV file must have exactly these columns:
- `product_name` (string)
- `current_stock` (integer)
- `avg_daily_sales` (number > 0)

Example:
```csv
product_name,current_stock,avg_daily_sales
Milk,120,15
Bread,60,20
```

## Features

- CSV upload with strict validation
- Email alerts when stock runs low
- Daily automated stock checks via cron job
- Simple, minimal MVP - no auth, no dashboard
