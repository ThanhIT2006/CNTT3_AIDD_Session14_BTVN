import test, { after, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitForServer(baseUrl, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/report`);
      if (res.ok) return;
    } catch {
      // Server not listening yet
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`Server did not start within ${timeoutMs}ms`);
}

let baseUrl;
let serverProc;
let tempDir;

before(async () => {
  const port = await getFreePort();
  tempDir = mkdtempSync(join(tmpdir(), 'laundry-test-'));
  const dbPath = join(tempDir, 'test-shop.db');
  baseUrl = `http://127.0.0.1:${port}`;

  serverProc = spawn(process.execPath, ['server.js'], {
    cwd: projectRoot,
    env: { ...process.env, PORT: String(port), DB_PATH: dbPath },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  await waitForServer(baseUrl);
});

after(async () => {
  if (serverProc && !serverProc.killed) {
    serverProc.kill();
    await new Promise((resolve) => serverProc.once('exit', resolve));
  }
  if (tempDir) {
    rmSync(tempDir, { recursive: true, force: true });
  }
});

async function createOrder(payload) {
  const res = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  return { status: res.status, data };
}

describe('Bug #7: 10% discount starting from 5 kg', () => {
  test('applies 10% discount for wash_dry at exactly 5 kg (90,000 VND)', async () => {
    const { status, data } = await createOrder({
      customer: 'Chị Hạnh Test',
      phone: '0909111222',
      service: 'wash_dry',
      weight: 5,
    });

    assert.equal(status, 201);
    assert.equal(data.total, 90000);
  });

  test('applies 10% discount for wash at exactly 5 kg (67,500 VND)', async () => {
    const { status, data } = await createOrder({
      customer: 'Khách Giặt 5kg',
      phone: '0909111223',
      service: 'wash',
      weight: 5,
    });

    assert.equal(status, 201);
    assert.equal(data.total, 67500);
  });

  test('applies 10% discount for wash_iron at exactly 5 kg (135,000 VND)', async () => {
    const { status, data } = await createOrder({
      customer: 'Khách Giặt Ủi 5kg',
      phone: '0909111224',
      service: 'wash_iron',
      weight: 5,
    });

    assert.equal(status, 201);
    assert.equal(data.total, 135000);
  });

  test('does not apply discount just below 5 kg (4.9 kg wash_dry = 98,000 VND)', async () => {
    const { status, data } = await createOrder({
      customer: 'Khách 4.9kg',
      phone: '0909111225',
      service: 'wash_dry',
      weight: 4.9,
    });

    assert.equal(status, 201);
    assert.equal(data.total, 98000);
  });

  test('applies 10% discount above 5 kg (5.1 kg wash_dry = 91,800 VND)', async () => {
    const { status, data } = await createOrder({
      customer: 'Khách 5.1kg',
      phone: '0909111226',
      service: 'wash_dry',
      weight: 5.1,
    });

    assert.equal(status, 201);
    assert.equal(data.total, 91800);
  });
});

describe('Regression: order API, lifecycle, search, validation, and report', () => {
  test('validates invalid order inputs with 400', async () => {
    const missingCustomer = await createOrder({
      customer: '   ',
      phone: '0901234567',
      service: 'wash',
      weight: 2,
    });
    assert.equal(missingCustomer.status, 400);

    const badPhone = await createOrder({
      customer: 'Test',
      phone: '12345',
      service: 'wash',
      weight: 2,
    });
    assert.equal(badPhone.status, 400);

    const badWeight = await createOrder({
      customer: 'Test',
      phone: '0901234567',
      service: 'wash',
      weight: 0,
    });
    assert.equal(badWeight.status, 400);
  });

  test('supports filtering orders by query and status', async () => {
    const res = await fetch(`${baseUrl}/api/orders?q=${encodeURIComponent('Bác Tâm')}&status=washing`);
    assert.equal(res.status, 200);
    const orders = await res.json();
    assert.equal(orders.length, 1);
    assert.equal(orders[0].customer, 'Bác Tâm');
    assert.equal(orders[0].total, 126000);
  });

  test('enforces valid order status lifecycle and updates daily report on delivery', async () => {
    const created = await createOrder({
      customer: 'Khách Vòng Đời',
      phone: '0909555666',
      service: 'wash',
      weight: 3,
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.total, 45000);
    assert.equal(created.data.status, 'received');

    const orderId = created.data.id;

    // Invalid jump: received -> delivered
    const invalidJump = await fetch(`${baseUrl}/api/orders/${orderId}/status`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'delivered' }),
    });
    assert.equal(invalidJump.status, 409);

    for (const nextStatus of ['washing', 'ready', 'delivered']) {
      const stepRes = await fetch(`${baseUrl}/api/orders/${orderId}/status`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      assert.equal(stepRes.status, 200);
      const updated = await stepRes.json();
      assert.equal(updated.status, nextStatus);
    }

    const reportRes = await fetch(`${baseUrl}/api/report`);
    assert.equal(reportRes.status, 200);
    const report = await reportRes.json();
    assert.ok(report.count >= 2);
    assert.ok(report.revenue >= 90000);
  });

  test('allows cancelling a received order', async () => {
    const created = await createOrder({
      customer: 'Khách Huỷ',
      phone: '0909777888',
      service: 'wash',
      weight: 2,
    });
    assert.equal(created.status, 201);

    const cancelRes = await fetch(`${baseUrl}/api/orders/${created.data.id}/status`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'cancelled' }),
    });
    assert.equal(cancelRes.status, 200);
    const cancelled = await cancelRes.json();
    assert.equal(cancelled.status, 'cancelled');
  });
});

