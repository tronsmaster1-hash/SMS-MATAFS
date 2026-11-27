import { useMemo, useState } from 'react';
import { InventoryItem, SchoolContext, StockTransactionMode, UserRole } from '../types';
import { downloadCsv } from '../utils/grading';

interface InventoryScreenProps {
  school: SchoolContext;
  items: InventoryItem[];
  role: UserRole;
  onAddItem: (item: Omit<InventoryItem, 'id'>) => void;
  onAuditItem: (itemId: string) => void;
  onStockTransaction: (
    itemId: string,
    mode: StockTransactionMode,
    quantity: number,
    recipientOrNote: string
  ) => void;
  onShowToast: (msg: string) => void;
}

type HealthStatus = 'Adequate' | 'Low' | 'Critical' | 'Condemned';

function getItemHealth(item: InventoryItem): HealthStatus {
  if (item.condition === 'Condemned') return 'Condemned';
  const min = item.safetyMin ?? 5;
  if (item.quantity <= Math.max(1, Math.floor(min * 0.35))) return 'Critical';
  if (item.quantity < min) return 'Low';
  return 'Adequate';
}

export function InventoryScreen({
  school,
  items,
  role,
  onAddItem,
  onAuditItem,
  onStockTransaction,
  onShowToast,
}: InventoryScreenProps) {
  const [subTab, setSubTab] = useState<'ledger' | 'reports'>('ledger');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  // Add Asset modal state
  const [name, setName] = useState('');
  const [category, setCategory] = useState<InventoryItem['category']>('Science Lab');
  const [location, setLocation] = useState('');
  const [quantity, setQuantity] = useState('10');
  const [unit, setUnit] = useState('Units');
  const [unitRate, setUnitRate] = useState('2500');
  const [safetyMin, setSafetyMin] = useState('5');
  const [nsbVoucherRef, setNsbVoucherRef] = useState('');

  // Store Voucher Transaction Panel state
  const [voucherItemId, setVoucherItemId] = useState<string>(items[0]?.id ?? '');
  const [voucherMode, setVoucherMode] = useState<StockTransactionMode>('issue');
  const [voucherQty, setVoucherQty] = useState<string>('1');
  const [voucherNote, setVoucherNote] = useState<string>('Class 9-A Practical Wing');

  // Statutory report selector
  const [reportType, setReportType] = useState<'S-12' | 'S-3' | 'S-14'>('S-12');

  const kpis = useMemo(() => {
    let totalValuation = 0;
    let reorderAlerts = 0;
    let condemnedCount = 0;

    for (const item of items) {
      totalValuation += item.quantity * (item.unitRate ?? 0);
      const h = getItemHealth(item);
      if (h === 'Low' || h === 'Critical') reorderAlerts += 1;
      if (item.condition === 'Condemned') condemnedCount += 1;
    }

    return {
      totalValuation,
      skuCount: items.length,
      reorderAlerts,
      condemnedCount,
    };
  }, [items]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((i) => {
      if (categoryFilter === 'LOW_ALERT') {
        const h = getItemHealth(i);
        if (h !== 'Low' && h !== 'Critical') return false;
      } else if (categoryFilter !== 'ALL' && i.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        i.name.toLowerCase().includes(q) ||
        i.assetCode.toLowerCase().includes(q) ||
        i.location.toLowerCase().includes(q)
      );
    });
  }, [items, categoryFilter, searchQuery]);

  const selectedVoucherItem = useMemo(
    () => items.find((i) => i.id === voucherItemId) ?? items[0],
    [items, voucherItemId]
  );

  const parsedQty = Math.max(0, Math.floor(Number(voucherQty) || 0));
  const isDeduction = voucherMode === 'issue' || voucherMode === 'writeoff';
  const currentStock = selectedVoucherItem?.quantity ?? 0;
  const resultingBalance = isDeduction ? currentStock - parsedQty : currentStock + parsedQty;
  const zeroNegativeViolation = isDeduction && parsedQty > currentStock;

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (role === 'teacher') {
      onShowToast('RBAC Restriction: Stock register additions require Headmaster (BPS-18) or Super Admin approval');
      return;
    }
    if (!name.trim()) return;
    onAddItem({
      assetCode: `AST-${Math.floor(100 + Math.random() * 899)}`,
      name: name.trim(),
      category,
      location: location.trim() || 'Main Store Room',
      quantity: Math.max(1, Number(quantity) || 1),
      unit: unit.trim() || 'Units',
      unitRate: Math.max(0, Number(unitRate) || 0),
      safetyMin: Math.max(1, Number(safetyMin) || 5),
      budgetHead: 'NSB Direct Grant',
      condition: 'Operational',
      lastAudited: '2026-11-26',
      nsbVoucherRef: nsbVoucherRef.trim() || undefined,
    });
    setModalOpen(false);
    setName('');
    setLocation('');
    setNsbVoucherRef('');
  };

  const handlePostVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVoucherItem) return;
    if (role === 'teacher') {
      onShowToast('RBAC Restriction: Store voucher posting requires Headmaster (BPS-18) or Super Admin authorization');
      return;
    }
    if (parsedQty <= 0) {
      onShowToast('Enter a valid quantity greater than zero');
      return;
    }
    if (zeroNegativeViolation) {
      onShowToast(
        `Zero-Negative Guard Blocked: Cannot issue ${parsedQty} when only ${currentStock} in stock`
      );
      return;
    }
    onStockTransaction(
      selectedVoucherItem.id,
      voucherMode,
      parsedQty,
      voucherNote.trim() || 'Institutional Store Dispatch'
    );
    setVoucherQty('1');
  };

  const lowStockItems = useMemo(
    () =>
      items.filter((i) => {
        const h = getItemHealth(i);
        return h === 'Low' || h === 'Critical';
      }),
    [items]
  );

  const condemnedItems = useMemo(
    () => items.filter((i) => i.condition === 'Condemned' || i.condition === 'Needs Repair'),
    [items]
  );

  const reportRows =
    reportType === 'S-12' ? items : reportType === 'S-3' ? lowStockItems : condemnedItems;

  return (
    <div className="space-y-5">
      {/* Header */}
      <section className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <p className="text-[12px] font-medium text-on-surface-variant">
            {school.name} · EMIS {school.emisCode} · NSB Asset Verification
          </p>
          <h1 className="font-display text-[24px] font-bold text-on-surface tracking-tight mt-0.5">
            School Stock Register &amp; Statutory Reports
          </h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex p-1 rounded-xl bg-surface-container-low border border-outline-variant/40">
            <button
              type="button"
              onClick={() => setSubTab('ledger')}
              className={`px-3.5 py-2 rounded-lg text-[12px] font-semibold min-h-[38px] ${
                subTab === 'ledger'
                  ? 'bg-primary-container text-on-primary shadow-xs'
                  : 'text-on-surface-variant'
              }`}
            >
              Stock Operations
            </button>
            <button
              type="button"
              onClick={() => setSubTab('reports')}
              className={`px-3.5 py-2 rounded-lg text-[12px] font-semibold min-h-[38px] ${
                subTab === 'reports'
                  ? 'bg-primary-container text-on-primary shadow-xs'
                  : 'text-on-surface-variant'
              }`}
            >
              Statutory Forms (S-12 / S-3 / S-14)
            </button>
          </div>
          <button
            type="button"
            onClick={() =>
              downloadCsv('GHS1_Inventory_Register.csv', [
                [
                  'Asset Code',
                  'Item',
                  'Category',
                  'Location',
                  'Qty',
                  'Unit',
                  'Unit Rate (PKR)',
                  'Valuation (PKR)',
                  'Safety Min',
                  'Health',
                  'Condition',
                  'NSB Ref',
                  'Audited',
                ],
                ...items.map((i) => [
                  i.assetCode,
                  i.name,
                  i.category,
                  i.location,
                  String(i.quantity),
                  i.unit ?? 'Units',
                  String(i.unitRate ?? 0),
                  String(i.quantity * (i.unitRate ?? 0)),
                  String(i.safetyMin ?? 5),
                  getItemHealth(i),
                  i.condition,
                  i.nsbVoucherRef ?? '-',
                  i.lastAudited,
                ]),
              ])
            }
            className="px-3.5 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-on-surface text-[12px] font-semibold min-h-[44px] inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[17px]">download</span>
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-on-surface text-[12px] font-semibold min-h-[44px] inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[17px]">print</span>
            <span>Print A4</span>
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold min-h-[44px] inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[17px]">add</span>
            <span>Add Asset</span>
          </button>
        </div>
      </section>

      {/* KPI Strip */}
      <section className="no-print grid grid-cols-2 lg:grid-cols-4 gap-3.5 tabular-nums">
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
            Total Asset Valuation
          </p>
          <p className="font-display text-[22px] font-bold text-primary mt-1">
            PKR {kpis.totalValuation.toLocaleString()}
          </p>
          <p className="text-[12px] text-on-surface-variant mt-0.5">NSB Capital &amp; Consumables</p>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
            Active Ledger SKUs
          </p>
          <p className="font-display text-[22px] font-bold text-on-surface mt-1">
            {kpis.skuCount} Items
          </p>
          <p className="text-[12px] text-on-surface-variant mt-0.5">4 Store Categories</p>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
            Reorder Alerts (&lt; Safety Min)
          </p>
          <p
            className={`font-display text-[22px] font-bold mt-1 ${
              kpis.reorderAlerts > 0 ? 'text-error' : 'text-primary'
            }`}
          >
            {kpis.reorderAlerts} SKUs
          </p>
          <p className="text-[12px] text-on-surface-variant mt-0.5">Form S-3 Indent Ready</p>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
            Condemned / Survey Off
          </p>
          <p className="font-display text-[22px] font-bold text-secondary mt-1">
            {kpis.condemnedCount} SKUs
          </p>
          <p className="text-[12px] text-on-surface-variant mt-0.5">Form S-14 Audit Track</p>
        </div>
      </section>

      {subTab === 'ledger' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 8 Cols: Filter + Register Table */}
          <div className="lg:col-span-8 space-y-4">
            <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-surface-container-low border border-outline-variant/40 overflow-x-auto no-scrollbar">
                {[
                  { id: 'ALL', label: 'All Assets' },
                  { id: 'LOW_ALERT', label: `Low / Critical (${kpis.reorderAlerts})` },
                  { id: 'Science Lab', label: 'Science Lab' },
                  { id: 'IT Lab', label: 'IT Lab' },
                  { id: 'Furniture', label: 'Furniture' },
                  { id: 'Library & Stationery', label: 'Library' },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold whitespace-nowrap min-h-[38px] ${
                      categoryFilter === cat.id
                        ? 'bg-primary-container text-on-primary'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-56">
                <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  search
                </span>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search SKU or code..."
                  aria-label="Search inventory items"
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-[13px] min-h-[40px]"
                />
              </div>
            </div>

            <section className="print-sheet bg-white rounded-2xl border border-outline-variant/50 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px] tabular-nums">
                  <thead>
                    <tr className="bg-surface-container-low/70 border-b border-outline-variant/35 text-[11px] font-semibold text-on-surface-variant">
                      <th className="py-3 pl-5 pr-3">Code</th>
                      <th className="py-3 px-3">Asset Name &amp; Location</th>
                      <th className="py-3 px-3 text-right">Stock / Min</th>
                      <th className="py-3 px-3 text-right">Value (PKR)</th>
                      <th className="py-3 px-3">Health</th>
                      <th className="no-print py-3 pl-3 pr-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/25">
                    {filtered.map((item) => {
                      const health = getItemHealth(item);
                      const rowValuation = item.quantity * (item.unitRate ?? 0);
                      const isSelected = selectedVoucherItem?.id === item.id;
                      return (
                        <tr
                          key={item.id}
                          onClick={() => setVoucherItemId(item.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-primary-fixed/15' : 'hover:bg-surface-container-low/40'
                          }`}
                        >
                          <td className="py-3.5 pl-5 pr-3 font-mono text-[12px] font-bold text-primary">
                            {item.assetCode}
                          </td>
                          <td className="py-3.5 px-3">
                            <p className="font-semibold text-on-surface">{item.name}</p>
                            <p className="text-[11px] text-on-surface-variant">
                              {item.category} · {item.location}
                              {item.nsbVoucherRef ? ` · ${item.nsbVoucherRef}` : ''}
                            </p>
                          </td>
                          <td className="py-3.5 px-3 text-right">
                            <span className="font-bold text-on-surface">
                              {item.quantity} {item.unit ?? 'Units'}
                            </span>
                            <p className="text-[11px] text-on-surface-variant">
                              Min: {item.safetyMin ?? 5}
                            </p>
                          </td>
                          <td className="py-3.5 px-3 text-right font-semibold">
                            {rowValuation > 0 ? rowValuation.toLocaleString() : '—'}
                          </td>
                          <td className="py-3.5 px-3">
                            <span
                              className={`text-[12px] font-bold ${
                                health === 'Critical'
                                  ? 'text-error'
                                  : health === 'Low' || health === 'Condemned'
                                    ? 'text-secondary'
                                    : 'text-primary'
                              }`}
                            >
                              {health}
                            </span>
                          </td>
                          <td
                            className="no-print py-3.5 pl-3 pr-5 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => onAuditItem(item.id)}
                              className="text-[12px] font-semibold text-primary hover:underline"
                            >
                              Verify ({item.lastAudited})
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* Right 4 Cols: Store Voucher Transaction Panel with Zero-Negative Guard */}
          <aside className="no-print lg:col-span-4 bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 space-y-4">
            <div>
              <p className="text-[11px] font-mono font-semibold text-primary">
                VOUCHER #STK-2026-LHR-0489
              </p>
              <h2 className="font-display text-[17px] font-bold text-on-surface mt-0.5">
                Store Issue &amp; Receipt Desk
              </h2>
              <p className="text-[12px] text-on-surface-variant">
                Zero-negative stock lock enforces positive balance on every voucher.
              </p>
            </div>

            <form onSubmit={handlePostVoucher} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-surface-container-low border border-outline-variant/40">
                {[
                  { id: 'issue', label: 'Stock Issue' },
                  { id: 'inflow', label: 'Stock In' },
                  { id: 'return', label: 'Return' },
                  { id: 'writeoff', label: 'Write-Off' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setVoucherMode(m.id as StockTransactionMode)}
                    className={`py-2 rounded-lg text-[12px] font-semibold min-h-[38px] ${
                      voucherMode === m.id
                        ? 'bg-primary-container text-on-primary shadow-xs'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">
                  Select Inventory Item
                </span>
                <select
                  value={selectedVoucherItem?.id ?? ''}
                  onChange={(e) => setVoucherItemId(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                >
                  {items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.assetCode} · {item.name} (Bal: {item.quantity})
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <label className="block">
                  <span className="text-[12px] font-semibold text-on-surface-variant">
                    Quantity ({selectedVoucherItem?.unit ?? 'Units'})
                  </span>
                  <input
                    type="number"
                    min={1}
                    value={voucherQty}
                    onChange={(e) => setVoucherQty(e.target.value)}
                    className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] font-bold min-h-[44px]"
                  />
                </label>

                <div className="p-2.5 rounded-xl bg-surface-container-low border border-outline-variant/40 flex flex-col justify-center">
                  <span className="text-[10px] font-semibold uppercase text-on-surface-variant">
                    Resulting Balance
                  </span>
                  <span
                    className={`font-display text-[17px] font-bold ${
                      zeroNegativeViolation ? 'text-error' : 'text-primary'
                    }`}
                  >
                    {resultingBalance} {selectedVoucherItem?.unit ?? 'Units'}
                  </span>
                </div>
              </div>

              {zeroNegativeViolation && (
                <div className="p-3 rounded-xl bg-error-container/50 border border-error/40 text-on-error-container text-[12px] font-medium flex items-start gap-2">
                  <span className="material-symbols-outlined text-[18px] text-error shrink-0">
                    gpp_bad
                  </span>
                  <span>
                    Zero-Negative Guard: Requested {parsedQty} exceeds current store balance (
                    {currentStock}).
                  </span>
                </div>
              )}

              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">
                  Recipient Wing / Reference Note
                </span>
                <input
                  type="text"
                  value={voucherNote}
                  onChange={(e) => setVoucherNote(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>

              <button
                type="submit"
                disabled={zeroNegativeViolation || parsedQty <= 0}
                className="w-full py-2.5 px-4 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold hover:bg-primary disabled:opacity-45 min-h-[44px]"
              >
                Post Voucher &amp; Update Ledger
              </button>
            </form>
          </aside>
        </div>
      )}

      {/* STATUTORY REPORTS TAB (FORM S-12 / S-3 / S-14) */}
      {subTab === 'reports' && (
        <div className="space-y-4">
          <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-surface-container-lowest p-4 rounded-2xl border border-outline-variant/40">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-surface-container-low border border-outline-variant/40">
              {[
                { id: 'S-12', label: 'Form S-12 · Balance Sheet' },
                { id: 'S-3', label: `Form S-3 · Low Stock Indent (${lowStockItems.length})` },
                { id: 'S-14', label: `Form S-14 · Condemned / Repair (${condemnedItems.length})` },
              ].map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setReportType(r.id as 'S-12' | 'S-3' | 'S-14')}
                  className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold min-h-[38px] ${
                    reportType === r.id
                      ? 'bg-primary-container text-on-primary'
                      : 'text-on-surface-variant'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold min-h-[44px] inline-flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[17px]">print</span>
              <span>Print Form {reportType} (A4)</span>
            </button>
          </div>

          <section className="print-sheet bg-white rounded-2xl border border-outline-variant/50 p-6 space-y-5">
            <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-outline-variant/40 pb-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  Punjab School Education Department · Statutory Stock Form {reportType}
                </p>
                <h2 className="font-display text-[19px] font-bold text-on-surface">
                  {reportType === 'S-12'
                    ? 'Closing Stock Balance & Asset Valuation Ledger'
                    : reportType === 'S-3'
                      ? 'Low-Stock Replenishment Indent (Below Safety Threshold)'
                      : 'Unserviceable / Condemned Asset Survey Register'}
                </h2>
                <p className="text-[12px] text-on-surface-variant">
                  {school.name} · EMIS {school.emisCode} · {school.academicYear}
                </p>
              </div>
              <span className="font-mono text-[11px] text-on-surface-variant">
                Date: 26 Nov 2026
              </span>
            </header>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px] tabular-nums">
                <thead>
                  <tr className="bg-surface-container-low border-b border-outline-variant/40 text-[11px] font-semibold text-on-surface-variant">
                    <th className="py-2.5 px-3">Asset Code</th>
                    <th className="py-2.5 px-3">Item Description</th>
                    <th className="py-2.5 px-3">Budget Head</th>
                    <th className="py-2.5 px-3 text-right">Current Qty</th>
                    <th className="py-2.5 px-3 text-right">Safety Min</th>
                    <th className="py-2.5 px-3 text-right">Est. Valuation (PKR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/25">
                  {reportRows.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 px-3 font-mono font-bold text-primary">
                        {item.assetCode}
                      </td>
                      <td className="py-2.5 px-3 font-semibold">{item.name}</td>
                      <td className="py-2.5 px-3 text-on-surface-variant">
                        {item.budgetHead ?? 'NSB Grant'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold">
                        {item.quantity} {item.unit ?? 'Units'}
                      </td>
                      <td className="py-2.5 px-3 text-right">{item.safetyMin ?? 5}</td>
                      <td className="py-2.5 px-3 text-right font-semibold">
                        {(item.quantity * (item.unitRate ?? 0)).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <footer className="pt-6 grid grid-cols-2 gap-8 border-t border-outline-variant/40 text-[12px]">
              <div>
                <p className="text-on-surface-variant">Store Incharge Verification</p>
                <p className="font-semibold mt-5 pt-1 border-t border-outline-variant">
                  Muhammad Ali · SST (BPS-16)
                </p>
              </div>
              <div className="text-right">
                <p className="text-on-surface-variant">DDO / Senior Headmaster Approval</p>
                <p className="font-semibold mt-5 pt-1 border-t border-outline-variant">
                  M. Tariq Mahmood · BPS-18 ({school.name})
                </p>
              </div>
            </footer>
          </section>
        </div>
      )}

      {/* Add Asset Modal */}
      {modalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-on-surface/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSaveItem}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl border border-outline-variant/40 p-5 space-y-4"
          >
            <h3 className="font-display text-[18px] font-bold text-on-surface">
              Add Asset to Stock Register
            </h3>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">Item Name</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Category</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as InventoryItem['category'])}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                >
                  <option value="Science Lab">Science Lab</option>
                  <option value="IT Lab">IT Lab</option>
                  <option value="Furniture">Furniture</option>
                  <option value="Library & Stationery">Library &amp; Stationery</option>
                </select>
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Quantity</span>
                <input
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Unit</span>
                <input
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Rate (PKR)</span>
                <input
                  type="number"
                  min={0}
                  value={unitRate}
                  onChange={(e) => setUnitRate(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Safety Min</span>
                <input
                  type="number"
                  min={1}
                  value={safetyMin}
                  onChange={(e) => setSafetyMin(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
            </div>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">Location</span>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Physics Lab 02"
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
              />
            </label>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Linked NSB Voucher (Optional)
              </span>
              <input
                type="text"
                value={nsbVoucherRef}
                onChange={(e) => setNsbVoucherRef(e.target.value)}
                placeholder="e.g. VCH-840"
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-surface-container-low text-[13px] font-semibold min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold min-h-[44px]"
              >
                Save Asset
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
