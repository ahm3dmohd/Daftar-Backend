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
    // money is saved in halalas (12.50 SAR = 1250) so we never get decimal mistakes
    cost_minor: {
      type: Number,
      required: true,
      min: 0,
      validate: { validator: Number.isInteger, message: "cost_minor must be a whole number" }
    },
    price_minor: {
      type: Number,
      required: true,
      min: 0,
      validate: { validator: Number.isInteger, message: "price_minor must be a whole number" }
    },
    // tax in basis points: 15% = 1500
    tax_rate_bps: {
      type: Number,
      default: 1500,
      min: 0,
      max: 10000,
      validate: { validator: Number.isInteger, message: "tax_rate_bps must be a whole number" }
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