describe('Change Request: express laundry (+30% after discount, same-day pickup)', () => {
  test('3 kg wash_dry express costs 78,000 VND and has same-day pickupDate', async () => {
    const { status, data } = await createOrder({
      customer: 'Khách Gấp 3kg',
      phone: '0909333444',
      service: 'wash_dry',
      weight: 3,
      express: true,
    });

    assert.equal(status, 201);
    assert.equal(data.total, 78000);
    assert.equal(data.express, true);
    assert.equal(data.pickupDate, data.receivedDate);
  });

  test('5 kg wash_dry express applies 10% discount first then +30% (117,000 VND)', async () => {
    const { status, data } = await createOrder({
      customer: 'Khách Gấp 5kg',
      phone: '0909333445',
      service: 'wash_dry',
      weight: 5,
      express: true,
    });

    assert.equal(status, 201);
    assert.equal(data.total, 117000);
    assert.equal(data.express, true);
    assert.equal(data.pickupDate, data.receivedDate);
  });

  test('express calculation works for wash and wash_iron with and without discount', async () => {
    const wash2 = await createOrder({
      customer: 'Giặt Gấp 2kg',
      phone: '0909333446',
      service: 'wash',
      weight: 2,
      express: true,
    });
    assert.equal(wash2.status, 201);
    assert.equal(wash2.data.total, 39000);

    const iron5 = await createOrder({
      customer: 'Giặt Ủi Gấp 5kg',
      phone: '0909333447',
      service: 'wash_iron',
      weight: 5,
      express: true,
    });
    assert.equal(iron5.status, 201);
    assert.equal(iron5.data.total, 175500);
  });

  test('omitting express or passing false keeps standard pricing and +2 day pickup', async () => {
    const omitted = await createOrder({
      customer: 'Khách Thường Bỏ Trống',
      phone: '0909333448',
      service: 'wash_dry',
      weight: 3,
    });
    assert.equal(omitted.status, 201);
    assert.equal(omitted.data.total, 60000);
    assert.equal(omitted.data.express, false);
    assert.notEqual(omitted.data.pickupDate, omitted.data.receivedDate);

    const explicitFalse = await createOrder({
      customer: 'Khách Thường False',
      phone: '0909333449',
      service: 'wash_dry',
      weight: 3,
      express: false,
    });
    assert.equal(explicitFalse.status, 201);
    assert.equal(explicitFalse.data.total, 60000);
    assert.equal(explicitFalse.data.express, false);
    assert.notEqual(explicitFalse.data.pickupDate, explicitFalse.data.receivedDate);
  });

  test('rejects non-boolean express values with 400', async () => {
    const badExpress = await createOrder({
      customer: 'Khách Sai Kiểu',
      phone: '0909333450',
      service: 'wash_dry',
      weight: 3,
      express: 'false',
    });
    assert.equal(badExpress.status, 400);
  });

  test('migrates legacy DB without express column while preserving old order prices and dates', async () => {
    const legacyDir = mkdtempSync(join(tmpdir(), 'laundry-legacy-'));
    const legacyDbPath = join(legacyDir, 'legacy-shop.db');
    const legacyDb = new DatabaseSync(legacyDbPath);
    legacyDb.exec(`CREATE TABLE orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer TEXT, phone TEXT, service TEXT, weight REAL, total INTEGER,
      status TEXT, received_date TEXT, pickup_date TEXT, delivered_date TEXT
    )`);
    legacyDb.prepare(
      'INSERT INTO orders (customer,phone,service,weight,total,status,received_date,pickup_date,delivered_date) VALUES (?,?,?,?,?,?,?,?,?)'
    ).run('Chị Hạnh Cũ', '0901000444', 'wash_dry', 5, 100000, 'received', '2026-12-30', '2027-01-01', null);
    legacyDb.close();

    const legacyPort = await getFreePort();
    const legacyBaseUrl = `http://127.0.0.1:${legacyPort}`;
    const proc = spawn(process.execPath, ['server.js'], {
      cwd: projectRoot,
      env: { ...process.env, PORT: String(legacyPort), DB_PATH: legacyDbPath },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    try {
      await waitForServer(legacyBaseUrl);

      const listRes = await fetch(`${legacyBaseUrl}/api/orders`);
      assert.equal(listRes.status, 200);
      const orders = await listRes.json();
      assert.equal(orders.length, 1);
      assert.equal(orders[0].customer, 'Chị Hạnh Cũ');
      assert.equal(orders[0].total, 100000);
      assert.equal(orders[0].pickupDate, '2027-01-01');
      assert.equal(orders[0].express, false);

      const newExpress = await fetch(`${legacyBaseUrl}/api/orders`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          customer: 'Khách Mới Gấp',
          phone: '0909888999',
          service: 'wash_dry',
          weight: 5,
          express: true,
        }),
      });
      assert.equal(newExpress.status, 201);
      const created = await newExpress.json();
      assert.equal(created.total, 117000);
      assert.equal(created.express, true);
    } finally {
      if (!proc.killed) {
        proc.kill();
        await new Promise((resolve) => proc.once('exit', resolve));
      }
      rmSync(legacyDir, { recursive: true, force: true });
    }
  });
});

