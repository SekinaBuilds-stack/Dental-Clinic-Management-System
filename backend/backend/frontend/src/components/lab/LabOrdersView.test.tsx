import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PatientProvider } from '../../context/PatientContext';
import { LabOrdersView } from './LabOrdersView';

const { get, patch, post } = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn(), post: vi.fn() }));
vi.mock('../../services/api', () => ({ default: { get, patch, post } }));

const order = {
  id: '11111111-1111-1111-1111-111111111111',
  patientId: '22222222-2222-2222-2222-222222222222',
  patientName: 'Mary Achieng',
  labName: 'Smile Lab',
  specifications: 'Zirconia crown',
  cost: 150,
  toothNumber: 16,
  status: 'Sent',
  createdAt: '2026-11-20T10:00:00Z',
  receivedAt: null,
};

const renderView = () =>
  render(
    <MemoryRouter>
      <PatientProvider>
        <LabOrdersView />
      </PatientProvider>
    </MemoryRouter>,
  );

describe('LabOrdersView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    get.mockResolvedValue({ data: [order] });
    patch.mockResolvedValue({ data: {} });
  });

  it('lists lab orders with patient name, lab, cost and status', async () => {
    renderView();
    expect(await screen.findByText('Mary Achieng')).toBeInTheDocument();
    expect(screen.getByText('Smile Lab')).toBeInTheDocument();
    expect(screen.getByText('150.00')).toBeInTheDocument();
    expect(screen.getAllByText('Sent').length).toBeGreaterThan(0);
  });

  it('moves a case to In Progress with one click', async () => {
    renderView();
    fireEvent.click(await screen.findByRole('button', { name: 'Mark in progress' }));
    await waitFor(() =>
      expect(patch).toHaveBeenCalledWith(`/api/v1/lab-orders/${order.id}/status`, { status: 'In Progress' }),
    );
  });

  it('filters by status', async () => {
    get.mockResolvedValue({ data: [order, { ...order, id: 'x', labName: 'Other Lab', status: 'Received', receivedAt: '2026-11-25T10:00:00Z' }] });
    renderView();
    await screen.findByText('Smile Lab');
    fireEvent.click(screen.getByRole('tab', { name: /^Received/ }));
    expect(screen.queryByText('Smile Lab')).not.toBeInTheDocument();
    expect(screen.getByText('Other Lab')).toBeInTheDocument();
  });

  it('asks for a patient before a new order can be sent', async () => {
    renderView();
    fireEvent.click(await screen.findByRole('button', { name: /New lab order/i }));
    expect(screen.getByText(/Choose a patient first/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send to lab' })).toBeDisabled();
  });

  it('shows the server error instead of crashing', async () => {
    get.mockRejectedValue({ response: { status: 403, data: { message: 'Access denied' } } });
    renderView();
    expect(await screen.findByRole('alert')).toHaveTextContent('Access denied');
  });
});
