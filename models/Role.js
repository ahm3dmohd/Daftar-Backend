const mongoose = require('mongoose');

const companySchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true
        },
        code: {
            type: String,
            required: true,
            unique: true
        },
        company_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Company",
        },
        is_active: {
            type: Boolean,
            default: true
        }}, { timestamps: true });

const Role = mongoose.model('Role', companySchema);
module.exports = Role;