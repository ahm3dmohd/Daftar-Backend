require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const Company = require("./models/Company");
const Role = require("./models/Role");
const User = require("./models/User");
const Category = require("./models/Category");
const Product = require("./models/Product");
const StockMovement = require("./models/StockMovement");
const Order = require("./models/Order");
const PosSession = require("./models/PosSession");

// every seeded user gets this password
const PASSWORD = "password123";

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("Connected to", mongoose.connection.name);

  // WARNING: this wipes these collections, only run it on your dev database
  await Order.deleteMany({});
  await PosSession.deleteMany({});
  await StockMovement.deleteMany({});
  await Product.deleteMany({});
  await Category.deleteMany({});
  await User.deleteMany({});
  await Role.deleteMany({});
  await Company.deleteMany({});

  const company = await Company.create({
    name: "Daftar Demo Store",
    company_code: "DEMO",
    owner_name: "Demo Owner",
    owner_email: "owner@demo.com",
    status: "active",
    address: "Riyadh, Saudi Arabia",
    currency: "SAR",
    receipt_footer: "Thank you for shopping with us!",
    logo: "https://placehold.co/200x200?text=Daftar"
  });

  // the 4 fixed roles every company has
  const roles = await Role.insertMany([
    { company_id: company._id, name: "Cashier", code: "cashier" },
    { company_id: company._id, name: "Cashier Manager", code: "cashier_manager" },
    { company_id: company._id, name: "Inventory Employee", code: "inventory_employee" },
    { company_id: company._id, name: "Inventory Manager", code: "inventory_manager" }
  ]);

  // find a role by its code, e.g. roleId("cashier")
  const roleId = (code) => roles.find((role) => role.code === code)._id;

  const hashedPassword = await bcrypt.hash(PASSWORD, 12);

  const users = await User.insertMany([
    // platform admin has no company and no role
    { username: "admin", first_name: "Platform", last_name: "Admin", email: "admin@daftar.com", hashedPassword, is_superuser: true, pos_enabled: true },
    { username: "cashier", first_name: "Sara", last_name: "Cashier", email: "cashier@demo.com", hashedPassword, company_id: company._id, role: roleId("cashier"), pos_enabled: true },
    { username: "cashiermanager", first_name: "Omar", last_name: "Manager", email: "cashiermanager@demo.com", hashedPassword, company_id: company._id, role: roleId("cashier_manager"), pos_enabled: true },
    { username: "inventory", first_name: "Khalid", last_name: "Stock", email: "inventory@demo.com", hashedPassword, company_id: company._id, role: roleId("inventory_employee") },
    { username: "inventorymanager", first_name: "Noura", last_name: "Stock", email: "inventorymanager@demo.com", hashedPassword, company_id: company._id, role: roleId("inventory_manager") }
  ]);

  const inventoryManager = users.find((user) => user.username === "inventorymanager");

  const categories = await Category.insertMany([
    { company_id: company._id, name: "Drinks", code: "DRK" },
    { company_id: company._id, name: "Snacks", code: "SNK" },
    { company_id: company._id, name: "Dairy", code: "DRY" }
  ]);

  const categoryId = (code) => categories.find((category) => category.code === code)._id;

  const products = await Product.insertMany([
    { company_id: company._id, category_id: categoryId("DRK"), sku: "DRK-001", name: "Water 600ml", cost: 0.5, price: 1, quantity: 120, reorder_level: 24 },
    { company_id: company._id, category_id: categoryId("DRK"), sku: "DRK-002", name: "Orange Juice 1L", cost: 4.25, price: 7.5, quantity: 30, reorder_level: 10 },
    { company_id: company._id, category_id: categoryId("DRK"), sku: "DRK-003", name: "Cola Can", cost: 1.2, price: 2.5, quantity: 8, reorder_level: 12 },
    { company_id: company._id, category_id: categoryId("SNK"), sku: "SNK-001", name: "Potato Chips", cost: 1.75, price: 3, quantity: 45, reorder_level: 10 },
    { company_id: company._id, category_id: categoryId("SNK"), sku: "SNK-002", name: "Chocolate Bar", cost: 2, price: 3.5, quantity: 4, reorder_level: 10 },
    { company_id: company._id, category_id: categoryId("DRY"), sku: "DRY-001", name: "Fresh Milk 1L", cost: 4.5, price: 6.75, quantity: 20, reorder_level: 8 },
    { company_id: company._id, category_id: categoryId("DRY"), sku: "DRY-002", name: "Laban 500ml", cost: 1.8, price: 3.25, quantity: 0, reorder_level: 6 }
  ]);

  // starting stock gets a history record too, so the numbers add up
  const movements = products
    .filter((product) => product.quantity > 0)
    .map((product) => ({
      company_id: company._id,
      product_id: product._id,
      performed_by: inventoryManager._id,
      kind: "receipt",
      quantity_delta: product.quantity,
      reason: "Opening stock"
    }));
  await StockMovement.insertMany(movements);

  console.log(`Seeded 1 company, ${roles.length} roles, ${users.length} users, ${categories.length} categories, ${products.length} products.`);
  console.log(`Log in with any username (admin, cashier, cashiermanager, inventory, inventorymanager) and password "${PASSWORD}".`);

  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
