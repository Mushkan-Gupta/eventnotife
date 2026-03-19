// Feature: campus-event-hub-features — Event routes tests
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const request = require('supertest');
const express = require('express');
const eventRoutes = require('./eventRoutes');
const Event = require('../models/Event');

let mongod, app;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  app = express();
  app.use(express.json());
  app.use('/events', eventRoutes);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

afterEach(async () => {
  await Event.deleteMany({});
});

const makeEvent = (offsetStartHrs = 1, offsetEndHrs = 2, extra = {}) => ({
  title: 'Campus Talk',
  description: 'A talk',
  venue: 'Hall A',
  startDate: new Date(Date.now() + offsetStartHrs * 3_600_000),
  endDate: new Date(Date.now() + offsetEndHrs * 3_600_000),
  maxParticipants: 30,
  ...extra,
});

describe('GET /events — Requirement 6.1', () => {
  test('returns empty list when no events', async () => {
    const res = await request(app).get('/events');
    expect(res.status).toBe(200);
    expect(res.body.events).toEqual([]);
    expect(res.body.total).toBe(0);
  });

  test('returns events sorted by startDate ascending', async () => {
    await Event.create(makeEvent(5, 6));
    await Event.create(makeEvent(1, 2));
    await Event.create(makeEvent(3, 4));
    const res = await request(app).get('/events');
    expect(res.status).toBe(200);
    const dates = res.body.events.map(e => new Date(e.startDate).getTime());
    expect(dates).toEqual([...dates].sort((a, b) => a - b));
  });

  test('paginates correctly with page and limit params', async () => {
    for (let i = 1; i <= 5; i++) await Event.create(makeEvent(i, i + 1));
    const res = await request(app).get('/events?page=1&limit=2');
    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(2);
    expect(res.body.total).toBe(5);
    expect(res.body.pages).toBe(3);
  });

  test('includes status virtual in response', async () => {
    await Event.create(makeEvent(1, 2));
    const res = await request(app).get('/events');
    expect(res.body.events[0].status).toBe('upcoming');
  });
});

describe('POST /events/create — Requirement 2', () => {
  test('2.1 creates event and returns 201 with the event object', async () => {
    const res = await request(app).post('/events/create').send(makeEvent());
    expect(res.status).toBe(201);
    expect(res.body._id).toBeDefined();
    expect(res.body.title).toBe('Campus Talk');
  });

  test('2.2 returns 400 when required fields are missing', async () => {
    const res = await request(app).post('/events/create').send({ title: 'Incomplete' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  test('1.3 returns 400 when endDate <= startDate', async () => {
    const start = new Date(Date.now() + 3_600_000);
    const res = await request(app).post('/events/create').send({
      ...makeEvent(), startDate: start, endDate: start,
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/endDate must be after startDate/);
  });
});

describe('GET /events/:id — Requirement 3.4', () => {
  test('returns the event by id with status', async () => {
    const event = await Event.create(makeEvent());
    const res = await request(app).get(`/events/${event._id}`);
    expect(res.status).toBe(200);
    expect(res.body._id).toBe(event._id.toString());
    expect(res.body.status).toBeDefined();
  });

  test('returns 404 for unknown id', async () => {
    const fakeId = new mongoose.Types.ObjectId();
    const res = await request(app).get(`/events/${fakeId}`);
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Event not found');
  });
});

describe('DELETE /events/:id', () => {
  test('deletes an existing event', async () => {
    const event = await Event.create(makeEvent());
    const res = await request(app).delete(`/events/${event._id}`);
    expect(res.status).toBe(200);
    const found = await Event.findById(event._id);
    expect(found).toBeNull();
  });
});
