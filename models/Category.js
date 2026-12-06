const mongoose = require("mongoose");

const categorySchema = new mongoose.Schema(
  {
    company_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true
    },
    // we archive categories instead of deleting them
    is_active: {
      type: Boolean,
      default: true
    }
  },
  { timestamps: true }
);

// name and code must be unique inside one company (two companies can both have "Drinks")
categorySchema.index({ company_id: 1, name: 1 }, { unique: true });
categorySchema.index({ company_id: 1, code: 1 }, { unique: true });

const Category = mongoose.model("Category", categorySchema);
module.exports = Category;
