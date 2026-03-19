const express = require("express");
const router = express.Router();
const Event = require("../models/Event");
const { authenticate, requireRole } = require("../middleware/auth");

const LIST_SELECT = 'title description venue startDate endDate maxParticipants approvalStatus';

function addStatus(event) {
  const now = new Date();
  const start = new Date(event.startDate);
  const end = new Date(event.endDate);
  event.status = now < start ? 'upcoming' : now > end ? 'past' : 'running';
  return event;
}

router.get("/", async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const skip = (page - 1) * limit;
    const filter = req.query.pending === 'true' ? { approvalStatus: 'pending' } : {};

    const [rawEvents, total] = await Promise.all([
      Event.find(filter).select(LIST_SELECT).sort({ startDate: 1 }).skip(skip).limit(limit).lean(),
      Event.countDocuments(filter)
    ]);
    const events = rawEvents.map(addStatus);

    res.set("Cache-Control", "public, max-age=30");
    res.json({ events, page, limit, total, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/create", async (req, res) => {
  try {
    const event = new Event(req.body);
    await event.save();
    res.status(201).json(event.toJSON());
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Admin route must be before /:id to avoid being matched as an id param
router.get("/admin", authenticate, requireRole(['admin']), async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const skip = (page - 1) * limit;
    const statusFilter = req.query.status || 'pending';
    const filter = { approvalStatus: statusFilter };

    const [events, total] = await Promise.all([
      Event.find(filter).select(LIST_SELECT).sort({ startDate: 1 }).skip(skip).limit(limit).lean(),
      Event.countDocuments(filter)
    ]);

    res.json({ events: events.map(addStatus), page, limit, total, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const event = await Event.findById(req.params.id).lean();
    if (!event) return res.status(404).json({ error: "Event not found" });
    res.json(addStatus(event));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    await Event.findByIdAndDelete(req.params.id);
    res.json({ message: "Event deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/:id/approve", authenticate, requireRole(['admin']), async (req, res) => {
  try {
    const event = await Event.findOneAndUpdate(
      { _id: req.params.id, approvalStatus: 'pending' },
      { approvalStatus: 'approved', approvedBy: req.user.userId },
      { new: true }
    ).lean({ virtuals: true });
    if (!event) return res.status(404).json({ error: "Event not found or not pending" });
    res.json({ message: "Event approved", event });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/:id/reject", authenticate, requireRole(['admin']), async (req, res) => {
  try {
    const event = await Event.findOneAndUpdate(
      { _id: req.params.id, approvalStatus: 'pending' },
      { approvalStatus: 'rejected' },
      { new: true }
    ).lean({ virtuals: true });
    if (!event) return res.status(404).json({ error: "Event not found or not pending" });
    res.json({ message: "Event rejected", event });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
