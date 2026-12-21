require("dotenv").config();

const dns = require("node:dns");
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

// Real menu names; prices, costs, tax, stock and branch details are demo data.
// References: McDonald's Bahrain, and the KFC/Jasmi's Bahrain delivery menus.
// Three-decimal prices test BHD calculations. Sold-out and archived items test filtering.
const menus = {
  mcdonalds: [
    { category: "BURGER", sku: "BIG-MAC", name: "Big Mac", cost: 1.200, price: 2.555, quantity: 40 },
    { category: "BURGER", sku: "MCROYALE", name: "McRoyale", cost: 1.100, price: 2.450, quantity: 25 },
    { category: "CHICKEN", sku: "MCCHICKEN", name: "McChicken", cost: 0.850, price: 1.850, quantity: 35 },
    { category: "CHICKEN", sku: "SPICY-MCCHICKEN", name: "Spicy McChicken", cost: 0.950, price: 2.150, quantity: 30 },
    { category: "CHICKEN", sku: "NUGGETS-9", name: "Chicken McNuggets", cost: 1.000, price: 2.250, quantity: 20 },
    { category: "SIDE", sku: "FRIES", name: "Small Fries", cost: 0.350, price: 0.955, quantity: 60 },
    { category: "DESSERT", sku: "MCFLURRY-OREO", name: "Oreo McFlurry", cost: 0.500, price: 1.250, quantity: 0 },
    { category: "DRINK", sku: "SPRITE", name: "Sprite Cup", cost: 0.100, price: 0.375, quantity: 80 },
    { category: "BURGER", sku: "DOUBLE-CHEESE", name: "Double Cheeseburger", cost: 0.700, price: 1.650, quantity: 12, active: false },
  ],
  kfc: [
    { category: "CHICKEN", sku: "ZINGER", name: "Zinger Sandwich", cost: 1.000, price: 2.050, quantity: 45 },
    { category: "CHICKEN", sku: "MIGHTY-ZINGER", name: "Mighty Zinger Sandwich", cost: 1.400, price: 2.850, quantity: 30 },
    { category: "CHICKEN", sku: "TWISTER-ORIGINAL", name: "Twister Sandwich - Original", cost: 0.500, price: 1.150, quantity: 40 },
    { category: "CHICKEN", sku: "TWISTER-SPICY", name: "Twister Sandwich - Spicy", cost: 0.550, price: 1.250, quantity: 0 },
    { category: "MEAL", sku: "DINNER", name: "Dinner Meal", cost: 1.750, price: 3.550, quantity: 20 },
    { category: "MEAL", sku: "SUPER-DINNER", name: "Super Dinner Meal", cost: 2.000, price: 3.950, quantity: 15 },
    { category: "SIDE", sku: "FRIES", name: "French Fries", cost: 0.300, price: 0.755, quantity: 60 },
    { category: "SIDE", sku: "COLESLAW", name: "Coleslaw", cost: 0.150, price: 0.450, quantity: 4 },
    { category: "DRINK", sku: "PEPSI", name: "Pepsi", cost: 0.100, price: 0.375, quantity: 90 },
    { category: "CHICKEN", sku: "LOADED-TWISTER", name: "Loaded Twister Original", cost: 0.650, price: 1.350, quantity: 10, active: false },
  ],
  jasmis: [
    { category: "BURGER", sku: "BIG-J", name: 'Big "J" Sandwich', cost: 0.900, price: 1.950, quantity: 35 },
    { category: "BURGER", sku: "DOUBLE-CHEESE", name: "Double Cheeseburger Sandwich", cost: 0.850, price: 1.950, quantity: 25 },
    { category: "BURGER", sku: "MEGA-J", name: 'Mega "J" Sandwich', cost: 1.300, price: 2.755, quantity: 20 },
    { category: "BURGER", sku: "SPECIAL-J", name: 'Special "J" Sandwich', cost: 1.150, price: 2.450, quantity: 15 },
    { category: "CHICKEN", sku: "BIG-J-CHICKEN", name: 'Big "J" Chicken Sandwich', cost: 1.100, price: 2.350, quantity: 30 },
    { category: "SIDE", sku: "J-NUGGETS-6", name: '6 pcs "J" Nuggets', cost: 0.800, price: 1.755, quantity: 25 },
    { category: "SIDE", sku: "FRIES", name: "French Fries", cost: 0.250, price: 0.655, quantity: 5 },
    { category: "MEAL", sku: "BIG-J-MEAL", name: 'Big "J" Meal', cost: 1.300, price: 2.650, quantity: 0 },
    { category: "BURGER", sku: "MUSHROOM-SUPREME", name: "Mushroom Supreme Sandwich", cost: 1.250, price: 2.650, quantity: 10, active: false },
  ],
};

const stores = [
  { code: "MCDONALDS", name: "McDonald's", prefix: "mcdonalds", menu: "mcdonalds", status: "active" },
  { code: "KFC", name: "KFC", prefix: "kfc", menu: "kfc", status: "active" },
  { code: "JASMIS", name: "Jasmi's", prefix: "jasmis", menu: "jasmis", status: "active" },
  // Separate training branches keep the main restaurants usable.
  { code: "KFC_TRAINING", name: "KFC Training - Suspended", prefix: "kfc_training", menu: "kfc", status: "suspended" },
  { code: "JASMIS_TRAINING", name: "Jasmi's Training - Inactive Cashier Role", prefix: "jasmis_training", menu: "jasmis", status: "active", inactiveCashierRole: true },
];