describe('Review hardening: input types, malformed JSON, static directory safety', () => {
  test('rejects malformed JSON and non-object payloads with 400', async () => {
    const badJsonRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{bad json',
    });
    assert.equal(badJsonRes.status, 400);
    const badJsonData = await badJsonRes.json();
    assert.equal(badJsonData.error, 'Dữ liệu JSON không hợp lệ');

    const arrayJsonRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '[]',
    });
    assert.equal(arrayJsonRes.status, 400);
  });

  test('rejects wrong field types such as array phone or boolean weight with 400', async () => {
    const arrayPhone = await createOrder({
      customer: 'Khách Mảng',
      phone: ['0901234567'],
      service: 'wash',
      weight: 2,
    });
    assert.equal(arrayPhone.status, 400);

    const boolWeight = await createOrder({
      customer: 'Khách Bool',
      phone: '0901234567',
      service: 'wash',
      weight: true,
    });
    assert.equal(boolWeight.status, 400);

    const overWeight = await createOrder({
      customer: 'Khách Quá Tải',
      phone: '0901234567',
      service: 'wash',
      weight: 101,
    });
    assert.equal(overWeight.status, 400);
  });

  test('returns 404 instead of crashing when requesting static directory /assets', async () => {
    const dirRes = await fetch(`${baseUrl}/assets`);
    assert.equal(dirRes.status, 404);
  });
});
