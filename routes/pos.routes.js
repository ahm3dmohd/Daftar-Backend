const express = require('express');
const router = express.Router();
const PosSession = require('../models/PosSession');

router.get('/', async (req, res) => {
    try {
        const sessions = await PosSession.find();
        res.json(sessions).status(200);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/:id', async (req, res) => {
    try {
        const session = await PosSession.findById(req.params.id);
        if (!session) {
            return res.status(404).json({ error: 'Session not found' });
        }
        res.json(session).status(200);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.post('/', async (req, res) => {
    try{
        const newSession = await PosSession.create({ ...req.body, status: 'opened' });
        res.json(newSession).status(201);
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.patch('/:id/close', async (req, res) => {
    try {
        const session = await PosSession.findByIdAndUpdate(req.params.id, { status: 'closed' }, { new: true });
        if (!session) {
            return res.status(404).json({ error: 'Session not found' });
        }
        res.json(session).status(200);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


module.exports = router;