const roleData = [
  { code: "cashier", name: "Cashier" },
  { code: "cashier_manager", name: "Cashier Manager" },
  { code: "inventory_employee", name: "Inventory Employee" },
  { code: "inventory_manager", name: "Inventory Manager" },
];

const staffData = [
  { username: "cashier", name: "Cashier", role: "cashier", pos: true, active: true },
  { username: "cashier_2", name: "Second Cashier", role: "cashier", pos: true, active: true },
  { username: "cashier_manager", name: "Cashier Manager", role: "cashier_manager", pos: true, active: true },
  { username: "inventory", name: "Inventory Employee", role: "inventory_employee", pos: false, active: true },
  { username: "inventory_manager", name: "Inventory Manager", role: "inventory_manager", pos: false, active: true },
  { username: "pos_disabled", name: "Cashier Without POS", role: "cashier", pos: false, active: true },
  { username: "inactive", name: "Inactive Cashier", role: "cashier", pos: true, active: false },
  { username: "no_role", name: "Employee Without Role", role: null, pos: true, active: true },
];

const categoryData = [
  { code: "BURGER", name: "Burgers" },
  { code: "CHICKEN", name: "Chicken & Wraps" },
  { code: "MEAL", name: "Meals" },
  { code: "SIDE", name: "Sides" },
  { code: "DRINK", name: "Drinks" },
  { code: "DESSERT", name: "Desserts" },
];

async function seed() {
  if (!process.env.MONGODB_URI) {
    throw new Error("Set MONGODB_URI in .env first.");
  }
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Connected to database:", mongoose.connection.name);

    // --reset clears ALL project data, including existing users and sales.
    if (process.argv.includes("--reset")) {
      console.log("Clearing old project data...");
      await Order.deleteMany({});
      await PosSession.deleteMany({});
      await StockMovement.deleteMany({});
      await Product.deleteMany({});
      await Category.deleteMany({});
      await User.deleteMany({});
      await Role.deleteMany({});
      await Company.deleteMany({});
    }

    const hashedPassword = await bcrypt.hash("admin", 12);
    for (const username of ["testadmin", "testadminnopos"]) {
      const existing = await User.findOne({ username, company_id: null });
      if (existing && !existing.is_superuser) {
        throw new Error(username + " already belongs to a non-admin account.");
      }
      if (!existing) {
        await User.create({
          username,
          hashedPassword,
          first_name: "Platform",
          last_name: "Admin",
          email: username + "@daftar.test",
          company_id: null,
          role: null,
          is_superuser: true,
          is_active: true,
          pos_enabled: username === "testadmin",
        });
      }
    }

    for (const store of stores) {
      let company = await Company.findOne({ company_code: store.code });
      if (!company) {
        company = await Company.create({
          name: store.name,
          company_code: store.code,
          owner_name: store.name + " Demo Manager",
          owner_email: store.prefix + "_manager@daftar.test",
          status: store.status,
          address: "Manama, Bahrain - Demo Branch",
          currency: "BHD",
          receipt_footer: "Thank you for visiting " + store.name,
          logo: "",
        });
      }

      const roles = {};
      for (const item of roleData) {
        let role = await Role.findOne({ company_id: company._id, code: item.code });
        if (!role) {
          role = await Role.create({
            company_id: company._id,
            name: item.name,
            code: item.code,
            is_active: !(store.inactiveCashierRole && item.code === "cashier"),
          });
        }
        roles[item.code] = role._id;
      }

      const users = {};
      for (const item of staffData) {
        const username = store.prefix + "_" + item.username;
        let user = await User.findOne({ company_id: company._id, username });
        if (!user) {
          user = await User.create({
            company_id: company._id,
            username,
            first_name: store.name,
            last_name: item.name,
            email: username + "@daftar.test",
            hashedPassword,
            role: item.role ? roles[item.role] : null,
            is_superuser: false,
            is_active: item.active,
            pos_enabled: item.pos,
          });
        }
        users[item.username] = user;
      }

      const menu = menus[store.menu];
      const categories = {};
      for (const item of categoryData) {
        if (!menu.some(product => product.category === item.code)) continue;
        let category = await Category.findOne({ company_id: company._id, code: item.code });
        if (!category) {
          category = await Category.create({
            company_id: company._id,
            name: item.name,
            code: item.code,
            is_active: true,
          });
        }
        categories[item.code] = category._id;
      }

      for (const item of menu) {
        const existing = await Product.findOne({ company_id: company._id, sku: item.sku });
        if (existing) continue;
        const product = await Product.create({
          company_id: company._id,
          category_id: categories[item.category],
          sku: item.sku,
          name: item.name,
          cost: item.cost,
          price: item.price,
          quantity: item.quantity,
          reorder_level: 5,
          tax_rate: 10,
          is_active: item.active !== false,
        });
        if (product.quantity > 0) {
          await StockMovement.create({
            company_id: company._id,
            product_id: product._id,
            performed_by: users.inventory_manager._id,
            kind: "receipt",
            quantity_delta: product.quantity,
            reason: "Opening restaurant demo stock",
          });
        }
      }

      console.log("Ready: " + company.name);
      console.table(staffData.map(item => ({
        username: store.prefix + "_" + item.username,
        role: item.role || "No role",
        active: item.active,
        pos: item.pos,
      })));
    }
    console.log("New accounts use password: admin");
    console.log("Platform accounts: testadmin, testadminnopos");
    console.log("Prices are demo data. Existing records stay unchanged on rerun.");
    console.log("Seed finished.");
  } finally {
    await mongoose.disconnect();
  }
}

seed().catch(function (error) {
  console.error(error.message);
  process.exitCode = 1;
});
