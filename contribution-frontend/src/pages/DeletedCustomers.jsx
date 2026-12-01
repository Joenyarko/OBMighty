import { useState, useEffect } from 'react';
import { customerAPI, branchAPI, userAPI } from '../services/api';
import { showSuccess, showError, showConfirm } from '../utils/sweetalert';
import { useAuth } from '../context/AuthContext';
import {
    Trash2, RotateCcw, Eye, Search, X, CreditCard,
    User, Phone, MapPin, Calendar, AlertTriangle, CheckCircle2, FileText
} from 'lucide-react';
import '../styles/DeletedCustomers.css';

function DeletedCustomers() {
    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [branchFilter, setBranchFilter] = useState('');
    const [workerFilter, setWorkerFilter] = useState('');
    const [branches, setBranches] = useState([]);
    const [workers, setWorkers] = useState([]);

    const [pagination, setPagination] = useState({
        current_page: 1,
        last_page: 1,
        total: 0,
        from: 0,
        to: 0,
    });

    // Detail modal state
    const [detailModalOpen, setDetailModalOpen] = useState(false);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailData, setDetailData] = useState(null);
    const [actionLoadingId, setActionLoadingId] = useState(null);

    const { isCEO, isSecretary, isManager, user } = useAuth();

    useEffect(() => {
        if (isCEO || isSecretary || isManager) {
            fetchFilterOptions();
        }
    }, [isCEO, isSecretary, isManager]);

    useEffect(() => {
        fetchTrashedCustomers(1);
    }, [branchFilter, workerFilter]);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchTrashedCustomers(1);
        }, 400);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    const fetchFilterOptions = async () => {
        try {
            const [workerRes, branchRes] = await Promise.all([
                userAPI.getAll(),
                branchAPI.getAll(),
            ]);
            const workerList = Array.isArray(workerRes.data) ? workerRes.data : (workerRes.data?.data || []);
            if ((isSecretary || isManager) && user?.branch_id && !isCEO) {
                setWorkers(workerList.filter(w => w.branch_id === user.branch_id));
            } else {
                setWorkers(workerList);
            }
            const branchList = Array.isArray(branchRes.data) ? branchRes.data : (branchRes.data?.data || []);
            setBranches(branchList);
        } catch (error) {
            console.error('Failed to load filter options', error);
        }
    };

    const fetchTrashedCustomers = async (page = 1) => {
        try {
            setLoading(true);
            const params = {
                page,
                per_page: 15,
                search: searchTerm || undefined,
                branch_id: branchFilter || undefined,
                worker_id: workerFilter || undefined,
            };
            const response = await customerAPI.getTrashed(params);
            const data = response.data;
            setCustomers(data.data || []);
            setPagination({
                current_page: data.current_page || 1,
                last_page: data.last_page || 1,
                total: data.total || 0,
                from: data.from || 0,
                to: data.to || 0,
            });
        } catch (error) {
            console.error('Failed to fetch deleted customers', error);
            showError(error.response?.data?.message || 'Failed to load deleted customers');
        } finally {
            setLoading(false);
        }
    };

    const handleViewDetails = async (customer) => {
        setDetailModalOpen(true);
        setDetailLoading(true);
        setDetailData(null);
        try {
            const response = await customerAPI.getTrashedDetails(customer.id);
            setDetailData(response.data);
        } catch (error) {
            console.error('Failed to load customer details', error);
            showError(error.response?.data?.message || 'Failed to load deleted customer details');
            setDetailModalOpen(false);
        } finally {
            setDetailLoading(false);
        }
    };

    const handleRestore = async (customer) => {
        const confirmed = await showConfirm(
            'Restore Customer?',
            `Are you sure you want to restore "${customer.name}" back to active customers?`,
            'Yes, Restore'
        );
        if (!confirmed.isConfirmed) return;

        try {
            setActionLoadingId(customer.id);
            await customerAPI.restore(customer.id);
            showSuccess(`"${customer.name}" has been restored successfully.`);
            if (detailModalOpen && detailData?.customer?.id === customer.id) {
                setDetailModalOpen(false);
            }
            fetchTrashedCustomers(pagination.current_page);
        } catch (error) {
            showError(error.response?.data?.message || 'Failed to restore customer');
        } finally {
            setActionLoadingId(null);
        }
    };

    const handleForceDelete = async (customer) => {
        const confirmed = await showConfirm(
            'Permanently Delete Customer?',
            `This will PERMANENTLY erase "${customer.name}" and all of their remaining card & payment records. This action cannot be undone!`,
            'Delete Permanently'
        );
        if (!confirmed.isConfirmed) return;

        try {
            setActionLoadingId(customer.id);
            await customerAPI.forceDelete(customer.id);
            showSuccess(`"${customer.name}" has been permanently deleted.`);
            if (detailModalOpen && detailData?.customer?.id === customer.id) {
                setDetailModalOpen(false);
            }
            fetchTrashedCustomers(pagination.current_page);
        } catch (error) {
            showError(error.response?.data?.message || 'Failed to permanently delete customer');
        } finally {
            setActionLoadingId(null);
        }
    };

    const formatCurrency = (amount) => {
        const num = parseFloat(amount || 0);
        return `GHS ${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    };

    const formatDate = (dateStr) => {
        if (!dateStr) return '—';
        try {
            return new Date(dateStr).toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
            });
        } catch {
            return dateStr;
        }
    };

    const formatDateTime = (dateStr) => {
        if (!dateStr) return '—';
        try {
            return new Date(dateStr).toLocaleString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
            });
        } catch {
            return dateStr;
        }
    };

    return (
        <div className="recycle-bin-container">
            <div className="page-header recycle-header">
                <div>
                    <h1 className="recycle-title">
                        <Trash2 size={28} />
                        <span>Recycle Bin — Deleted Customers</span>
                    </h1>
                    <p>
                        View previously deleted customers, inspect their details and card payment history, restore them, or permanently remove them.
                    </p>
                </div>
                <div className="recycle-count-badge">
                    <span className="count-number">{pagination.total}</span>
                    <span className="count-label">Deleted {pagination.total === 1 ? 'Customer' : 'Customers'}</span>
                </div>
            </div>

            {/* Search & Filters */}
            <div className="controls-section">
                <div className="search-form">
                    <Search size={18} className="recycle-search-icon" />
                    <input
                        type="text"
                        className="search-input recycle-search-input"
                        placeholder="Search deleted customers by name, phone, or location..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>

                <div className="filters-group">
                    {isCEO && branches.length > 0 && (
                        <select
                            className="filter-select"
                            value={branchFilter}
                            onChange={(e) => setBranchFilter(e.target.value)}
                        >
                            <option value="">All Branches</option>
                            {branches.map(b => (
                                <option key={b.id} value={b.id}>{b.name}</option>
                            ))}
                        </select>
                    )}

                    {workers.length > 0 && (
                        <select
                            className="filter-select"
                            value={workerFilter}
                            onChange={(e) => setWorkerFilter(e.target.value)}
                        >
                            <option value="">All Workers</option>
                            {workers.map(w => (
                                <option key={w.id} value={w.id}>{w.name}</option>
                            ))}
                        </select>
                    )}
                </div>
            </div>

            {/* Table */}
            <div className="recycle-table-card">
                {loading ? (
                    <div className="recycle-empty-state">Loading deleted customers...</div>
                ) : customers.length === 0 ? (
                    <div className="recycle-empty-state">
                        <Trash2 size={44} className="empty-icon" />
                        <h3>Recycle Bin is Empty</h3>
                        <p>No deleted customers match your current filters.</p>
                    </div>
                ) : (
                    <>
                        <div className="recycle-table-wrapper">
                            <table className="recycle-table">
                                <thead>
                                    <tr>
                                        <th>Customer</th>
                                        <th>Card</th>
                                        <th>Worker / Branch</th>
                                        <th>Paid / Progress</th>
                                        <th>Deletion Info</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {customers.map((customer) => {
                                        const info = customer.deletion_info;
                                        const wasRefunded = info?.was_refunded;
                                        const displayPaid = wasRefunded
                                            ? (info?.original_amount_paid ?? customer.amount_paid)
                                            : customer.amount_paid;
                                        const displayBoxes = wasRefunded
                                            ? (info?.original_boxes_filled ?? customer.boxes_filled)
                                            : customer.boxes_filled;

                                        return (
                                            <tr key={customer.id}>
                                                <td>
                                                    <div className="cust-name">{customer.name}</div>
                                                    <div className="cust-sub">{customer.phone}</div>
                                                    {customer.location && (
                                                        <div className="cust-sub">{customer.location}</div>
                                                    )}
                                                </td>
                                                <td>
                                                    <div className="card-name-cell">{customer.card?.card_name || 'N/A'}</div>
                                                    <div className="cust-sub">Total: {formatCurrency(customer.total_amount)}</div>
                                                </td>
                                                <td>
                                                    <div>{customer.worker?.name || 'Unassigned'}</div>
                                                    <div className="cust-sub">{customer.branch?.name || '—'}</div>
                                                </td>
                                                <td>
                                                    <div className="amount-cell">{formatCurrency(displayPaid)}</div>
                                                    <div className="cust-sub">
                                                        {displayBoxes} / {customer.total_boxes} boxes
                                                    </div>
                                                    {wasRefunded && (
                                                        <span className="badge-refunded">Refunded on Delete</span>
                                                    )}
                                                    {info && !wasRefunded && (
                                                        <span className="badge-retained">Payments Kept</span>
                                                    )}
                                                </td>
                                                <td>
                                                    <div className="deleted-date">{formatDateTime(customer.deleted_at)}</div>
                                                    {info?.deleted_by && (
                                                        <div className="cust-sub">By: {info.deleted_by}</div>
                                                    )}
                                                </td>
                                                <td>
                                                    <div className="recycle-actions">
                                                        <button
                                                            className="btn-action btn-view"
                                                            onClick={() => handleViewDetails(customer)}
                                                            title="View Details & Card Payments"
                                                        >
                                                            <Eye size={16} />
                                                            <span>View</span>
                                                        </button>
                                                        <button
                                                            className="btn-action btn-restore"
                                                            onClick={() => handleRestore(customer)}
                                                            disabled={actionLoadingId === customer.id}
                                                            title="Restore Customer"
                                                        >
                                                            <RotateCcw size={16} />
                                                            <span>Restore</span>
                                                        </button>
                                                        <button
                                                            className="btn-action btn-perm-delete"
                                                            onClick={() => handleForceDelete(customer)}
                                                            disabled={actionLoadingId === customer.id}
                                                            title="Permanently Delete"
                                                        >
                                                            <Trash2 size={16} />
                                                            <span>Delete</span>
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination */}
                        {pagination.last_page > 1 && (
                            <div className="recycle-pagination">
                                <span className="pagination-info">
                                    Showing {pagination.from}–{pagination.to} of {pagination.total}
                                </span>
                                <div className="pagination-buttons">
                                    <button
                                        className="btn-page"
                                        disabled={pagination.current_page <= 1}
                                        onClick={() => fetchTrashedCustomers(pagination.current_page - 1)}
                                    >
                                        Previous
                                    </button>
                                    <span className="page-indicator">
                                        Page {pagination.current_page} of {pagination.last_page}
                                    </span>
                                    <button
                                        className="btn-page"
                                        disabled={pagination.current_page >= pagination.last_page}
                                        onClick={() => fetchTrashedCustomers(pagination.current_page + 1)}
                                    >
                                        Next
                                    </button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* Deleted Customer Details & Card Payments Modal */}
            {detailModalOpen && (
                <div className="recycle-modal-overlay" onClick={() => setDetailModalOpen(false)}>
                    <div className="recycle-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="recycle-modal-header">
                            <div>
                                <h2>Deleted Customer Details</h2>
                                <p>Full profile, card assignments, and payment records</p>
                            </div>
                            <button className="modal-close-btn" onClick={() => setDetailModalOpen(false)}>
                                <X size={20} />
                            </button>
                        </div>

                        <div className="recycle-modal-body">
                            {detailLoading ? (
                                <div className="recycle-empty-state">Loading customer details &amp; payment history...</div>
                            ) : detailData?.customer ? (
                                <>
                                    {/* Deletion Banner */}
                                    <div className={`deletion-banner ${detailData.deletion_info?.was_refunded ? 'banner-warning' : 'banner-info'}`}>
                                        {detailData.deletion_info?.was_refunded ? (
                                            <AlertTriangle size={20} />
                                        ) : (
                                            <CheckCircle2 size={20} />
                                        )}
                                        <div>
                                            <strong>
                                                {detailData.deletion_info?.was_refunded
                                                    ? `Deleted WITH Refund (${formatCurrency(detailData.deletion_info.refunded_amount)})`
                                                    : 'Deleted WITHOUT Refund (Payments Retained)'}
                                            </strong>
                                            <div className="banner-sub">
                                                Deleted on {formatDateTime(detailData.customer.deleted_at)}
                                                {detailData.deletion_info?.deleted_by ? ` by ${detailData.deletion_info.deleted_by}` : ''}.
                                                {detailData.deletion_info?.was_refunded && (
                                                    <> Before deletion, this customer had paid <strong>{formatCurrency(detailData.deletion_info.original_amount_paid)}</strong> ({detailData.deletion_info.original_boxes_filled} boxes). Because they were refunded, individual payment rows were cleared.</>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Customer Summary Grid */}
                                    <div className="detail-grid">
                                        <div className="detail-item">
                                            <span className="detail-label"><User size={14} /> Name</span>
                                            <span className="detail-value">{detailData.customer.name}</span>
                                        </div>
                                        <div className="detail-item">
                                            <span className="detail-label"><Phone size={14} /> Phone</span>
                                            <span className="detail-value">{detailData.customer.phone}</span>
                                        </div>
                                        <div className="detail-item">
                                            <span className="detail-label"><MapPin size={14} /> Location</span>
                                            <span className="detail-value">{detailData.customer.location || '—'}</span>
                                        </div>
                                        <div className="detail-item">
                                            <span className="detail-label">Assigned Worker</span>
                                            <span className="detail-value">{detailData.customer.worker?.name || 'Unassigned'}</span>
                                        </div>
                                        <div className="detail-item">
                                            <span className="detail-label">Branch</span>
                                            <span className="detail-value">{detailData.customer.branch?.name || '—'}</span>
                                        </div>
                                        <div className="detail-item">
                                            <span className="detail-label"><Calendar size={14} /> Start / Due Date</span>
                                            <span className="detail-value">
                                                {formatDate(detailData.customer.start_date)} → {formatDate(detailData.customer.due_date)}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Financial Summary */}
                                    <div className="financial-summary-row">
                                        <div className="fin-box">
                                            <span className="fin-label">Card Total</span>
                                            <span className="fin-value">{formatCurrency(detailData.customer.total_amount)}</span>
                                        </div>
                                        <div className="fin-box">
                                            <span className="fin-label">Amount Paid (Current)</span>
                                            <span className="fin-value text-green">{formatCurrency(detailData.customer.amount_paid)}</span>
                                        </div>
                                        <div className="fin-box">
                                            <span className="fin-label">Boxes Filled</span>
                                            <span className="fin-value">
                                                {detailData.customer.boxes_filled} / {detailData.customer.total_boxes}
                                            </span>
                                        </div>
                                        <div className="fin-box">
                                            <span className="fin-label">Remaining Balance</span>
                                            <span className="fin-value">{formatCurrency(detailData.customer.balance)}</span>
                                        </div>
                                    </div>

                                    {/* Customer Cards & Box Payments */}
                                    <div className="detail-section">
                                        <h3><CreditCard size={18} /> Assigned Cards &amp; Box Payments</h3>
                                        {detailData.customer.customer_cards && detailData.customer.customer_cards.length > 0 ? (
                                            detailData.customer.customer_cards.map((cc) => (
                                                <div key={cc.id} className="card-history-block">
                                                    <div className="card-history-header">
                                                        <div>
                                                            <strong>{cc.card?.card_name || `Card #${cc.card_id}`}</strong>
                                                            <span className="card-status-pill">{cc.status}</span>
                                                        </div>
                                                        <div className="card-history-meta">
                                                            Paid: <strong>{formatCurrency(cc.amount_paid)}</strong> / {formatCurrency(cc.total_amount)} ({cc.boxes_checked}/{cc.total_boxes} boxes)
                                                        </div>
                                                    </div>

                                                    {cc.box_payments && cc.box_payments.length > 0 ? (
                                                        <div className="mini-table-wrapper">
                                                            <table className="mini-table">
                                                                <thead>
                                                                    <tr>
                                                                        <th>Date</th>
                                                                        <th>Boxes</th>
                                                                        <th>Amount</th>
                                                                        <th>Method</th>
                                                                        <th>Recorded By</th>
                                                                        <th>Notes</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody>
                                                                    {cc.box_payments.map((bp) => (
                                                                        <tr key={bp.id}>
                                                                            <td>{formatDate(bp.payment_date)}</td>
                                                                            <td>{bp.boxes_checked}</td>
                                                                            <td>{formatCurrency(bp.amount_paid)}</td>
                                                                            <td style={{ textTransform: 'capitalize' }}>{bp.payment_method || 'cash'}</td>
                                                                            <td>{bp.worker?.name || '—'}</td>
                                                                            <td>{bp.notes || '—'}</td>
                                                                        </tr>
                                                                    ))}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    ) : (
                                                        <p className="no-records-note">No box payment records found for this card.</p>
                                                    )}
                                                </div>
                                            ))
                                        ) : (
                                            <p className="no-records-note">No assigned customer card records found.</p>
                                        )}
                                    </div>

                                    {/* Direct / Legacy Payments Table (if any) */}
                                    {detailData.customer.payments && detailData.customer.payments.length > 0 && (
                                        <div className="detail-section">
                                            <h3><FileText size={18} /> Payment Ledger Records ({detailData.customer.payments.length})</h3>
                                            <div className="mini-table-wrapper">
                                                <table className="mini-table">
                                                    <thead>
                                                        <tr>
                                                            <th>Date</th>
                                                            <th>Boxes</th>
                                                            <th>Amount</th>
                                                            <th>Method</th>
                                                            <th>Worker</th>
                                                            <th>Reference / Notes</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {detailData.customer.payments.map((p) => (
                                                            <tr key={p.id}>
                                                                <td>{formatDate(p.payment_date)}</td>
                                                                <td>{p.boxes_filled}</td>
                                                                <td>{formatCurrency(p.payment_amount)}</td>
                                                                <td style={{ textTransform: 'capitalize' }}>{p.payment_method || 'cash'}</td>
                                                                <td>{p.worker?.name || '—'}</td>
                                                                <td>{p.reference_number || p.notes || '—'}</td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    )}
                                </>
                            ) : null}
                        </div>

                        {detailData?.customer && (
                            <div className="recycle-modal-footer">
                                <button
                                    className="btn-action btn-restore"
                                    onClick={() => handleRestore(detailData.customer)}
                                    disabled={actionLoadingId === detailData.customer.id}
                                >
                                    <RotateCcw size={16} />
                                    <span>Restore Customer</span>
                                </button>
                                <button
                                    className="btn-action btn-perm-delete"
                                    onClick={() => handleForceDelete(detailData.customer)}
                                    disabled={actionLoadingId === detailData.customer.id}
                                >
                                    <Trash2 size={16} />
                                    <span>Delete Permanently</span>
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default DeletedCustomers;
