# Kerala Lottery — Independent Information Portal

This is a starter project for an **independent** lottery information portal. It is not an official Kerala Government or Kerala State Lotteries website and must not be presented as one.

## Included
- Public ticket-number or mobile-number lookup against records entered by the administrator
- Recent draw names derived from entered records
- Password-protected admin login
- Admin-managed WhatsApp contact number
- Admin upload/change of an **information/contact QR image** (not a lottery-payment QR)
- Admin entry/update/deletion of verified records

## Run locally
1. Install Node.js 18 or newer.
2. In this folder run `npm install`.
3. Set environment variables. For example:
   - `ADMIN_USER=admin`
   - `ADMIN_PASSWORD=` a unique password of at least 12 characters
   - `SESSION_SECRET=` a long random secret
4. Run `npm start`.
5. Open `http://localhost:3000` and `http://localhost:3000/admin.html`.

Do not deploy with a default or shared password. Use HTTPS and a persistent disk/volume for the `data` and `public/uploads` folders. The included in-memory session store is suitable only for a small prototype; replace it with a persistent session store before production deployment.

## Important data rule
Only add ticket/winner records that have been checked against an authorized, published source. Do not invent winners, prize amounts, or official-looking notices. The portal does not scrape or verify official lottery results automatically.
