import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApiApp } from './api';
import { AnalyticsStore } from './store';

async function withTestServer(
  run: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-admin-test-'));
  const dbPath = path.join(tmpDir, 'analytics.json');
  const store = new AnalyticsStore(dbPath);
  const app = createApiApp({ store });
  const server = http.createServer(app);

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    await run(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test('admin endpoints reject unauthenticated access and wrong password', async () => {
  await withTestServer(async (baseUrl) => {
    const statsRes = await fetch(`${baseUrl}/api/admin/stats`);
    assert.equal(statsRes.status, 401);

    const wrongLogin = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'wrong-password' }),
    });
    assert.equal(wrongLogin.status, 401);
  });
});

test('tracks visitors, creates bookings, and exposes stats after login with 12345678', async () => {
  await withTestServer(async (baseUrl) => {
    // 1. Track two distinct visitors
    const visit1 = await fetch(`${baseUrl}/api/analytics/visit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorId: 'visitor-a', path: '/' }),
    });
    assert.equal(visit1.status, 201);

    const visit2 = await fetch(`${baseUrl}/api/analytics/visit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorId: 'visitor-b', path: '/' }),
    });
    assert.equal(visit2.status, 201);

    // Admin & Super Admin route visits should not increment public visitor count
    const adminVisit = await fetch(`${baseUrl}/api/analytics/visit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorId: 'visitor-admin', path: '/1111' }),
    });
    assert.equal(adminVisit.status, 200);
    assert.deepEqual(await adminVisit.json(), { recorded: false });

    const superVisit = await fetch(`${baseUrl}/api/analytics/visit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorId: 'visitor-super', path: '/super-admin' }),
    });
    assert.equal(superVisit.status, 200);
    assert.deepEqual(await superVisit.json(), { recorded: false });

    // 2. Submit a valid table booking
    const bookingRes = await fetch(`${baseUrl}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Harpreet Kaur',
        phone: '+91 98152 47890',
        guests: 4,
        date: '2026-12-22',
        time: '20:00',
        notes: 'Family dinner',
      }),
    });
    assert.equal(bookingRes.status, 201);
    const { booking } = (await bookingRes.json()) as {
      booking: { id: string; status: string; name: string };
    };
    assert.equal(booking.name, 'Harpreet Kaur');
    assert.equal(booking.status, 'pending');

    // 3. Log in with password 12345678
    const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: '12345678' }),
    });
    assert.equal(loginRes.status, 200);
    const setCookie = loginRes.headers.get('set-cookie');
    assert.ok(setCookie);
    const cookieHeader = setCookie.split(';')[0];

    // 4. Fetch admin stats
    const statsRes = await fetch(`${baseUrl}/api/admin/stats`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(statsRes.status, 200);
    const stats = (await statsRes.json()) as {
      totalVisits: number;
      uniqueVisitors: number;
      totalBookings: number;
      bookingCounts: { pending: number; confirmed: number; cancelled: number };
      bookings: Array<{ id: string; status: string }>;
    };
    assert.equal(stats.totalVisits, 2);
    assert.equal(stats.uniqueVisitors, 2);
    assert.equal(stats.totalBookings, 1);
    assert.equal(stats.bookingCounts.pending, 1);
    assert.equal(stats.bookings[0].id, booking.id);

    // 5. Confirm booking
    const patchRes = await fetch(`${baseUrl}/api/admin/bookings/${booking.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
      },
      body: JSON.stringify({ status: 'confirmed' }),
    });
    assert.equal(patchRes.status, 200);
    const patched = (await patchRes.json()) as { booking: { status: string } };
    assert.equal(patched.booking.status, 'confirmed');

    // 6. Delete booking
    const deleteRes = await fetch(`${baseUrl}/api/admin/bookings/${booking.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookieHeader },
    });
    assert.equal(deleteRes.status, 200);

    // 7. Logout revokes session
    const logoutRes = await fetch(`${baseUrl}/api/admin/logout`, {
      method: 'POST',
      headers: { Cookie: cookieHeader },
    });
    assert.equal(logoutRes.status, 200);

    const afterLogout = await fetch(`${baseUrl}/api/admin/stats`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(afterLogout.status, 401);
  });
});

test('records customer food orders and exposes them in admin panel', async () => {
  await withTestServer(async (baseUrl) => {
    // Reject delivery order without address
    const invalidDelivery = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Simranjit Singh',
        phone: '+91 98150 11223',
        orderType: 'delivery',
        address: '',
        items: [{ itemId: 'farm-house-pizza', name: 'Farm House Pizza', quantity: 2 }],
      }),
    });
    assert.equal(invalidDelivery.status, 400);

    // Create valid order
    const orderRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Simranjit Singh',
        phone: '+91 98150 11223',
        orderType: 'delivery',
        address: 'Model Town, Gurdaspur',
        notes: 'Extra oregano',
        items: [
          {
            itemId: 'farm-house-pizza',
            name: 'Farm House Pizza',
            quantity: 2,
            unitPrice: 299,
          },
          {
            itemId: 'black-currant-shake',
            name: 'Black Currant Shake',
            quantity: 1,
            unitPrice: 149,
          },
        ],
      }),
    });
    assert.equal(orderRes.status, 201);
    const { order } = (await orderRes.json()) as {
      order: { id: string; status: string; totalItems: number; totalAmount: number };
    };
    assert.equal(order.status, 'pending');
    assert.equal(order.totalItems, 3);
    assert.equal(order.totalAmount, 747);

    // Login as admin
    const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: '12345678' }),
    });
    const cookieHeader = (loginRes.headers.get('set-cookie') ?? '').split(';')[0];

    // Verify order appears in admin stats
    const statsRes = await fetch(`${baseUrl}/api/admin/stats`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(statsRes.status, 200);
    const stats = (await statsRes.json()) as {
      totalOrders: number;
      orderCounts: { pending: number; preparing: number; completed: number };
      orders: Array<{ id: string; customerName: string; totalItems: number }>;
    };
    assert.equal(stats.totalOrders, 1);
    assert.equal(stats.orderCounts.pending, 1);
    assert.equal(stats.orders[0].id, order.id);
    assert.equal(stats.orders[0].customerName, 'Simranjit Singh');
    assert.equal(stats.orders[0].totalItems, 3);

    // Update status to completed
    const patchRes = await fetch(`${baseUrl}/api/admin/orders/${order.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
      },
      body: JSON.stringify({ status: 'completed' }),
    });
    assert.equal(patchRes.status, 200);
    const patched = (await patchRes.json()) as { order: { status: string } };
    assert.equal(patched.order.status, 'completed');

    // Delete order
    const delRes = await fetch(`${baseUrl}/api/admin/orders/${order.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookieHeader },
    });
    assert.equal(delRes.status, 200);
  });
});

test('supports customer order history, lookup privacy, and real-time SSE status updates', async () => {
  await withTestServer(async (baseUrl) => {
    // 1. Two separate customers place orders
    const orderARes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        visitorId: 'customer-a',
        customerName: 'Navdeep Gill',
        phone: '+91 98111 22334',
        orderType: 'pickup',
        items: [
          {
            itemId: 'farm-house-pizza',
            name: 'Farm House Pizza',
            quantity: 1,
            unitPrice: 299,
          },
        ],
      }),
    });
    assert.equal(orderARes.status, 201);
    const { order: orderA } = (await orderARes.json()) as {
      order: { id: string; status: string };
    };

    const orderBRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        visitorId: 'customer-b',
        customerName: 'Other Customer',
        phone: '+91 98153 64207',
        orderType: 'dine-in',
        items: [
          {
            itemId: 'masala-fries',
            name: 'Masala Fries',
            quantity: 1,
            unitPrice: 119,
          },
        ],
      }),
    });
    assert.equal(orderBRes.status, 201);

    // 2. Customer A only sees their own order history
    const historyRes = await fetch(
      `${baseUrl}/api/orders?visitorId=customer-a`,
    );
    assert.equal(historyRes.status, 200);
    const historyBody = (await historyRes.json()) as {
      orders: Array<{ id: string; customerName: string }>;
    };
    assert.equal(historyBody.orders.length, 1);
    assert.equal(historyBody.orders[0].id, orderA.id);

    // 3. Lookup by Order ID also retrieves the order
    const lookupRes = await fetch(
      `${baseUrl}/api/orders?lookup=${encodeURIComponent(orderA.id)}`,
    );
    assert.equal(lookupRes.status, 200);
    const lookupBody = (await lookupRes.json()) as {
      orders: Array<{ id: string }>;
    };
    assert.equal(lookupBody.orders.length, 1);
    assert.equal(lookupBody.orders[0].id, orderA.id);

    // 4. Open SSE stream for customer-a and verify live update when admin updates status
    const abortController = new AbortController();
    const streamRes = await fetch(
      `${baseUrl}/api/orders/stream?visitorId=customer-a`,
      { signal: abortController.signal },
    );
    assert.equal(streamRes.status, 200);
    const reader = streamRes.body?.getReader();
    assert.ok(reader);
    const decoder = new TextDecoder();

    // Read initial connected event
    const firstChunk = await reader.read();
    const firstText = decoder.decode(firstChunk.value);
    assert.ok(firstText.includes('"type":"connected"'));

    // Admin logs in and sets orderA -> preparing
    const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: '12345678' }),
    });
    const cookieHeader = (loginRes.headers.get('set-cookie') ?? '').split(';')[0];

    const patchRes = await fetch(`${baseUrl}/api/admin/orders/${orderA.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
      },
      body: JSON.stringify({ status: 'preparing' }),
    });
    assert.equal(patchRes.status, 200);

    // Read pushed SSE update
    const secondChunk = await reader.read();
    const secondText = decoder.decode(secondChunk.value);
    assert.ok(secondText.includes('"type":"updated"'));
    assert.ok(secondText.includes('"status":"preparing"'));

    abortController.abort();
  });
});

