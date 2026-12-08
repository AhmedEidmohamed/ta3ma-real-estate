#!/usr/bin/env node
/**
 * Seeds a realistic Arabic demo dataset (3 projects, 13 units, 4 customers,
 * 1 active reservation, 2 contracts with payment history).
 * Usage: node scripts/demo-data.mjs   (requires a running API on :4000 and an empty database)
 */
const BASE = process.env.API_URL ?? 'http://localhost:4000';
const EMAIL = process.env.ADMIN_EMAIL ?? 'admin@aqar.local';
const PASSWORD = process.env.ADMIN_PASSWORD ?? 'Admin@12345';

let token = '';

async function call(method, path, body, expected = 200) {
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (response.status !== expected) throw new Error(`${method} ${path} -> ${response.status}: ${text}`);
  return text ? JSON.parse(text) : {};
}

const projects = [
  {
    name: 'كمبوند النخيل',
    city: 'الشيخ زايد، الجيزة',
    address: 'الحي الأول، الشيخ زايد',
    description: 'كمبوند سكني متكامل على مساحة 42 فدان مع نادي ومساحات خضراء.',
    units: [
      { code: 'A-101', type: 'شقة', areaSqm: 120, price: 3500000, floor: 1, bedrooms: 3 },
      { code: 'A-102', type: 'شقة', areaSqm: 135, price: 3900000, floor: 1, bedrooms: 3 },
      { code: 'A-103', type: 'شقة', areaSqm: 95, price: 2850000, floor: 2, bedrooms: 2 },
      { code: 'A-201', type: 'شقة', areaSqm: 150, price: 4300000, floor: 3, bedrooms: 4 },
      { code: 'V-01', type: 'فيلا', areaSqm: 320, price: 12500000, floor: null, bedrooms: 5 },
      { code: 'V-02', type: 'فيلا', areaSqm: 360, price: 14200000, floor: null, bedrooms: 6 },
      { code: 'S-01', type: 'محل تجاري', areaSqm: 60, price: 2100000, floor: 0, bedrooms: null },
    ],
  },
  {
    name: 'أبراج النيل',
    city: 'المعادي، القاهرة',
    address: 'كورنيش المعادي، برج 12',
    description: 'برج سكني إداري بإطلالة مباشرة على النيل.',
    units: [
      { code: 'N-801', type: 'شقة', areaSqm: 110, price: 5200000, floor: 8, bedrooms: 3 },
      { code: 'N-802', type: 'شقة', areaSqm: 90, price: 4100000, floor: 9, bedrooms: 2 },
      { code: 'N-1001', type: 'مكتب إداري', areaSqm: 200, price: 7800000, floor: 10, bedrooms: null },
    ],
  },
  {
    name: 'بيت الوطن',
    city: 'القاهرة الجديدة',
    address: 'التجمع الخامس، الحي الثالث',
    description: 'توين هاوس وتاون هاوس بمستوى تشطيب فاخر.',
    units: [
      { code: 'T-11', type: 'تاون هاوس', areaSqm: 240, price: 8400000, floor: null, bedrooms: 4 },
      { code: 'T-12', type: 'تاون هاوس', areaSqm: 240, price: 8600000, floor: null, bedrooms: 4 },
      { code: 'T-15', type: 'تاون هاوس', areaSqm: 265, price: 9100000, floor: null, bedrooms: 4 },
    ],
  },
];

const customers = [
  { name: 'أحمد محمود عبد الرحمن', phone: '01001234567', email: 'ahmed.mahmoud@example.com', notes: 'يفضل الوحدات المواجهة للحديقة.' },
  { name: 'منة الله سيد إبراهيم', phone: '01112223344', email: 'menna.sayed@example.com', notes: 'سددت مقدم فيلا النخيل.' },
  { name: 'شركة الرواد للاستثمار العقاري', phone: '0223456789', email: 'info@rowad.example.com', notes: 'عميل مؤسسي - مهتم بالوحدات الإدارية.' },
  { name: 'كريم هشام فؤاد', phone: '01098765432', email: null, notes: 'حجز شقة A-201 لمدة شهر.' },
];

async function main() {
  token = (await call('POST', '/auth/login', { email: EMAIL, password: PASSWORD })).token;

  const existing = await call('GET', '/projects');
  if (existing.items.length > 0) {
    console.log(`Database already has ${existing.items.length} project(s); demo data skipped.`);
    return;
  }

  const unitIds = {};
  for (const project of projects) {
    const created = (await call('POST', '/projects', {
      name: project.name,
      city: project.city,
      address: project.address,
      description: project.description,
    }, 201)).project;
    for (const unit of project.units) {
      const row = (await call('POST', '/units', { projectId: created.id, ...unit }, 201)).unit;
      unitIds[unit.code] = row.id;
    }
    console.log(`created project ${project.name} with ${project.units.length} units`);
  }

  const customerIds = {};
  for (const customer of customers) {
    const row = (await call('POST', '/customers', customer, 201)).customer;
    customerIds[customer.phone] = row.id;
  }
  console.log(`created ${customers.length} customers`);

  // Contract 1: villa sold in June 2026 with payment history (some overdue).
  const villaReservation = (await call('POST', '/reservations', {
    unitId: unitIds['V-01'],
    customerId: customerIds['01112223344'],
    depositAmount: 100000,
    reservedAt: '2026-05-20',
    expiresAt: '2026-06-05',
  }, 201)).reservation;

  const contractOne = (await call('POST', '/contracts', {
    reservationId: villaReservation.id,
    totalPrice: 12500000,
    downPayment: 2500000,
    months: 24,
    startDate: '2026-06-01',
    notes: 'عقد بيع فيلا V-01 - كمبوند النخيل',
  }, 201)).contract;

  await call('POST', `/contracts/${contractOne.id}/installments/${contractOne.installments[0].id}/pay`, { paidAt: '2026-07-05' });
  await call('POST', `/contracts/${contractOne.id}/installments/${contractOne.installments[1].id}/pay`, { paidAt: '2026-08-03' });
  await call('POST', `/contracts/${contractOne.id}/installments/${contractOne.installments[2].id}/pay`, { amount: 200000 });
  console.log(`created contract ${contractOne.contractNo} with 24 installments and 3 payments`);

  // Contract 2: apartment sold in December 2026, all installments still ahead.
  const apartmentReservation = (await call('POST', '/reservations', {
    unitId: unitIds['A-101'],
    customerId: customerIds['01001234567'],
    depositAmount: 50000,
    reservedAt: '2026-11-25',
  }, 201)).reservation;

  const contractTwo = (await call('POST', '/contracts', {
    reservationId: apartmentReservation.id,
    totalPrice: 3500000,
    downPayment: 700000,
    months: 12,
    startDate: '2026-12-01',
    notes: 'عقد بيع شقة A-101',
  }, 201)).contract;
  console.log(`created contract ${contractTwo.contractNo} with 12 installments`);

  // One reservation still waiting to become a contract.
  const pending = (await call('POST', '/reservations', {
    unitId: unitIds['A-201'],
    customerId: customerIds['01098765432'],
    depositAmount: 50000,
    expiresAt: '2027-01-15',
    notes: 'حجز مبدئي - العميل يراجع خطة السداد',
  }, 201)).reservation;
  console.log(`created pending reservation #${pending.id} on unit A-201`);

  const dashboard = await call('GET', '/dashboard');
  console.log('dashboard:', JSON.stringify(dashboard.units), JSON.stringify(dashboard.contracts));
}

main().catch((error) => {
  console.error('DEMO DATA FAILED:', error.message);
  process.exit(1);
});
