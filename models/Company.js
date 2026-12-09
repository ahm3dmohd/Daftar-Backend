const mongoose = require('mongoose');

const companySchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true
        },
        company_code: {
            type: String,
            required: true,
            unique: true
        },
        owner_name: {
            type: String,
            required: true
        },
        owner_email: {
            type: String,
            required: true
        },
        status: {
            type: String,
            enum: ['pending', 'active', 'suspended', 'archived'],
            default: 'pending'
        },
        address: {
            type: String,
            required: true
        },
        currency: {
            type: String,
            required: true
        },
        receipt_footer: {
            type: String,
            required: true
        },
        logo: {
            type: String
        },
        // last receipt number used, checkout adds 1 to it
        receipt_seq: {
            type: Number,
            default: 0
        }
    }, { timestamps: true });

const Company = mongoose.model('Company', companySchema);
module.exports = Company;

