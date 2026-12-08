import { Link } from 'react-router-dom';
import { Dashboard as DashboardData, egp, formatDate, number } from '../api';
import { Card, ErrorBox, Loading, PageHeader, StatCard } from '../components/ui';
import { useFetch } from '../hooks';

export default function Dashboard() {
  const { data, loading, error } = useFetch<DashboardData>('/dashboard');

  if (loading) return <Loading />;
  if (error) return <ErrorBox message={error} />;
  if (!data) return null;

  return (
    <>
      <PageHeader title="لوحة التحكم" subtitle="نظرة سريعة على المحفظة العقارية والتحصيل" />

      <div className="stat-grid">
        <StatCard label="إجمالي الوحدات" value={number(data.units.total)} hint={`${number(data.projects)} مشروع`} tone="navy" />
        <StatCard label="وحدات متاحة" value={number(data.units.available)} tone="green" hint="جاهزة للبيع" />
        <StatCard label="وحدات محجوزة" value={number(data.units.reserved)} tone="amber" hint={`${number(data.reservations.active)} حجز نشط`} />
        <StatCard label="وحدات مبيعة" value={number(data.units.sold)} tone="blue" hint={`${number(data.contracts.count)} عقد`} />
        <StatCard label="إجمالي قيمة العقود" value={egp(data.contracts.totalValue)} tone="navy" />
        <StatCard label="إجمالي المحصل" value={egp(data.contracts.collected)} tone="green" hint="مقدمات + أقساط مسددة" />
        <StatCard label="المتبقي على العملاء" value={egp(data.contracts.outstanding)} tone="default" />
        <StatCard label="إجمالي المتأخرات" value={egp(data.contracts.overdue)} tone="red" hint="أقساط تجاوزت موعدها" />
      </div>

      <div className="grid-2">
        <Card title="أقساط مستحقة قريباً" subtitle="الأقساط غير المسددة خلال الشهرين القادمين" padded={false}>
          {data.upcomingInstallments.length === 0 ? (
            <div className="state">لا توجد أقساط مستحقة قريباً</div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>العقد</th>
                  <th>العميل</th>
                  <th>الوحدة</th>
                  <th>الاستحقاق</th>
                  <th className="num">المتبقي</th>
                </tr>
              </thead>
              <tbody>
                {data.upcomingInstallments.map((row) => (
                  <tr key={row.id}>
                    <td className="mono">{row.contractNo}</td>
                    <td>{row.customerName}</td>
                    <td>{row.unitCode}</td>
                    <td>{formatDate(row.dueDate)}</td>
                    <td className="num">{egp(row.remaining)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        <Card title="أحدث العقود" subtitle="آخر العقود المسجلة في النظام" padded={false}>
          {data.recentContracts.length === 0 ? (
            <div className="state">لا توجد عقود بعد</div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>رقم العقد</th>
                  <th>العميل</th>
                  <th>الوحدة</th>
                  <th className="num">القيمة</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.recentContracts.map((row) => (
                  <tr key={row.id}>
                    <td className="mono">{row.contractNo}</td>
                    <td>{row.customerName}</td>
                    <td>
                      {row.unitCode}
                      <span className="muted"> · {row.projectName}</span>
                    </td>
                    <td className="num">{egp(row.totalPrice)}</td>
                    <td>
                      <Link className="link" to={`/contracts/${row.id}`}>
                        عرض
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      <div className="stat-strip">
        <div>
          <span className="muted">عملاء مسجلون</span>
          <strong>{number(data.customers)}</strong>
        </div>
        <div>
          <span className="muted">مشاريع</span>
          <strong>{number(data.projects)}</strong>
        </div>
        <div>
          <span className="muted">حجوزات نشطة</span>
          <strong>{number(data.reservations.active)}</strong>
        </div>
      </div>
    </>
  );
}
