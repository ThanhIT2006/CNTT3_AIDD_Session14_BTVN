import React, {useEffect, useState} from 'react';

const NAMES = {wash: 'Giặt', wash_dry: 'Giặt sấy', wash_iron: 'Giặt ủi'};
const ST = {received: 'Mới nhận', washing: 'Đang giặt', ready: 'Chờ trả', delivered: 'Đã trả', cancelled: 'Đã huỷ'};
const NEXT = {received: 'washing', washing: 'ready', ready: 'delivered'};
const money = (n) => n.toLocaleString('vi-VN') + ' đ';
const vnDate = (s) => (s ? s.split('-').reverse().join('/') : '');

export default function App() {
  const [list, setList] = useState([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [f, setF] = useState({customer: '', phone: '', service: 'wash', weight: '', express: false});
  const [msg, setMsg] = useState('');
  const [report, setReport] = useState(null);

  async function load() {
    try {
      const [ordersRes, reportRes] = await Promise.all([
        fetch('/api/orders?q=' + encodeURIComponent(q) + '&status=' + encodeURIComponent(status)),
        fetch('/api/report'),
      ]);
      if (!ordersRes.ok || !reportRes.ok) {
        setMsg('Không tải được dữ liệu từ máy chủ');
        return;
      }
      const [ordersData, reportData] = await Promise.all([ordersRes.json(), reportRes.json()]);
      setList(ordersData);
      setReport(reportData);
    } catch {
      setMsg('Lỗi kết nối tới máy chủ');
    }
  }
  useEffect(() => {
    load();
  }, [q, status]);

  // tam tinh (copy tu server)
  let preview = 0;
  const w = Number(f.weight);
  if (w > 0 && w <= 100) {
    preview = {wash: 15000, wash_dry: 20000, wash_iron: 30000}[f.service] * w;
    if (w >= 5) preview = preview * 0.9;
    if (f.express) preview = preview * 1.3;
    preview = Math.round(preview);
  }

  async function save(e) {
    e.preventDefault();
    try {
      const r = await fetch('/api/orders', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(f),
      });
      const d = await r.json();
      if (!r.ok) return setMsg(d.error || 'Không thể lưu phiếu');
      setMsg('Đã lưu phiếu #' + d.id + ', thành tiền ' + money(d.total));
      setF({customer: '', phone: '', service: 'wash', weight: '', express: false});
      load();
    } catch {
      setMsg('Lỗi kết nối khi lưu phiếu');
    }
  }

  async function move(id, s) {
    if (s === 'cancelled' && !window.confirm('Huỷ phiếu #' + id + '?')) return;
    try {
      const r = await fetch('/api/orders/' + id + '/status', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({status: s}),
      });
      if (!r.ok) {
        const d = await r.json();
        return setMsg(d.error || 'Không chuyển được trạng thái');
      }
      setMsg('');
      load();
    } catch {
      setMsg('Lỗi kết nối khi cập nhật trạng thái');
    }
  }

  return (
    <main>
      <h1>Giặt Là Cô Ba</h1>
      {report && <p className="report">Hôm nay đã trả {report.count} phiếu, thu {money(report.revenue)}</p>}
      <form onSubmit={save}>
        <input placeholder="Tên khách" value={f.customer} onChange={(e) => setF({...f, customer: e.target.value})} />
        <input placeholder="Số điện thoại" value={f.phone} onChange={(e) => setF({...f, phone: e.target.value})} />
        <select value={f.service} onChange={(e) => setF({...f, service: e.target.value})}>
          {Object.keys(NAMES).map((k) => <option key={k} value={k}>{NAMES[k]}</option>)}
        </select>
        <input type="number" step="0.1" placeholder="Số kg" value={f.weight} onChange={(e) => setF({...f, weight: e.target.value})} />
        <label className="express-toggle">
          <input type="checkbox" checked={f.express} onChange={(e) => setF({...f, express: e.target.checked})} />
          Giặt gấp
        </label>
        <span>Tạm tính: <b>{money(preview)}</b></span>
        <button>Lưu phiếu</button>
      </form>
      {msg && <p className="msg">{msg}</p>}
      <div className="filters">
        <input placeholder="Tìm tên hoặc số điện thoại" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Tất cả</option>
          {Object.keys(ST).map((k) => <option key={k} value={k}>{ST[k]}</option>)}
        </select>
      </div>
      {list.map((o) => (
        <div className="card" key={o.id}>
          <b>#{o.id} {o.customer}</b> · {o.phone} {o.express && <span className="badge-express">GẤP</span>}
          <div>{NAMES[o.service]} {o.weight} kg · {money(o.total)}</div>
          <div>Nhận {vnDate(o.receivedDate)} · Hẹn trả {vnDate(o.pickupDate)} · <i>{ST[o.status]}</i></div>
          {NEXT[o.status] && <button onClick={() => move(o.id, NEXT[o.status])}>Chuyển: {ST[NEXT[o.status]]}</button>}
          {o.status === 'received' && <button onClick={() => move(o.id, 'cancelled')}>Huỷ</button>}
        </div>
      ))}
    </main>
  );
}
