const moongoose = require('mongoose');

const PosSessionSchema = new moongoose.Schema({
    company_id: {
        type: moongoose.Schema.Types.ObjectId,
        ref: 'Company',
        required: true
    },
    open_by_id:{
        type: moongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    close_by_id:{
        type: moongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    status: {
        type: String,
        enum: ['open', 'in_progress', 'closed'],
        required: true
    },
    opening_cash: {
        type: Number,
        required: true
    },
    closing_cash: {
        type: Number,
        required: true
    },
    opend_at:{
        type: Date,
        required: true
    },
    closed_at:{
        type: Date,
        required: true
    }

}, { timestamps: true });

module.exports = moongoose.model('PosSession', PosSessionSchema);