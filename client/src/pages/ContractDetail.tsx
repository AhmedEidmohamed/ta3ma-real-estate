import { FormEvent, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, Contract, egp, formatDate, installmentStatusLabel } from '../api';
import { Badge, Card, ErrorBox, Field, FormError, Loading, Modal, PageHeader, StatCard } from '../components/ui';
import { useFetch } from '../hooks';

const statusTone: Record<string, string> = { paid: 'green', partial: 'amber', pending: 'gray', overdue: 'red' };

export default function ContractDetail() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch<{ contract: Contract }>(id ? `/contracts/${id}` : null);

  const [payTarget, setPayTarget] = useState<{ id: number; seq: number; remaining: number } | null>(null);
  const [amount, setAmount] = useState('');
  const [payError, setPayError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const contract = data?.contract;

  const submitPayment = async (event: FormEvent) => {
    event.preventDefault();
    if (!payTarget || !contract) return;
    setBusy(true);
    setPayError(null);
    try {
      await api(`/contracts/${contract.id}/installments/${payTarget.id}/pay`, {
        method: 'POST',
        body: { amount: Number(amount) },
      });
      setPayTarget(null);
      setAmount('');
      reload();
    } catch (err) {
      setPayError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Loading />;
  if (error) return <ErrorBox message={error} />;
  if (!contract) return null;

  return (
    <>
      <PageHeader
        title={`عقد رقم ${contract.contractNo}`}
        subtitle={`${contract.customerName} · الوحدة ${contract.unitCode} · ${contract.projectName}`}
        actions={
          <Link className="btn btn-ghost" to="/contracts">
            رجوع للعقود
          </Link>
        }
      />

      <div className="stat-grid stat-grid-4">
        <StatCard label="إجمالي السعر" value={egp(contract.totalPrice)} tone="navy" />
        <StatCard label="الدفعة المقدمة" value={egp(contract.downPayment)} tone="default" />
        <StatCard label="إجمالي المحصل" value={egp(contract.collected)} tone="green" />
        <StatCard label="المتبقي" value={egp(contract.outstanding)} tone={contract.overdueAmount > 0 ? 'red' : 'default'} hint={contract.overdueAmount > 0 ? `منها متأخر: ${egp(contract.overdueAmount)}` : undefined} />
      </div>

      <Card title="بيانات العقد">
        <dl className="detail-grid">
          <div>
            <dt>العميل</dt>
            <dd>{contract.customerName}</dd>
          </div>
          <div>
            <dt>الهاتف</dt>
            <dd className="mono" dir="ltr">
              {contract.customerPhone}
            </dd>
          </div>
          <div>
            <dt>الوحدة</dt>
            <dd>
              {contract.unitCode} — {contract.projectName}
            </dd>
          </div>
          <div>
            <dt>عدد أشهر التقسيط</dt>
            <dd>{contract.months} شهر</dd>
          </div>
          <div>
            <dt>تاريخ بداية العقد</dt>
            <dd>{formatDate(contract.startDate)}</dd>
          </div>
          <div>
            <dt>إجمالي الأقساط المولدة</dt>
            <dd>{egp(contract.installmentsTotal)}</dd>
          </div>
          <div>
            <dt>الحالة</dt>
            <dd>
              <Badge tone={contract.status === 'active' ? 'green' : 'gray'}>{contract.status === 'active' ? 'ساري' : contract.status}</Badge>
            </dd>
          </div>
          <div>
            <dt>ملاحظات</dt>
            <dd>{contract.notes ?? '—'}</dd>
          </div>
        </dl>
      </Card>

      <Card title="جدول الأقساط" subtitle={`${contract.installments?.length ?? 0} قسط`} padded={false}>
        <table className="table">
          <thead>
            <tr>
              <th>#</th>
              <th>تاريخ الاستحقاق</th>
              <th className="num">قيمة القسط</th>
              <th className="num">المسدد</th>
              <th className="num">المتبقي</th>
              <th>تاريخ السداد</th>
              <th>الحالة</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {contract.installments?.map((installment) => (
              <tr key={installment.id}>
                <td>{installment.seq}</td>
                <td>{formatDate(installment.dueDate)}</td>
                <td className="num">{egp(installment.amount)}</td>
                <td className="num">{egp(installment.paidAmount)}</td>
                <td className="num">{egp(installment.remaining)}</td>
                <td>{formatDate(installment.paidAt)}</td>
                <td>
                  <Badge tone={statusTone[installment.status]}>{installmentStatusLabel[installment.status]}</Badge>
                </td>
                <td>
                  {installment.status !== 'paid' ? (
                    <button
                      type="button"
                      className="btn btn-small"
                      onClick={() => {
                        setPayTarget({ id: installment.id, seq: installment.seq, remaining: installment.remaining });
                        setAmount(String(installment.remaining));
                        setPayError(null);
                      }}
                    >
                      سداد
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal
        open={Boolean(payTarget)}
        title={payTarget ? `سداد القسط رقم ${payTarget.seq}` : 'سداد قسط'}
        onClose={() => setPayTarget(null)}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setPayTarget(null)}>
              إلغاء
            </button>
            <button type="submit" form="pay-form" className="btn btn-primary" disabled={busy}>
              {busy ? 'جارٍ التسجيل…' : 'تسجيل السداد'}
            </button>
          </>
        }
      >
        <form id="pay-form" onSubmit={submitPayment} className="form">
          <p className="muted">المتبقي على القسط: {payTarget ? egp(payTarget.remaining) : '—'}</p>
          <Field label="المبلغ المسدد (ج.م)">
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              required
            />
          </Field>
          <FormError message={payError} />
        </form>
      </Modal>
    </>
  );
}
