const mongoose = require("mongoose");

const stockMovementSchema = new mongoose.Schema(
  {
    company_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true
    },
    product_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true
    },
    // only filled when the movement comes from a sale
    order_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order"
    },
    performed_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    kind: {
      type: String,
      enum: ["receipt", "sale", "adjustment"],
      required: true
    },
    // positive adds stock, negative removes stock
    quantity_delta: {
      type: Number,
      required: true,
      validate: {
        validator: (value) => Number.isInteger(value) && value !== 0,
        message: "quantity_delta must be a whole number and not 0"
      }
    },
    reason: {
      type: String,
      trim: true
    }
  },
  { timestamps: true }
);

// history page lists newest movements first for one company
stockMovementSchema.index({ company_id: 1, createdAt: -1 });
stockMovementSchema.index({ company_id: 1, product_id: 1 });

const StockMovement = mongoose.model("StockMovement", stockMovementSchema);
module.exports = StockMovement;
