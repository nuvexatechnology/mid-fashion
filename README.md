# midfashion

Contemporary apparel e-commerce storefront built with Next.js, Tailwind CSS, and MongoDB.

## Prerequisites

- Node.js 20+
- MongoDB (local instance or MongoDB Atlas connection string)

## Setup Instructions

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and update the values:
   ```bash
   cp .env.example .env.local
   ```
   Make sure `MONGODB_URI`, `AUTH_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `STORE_WHATSAPP_NUMBER` are set.

3. **Seed starter products and categories**
   ```bash
   npm run db:seed
   ```

4. **Run the development server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3002](http://localhost:3002) in your browser.
