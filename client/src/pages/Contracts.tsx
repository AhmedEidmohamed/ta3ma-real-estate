import { Link } from 'react-router-dom';
import { Contract, contractStatusLabel, egp, formatDate } from '../api';
import { Badge, Card, EmptyState, ErrorBox, Loading, PageHeader } from '../components/ui';
import { useFetch } from '../hooks';

export default function Contracts() {
  const { data, loading, error } = useFetch<{ items: Contract[]; total: number }>('/contracts');

  return (
    <>
      <PageHeader title="العقود" subtitle="العقود المسجلة وقيم التحصيل والمتبقي والمتأخرات" />

      {loading ? <Loading /> : null}
      {error ? <ErrorBox message={error} /> : null}

      {data ? (
        <Card padded={false}>
          {data.items.length === 0 ? (
            <EmptyState message="لا توجد عقود بعد. أنشئ عقداً من صفحة الحجوزات." />
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>رقم العقد</th>
                  <th>العميل</th>
                  <th>الوحدة</th>
                  <th className="num">إجمالي السعر</th>
                  <th className="num">المقدم</th>
                  <th className="num">المحصل</th>
                  <th className="num">المتبقي</th>
                  <th className="num">متأخرات</th>
                  <th>التاريخ</th>
                  <th>الحالة</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.items.map((contract) => (
                  <tr key={contract.id}>
                    <td className="mono">{contract.contractNo}</td>
                    <td>
                      {contract.customerName}
                      <span className="muted" dir="ltr">
                        {' '}
                        · {contract.customerPhone}
                      </span>
                    </td>
                    <td>
                      {contract.unitCode}
                      <span className="muted"> · {contract.projectName}</span>
                    </td>
                    <td className="num">{egp(contract.totalPrice)}</td>
                    <td className="num">{egp(contract.downPayment)}</td>
                    <td className="num">{egp(contract.collected)}</td>
                    <td className="num">{egp(contract.outstanding)}</td>
                    <td className={`num ${contract.overdueAmount > 0 ? 'danger' : ''}`}>
                      {contract.overdueAmount > 0 ? egp(contract.overdueAmount) : '—'}
                    </td>
                    <td>{formatDate(contract.startDate)}</td>
                    <td>
                      <Badge tone={contract.status === 'active' ? 'green' : 'gray'}>
                        {contractStatusLabel[contract.status] ?? contract.status}
                      </Badge>
                    </td>
                    <td>
                      <Link className="btn btn-small" to={`/contracts/${contract.id}`}>
                        التفاصيل
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      ) : null}
    </>
  );
}
