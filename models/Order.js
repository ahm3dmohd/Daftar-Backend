const moongoose = require('mongoose');

const OrderSchema = new moongoose.Schema({
    company_id: {
        type: moongoose.Schema.Types.ObjectId,
        ref: 'Company',
        required: true
    },
    session_id: {
        type: moongoose.Schema.Types.ObjectId,
        ref: 'PosSession',
        required: true
    },
    cashier_id: {
        type: moongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    receipt_number: {
        type: String,
        required: true
    },
    status: {
        type: String,
        enum: ['pending', 'completed', 'canceled'],
        required: true
    },
    currency: {
        type: String,
        required: true
    },
    subtotal: {
        type: Number,
        required: true
    },
    tax_total: {
        type: Number,
        required: true
    },
    total_amount: {
        type: Number,
        required: true
    },
    payment_method: {
        type: String,
        enum: ['cash', 'credit_card', 'debit_card', 'benefit_pay'],
        required: true
    },
    receipt_header: {
        type: String,
        required: true
    },
    amount_tendered: {
        type: Number,
        required: true
    },
    order_items: [
        {
            product_id: {
                type: moongoose.Schema.Types.ObjectId,
                ref: 'Product',
                required: true
            },
            quantity: {
                type: Number,
                required: true
            },
            price: {
                type: Number,
                required: true
            }
        }
    ]
}, { timestamps: true });

const Order = moongoose.model('Order', OrderSchema);

module.exports = Order;