test('rejects fake and invalid phone numbers on bookings and orders', async () => {
  await withTestServer(async (baseUrl) => {
    const fakeNumbers = [
      '9876543210',
      '1234567890',
      '9999999999',
      '0000000000',
      '9898989898',
      '5551234567',
      '12345',
    ];

    for (const fakePhone of fakeNumbers) {
      const bookingFail = await fetch(`${baseUrl}/api/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Test User',
          phone: fakePhone,
          guests: 2,
          date: '2026-12-25',
          time: '19:00',
        }),
      });
      assert.equal(
        bookingFail.status,
        400,
        `Expected booking to reject fake phone: ${fakePhone}`,
      );

      const orderFail = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: 'Test User',
          phone: fakePhone,
          orderType: 'pickup',
          items: [
            {
              itemId: 'farm-house-pizza',
              name: 'Farm House Pizza',
              quantity: 1,
              unitPrice: 299,
            },
          ],
        }),
      });
      assert.equal(
        orderFail.status,
        400,
        `Expected order to reject fake phone: ${fakePhone}`,
      );
    }

    // Real Indian mobile number succeeds and normalizes cleanly
    const validOrder = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Amritpal Singh',
        phone: '9815472630',
        orderType: 'pickup',
        items: [
          {
            itemId: 'farm-house-pizza',
            name: 'Farm House Pizza',
            quantity: 1,
            unitPrice: 299,
          },
        ],
      }),
    });
    assert.equal(validOrder.status, 201);
    const { order } = (await validOrder.json()) as { order: { phone: string } };
    assert.equal(order.phone, '+91 98154 72630');
  });
});

test('super admin login (super / 1234567) controls admins and website settings', async () => {
  await withTestServer(async (baseUrl) => {
    // Reject wrong super admin credentials
    const badSuperLogin = await fetch(`${baseUrl}/api/super-admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'super', password: 'wrong' }),
    });
    assert.equal(badSuperLogin.status, 401);

    // Log in with id=super, password=1234567
    const superLogin = await fetch(`${baseUrl}/api/super-admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'super', password: '1234567' }),
    });
    assert.equal(superLogin.status, 200);
    const superCookie = (superLogin.headers.get('set-cookie') ?? '').split(';')[0];

    // Create a new staff admin
    const createAdminRes = await fetch(`${baseUrl}/api/super-admin/admins`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: superCookie,
      },
      body: JSON.stringify({
        name: 'Shift Manager',
        username: 'manager1',
        password: 'pass1234',
      }),
    });
    assert.equal(createAdminRes.status, 201);
    const { admin: createdAdmin } = (await createAdminRes.json()) as {
      admin: { id: string; active: boolean };
    };
    assert.equal(createdAdmin.active, true);

    // Staff admin can log in at /api/admin/login
    const staffLogin = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'manager1', password: 'pass1234' }),
    });
    assert.equal(staffLogin.status, 200);
    const staffCookie = (staffLogin.headers.get('set-cookie') ?? '').split(';')[0];

    // Super admin disables staff admin -> staff session is immediately revoked
    const disableRes = await fetch(
      `${baseUrl}/api/super-admin/admins/${createdAdmin.id}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: superCookie,
        },
        body: JSON.stringify({ active: false }),
      },
    );
    assert.equal(disableRes.status, 200);

    const staffStats = await fetch(`${baseUrl}/api/admin/stats`, {
      headers: { Cookie: staffCookie },
    });
    assert.equal(staffStats.status, 401);

    // Super admin pauses ordering website-wide and updates a dish rate
    const pauseRes = await fetch(`${baseUrl}/api/super-admin/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: superCookie,
      },
      body: JSON.stringify({ orderingEnabled: false }),
    });
    assert.equal(pauseRes.status, 200);

    const blockedOrder = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Amritpal Singh',
        phone: '9815472630',
        orderType: 'pickup',
        items: [
          {
            itemId: 'farm-house-pizza',
            name: 'Farm House Pizza',
            quantity: 1,
            unitPrice: 299,
          },
        ],
      }),
    });
    assert.equal(blockedOrder.status, 403);

    // Super admin turns website OFF -> returns 503 on public bookings/orders while keeping site-config live
    const offlineRes = await fetch(`${baseUrl}/api/super-admin/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: superCookie,
      },
      body: JSON.stringify({
        websiteEnabled: false,
        maintenanceMessage: 'Closed for maintenance',
      }),
    });
    assert.equal(offlineRes.status, 200);

    const offlineBooking = await fetch(`${baseUrl}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Amritpal Singh',
        phone: '9815472630',
        guests: 2,
        date: '2026-12-25',
        time: '19:00',
      }),
    });
    assert.equal(offlineBooking.status, 503);

    const configRes = await fetch(`${baseUrl}/api/site-config`);
    assert.equal(configRes.status, 200);
    const configBody = (await configRes.json()) as {
      settings: { websiteEnabled: boolean; maintenanceMessage: string };
    };
    assert.equal(configBody.settings.websiteEnabled, false);
    assert.equal(configBody.settings.maintenanceMessage, 'Closed for maintenance');
  });
});
