// Feature: campus-event-hub-features — Event model tests
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const Event = require('./Event');

let mongod;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

afterEach(async () => {
  await Event.deleteMany({});
});

const validEvent = () => ({
  title: 'Test Event',
  description: 'A description',
  venue: 'Main Hall',
  startDate: new Date('2026-05-01T10:00:00Z'),
  endDate: new Date('2026-05-01T12:00:00Z'),
  maxParticipants: 50,
});

describe('Event Model — Requirement 1: startDate / endDate', () => {
  test('1.1 saves a valid event with startDate and endDate', async () => {
    const event = await new Event(validEvent()).save();
    expect(event._id).toBeDefined();
    expect(event.startDate).toEqual(new Date('2026-05-01T10:00:00Z'));
    expect(event.endDate).toEqual(new Date('2026-05-01T12:00:00Z'));
  });

  test('1.2 rejects when endDate is missing', async () => {
    const data = validEvent();
    delete data.endDate;
    await expect(new Event(data).save()).rejects.toThrow();
  });

  test('1.3 rejects when endDate equals startDate', async () => {
    const data = validEvent();
    data.endDate = data.startDate;
    await expect(new Event(data).save()).rejects.toThrow(/endDate must be after startDate/);
  });

  test('1.3 rejects when endDate is before startDate', async () => {
    const data = validEvent();
    data.endDate = new Date(data.startDate.getTime() - 1000);
    await expect(new Event(data).save()).rejects.toThrow(/endDate must be after startDate/);
  });

  test('1.4 status virtual returns "upcoming" when now < startDate', async () => {
    const data = validEvent();
    data.startDate = new Date(Date.now() + 3_600_000);
    data.endDate = new Date(Date.now() + 7_200_000);
    const event = await new Event(data).save();
    expect(event.toJSON().status).toBe('upcoming');
  });

  test('1.4 status virtual returns "running" when now is between startDate and endDate', async () => {
    const data = validEvent();
    data.startDate = new Date(Date.now() - 3_600_000);
    data.endDate = new Date(Date.now() + 3_600_000);
    const event = await new Event(data).save();
    expect(event.toJSON().status).toBe('running');
  });

  test('1.4 status virtual returns "past" when now > endDate', async () => {
    const data = validEvent();
    data.startDate = new Date(Date.now() - 7_200_000);
    data.endDate = new Date(Date.now() - 3_600_000);
    const event = await new Event(data).save();
    expect(event.toJSON().status).toBe('past');
  });

  test('1.1 rejects when required fields are missing', async () => {
    await expect(new Event({ title: 'X' }).save()).rejects.toThrow();
  });
});
