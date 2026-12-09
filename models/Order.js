const mongoose = require("mongoose");

function isCompleted() {
    return this.status === "completed";
}

const orderSchema = new mongoose.Schema(
    {
        company_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Company",
            required: true,
        },
        session_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "PosSession",
            required: true,
        },
        cashier_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        receipt_number: {
            type: String,
            required: isCompleted,
        },
        status: {
            type: String,
            enum: [
                "pending",
                "processing",
                "review",
                "completed",
                "canceled",
            ],
            default: "pending",
            required: true,
        },
        currency: {
            type: String,
            required: true,
        },
        subtotal: {
            type: Number,
            required: true,
            default: 0,
            min: 0,
        },
        tax_total: {
            type: Number,
            required: true,
            default: 0,
            min: 0,
        },
        total_amount: {
            type: Number,
            required: true,
            default: 0,
            min: 0,
        },
        payment_method: {
            type: String,
            enum: ["cash", "credit_card", "debit_card", "benefit_pay"],
            required: isCompleted,
        },
        change_due: {
            type: Number,
            default: 0,
            min: 0,
        },

        paid_at: {
            type: Date,
            required: isCompleted,
        },

        receipt_footer: {
            type: String,
            default: "",
        },

        checkout_error: {
            type: String,
            default: "",
        },
        is_active: {
            type: Boolean,
            default: true,
        },
        receipt_header: {
            type: String,
            required: isCompleted,
        },
        amount_tendered: {
            type: Number,
            required: isCompleted,
            min: 0,
        },
        order_items: [
            {
                product_id: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "Product",
                    required: true,
                },
                quantity: {
                    type: Number,
                    required: true,
                    min: 1,
                    validate: {
                        validator: Number.isSafeInteger,
                        message: "Quantity must be a whole number.",
                    },
                },
                price: {
                    type: Number,
                    required: true,
                    min: 0,
                },
                name: {
                    type: String,
                    required: true,
                },

                sku: {
                    type: String,
                    required: true,
                },

                tax_rate: {
                    type: Number,
                    required: true,
                    min: 0,
                    max: 100,
                },

                line_subtotal: {
                    type: Number,
                    required: true,
                    min: 0,
                },

                line_tax: {
                    type: Number,
                    required: true,
                    min: 0,
                },

                line_total: {
                    type: Number,
                    required: true,
                    min: 0,
                },
            },
        ],
    },
    { timestamps: true },
);

orderSchema.index(
    { company_id: 1, receipt_number: 1 },
    {
        unique: true,
        partialFilterExpression: {
            receipt_number: { $type: "string" },
        },
    },
);

module.exports = mongoose.model("Order", orderSchema);