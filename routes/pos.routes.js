const router = require("express").Router();
const PosSession = require("../models/PosSession");
const Order = require("../models/Order");
const verifyToken = require("../middleware/verifyToken");
const loadUser = require("../middleware/loadUser");
const requireCompany = require("../middleware/requireCompany");
const requirePosAccess = require("../middleware/requirePosAccess");
const validateObjectId = require("../middleware/validateObjectId");
const { getCurrencyDigits, validCash } = require("../utils/money");

router.use(verifyToken, loadUser, requireCompany, requirePosAccess);

// cashiers only see their own sessions, managers and admin see all
function sessionFilter(req) {
    const filter = { company_id: req.companyId };
    if (!req.user.is_superuser && req.user.role.code !== "cashier_manager") {
        filter.open_by_id = req.user._id;
    }
    return filter;
}

router.get("/", async function (req, res) {
    try {
        const sessions = await PosSession.find(sessionFilter(req)).sort({ opened_at: -1 });
        res.status(200).json(sessions);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Internal Server Error" });
    }
});

router.get("/:id", validateObjectId, async function (req, res) {
    try {
        const till = await PosSession.findOne({ ...sessionFilter(req), _id: req.params.id });
        if (!till) {
            return res.status(404).json({ message: "Session not found." });
        }
        res.status(200).json(till);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Internal Server Error" });
    }
});

router.post("/", async function (req, res) {
    const { opening_cash } = req.body;
    if (!validCash(opening_cash, req.company.currency)) {
        return res.status(400).json({ message: "Enter a valid opening cash amount." });
    }

    try {
        // one open session per cashier
        const existing = await PosSession.findOne({
            company_id: req.companyId,
            open_by_id: req.user._id,
            status: "opened",
        });
        if (existing) {
            return res.status(400).json({ message: "You already have an open session." });
        }

        const till = await PosSession.create({
            company_id: req.companyId,
            open_by_id: req.user._id,
            opening_cash: Number(opening_cash),
            status: "opened",
            opened_at: new Date(),
        });

        res.status(201).json(till);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

router.post("/:id/close", validateObjectId, async function (req, res) {
    const { closing_cash } = req.body;
    if (!validCash(closing_cash, req.company.currency)) {
        return res.status(400).json({ message: "Enter a valid closing cash amount." });
    }

    try {
        // only the cashier who opened it, a cashier manager or the admin can close it
        const till = await PosSession.findOne({ ...sessionFilter(req), _id: req.params.id, status: "opened" });
        if (!till) {
            return res.status(404).json({ message: "Open session not found." });
        }

        // cash in the drawer should be opening cash + all cash sales
        const orders = await Order.find({
            company_id: req.companyId,
            session_id: till._id,
            status: "completed",
            payment_method: "cash",
        });

        const factor = 10 ** getCurrencyDigits(req.company.currency);
        let expected = Math.round(till.opening_cash * factor);
        for (const order of orders) {
            expected += Math.round(order.total_amount * factor);
        }
        const counted = Math.round(Number(closing_cash) * factor);

        // Checkout changes __v. Close only if no sale changed the till while we counted.
        const closedTill = await PosSession.findOneAndUpdate(
            { ...sessionFilter(req), _id: till._id, status: "opened", __v: till.__v },
            {
                $set: {
                    status: "closed",
                    close_by_id: req.user._id,
                    closed_at: new Date(),
                    closing_cash: Number(closing_cash),
                    expected_cash: expected / factor,
                    cash_difference: (counted - expected) / factor,
                },
                $inc: { __v: 1 },
            },
            { returnDocument: "after", runValidators: true },
        );
        if (!closedTill) {
            return res.status(400).json({ message: "The till changed during closing. Please try again." });
        }

        res.status(200).json(closedTill);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

module.exports = router;
