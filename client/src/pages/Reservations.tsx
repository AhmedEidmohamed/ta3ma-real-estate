import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, egp, formatDate, Reservation, reservationStatusLabel, todayIso } from '../api';
import { Badge, Card, EmptyState, ErrorBox, Field, FormError, Loading, Modal, PageHeader } from '../components/ui';
import { useFetch } from '../hooks';

const statusTone: Record<string, string> = { active: 'amber', converted: 'green', cancelled: 'gray' };

export default function Reservations() {
  const [status, setStatus] = useState('');
  const { data, loading, error, reload } = useFetch<{ items: Reservation[] }>(
    `/reservations${status ? `?status=${status}` : ''}`,
  );

  const [target, setTarget] = useState<Reservation | null>(null);
  const [form, setForm] = useState({ totalPrice: '', downPayment: '', months: '12', startDate: todayIso() });
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [createdContract, setCreatedContract] = useState<{ id: number; contractNo: string } | null>(null);

  const openContract = (reservation: Reservation) => {
    setTarget(reservation);
    setFormError(null);
    setForm({
      totalPrice: String(reservation.unitPrice ?? ''),
      downPayment: String(Math.round((reservation.unitPrice ?? 0) * 0.2)),
      months: '12',
      startDate: todayIso(),
    });
  };

  const submitContract = async (event: FormEvent) => {
    event.preventDefault();
    if (!target) return;
    setBusy(true);
    setFormError(null);
    try {
      const payload = await api<{ contract: { id: number; contractNo: string } }>('/contracts', {
        method: 'POST',
        body: {
          reservationId: target.id,
          totalPrice: Number(form.totalPrice),
          downPayment: Number(form.downPayment || 0),
          months: Number(form.months),
          startDate: form.startDate,
        },
      });
      setCreatedContract(payload.contract);
      setTarget(null);
      reload();
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (reservation: Reservation) => {
    try {
      await api(`/reservations/${reservation.id}/cancel`, { method: 'POST' });
      reload();
    } catch (err) {
      window.alert((err as Error).message);
    }
  };

  return (
    <>
      <PageHeader title="الحجوزات" subtitle="حجوزات الوحدات وتحويلها إلى عقود" />

      <div className="toolbar">
        <select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="الحالة">
          <option value="">كل الحالات</option>
          <option value="active">نشط</option>
          <option value="converted">تم التعاقد</option>
          <option value="cancelled">ملغي</option>
        </select>
        <span className="toolbar-count">{data ? `${data.items.length} حجز` : ''}</span>
      </div>

      {createdContract ? (
        <div className="notice">
          تم إنشاء العقد <strong className="mono">{createdContract.contractNo}</strong> بنجاح.{' '}
          <Link className="link" to={`/contracts/${createdContract.id}`}>
            عرض العقد والأقساط
          </Link>
        </div>
      ) : null}

      {loading ? <Loading /> : null}
      {error ? <ErrorBox message={error} /> : null}

      {data ? (
        <Card padded={false}>
          {data.items.length === 0 ? (
            <EmptyState message="لا توجد حجوزات" />
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>الوحدة</th>
                  <th>المشروع</th>
                  <th>العميل</th>
                  <th>الهاتف</th>
                  <th className="num">مبلغ الحجز</th>
                  <th>تاريخ الحجز</th>
                  <th>ينتهي في</th>
                  <th>الحالة</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.items.map((reservation) => (
                  <tr key={reservation.id}>
                    <td className="mono">{reservation.unitCode}</td>
                    <td>{reservation.projectName}</td>
                    <td>{reservation.customerName}</td>
                    <td className="mono" dir="ltr">
                      {reservation.customerPhone}
                    </td>
                    <td className="num">{egp(reservation.depositAmount)}</td>
                    <td>{formatDate(reservation.reservedAt)}</td>
                    <td>{formatDate(reservation.expiresAt)}</td>
                    <td>
                      <Badge tone={statusTone[reservation.status] ?? 'gray'}>
                        {reservationStatusLabel[reservation.status] ?? reservation.status}
                      </Badge>
                    </td>
                    <td className="actions">
                      {reservation.status === 'active' ? (
                        <>
                          <button type="button" className="btn btn-small btn-primary" onClick={() => openContract(reservation)}>
                            إنشاء عقد
                          </button>
                          <button type="button" className="btn btn-small btn-ghost" onClick={() => cancel(reservation)}>
                            إلغاء
                          </button>
                        </>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      ) : null}

      <Modal
        open={Boolean(target)}
        title={target ? `إنشاء عقد للوحدة ${target.unitCode}` : 'إنشاء عقد'}
        onClose={() => setTarget(null)}
        width={560}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setTarget(null)}>
              إلغاء
            </button>
            <button type="submit" form="contract-form" className="btn btn-primary" disabled={busy}>
              {busy ? 'جارٍ الإنشاء…' : 'إنشاء العقد وتوليد الأقساط'}
            </button>
          </>
        }
      >
        <form id="contract-form" onSubmit={submitContract} className="form form-grid">
          <p className="muted span-2">
            العميل: {target?.customerName} — الوحدة {target?.unitCode} ({target?.projectName})
          </p>
          <Field label="إجمالي السعر (ج.م)">
            <input
              type="number"
              min="1"
              step="0.01"
              value={form.totalPrice}
              onChange={(event) => setForm({ ...form, totalPrice: event.target.value })}
              required
            />
          </Field>
          <Field label="الدفعة المقدمة (ج.م)">
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.downPayment}
              onChange={(event) => setForm({ ...form, downPayment: event.target.value })}
            />
          </Field>
          <Field label="عدد أشهر التقسيط">
            <input
              type="number"
              min="1"
              max="120"
              value={form.months}
              onChange={(event) => setForm({ ...form, months: event.target.value })}
              required
            />
          </Field>
          <Field label="تاريخ بداية العقد">
            <input
              type="date"
              value={form.startDate}
              onChange={(event) => setForm({ ...form, startDate: event.target.value })}
              required
            />
          </Field>
          <p className="muted span-2">
            المتبقي للتقسيط:{' '}
            {egp(Math.max(0, Number(form.totalPrice || 0) - Number(form.downPayment || 0)))}
          </p>
          <FormError message={formError} />
        </form>
      </Modal>
    </>
  );
}
