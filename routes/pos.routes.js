const router = require("express").Router();
const PosSession = require("../models/PosSession");
const Order = require("../models/Order");
const verifyToken = require("../middleware/verifyToken");
const loadUser = require("../middleware/loadUser");
const requireCompany = require("../middleware/requireCompany");
const requirePosAccess = require("../middleware/requirePosAccess");
const validateObjectId = require("../middleware/validateObjectId");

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
            opening_cash: req.body.opening_cash,
            status: "opened",
            opened_at: new Date(),
        });

        res.status(201).json(till);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

router.post("/:id/close", validateObjectId, async function (req, res) {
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

        let expected = Math.round(till.opening_cash * 100);
        for (const order of orders) {
            expected += Math.round(order.total_amount * 100);
        }
        const counted = Math.round(Number(req.body.closing_cash) * 100);

        till.status = "closed";
        till.close_by_id = req.user._id;
        till.closed_at = new Date();
        till.closing_cash = req.body.closing_cash;
        till.expected_cash = expected / 100;
        till.cash_difference = (counted - expected) / 100;

        await till.save();
        res.status(200).json(till);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

module.exports = router;
