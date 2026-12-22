# Daftar (دفتر)

Daftar means "ledger". It's our point of sale system for shops, built by Ahmed, Ali and Abdulla.

Lots of companies can use it on one database, but each one only sees its own stuff.

This is the backend. The frontend is [here](https://github.com/ahm3dmohd/Daftar-Frontend).

## What you can do

- Sign in (what you see depends on your job)
- Manage companies and employees
- Add products and keep track of stock
- Open a cash session, sell things and print a PDF receipt
- Check which items are running low

## Built with

Node, Express, MongoDB and JWT.

## How to run it

```bash
git clone https://github.com/ahm3dmohd/Daftar-Backend.git
cd Daftar-Backend
npm install
```

Make a `.env` file:

```env
MONGODB_URI=your_mongodb_link
JWT_SECRET=any_long_random_text
```

Then add the demo data and start it:

```bash
npm run seed
npm start
```

It runs on `http://localhost:3000`.

## Try it

The password for every demo account is `admin`.

- `testadmin`: runs the whole platform
- `kfc_cashier`: sells
- `kfc_cashier_manager`: keeps an eye on the cashiers
- `kfc_inventory`: receives stock
- `kfc_inventory_manager`: manages products and stock

## Roles

| Role | What they can do |
| --- | --- |
| Admin | Everything, after picking a company |
| Cashier | Sells and sees their own sessions and orders |
| Cashier manager | Sells, sees all sessions and orders, archives orders, turns cashiers on or off |
| Inventory employee | Views products and receives stock |
| Inventory manager | Manages products, categories and stock, sees the dashboard, turns inventory employees on or off |

To sell, a user also needs `pos_enabled` turned on, even the admin.

## Routes

The admin can use all of them.

### Sign in

| Method | Route | Description | Access |
| --- | --- | --- | --- |
| POST | `/auth/sign-in` | Sign in | Everyone |
| GET | `/auth/me` | Who am I | Signed in |

### Companies

| Method | Route | Description | Access |
| --- | --- | --- | --- |
| POST | `/companies` | Register a company (waits for approval) | Everyone |
| GET | `/companies/public` | List active companies | Everyone |
| GET | `/companies` | List all companies | Admin |
| GET | `/companies/:id` | See one company | Admin |
| PATCH | `/companies/:id` | Edit a company | Admin |
| PATCH | `/companies/:id/status` | Activate or suspend it | Admin |
| DELETE | `/companies/:id` | Archive it | Admin |
| POST | `/companies/:id/select` | Pick a company to work in | Admin |
| GET | `/company-settings` | See company settings | Admin |
| PATCH | `/company-settings` | Edit address, currency, receipt footer or logo | Admin |

### Employees

| Method | Route | Description | Access |
| --- | --- | --- | --- |
| GET | `/employees` | List employees | Managers |
| GET | `/employees/:id` | See one employee | Managers |
| POST | `/employees` | Add an employee | Admin |
| PATCH | `/employees/:id` | Edit an employee | Admin |
| PATCH | `/employees/:id/status` | Turn them on or off | Managers |
| GET | `/roles` | List roles | Managers |

### Inventory

| Method | Route | Description | Access |
| --- | --- | --- | --- |
| GET | `/categories` | List categories | All roles |
| POST | `/categories` | Add a category | Inventory manager |
| PATCH | `/categories/:id` | Edit a category | Inventory manager |
| DELETE | `/categories/:id` | Archive a category | Inventory manager |
| GET | `/products` | List or search products | All roles |
| GET | `/products/:id` | See one product | All roles |
| POST | `/products` | Add a product | Inventory manager |
| PATCH | `/products/:id` | Edit a product | Inventory manager |
| DELETE | `/products/:id` | Archive a product | Inventory manager |
| POST | `/products/:id/receive` | Add new stock | Inventory employee or manager |
| POST | `/products/:id/adjust` | Fix the stock count | Inventory manager |
| GET | `/stock-movements` | Stock history | Inventory manager |
| GET | `/dashboard/inventory` | Totals and low stock | Inventory manager |

### Selling

| Method | Route | Description | Access |
| --- | --- | --- | --- |
| GET | `/pos` | List cash sessions | Cashier or cashier manager |
| GET | `/pos/:id` | See one session | Cashier or cashier manager |
| POST | `/pos` | Open a session | Cashier or cashier manager |
| POST | `/pos/:id/close` | Close a session | Cashier or cashier manager |
| GET | `/orders` | List orders | Cashier or cashier manager |
| GET | `/orders/:id` | See one order | Cashier or cashier manager |
| POST | `/orders` | Checkout | Cashier or cashier manager |
| GET | `/orders/:id/receipt` | Get the PDF receipt | Cashier or cashier manager |
| DELETE | `/orders/:id` | Archive an order | Cashier manager |

## Folders

| Folder or file | What's inside |
| --- | --- |
| `config/` | Database connection |
| `middleware/` | Token, role and company checks |
| `models/` | Database models |
| `routes/` | All the routes above |
| `utils/` | Money helpers and the PDF receipt |
| `seed.js` | Demo data |
| `server.js` | Starts the app |
