const router = require("express").Router();
const PosSession = require("../models/PosSession");
const Order = require("../models/Order");
const verifyToken = require("../middleware/verifyToken");
const loadUser = require("../middleware/loadUser");
const requireCompany = require("../middleware/requireCompany");
const requirePosAccess = require("../middleware/requirePosAccess");
router.use(verifyToken, loadUser, requireCompany, requirePosAccess);

router.get("/", async function (req, res) {
    try {
        const filter = { company_id: req.companyId };

        if (!req.user.is_superuser && req.user.role.code !== "cashier_manager") {
            filter.open_by_id = req.user._id;
        }

        const sessions = await PosSession.find(filter);
        res.status(200).json(sessions);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

router.get("/:id", async function (req, res) {
    try {
        const till = await PosSession.findById(req.params.id);

        if (!till || String(till.company_id) !== String(req.companyId)) {
            return res.status(400).json({ message: "Session not found." });
        }

        if (
            !req.user.is_superuser &&
            req.user.role.code !== "cashier_manager" &&
            String(till.open_by_id) !== String(req.user._id)
        ) {
            return res.status(400).json({ message: "This is not your session." });
        }

        res.status(200).json(till);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

router.post("/", async function (req, res) {
    try {
        const { opening_cash } = req.body;

        const existing = await PosSession.find({
            company_id: req.companyId,
            open_by_id: req.user._id,
            status: "opened",
        });

        if (existing.length) {
            return res.status(400).json({
                message: "You already have an open session.",
            });
        }

        const till = await PosSession.create({
            company_id: req.companyId,
            open_by_id: req.user._id,
            opening_cash: opening_cash,
            status: "opened",
            opend_at: new Date(),
        });

        res.status(201).json(till);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

router.post("/:id/close", async function (req, res) {
    try {
        const { closing_cash } = req.body;
        const till = await PosSession.findById(req.params.id);

        if (
            !till ||
            till.status !== "opened" ||
            String(till.company_id) !== String(req.companyId) ||
            String(till.open_by_id) !== String(req.user._id)
        ) {
            return res.status(400).json({
                message: "Your open session was not found.",
            });
        }

        const orders = await Order.find({
            company_id: req.companyId,
            session_id: till._id,
            status: "completed",
            payment_method: "cash",
        });

        let expected = Math.round(till.opening_cash * 100);

        for (let i = 0; i < orders.length; i++) {
            expected += Math.round(orders[i].total_amount * 100);
        }

        const counted = Math.round(closing_cash * 100);

        const closed = await PosSession.findByIdAndUpdate(
            till._id,
            {
                status: "closed",
                close_by_id: req.user._id,
                closed_at: new Date(),
                closing_cash: closing_cash,
                expected_cash: expected / 100,
                cash_difference: (counted - expected) / 100,
            },
            { new: true, runValidators: true },
        );

        res.status(200).json(closed);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

module.exports = router;