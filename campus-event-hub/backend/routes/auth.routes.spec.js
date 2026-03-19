// Feature: campus-event-hub-features — Auth routes tests
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const request = require('supertest');
const express = require('express');
const authRoutes = require('./authRoutes');
const User = require('../models/User');

let mongod, app;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  app = express();
  app.use(express.json());
  app.use('/auth', authRoutes);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

afterEach(async () => {
  await User.deleteMany({});
});

const testUser = { name: 'Jane Doe', email: 'jane@uni.edu', password: 'pass123', role: 'student' };

describe('POST /auth/register', () => {
  test('creates a new user and returns 201', async () => {
    const res = await request(app).post('/auth/register').send(testUser);
    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe(testUser.email);
    expect(res.body.user.role).toBe('student');
    expect(res.body.user.password).toBeUndefined();
  });

  test('defaults role to student when not provided', async () => {
    const { role, ...noRole } = testUser;
    const res = await request(app).post('/auth/register').send(noRole);
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('student');
  });

  test('returns 400 when email is already registered', async () => {
    await request(app).post('/auth/register').send(testUser);
    const res = await request(app).post('/auth/register').send(testUser);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/already registered/i);
  });

  test('can register an admin role', async () => {
    const res = await request(app).post('/auth/register').send({ ...testUser, role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('admin');
  });
});

describe('POST /auth/login', () => {
  beforeEach(async () => {
    await request(app).post('/auth/register').send(testUser);
  });

  test('returns user on valid credentials', async () => {
    const res = await request(app).post('/auth/login').send({ email: testUser.email, password: testUser.password });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(testUser.email);
    expect(res.body.user.password).toBeUndefined();
  });

  test('returns 401 on wrong password', async () => {
    const res = await request(app).post('/auth/login').send({ email: testUser.email, password: 'wrong' });
    expect(res.status).toBe(401);
    expect(res.body.error).toBeDefined();
  });

  test('returns 401 on unknown email', async () => {
    const res = await request(app).post('/auth/login').send({ email: 'nobody@uni.edu', password: 'pass123' });
    expect(res.status).toBe(401);
  });

  test('returns 400 when email or password is missing', async () => {
    const res = await request(app).post('/auth/login').send({ email: testUser.email });
    expect(res.status).toBe(400);
  });
});
