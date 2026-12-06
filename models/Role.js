const mongoose = require('mongoose');

const roleSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true
        },
        code: {
            type: String,
            required: true
        },
        company_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Company",
            required: true
        },
        is_active: {
            type: Boolean,
            default: true
        }
    }, { timestamps: true });

// Every company has the same 4 role codes, so a code only has to be unique inside one company
roleSchema.index({ company_id: 1, code: 1 }, { unique: true });

const Role = mongoose.model('Role', roleSchema);
module.exports = Role;
