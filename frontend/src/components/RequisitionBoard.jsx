import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  DollarSign,
  Building2,
  ShieldCheck,
  Filter,
  Search,
  FileText,
  Users,
  Ban,
  Check,
  TrendingUp,
  Layers
} from 'lucide-react';

const INITIAL_DEPARTMENT_BUDGETS = {
  'Engineering & Cloud': { allocated: 250000, spent: 162500, poAuthorityCap: 50000 },
  'Manufacturing & Supply Chain': { allocated: 420000, spent: 348000, poAuthorityCap: 75000 },
  'IT Security & Compliance': { allocated: 180000, spent: 94000, poAuthorityCap: 35000 },
  'Marketing Operations': { allocated: 120000, spent: 112500, poAuthorityCap: 25000 },
};

const INITIAL_REQUISITIONS = [
  {
    id: 'REQ-2026-0841',
    title: 'Multi-Region Kubernetes GPU Inference Nodes (Q4 Expansion)',
    requestor: 'Marcus Chen',
    role: 'Principal Infrastructure Architect',
    department: 'Engineering & Cloud',
    vendor: 'NVIDIA Enterprise Cloud Partners',
    costCenter: 'CC-4010-INFRA',
    amount: 38400,
    urgency: 'HIGH',
    submittedAt: '2026-12-10 09:15',
    status: 'PENDING',
    justification: 'Required to absorb 3.2x vector embedding inference throughput before holiday traffic spike.',
    lineItems: [
      { sku: 'GPU-H100-RES', desc: 'Reserved 8x H100 Cluster Node (Quarterly)', qty: 2, unitPrice: 18000 },
      { sku: 'NET-EGRESS-10G', desc: 'Dedicated 10Gbps Direct Interconnect', qty: 1, unitPrice: 2400 },
    ],
    auditNotes: [],
  },
  {
    id: 'REQ-2026-0842',
    title: 'Automated Pallet Conveyor Optical Scanners (12 Units)',
    requestor: 'Elena Alvarez',
    role: 'Director of Warehouse Fulfillment',
    department: 'Manufacturing & Supply Chain',
    vendor: 'Zebra Industrial Automation',
    costCenter: 'CC-2100-OPS',
    amount: 84500,
    urgency: 'CRITICAL',
    submittedAt: '2026-12-10 11:02',
    status: 'PENDING',
    justification: 'Replaces legacy laser scanners causing 4.8% mis-sort exceptions on Sorting Line 3.',
    lineItems: [
      { sku: 'ZBR-OPT-990', desc: 'Fixed High-Speed Conveyor Vision Array', qty: 12, unitPrice: 6500 },
      { sku: 'INST-CALIB-01', desc: 'On-Site Conveyor Calibration & Commissioning', qty: 1, unitPrice: 6500 },
    ],
    auditNotes: [],
  },
  {
    id: 'REQ-2026-0843',
    title: 'Q1 Omnichannel Demand-Gen Ad Tech & Attribution Renewal',
    requestor: 'Jordan Taylor',
    role: 'VP of Growth Marketing',
    department: 'Marketing Operations',
    vendor: 'Segment & Attribution Cloud Inc.',
    costCenter: 'CC-7020-MKT',
    amount: 18900,
    urgency: 'MEDIUM',
    submittedAt: '2026-12-10 14:20',
    status: 'PENDING',
    justification: 'Annual platform renewal. Notice: request exceeds remaining quarterly Marketing budget.',
    lineItems: [
      { sku: 'CDP-ENT-5M', desc: 'Customer Data Platform (5M MTU Tier)', qty: 1, unitPrice: 18900 },
    ],
    auditNotes: [],
  },
  {
    id: 'REQ-2026-0844',
    title: 'FIDO2 Hardware Security Keys (500 Employee Provisioning Pack)',
    requestor: 'Priya Nair',
    role: 'Head of Corporate Security',
    department: 'IT Security & Compliance',
    vendor: 'Yubico Enterprise Direct',
    costCenter: 'CC-3050-SEC',
    amount: 27500,
    urgency: 'HIGH',
    submittedAt: '2026-12-11 08:05',
    status: 'PENDING',
    justification: 'Mandatory SOC2 Type II control enforcement removing all SMS-based MFA access.',
    lineItems: [
      { sku: 'YBK-5C-NFC', desc: 'YubiKey 5C NFC Hardware Token (Bulk 500)', qty: 500, unitPrice: 55 },
    ],
    auditNotes: [],
  },
  {
    id: 'REQ-2026-0845',
    title: 'SOC2 Continuous Compliance Evidence Automation Subscription',
    requestor: 'Priya Nair',
    role: 'Head of Corporate Security',
    department: 'IT Security & Compliance',
    vendor: 'Vanta Compliance Systems',
    costCenter: 'CC-3050-SEC',
    amount: 16200,
    urgency: 'LOW',
    submittedAt: '2026-12-09 16:40',
    status: 'APPROVED',
    justification: 'Pre-approved annual audit readiness automation.',
    lineItems: [
      { sku: 'VNT-ENT-YR', desc: 'Annual Enterprise Monitoring License', qty: 1, unitPrice: 16200 },
    ],
    auditNotes: ['Auto-approved by CFO Policy Rule #14 (Within Budget & Cap)'],
  },
];

