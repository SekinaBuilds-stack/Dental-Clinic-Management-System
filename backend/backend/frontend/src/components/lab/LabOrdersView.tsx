import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check, FlaskConical, Pencil, Plus, X } from 'lucide-react';
import api from '../../services/api';
import { errMsg, useList } from '../../lib/useApi';
import { usePatient } from '../../context/PatientContext';
import { EmptyRow, ErrorNote, SuccessNote } from '../common/Feedback';

interface LabOrder {
  id: string;
  patientId: string;
  patientName: string | null;
  labName: string;
  specifications: string;
  cost: number;
  toothNumber: number | null;
  status: 'Sent' | 'In Progress' | 'Received';
  createdAt: string;
  receivedAt: string | null;
}

const STATUSES = ['Sent', 'In Progress', 'Received'] as const;
const NEXT: Record<string, { to: 'In Progress' | 'Received'; label: string } | undefined> = {
  Sent: { to: 'In Progress', label: 'Mark in progress' },
  'In Progress': { to: 'Received', label: 'Mark received' },
};
const BADGE: Record<string, string> = {
  Sent: 'bg-blue-50 text-blue-700',
  'In Progress': 'bg-amber-50 text-amber-700',
  Received: 'bg-emerald-50 text-emerald-700',
};

export function LabOrdersView() {
  const orders = useList<LabOrder>('/api/v1/lab-orders');
  const { patient } = usePatient();
  const [filter, setFilter] = useState<'All' | (typeof STATUSES)[number]>('All');
  const [showForm, setShowForm] = useState(false);
  const [labName, setLabName] = useState('');
  const [specifications, setSpecifications] = useState('');
  const [cost, setCost] = useState('');
  const [tooth, setTooth] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(null);

  const count = (s: string) => orders.data.filter((o) => o.status === s).length;
  const rows = filter === 'All' ? orders.data : orders.data.filter((o) => o.status === filter);

  const run = async (id: string, message: string, call: () => Promise<unknown>) => {
    setBusy(id);
    setError('');
    setOk('');
    try {
      await call();
      setOk(message);
      orders.reload();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy('');
    }
  };

  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (!patient) return;
    await run('new', 'Lab order sent.', async () => {
      await api.post('/api/v1/lab-orders', {
        patientId: patient.id,
        labName,
        specifications,
        cost: Number(cost || 0),
        ...(tooth ? { toothNumber: Number(tooth) } : {}),
      });
      setLabName('');
      setSpecifications('');
      setCost('');
      setTooth('');
      setShowForm(false);
    });
  };

  const saveCost = async () => {
    if (!editing) return;
    const { id, value } = editing;
    await run(id, 'Cost updated.', () => api.patch(`/api/v1/lab-orders/${id}/cost`, { cost: Number(value) }));
    setEditing(null);
  };

  const input = 'w-full rounded-xl border border-gray-300 bg-white p-3 text-xs outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-gray-100 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
            <FlaskConical size={20} />
          </span>
          <div>
            <h1 className="text-lg font-bold text-gray-900">Lab Orders</h1>
            <p className="text-xs text-gray-500">Track cases sent to the dental laboratory, their status and cost</p>
          </div>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700"
        >
          {showForm ? <X size={14} /> : <Plus size={14} />} {showForm ? 'Close' : 'New lab order'}
        </button>
      </div>

      <ErrorNote message={error || orders.error} />
      <SuccessNote message={ok} />

      {showForm && (
        <form onSubmit={create} className="space-y-4 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
          {patient ? (
            <p className="text-xs text-gray-600">
              For patient <strong className="text-gray-900">{patient.label}</strong>
            </p>
          ) : (
            <p className="rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-800">
              Choose a patient first. <Link to="/patients/search" className="underline">Search for a patient</Link> and come back.
            </p>
          )}
          <div className="grid gap-4 md:grid-cols-4">
            <div className="md:col-span-2">
              <label htmlFor="lab-name" className="mb-1 block text-[10px] font-bold uppercase text-gray-500">Laboratory</label>
              <input id="lab-name" required className={input} value={labName} onChange={(e) => setLabName(e.target.value)} placeholder="e.g. Smile Dental Lab" />
            </div>
            <div>
              <label htmlFor="lab-tooth" className="mb-1 block text-[10px] font-bold uppercase text-gray-500">Tooth (optional)</label>
              <input id="lab-tooth" type="number" min="1" max="99" className={input} value={tooth} onChange={(e) => setTooth(e.target.value)} placeholder="e.g. 16" />
            </div>
            <div>
              <label htmlFor="lab-cost" className="mb-1 block text-[10px] font-bold uppercase text-gray-500">Cost</label>
              <input id="lab-cost" type="number" min="0" step="0.01" required className={input} value={cost} onChange={(e) => setCost(e.target.value)} placeholder="0.00" />
            </div>
          </div>
          <div>
            <label htmlFor="lab-specs" className="mb-1 block text-[10px] font-bold uppercase text-gray-500">Case specifications</label>
            <textarea id="lab-specs" required rows={3} className={input} value={specifications} onChange={(e) => setSpecifications(e.target.value)} placeholder="Type of work, material, shade, special instructions" />
          </div>
          <button type="submit" disabled={!patient || busy === 'new'} className="rounded-2xl bg-emerald-600 px-5 py-3 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-40">
            {busy === 'new' ? 'Sending…' : 'Send to lab'}
          </button>
        </form>
      )}

      <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
        <div role="tablist" className="mb-5 flex flex-wrap gap-2">
          {(['All', ...STATUSES] as const).map((s) => (
            <button
              key={s}
              role="tab"
              aria-selected={filter === s}
              onClick={() => setFilter(s)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${filter === s ? 'bg-emerald-600 text-white shadow' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              {s} ({s === 'All' ? orders.data.length : count(s)})
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b font-bold uppercase tracking-wider text-gray-400">
                <th className="pb-3">Patient</th>
                <th className="pb-3">Laboratory</th>
                <th className="pb-3">Tooth</th>
                <th className="pb-3">Specifications</th>
                <th className="pb-3">Cost</th>
                <th className="pb-3">Status</th>
                <th className="pb-3">Sent</th>
                <th className="pb-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {rows.length === 0 && <EmptyRow cols={8} loading={orders.loading} text="No lab orders here." />}
              {rows.map((o) => {
                const next = NEXT[o.status];
                return (
                  <tr key={o.id} className="align-top hover:bg-gray-50/50">
                    <td className="py-3 font-bold text-gray-900">{o.patientName ?? `${o.patientId.slice(0, 8)}…`}</td>
                    <td className="py-3 text-gray-700">{o.labName}</td>
                    <td className="py-3 text-gray-600">{o.toothNumber ?? '—'}</td>
                    <td className="max-w-xs py-3 text-gray-600">{o.specifications}</td>
                    <td className="py-3 font-bold text-gray-900">
                      {editing?.id === o.id ? (
                        <span className="inline-flex items-center gap-1">
                          <input
                            aria-label="New cost"
                            type="number"
                            min="0"
                            step="0.01"
                            autoFocus
                            value={editing.value}
                            onChange={(e) => setEditing({ id: o.id, value: e.target.value })}
                            className="w-20 rounded-lg border border-gray-300 p-1.5 text-xs"
                          />
                          <button aria-label="Save cost" onClick={saveCost} className="rounded-lg p-1 text-emerald-600 hover:bg-emerald-50"><Check size={14} /></button>
                          <button aria-label="Cancel" onClick={() => setEditing(null)} className="rounded-lg p-1 text-gray-400 hover:bg-gray-100"><X size={14} /></button>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5">
                          {Number(o.cost).toFixed(2)}
                          <button aria-label="Edit cost" onClick={() => setEditing({ id: o.id, value: String(o.cost) })} className="rounded-lg p-1 text-gray-300 hover:bg-gray-100 hover:text-gray-600"><Pencil size={12} /></button>
                        </span>
                      )}
                    </td>
                    <td className="py-3"><span className={`rounded-xl px-2.5 py-1 text-[10px] font-bold ${BADGE[o.status]}`}>{o.status}</span></td>
                    <td className="py-3 text-gray-500">{new Date(o.createdAt).toLocaleDateString()}</td>
                    <td className="py-3 text-right">
                      {next ? (
                        <button
                          disabled={busy === o.id}
                          onClick={() => run(o.id, `Marked ${next.to.toLowerCase()}.`, () => api.patch(`/api/v1/lab-orders/${o.id}/status`, { status: next.to }))}
                          className="rounded-xl border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-40"
                        >
                          {next.label}
                        </button>
                      ) : (
                        <span className="text-[11px] font-semibold text-gray-400">{o.receivedAt ? `Received ${new Date(o.receivedAt).toLocaleDateString()}` : 'Done'}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
