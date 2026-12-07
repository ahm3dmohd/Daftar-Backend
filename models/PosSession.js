const mongoose = require("mongoose");

function isClosed() {
    return this.status === "closed";
}

const posSessionSchema = new mongoose.Schema(
    {
        company_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Company",
            required: true,
        },
        open_by_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        close_by_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: isClosed,
        },
        status: {
            type: String,
            enum: ["opened", "closed"],
            default: "opened",
            required: true,
        },
        opening_cash: {
            type: Number,
            required: true,
            min: 0,
        },
        closing_cash: {
            type: Number,
            required: isClosed,
            min: 0,
        },
        opened_at: {
            type: Date,
            default: Date.now,
            required: true,
        },
        closed_at: {
            type: Date,
            required: isClosed,
        },
        expected_cash: {
            type: Number,
            required: isClosed,
            min: 0,
        },

        cash_difference: {
            type: Number,
            required: isClosed,
        },
    },
    { timestamps: true },
);

posSessionSchema.index(
    { company_id: 1, open_by_id: 1 },
    {
        unique: true,
        partialFilterExpression: { status: "opened" },
    },
);

module.exports = mongoose.model("PosSession", posSessionSchema);