export default function RequisitionBoard() {
  const [budgets, setBudgets] = useState(INITIAL_DEPARTMENT_BUDGETS);
  const [requisitions, setRequisitions] = useState(INITIAL_REQUISITIONS);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [cfoOverrideEnabled, setCfoOverrideEnabled] = useState(false);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [selectedReqId, setSelectedReqId] = useState(INITIAL_REQUISITIONS[0].id);

  // Evaluate policy & budget check result for any requisition
  const evaluateBudgetCheck = (req) => {
    const deptBudget = budgets[req.department];
    if (!deptBudget) {
      return { code: 'NO_BUDGET_POOL', label: 'No Budget Configured', severity: 'critical', remaining: 0, cap: 0 };
    }

    const remaining = deptBudget.allocated - deptBudget.spent;
    const utilizationAfter = ((deptBudget.spent + req.amount) / deptBudget.allocated) * 100;
    const exceedsRemaining = req.amount > remaining;
    const exceedsAuthorityCap = req.amount > deptBudget.poAuthorityCap;

    if (exceedsRemaining) {
      return {
        code: 'OVER_BUDGET',
        label: `Exceeds Remaining Pool by $${(req.amount - remaining).toLocaleString()}`,
        severity: 'critical',
        remaining,
        utilizationAfter,
        exceedsAuthorityCap,
      };
    }

    if (exceedsAuthorityCap) {
      return {
        code: 'CAP_ESCALATION',
        label: `Exceeds Standard PO Cap ($${deptBudget.poAuthorityCap.toLocaleString()})`,
        severity: 'warning',
        remaining,
        utilizationAfter,
        exceedsAuthorityCap,
      };
    }

    if (utilizationAfter >= 90) {
      return {
        code: 'HIGH_UTILIZATION',
        label: `Post-Approval Utilization at ${utilizationAfter.toFixed(1)}%`,
        severity: 'warning',
        remaining,
        utilizationAfter,
        exceedsAuthorityCap,
      };
    }

    return {
      code: 'COMPLIANT',
      label: 'Within Budget & Authority Limits',
      severity: 'ok',
      remaining,
      utilizationAfter,
      exceedsAuthorityCap,
    };
  };

  const filteredRequisitions = useMemo(() => {
    return requisitions.filter((req) => {
      if (statusFilter !== 'ALL' && req.status !== statusFilter) return false;
      if (deptFilter !== 'ALL' && req.department !== deptFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          req.id.toLowerCase().includes(q) ||
          req.title.toLowerCase().includes(q) ||
          req.vendor.toLowerCase().includes(q) ||
          req.requestor.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [requisitions, statusFilter, deptFilter, searchQuery]);

  const selectedReq = requisitions.find((r) => r.id === selectedReqId) || requisitions[0];
  const selectedCheck = selectedReq ? evaluateBudgetCheck(selectedReq) : null;

  const handleApprove = (req) => {
    const check = evaluateBudgetCheck(req);
    if (check.severity === 'critical' && !cfoOverrideEnabled) {
      return;
    }

    setBudgets((prev) => {
      const current = prev[req.department];
      if (!current) return prev;
      return {
        ...prev,
        [req.department]: {
          ...current,
          spent: current.spent + req.amount,
        },
      };
    });

    const note =
      check.severity === 'critical'
        ? `Approved via CFO Budget Override ($${req.amount.toLocaleString()} committed)`
        : `Approved & committed $${req.amount.toLocaleString()} against ${req.costCenter}`;

    setRequisitions((prev) =>
      prev.map((item) =>
        item.id === req.id
          ? {
              ...item,
              status: 'APPROVED',
              auditNotes: [...item.auditNotes, note],
            }
          : item
      )
    );
  };

  const handleConfirmReject = () => {
    if (!rejectTarget) return;
    const reason = rejectReason.trim() || 'Budget threshold exceeded without executive sponsorship.';

    setRequisitions((prev) =>
      prev.map((item) =>
        item.id === rejectTarget.id
          ? {
              ...item,
              status: 'REJECTED',
              auditNotes: [...item.auditNotes, `Rejected: ${reason}`],
            }
          : item
      )
    );
    setRejectTarget(null);
    setRejectReason('');
  };

  const pendingTotal = requisitions
    .filter((r) => r.status === 'PENDING')
    .reduce((sum, r) => sum + r.amount, 0);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <ShieldCheck className="h-4 w-4" />
            Spend Governance & Budget Controls
          </div>
          <h2 className="text-xl font-extrabold text-white tracking-tight">
            Purchase Requisition Review Board
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Validate departmental budget availability and single-PO authority limits before issuing ERP Purchase Orders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs">
            <span className="text-slate-400">Pending Queue Exposure: </span>
            <span className="font-mono font-bold text-amber-400">
              ${pendingTotal.toLocaleString()}
            </span>
          </div>

          <button
            onClick={() => setCfoOverrideEnabled(!cfoOverrideEnabled)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 ${
              cfoOverrideEnabled
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>{cfoOverrideEnabled ? 'CFO Override: ACTIVE' : 'Enable CFO Override'}</span>
          </button>
        </div>
      </div>

      {/* Department Budget Pool Telemetry Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Object.entries(budgets).map(([deptName, pool]) => {
          const remaining = pool.allocated - pool.spent;
          const pct = Math.min(100, (pool.spent / pool.allocated) * 100);
          const isTight = pct >= 90;

          return (
            <div
              key={deptName}
              onClick={() => setDeptFilter(deptFilter === deptName ? 'ALL' : deptName)}
              className={`p-4 rounded-xl border transition-all cursor-pointer ${
                deptFilter === deptName
                  ? 'bg-slate-950 border-emerald-500/60 shadow-lg shadow-emerald-500/10'
                  : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-200 truncate">{deptName}</span>
                <Building2 className="h-3.5 w-3.5 text-slate-500 shrink-0" />
              </div>

              <div className="flex items-baseline justify-between mb-1.5">
                <span className={`font-mono text-lg font-black ${remaining < 15000 ? 'text-rose-400' : 'text-emerald-400'}`}>
                  ${remaining.toLocaleString()}
                </span>
                <span className="text-[10px] text-slate-500 font-mono">
                  of ${pool.allocated.toLocaleString()} left
                </span>
              </div>

              <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden mb-1.5">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isTight ? 'bg-rose-500' : pct >= 75 ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-500">
                <span>PO Authority: ${(pool.poAuthorityCap / 1000).toFixed(0)}k</span>
                <span>{pct.toFixed(1)}% used</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-lg p-1 text-xs">
          {['ALL', 'PENDING', 'APPROVED', 'REJECTED'].map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
                statusFilter === status
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ID, title, vendor, requestor..."
            className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Two-Column Review Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Queue List */}
        <div className="lg:col-span-7 space-y-3">
          {filteredRequisitions.map((req) => {
            const check = evaluateBudgetCheck(req);
            const isSelected = selectedReq?.id === req.id;

            return (
              <div
                key={req.id}
                onClick={() => setSelectedReqId(req.id)}
                className={`p-4 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-slate-950 border-emerald-500/70 shadow-lg shadow-emerald-500/10'
                    : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-mono text-[11px] font-bold text-cyan-400">
                        {req.id}
                      </span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                          req.status === 'APPROVED'
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : req.status === 'REJECTED'
                            ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                            : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        {req.status}
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">{req.costCenter}</span>
                    </div>
                    <h3 className="text-sm font-bold text-white leading-snug">{req.title}</h3>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-mono text-base font-black text-white">
                      ${req.amount.toLocaleString()}
                    </div>
                    <div className="text-[10px] text-slate-400">{req.vendor}</div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/70 text-[11px]">
                  <span className="text-slate-400">
                    {req.requestor} · <span className="text-slate-300">{req.department}</span>
                  </span>

                  <span
                    className={`flex items-center gap-1 font-medium ${
                      check.severity === 'critical'
                        ? 'text-rose-400'
                        : check.severity === 'warning'
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                    }`}
                  >
                    {check.severity === 'ok' ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    <span>{check.label}</span>
                  </span>
                </div>
              </div>
            );
          })}

          {filteredRequisitions.length === 0 && (
            <div className="p-8 rounded-xl bg-slate-950/60 border border-slate-800 text-center text-xs text-slate-500">
              No purchasing requisitions match your current filters.
            </div>
          )}
        </div>

        {/* Right Detail & Budget Gatekeeper Inspector */}
        {selectedReq && selectedCheck && (
          <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-5 sticky top-4">
            <div className="border-b border-slate-800 pb-3">
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-xs font-bold text-cyan-400">{selectedReq.id}</span>
                <span className="text-[11px] text-slate-500">{selectedReq.submittedAt}</span>
              </div>
              <h3 className="text-base font-bold text-white">{selectedReq.title}</h3>
              <p className="text-xs text-slate-400 mt-1">{selectedReq.justification}</p>
            </div>

            {/* Automated Budget Gatekeeper Card */}
            <div
              className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                selectedCheck.severity === 'critical'
                  ? 'bg-rose-950/30 border-rose-500/40 text-rose-200'
                  : selectedCheck.severity === 'warning'
                  ? 'bg-amber-950/30 border-amber-500/40 text-amber-200'
                  : 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
              }`}
            >
              <div className="font-bold flex items-center gap-1.5">
                {selectedCheck.severity === 'ok' ? (
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-rose-400" />
                )}
                <span>Policy Engine: {selectedCheck.code}</span>
              </div>
              <div className="text-[11px] leading-relaxed">
                {selectedCheck.label}. Remaining pool before request:{' '}
                <strong className="font-mono">${selectedCheck.remaining.toLocaleString()}</strong>.
              </div>
            </div>

            {/* Line Items Table */}
            <div>
              <div className="text-[10px] uppercase font-bold text-slate-500 mb-2">
                Requisition Line Items
              </div>
              <div className="space-y-2">
                {selectedReq.lineItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-200">{item.desc}</div>
                      <div className="text-[10px] font-mono text-slate-500">
                        {item.sku} · Qty {item.qty} × ${item.unitPrice.toLocaleString()}
                      </div>
                    </div>
                    <div className="font-mono font-bold text-white">
                      ${(item.qty * item.unitPrice).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Action Controls */}
            {selectedReq.status === 'PENDING' ? (
              <div className="flex items-center gap-3 pt-2 border-t border-slate-800">
                <button
                  onClick={() => handleApprove(selectedReq)}
                  disabled={selectedCheck.severity === 'critical' && !cfoOverrideEnabled}
                  className={`flex-1 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all ${
                    selectedCheck.severity === 'critical' && !cfoOverrideEnabled
                      ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20'
                  }`}
                >
                  <Check className="h-4 w-4" />
                  <span>
                    {selectedCheck.severity === 'critical' && !cfoOverrideEnabled
                      ? 'Blocked by Budget Cap'
                      : 'Approve & Issue PO'}
                  </span>
                </button>

                <button
                  onClick={() => setRejectTarget(selectedReq)}
                  className="px-4 py-2.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/40 font-bold text-xs flex items-center gap-1.5 transition-all"
                >
                  <Ban className="h-4 w-4" />
                  <span>Reject</span>
                </button>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-1">
                <div className="text-[10px] uppercase font-bold text-slate-500">Audit Decision Log</div>
                {selectedReq.auditNotes.map((n, i) => (
                  <div key={i} className="text-slate-300 font-medium">
                    • {n}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <h4 className="font-bold text-white text-sm flex items-center gap-2">
              <XCircle className="h-4 w-4 text-rose-400" />
              Reject Requisition {rejectTarget.id}
            </h4>
            <p className="text-xs text-slate-400">
              Provide an audit justification to notify {rejectTarget.requestor}:
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g., Defer to Q1 capital budget cycle..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-rose-500"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRejectTarget(null)}
                className="px-3.5 py-2 rounded-lg bg-slate-800 text-slate-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmReject}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
