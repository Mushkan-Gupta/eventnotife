// Feature: campus-event-hub-features — Registration routes tests (Property 5: registration round-trip)
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const request = require('supertest');
const express = require('express');
const registrationRoutes = require('./registrationRoutes');
const Registration = require('../models/Registration');

let mongod, app;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  app = express();
  app.use(express.json());
  app.use('/register', registrationRoutes);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

afterEach(async () => {
  await Registration.deleteMany({});
});

const eventId = new mongoose.Types.ObjectId().toString();
const reg = { eventId, name: 'Alice', email: 'alice@uni.edu' };

describe('POST /register — Requirement 9.1', () => {
  test('creates a registration and returns 201', async () => {
    const res = await request(app).post('/register').send(reg);
    expect(res.status).toBe(201);
    expect(res.body.message).toMatch(/registered/i);
  });

  test('persists the registration to the database', async () => {
    await request(app).post('/register').send(reg);
    const found = await Registration.findOne({ eventId });
    expect(found).not.toBeNull();
    expect(found.email).toBe(reg.email);
  });
});

describe('GET /register/:eventId — Requirement 4.2 + Property 5: registration round-trip', () => {
  test('returns empty array when no registrations', async () => {
    const res = await request(app).get(`/register/${eventId}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('Property 5: POSTed registration appears in subsequent GET', async () => {
    await request(app).post('/register').send(reg);
    const res = await request(app).get(`/register/${eventId}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].email).toBe(reg.email);
    expect(res.body[0].name).toBe(reg.name);
  });

  test('only returns registrations for the requested eventId', async () => {
    const otherId = new mongoose.Types.ObjectId().toString();
    await request(app).post('/register').send(reg);
    await request(app).post('/register').send({ ...reg, eventId: otherId, email: 'bob@uni.edu' });
    const res = await request(app).get(`/register/${eventId}`);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].eventId).toBe(eventId);
  });

  test('respects limit query param', async () => {
    for (let i = 0; i < 5; i++) {
      await request(app).post('/register').send({ ...reg, email: `user${i}@uni.edu` });
    }
    const res = await request(app).get(`/register/${eventId}?limit=2`);
    expect(res.body).toHaveLength(2);
  });
});
