# Daftar Backend

Daftar (دفتر, "ledger") is a point of sale (POS) system for shops. Many companies share one database, and each company only sees its own data.

This repo is the API. The React app is in [Daftar-Frontend](https://github.com/ahm3dmohd/Daftar-Frontend).

## What it does

- Sign in with JWT, with different permissions for each role
- Companies and their employees
- Products, categories and stock history
- POS sessions with opening and closing cash
- Checkout, orders and PDF receipts
- Inventory dashboard with low stock items

## Built with

Node.js, Express, MongoDB with Mongoose, JSON Web Tokens, bcrypt and PDFKit.

## Setup

You need Node.js 20.19 or newer and a MongoDB Atlas database. A plain local MongoDB will not work for checkout and stock changes, because they use transactions, which need a replica set. Atlas has this by default.

1. Clone the repo and install the packages:

```bash
git clone https://github.com/ahm3dmohd/Daftar-Backend.git
cd Daftar-Backend
npm install
```

2. Create a `.env` file in the main folder:

```env
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=any_long_random_text
PORT=3000
CLIENT_URL=http://localhost:5173
```

`PORT` and `CLIENT_URL` are optional. The values above are their defaults.

3. Add the demo data:

```bash
npm run seed
```

4. Start the server:

```bash
npm start
```

The API runs on `http://localhost:3000`. To restart on every change, install nodemon once with `npm install -g nodemon`, then use `npm run dev`.

## Demo accounts

Every account made by the seed uses the password `admin`. These are for testing only.

| Username | Who |
| --- | --- |
| `testadmin` | Platform admin |
| `kfc_cashier` | Cashier |
| `kfc_cashier_manager` | Cashier manager |
| `kfc_inventory` | Inventory employee |
| `kfc_inventory_manager` | Inventory manager |

Swap `kfc` for `mcdonalds` or `jasmis` to use the other companies.

Running the seed again keeps existing records. To start fresh, run the command below. **It deletes all data in the database first, including users and orders.**

```bash
npm run seed -- --reset
```

## Signing in

Employees send their company id. Get it from `GET /companies/public`.

```json
POST /auth/sign-in

{
  "company_id": "the company id",
  "username": "kfc_cashier",
  "password": "admin"
}
```

The platform admin leaves out `company_id`. After signing in, the admin picks a company with `POST /companies/:id/select` and uses the new token it returns.

Send the token with every protected request. It lasts 1 hour.

```
Authorization: Bearer <token>
```

## Roles

| Role | Can do |
| --- | --- |
| Platform admin | Everything, after picking a company |
| Cashier | Sell, and see their own sessions and orders |
| Cashier manager | Sell, see all sessions and orders, archive orders, view and activate or deactivate cashiers |
| Inventory employee | View products and receive stock |
| Inventory manager | Manage products, categories and stock, see the dashboard, view and activate or deactivate inventory employees |

POS and order routes also need `pos_enabled` to be true on the user, even for the admin.

## Routes

**Auth**

| Method | Route | Description | Access |
| --- | --- | --- | --- |
| POST | `/auth/sign-in` | Sign in | Public |
| GET | `/auth/me` | Current user and company | Signed in |

**Companies**

| Method | Route | Description | Access |
| --- | --- | --- | --- |
| POST | `/companies` | Register a company (starts as pending) | Public |
| GET | `/companies/public` | Names and ids of active companies | Public |
| GET | `/companies` | All companies | Admin |
| GET | `/companies/:id` | One company | Admin |
| PATCH | `/companies/:id` | Edit a company | Admin |
| PATCH | `/companies/:id/status` | Set to active or suspended | Admin |
| DELETE | `/companies/:id` | Archive a company | Admin |
| POST | `/companies/:id/select` | Pick a company to work in | Admin |
| GET | `/company-settings` | Settings of the picked company | Admin |
| PATCH | `/company-settings` | Edit address, currency, receipt footer or logo | Admin |

**Employees**

| Method | Route | Description | Access |
| --- | --- | --- | --- |
| GET | `/employees` | List employees | Managers |
| GET | `/employees/:id` | One employee | Managers |
| POST | `/employees` | Add an employee | Admin |
| PATCH | `/employees/:id` | Edit an employee | Admin |
| PATCH | `/employees/:id/status` | Activate or deactivate | Managers |
| GET | `/roles` | List roles | Managers |

**Inventory**

| Method | Route | Description | Access |
| --- | --- | --- | --- |
| GET | `/categories` | List categories | All roles |
| POST | `/categories` | Add a category | Inventory manager |
| PATCH | `/categories/:id` | Edit a category | Inventory manager |
| DELETE | `/categories/:id` | Archive a category | Inventory manager |
| GET | `/products` | List products, or search with `?search=fries` | All roles |
| GET | `/products/:id` | One product | All roles |
| POST | `/products` | Add a product | Inventory manager |
| PATCH | `/products/:id` | Edit a product | Inventory manager |
| DELETE | `/products/:id` | Archive a product | Inventory manager |
| POST | `/products/:id/receive` | Add received stock | Inventory employee or manager |
| POST | `/products/:id/adjust` | Correct stock, with a reason | Inventory manager |
| GET | `/stock-movements` | Stock history | Inventory manager |
| GET | `/dashboard/inventory` | Totals and low stock | Inventory manager |

**POS and orders**

| Method | Route | Description | Access |
| --- | --- | --- | --- |
| GET | `/pos` | List sessions | Cashier or cashier manager |
| GET | `/pos/:id` | One session | Cashier or cashier manager |
| POST | `/pos` | Open a session | Cashier or cashier manager |
| POST | `/pos/:id/close` | Close a session | Cashier or cashier manager |
| GET | `/orders` | List orders | Cashier or cashier manager |
| GET | `/orders/:id` | One order | Cashier or cashier manager |
| POST | `/orders` | Checkout | Cashier or cashier manager |
| GET | `/orders/:id/receipt` | PDF receipt | Cashier or cashier manager |
| DELETE | `/orders/:id` | Archive an order | Cashier manager |

The admin can use every protected route.

## Folders

```
config/       database connection
middleware/   token, role and company checks
models/       Mongoose models
routes/       API routes
utils/        money helpers and the PDF receipt
seed.js       demo data
server.js     starts the app
```

## Team

Ahmed, Ali and Abdulla
