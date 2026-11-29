import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';

// Lab orders over HTTP with the real guards: who may use them, and the status rules.
describe('Lab orders (FR-EMR-005/006) and who can use them', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const stamp = Date.now();
  const api = (p: string) => `/api/v1${p}`;
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const patientId = '33333333-3333-3333-3333-333333333333';
  let admin: string;
  let lab: string;
  let reception: string;
  let orderId: string;

  const makeUser = async (role: string, tag: string) => {
    const email = `${tag}.${stamp}@clinic.test`;
    const created = await http.post(api('/users')).set(auth(admin)).send({ fullName: `Test ${tag}`, email, password: 'Sup3rSecret!', role });
    expect(created.status).toBe(201);
    const login = await http.post(api('/auth/login')).send({ email, password: 'Sup3rSecret!' });
    expect(login.status).toBe(200);
    return login.body.accessToken as string;
  };

  beforeAll(async () => {
    const mod: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
    http = request(app.getHttpServer());
    const res = await http.post(api('/auth/login')).send({ email: 'admin@dcms.com', password: 'Password123!' });
    admin = res.body.accessToken;
    lab = await makeUser('Lab Coordinator', 'lab');
    reception = await makeUser('Receptionist / Front Desk', 'reception');
  });
  afterAll(async () => {
    await app.close();
  });

  it('is closed to people without lab access', async () => {
    expect((await http.get(api('/lab-orders'))).status).toBe(401);
    expect((await http.get(api('/lab-orders')).set(auth(reception))).status).toBe(403);
  });

  it('the lab coordinator creates an order, which starts as Sent', async () => {
    const res = await http.post(api('/lab-orders')).set(auth(lab)).send({
      patientId, labName: 'Smile Lab', specifications: 'Zirconia crown, shade A2', cost: 150, toothNumber: 16,
    });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('Sent');
    orderId = res.body.id;
  });

  it('rejects invalid input', async () => {
    const bad = await http.post(api('/lab-orders')).set(auth(lab)).send({ patientId, labName: '', specifications: 'x', cost: -5 });
    expect(bad.status).toBe(400);
  });

  it('lists the order and filters by status', async () => {
    const all = await http.get(api('/lab-orders')).set(auth(lab));
    expect(all.status).toBe(200);
    expect(all.body.find((o: any) => o.id === orderId)).toMatchObject({ labName: 'Smile Lab', cost: 150, status: 'Sent' });
    const sent = await http.get(api('/lab-orders?status=Sent')).set(auth(lab));
    expect(sent.body.some((o: any) => o.id === orderId)).toBe(true);
    const received = await http.get(api('/lab-orders?status=Received')).set(auth(lab));
    expect(received.body.some((o: any) => o.id === orderId)).toBe(false);
  });

  it('enforces Sent -> In Progress -> Received', async () => {
    const skip = await http.patch(api(`/lab-orders/${orderId}/status`)).set(auth(lab)).send({ status: 'Received' });
    expect(skip.status).toBe(400);
    const step1 = await http.patch(api(`/lab-orders/${orderId}/status`)).set(auth(lab)).send({ status: 'In Progress' });
    expect(step1.status).toBe(200);
    const step2 = await http.patch(api(`/lab-orders/${orderId}/status`)).set(auth(lab)).send({ status: 'Received' });
    expect(step2.body.status).toBe('Received');
    expect(step2.body.receivedAt).toBeTruthy();
    const again = await http.patch(api(`/lab-orders/${orderId}/status`)).set(auth(lab)).send({ status: 'Received' });
    expect(again.status).toBe(400);
  });

  it('tracks cost changes', async () => {
    const res = await http.patch(api(`/lab-orders/${orderId}/cost`)).set(auth(lab)).send({ cost: 175.5 });
    expect(res.status).toBe(200);
    const list = await http.get(api('/lab-orders')).set(auth(lab));
    expect(list.body.find((o: any) => o.id === orderId).cost).toBe(175.5);
  });
});
