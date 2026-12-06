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
            required: true,
            
        },
        status: {
            type: String,
            enum: ['active', 'inactive'],
            default: 'active'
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
            type: String,
            required: true
        }
    }, { timestamps: true });

const Company = mongoose.model('Company', companySchema);
module.exports = Company;

