#!/usr/bin/env node
/**
 * End-to-end smoke test for the Ta3ma Real Estate ERP API.
 * Run against a running API server:  node scripts/smoke-test.mjs
 * It creates real records (a demo project, units, customers, reservations, contracts)
 * and asserts that unit statuses and dashboard totals move as expected.
 */
import assert from 'node:assert/strict';

const BASE = process.env.API_URL ?? 'http://localhost:4000';
const EMAIL = process.env.ADMIN_EMAIL ?? 'admin@aqar.local';
const PASSWORD = process.env.ADMIN_PASSWORD ?? 'Admin@12345';

let token = '';

async function call(method, path, body, expectedStatus = 200) {
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  const payload = text ? JSON.parse(text) : {};
  if (response.status !== expectedStatus) {
    throw new Error(`${method} ${path} -> ${response.status} (expected ${expectedStatus}): ${text}`);
  }
  return payload;
}

const money = (value) => Math.round(value * 100) / 100;
const checks = [];
function check(label, condition, extra = '') {
  assert.ok(condition, `FAILED: ${label} ${extra}`);
  checks.push(label);
  console.log(`  ok  ${label}`);
}

async function main() {
  console.log(`\n== login ==`);
  const login = await call('POST', '/auth/login', { email: EMAIL, password: PASSWORD });
  token = login.token;
  check('login returns a token', Boolean(token));
  const badLogin = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: 'wrong-password' }),
  });
  check('wrong password is rejected with 401', badLogin.status === 401);

  const unauth = await fetch(`${BASE}/api/units`);
  check('units require a token (401 without it)', unauth.status === 401);

  const stamp = Date.now().toString().slice(-5);
  console.log(`\n== projects and units ==`);
  const projectA = (await call('POST', '/projects', {
    name: `كمبوند النخيل ${stamp}`,
    city: 'الشيخ زايد',
    address: 'الحي الأول، الشيخ زايد',
    description: 'كمبوند سكني متكامل المرافق',
  }, 201)).project;
  check('project created', Boolean(projectA.id));

  const unitSpecs = [
    { code: `A-10${stamp}1`, type: 'شقة', areaSqm: 120, price: 3500000, floor: 1, bedrooms: 3 },
    { code: `A-10${stamp}2`, type: 'شقة', areaSqm: 135, price: 3900000, floor: 1, bedrooms: 3 },
    { code: `A-10${stamp}3`, type: 'شقة', areaSqm: 95, price: 2850000, floor: 2, bedrooms: 2 },
    { code: `A-20${stamp}1`, type: 'شقة', areaSqm: 150, price: 4300000, floor: 3, bedrooms: 4 },
    { code: `V-0${stamp}1`, type: 'فيلا', areaSqm: 320, price: 12500000, floor: null, bedrooms: 5 },
    { code: `S-0${stamp}1`, type: 'محل تجاري', areaSqm: 60, price: 2100000, floor: 0, bedrooms: null },
  ];
  const unitsA = [];
  for (const spec of unitSpecs) {
    const created = (await call('POST', '/units', { projectId: projectA.id, ...spec }, 201)).unit;
    unitsA.push(created);
  }
  check(`created ${unitsA.length} units in the project`, unitsA.length === unitSpecs.length);
  check('new units start as available', unitsA.every((unit) => unit.status === 'available'));

  const duplicate = await fetch(`${BASE}/api/units`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ projectId: projectA.id, code: unitSpecs[0].code, type: 'شقة', areaSqm: 100, price: 1000 }),
  });
  check('duplicate unit code in same project is rejected (409)', duplicate.status === 409);

  const projectB = (await call('POST', '/projects', {
    name: `أبراج النيل ${stamp}`,
    city: 'المعادي',
    address: 'كورنيش المعادي',
  }, 201)).project;
  const unitsB = [];
  for (const spec of [
    { code: `N-${stamp}-1`, type: 'شقة', areaSqm: 110, price: 5200000, floor: 8, bedrooms: 3 },
    { code: `N-${stamp}-2`, type: 'شقة', areaSqm: 90, price: 4100000, floor: 9, bedrooms: 2 },
    { code: `N-${stamp}-3`, type: 'مكتب إداري', areaSqm: 200, price: 7800000, floor: 10, bedrooms: null },
  ]) {
    unitsB.push((await call('POST', '/units', { projectId: projectB.id, ...spec }, 201)).unit);
  }
  check(`created ${unitsB.length} units in the second project`, unitsB.length === 3);

  console.log(`\n== customers ==`);
  const customerA = (await call('POST', '/customers', {
    name: 'أحمد محمود عبد الرحمن',
    phone: '01001234567',
    email: 'ahmed.mahmoud@example.com',
    notes: 'يفضل الوحدات المواجهة للحديقة',
  }, 201)).customer;
  const customerB = (await call('POST', '/customers', {
    name: 'منة الله سيد إبراهيم',
    phone: '01112223344',
    notes: 'دفعت مقدم حجز فيلا',
  }, 201)).customer;
  const customerC = (await call('POST', '/customers', {
    name: 'شركة الرواد للاستثمار',
    phone: '0223456789',
    email: 'info@rowad.example.com',
    notes: 'عميل مؤسسي - محل تجاري',
  }, 201)).customer;
  check('three customers created', [customerA, customerB, customerC].every((c) => c.id));

  console.log(`\n== reservation -> contract ==`);
  const reservation = (await call('POST', '/reservations', {
    unitId: unitsA[2].id,
    customerId: customerA.id,
    depositAmount: 50000,
    expiresAt: '2027-01-15',
    notes: 'حجز مبدئي لمدة شهر',
  }, 201)).reservation;
  check('reservation created', Boolean(reservation.id));

  const afterReserve = (await call('GET', `/units/${unitsA[2].id}`)).unit;
  check('unit flips to reserved after reservation', afterReserve.status === 'reserved', afterReserve.status);

  const secondReserve = await fetch(`${BASE}/api/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ unitId: unitsA[2].id, customerId: customerB.id }),
  });
  check('reserving an already-reserved unit is rejected (409)', secondReserve.status === 409);

  const contractOne = (await call('POST', '/contracts', {
    reservationId: reservation.id,
    downPayment: 570000,
    months: 12,
    startDate: '2026-12-01',
    notes: 'عقد بيع شقة A-103',
  }, 201)).contract;
  check('contract created from the reservation', Boolean(contractOne.id));
  check('installment schedule has 12 rows', contractOne.installments.length === 12, String(contractOne.installments.length));

  const scheduledTotal = money(contractOne.installments.reduce((sum, row) => sum + row.amount, 0));
  check(
    'installments sum to total price minus down payment',
    scheduledTotal === money(contractOne.totalPrice - contractOne.downPayment),
    `${scheduledTotal} vs ${money(contractOne.totalPrice - contractOne.downPayment)}`,
  );
  check('first installment is due one month after start date', contractOne.installments[0].dueDate === '2027-01-01', contractOne.installments[0].dueDate);

  const afterContract = (await call('GET', `/units/${unitsA[2].id}`)).unit;
  check('unit flips to sold after contracting', afterContract.status === 'sold', afterContract.status);

  const reservationsAfter = (await call('GET', '/reservations')).items;
  const converted = reservationsAfter.find((row) => row.id === reservation.id);
  check('reservation is marked converted', converted.status === 'converted', converted.status);

  const contractTwo = (await call('POST', '/contracts', {
    unitId: unitsA[4].id,
    customerId: customerB.id,
    downPayment: 1250000,
    months: 6,
    startDate: '2026-08-01',
    notes: 'عقد فيلا - أقساط متأخرة لاختبار المتابعة',
  }, 201)).contract;
  check('second contract created without a reservation', Boolean(contractTwo.id));

  const soldUnitContract = await fetch(`${BASE}/api/contracts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ unitId: unitsA[2].id, customerId: customerC.id, months: 6 }),
  });
  check('contracting an already-sold unit is rejected (409)', soldUnitContract.status === 409);

  console.log(`\n== payments ==`);
  const paid1 = (await call('POST', `/contracts/${contractOne.id}/installments/${contractOne.installments[0].id}/pay`, {})).contract;
  check('paying an installment marks it paid', paid1.installments[0].status === 'paid', paid1.installments[0].status);

  const backdated = (await call('POST', `/contracts/${contractTwo.id}/installments/${contractTwo.installments[0].id}/pay`, {
    amount: 500000,
  })).contract;
  check(
    'part-payment on a past-due installment stays flagged overdue',
    backdated.installments[0].paidAmount === 500000 && backdated.installments[0].status === 'overdue',
    JSON.stringify(backdated.installments[0]),
  );

  const partial = (await call('POST', `/contracts/${contractOne.id}/installments/${contractOne.installments[1].id}/pay`, {
    amount: 100000,
  })).contract;
  check(
    'part-payment on a future installment is flagged partial',
    partial.installments[1].paidAmount === 100000 && partial.installments[1].status === 'partial',
    JSON.stringify(partial.installments[1]),
  );

  const overpay = await fetch(`${BASE}/api/contracts/${contractTwo.id}/installments/${contractTwo.installments[0].id}/pay`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ amount: 99999999 }),
  });
  check('overpaying an installment is rejected (400)', overpay.status === 400);

  console.log(`\n== filters ==`);
  const availableA = (await call('GET', `/units?projectId=${projectA.id}&status=available`)).items;
  check('unit list filters by project and status', availableA.every((u) => u.projectId === projectA.id && u.status === 'available'));
  const soldAll = (await call('GET', `/units?status=sold`)).items;
  check('unit list filters by status alone', soldAll.length >= 2 && soldAll.every((u) => u.status === 'sold'));

  console.log(`\n== dashboard ==`);
  const dashboard = (await call('GET', '/dashboard')).contracts;
  const units = (await call('GET', '/dashboard')).units;
  console.log('  dashboard payload:', JSON.stringify({ units, contracts: dashboard }));
  check('dashboard counts every unit', units.total === units.available + units.reserved + units.sold);
  check('dashboard shows at least 2 sold units', units.sold >= 2, String(units.sold));
  check('contracted value covers both contracts', dashboard.totalValue >= contractOne.totalPrice + contractTwo.totalPrice);
  check('collected includes down payments and paid installments', dashboard.collected > 0);
  check('overdue amount is detected on the back-dated contract', dashboard.overdue > 0, String(dashboard.overdue));

  console.log(`\n${checks.length} checks passed\n`);
}

main().catch((error) => {
  console.error('\nSMOKE TEST FAILED');
  console.error(error.message);
  process.exit(1);
});
