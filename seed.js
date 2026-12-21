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

const stores = [
  {
    code: "TEST_A",
    name: "Role Test A",
    prefix: "A",
    status: "active",
  },
  {
    code: "TEST_B",
    name: "Role Test B",
    prefix: "B",
    status: "active",
  },
  {
    code: "TEST_ROLE",
    name: "Role Test Inactive Role",
    prefix: "R",
    status: "active",
  },
  {
    code: "TEST_SUSPENDED",
    name: "Role Test Suspended",
    prefix: "S",
    status: "suspended",
  },
];

const roleData = [
  { code: "cashier", name: "Cashier" },
  { code: "cashier_manager", name: "Cashier Manager" },
  { code: "inventory_employee", name: "Inventory Employee" },
  { code: "inventory_manager", name: "Inventory Manager" },
];

const staffData = [
  { username: "cashier", role: "cashier", pos: true, active: true },
  { username: "cashier2", role: "cashier", pos: true, active: true },
  {
    username: "cashiermanager",
    role: "cashier_manager",
    pos: true,
    active: true,
  },
  {
    username: "inventory",
    role: "inventory_employee",
    pos: false,
    active: true,
  },
  {
    username: "inventorymanager",
    role: "inventory_manager",
    pos: false,
    active: true,
  },
  { username: "posdisabled", role: "cashier", pos: false, active: true },
  { username: "inactive", role: "cashier", pos: true, active: false },
  { username: "norole", role: null, pos: true, active: true },
];

const productData = [
  {
    category: "DRK",
    sku: "DRK-001",
    name: "Water 600ml",
    cost: 0.1,
    price: 0.25,
    quantity: 20,
    tax_rate: 0,
    active: true,
  },
  {
    category: "DRK",
    sku: "DRK-002",
    name: "Orange Juice",
    cost: 0.5,
    price: 1,
    quantity: 4,
    tax_rate: 0,
    active: true,
  },
  {
    category: "DRK",
    sku: "DRK-003",
    name: "Cola Can",
    cost: 0.25,
    price: 0.75,
    quantity: 0,
    tax_rate: 0,
    active: true,
  },
  {
    category: "SNK",
    sku: "SNK-001",
    name: "Potato Chips",
    cost: 0.2,
    price: 0.5,
    quantity: 15,
    tax_rate: 0,
    active: true,
  },
  {
    category: "SNK",
    sku: "SNK-002",
    name: "Chocolate Bar",
    cost: 0.3,
    price: 0.6,
    quantity: 10,
    tax_rate: 10,
    active: true,
  },
  {
    category: "SNK",
    sku: "SNK-003",
    name: "Archived Biscuits",
    cost: 0.2,
    price: 0.4,
    quantity: 8,
    tax_rate: 0,
    active: false,
  },
];

async function seed() {
  if (!process.env.MONGODB_URI) {
    throw new Error("Set MONGODB_URI in .env first.");
  }

  dns.setServers(["8.8.8.8", "1.1.1.1"]);

  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const hashedPassword = await bcrypt.hash("admin", 12);

    // Separate test admins, without changing your existing admin account.
    for (const username of ["testadmin", "testadminnopos"]) {
      const existing = await User.findOne({
        username,
        company_id: null,
      });

      if (existing && !existing.is_superuser) {
        throw new Error(
          username + " already belongs to a non-admin account."
        );
      }

      if (!existing) {
        await User.create({
          username,
          hashedPassword,
          first_name: "Platform",
          last_name: "Tester",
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
      let company = await Company.findOne({
        company_code: store.code,
      });

      if (!company) {
        company = await Company.create({
          name: store.name,
          company_code: store.code,
          owner_name: "Test Owner",
          owner_email: "owner@" + store.code.toLowerCase() + ".daftar.test",
          status: store.status,
          address: "Test address",
          currency: "BHD",
          receipt_footer: "Thank you from " + store.name,
          logo: "",
        });
      }

      const roles = {};

      for (const item of roleData) {
        let role = await Role.findOne({
          company_id: company._id,
          code: item.code,
        });

        if (!role) {
          role = await Role.create({
            company_id: company._id,
            name: item.name,
            code: item.code,
            is_active: !(
              store.code === "TEST_ROLE" &&
              item.code === "cashier"
            ),
          });
        }

        roles[item.code] = role._id;
      }

      const users = {};

      for (const item of staffData) {
        let user = await User.findOne({
          company_id: company._id,
          username: item.username,
        });

        if (!user) {
          user = await User.create({
            company_id: company._id,
            username: item.username,
            first_name: store.prefix,
            last_name: item.username,
            email:
              item.username +
              "@" +
              store.code.toLowerCase() +
              ".daftar.test",
            hashedPassword,
            role: item.role ? roles[item.role] : null,
            is_superuser: false,
            is_active: item.active,
            pos_enabled: item.pos,
          });
        }

        users[item.username] = user;
      }

      const categories = {};

      for (const item of [
        { code: "DRK", name: "Drinks" },
        { code: "SNK", name: "Snacks" },
      ]) {
        let category = await Category.findOne({
          company_id: company._id,
          code: item.code,
        });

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

      for (const item of productData) {
        const existing = await Product.findOne({
          company_id: company._id,
          sku: item.sku,
        });

        if (existing) continue;

        const product = await Product.create({
          company_id: company._id,
          category_id: categories[item.category],
          sku: item.sku,
          name: store.prefix + " - " + item.name,
          cost: item.cost,
          price: item.price,
          quantity: item.quantity,
          reorder_level: 5,
          tax_rate: item.tax_rate,
          is_active: item.active,
        });

        if (product.quantity > 0) {
          await StockMovement.create({
            company_id: company._id,
            product_id: product._id,
            performed_by: users.inventorymanager._id,
            kind: "receipt",
            quantity_delta: product.quantity,
            reason: "Opening test stock",
          });
        }
      }

      console.log("Ready: " + company.name);
    }

    console.log("Test seed complete. New test accounts use password: admin");
    console.log("Platform usernames: testadmin, testadminnopos");
    console.log(
      "Existing records, stock, orders and receipt counters were preserved."
    );
  } finally {
    await mongoose.disconnect();
  }
}

seed().catch(function (error) {
  console.error(error.message);
  process.exitCode = 1;
});