const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    company_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true
    },
    category_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true
    },
    sku: {
      type: String,
      required: true,
      trim: true,
      uppercase: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    // prices in SAR with decimals, like 12.50
    cost: {
      type: Number,
      required: true,
      min: 0
    },
    price: {
      type: Number,
      required: true,
      min: 0
    },
    // tax as a percent, 15 means 15%
    tax_rate: {
      type: Number,
      default: 15,
      min: 0,
      max: 100
    },
    // only the receive / adjust stock routes and checkout change this
    quantity: {
      type: Number,
      default: 0,
      min: 0,
      validate: { validator: Number.isInteger, message: "quantity must be a whole number" }
    },
    // show a low stock alert when quantity is at or below this
    reorder_level: {
      type: Number,
      default: 5,
      min: 0,
      validate: { validator: Number.isInteger, message: "reorder_level must be a whole number" }
    },
    is_active: {
      type: Boolean,
      default: true
    }
  },
  { timestamps: true }
);

// sku is unique inside one company
productSchema.index({ company_id: 1, sku: 1 }, { unique: true });

const Product = mongoose.model("Product", productSchema);
module.exports = Product;
