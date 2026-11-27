import { useMemo, useState } from 'react';
import { SafeImage } from '../components/SafeImage';
import {
  FeeRecord,
  NsbVoucher,
  SchoolContext,
  TransferRecord,
  UserRole,
} from '../types';

interface FinanceTransfersScreenProps {
  school: SchoolContext;
  vouchers: NsbVoucher[];
  fees: FeeRecord[];
  transfers: TransferRecord[];
  role: UserRole;
  onAddVoucher: (voucher: Omit<NsbVoucher, 'id'>) => void;
  onMarkFeePaid: (feeId: string, paymentMode: string) => void;
  onAddTransfer: (transfer: Omit<TransferRecord, 'id'>) => void;
  onShowToast: (msg: string) => void;
}

const OPENING_BALANCE = 450000;

export function FinanceTransfersScreen({
  school,
  vouchers,
  fees,
  transfers,
  role,
  onAddVoucher,
  onMarkFeePaid,
  onAddTransfer,
  onShowToast,
}: FinanceTransfersScreenProps) {
  const [subTab, setSubTab] = useState<'nsb' | 'fees' | 'transfers'>('nsb');
  const [voucherModalType, setVoucherModalType] = useState<'inflow' | 'expenditure' | null>(null);
  const [vTitle, setVTitle] = useState('');
  const [vVendor, setVVendor] = useState('');
  const [vAmount, setVAmount] = useState('');
  const [vCategory, setVCategory] = useState('Utilities & Energy');

  const [selectedFee, setSelectedFee] = useState<FeeRecord>(fees[0]);
  const [challanCopy, setChallanCopy] = useState<'Student Copy' | 'Bank Copy' | 'Office Copy'>(
    'Student Copy'
  );

  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [tCategory, setTCategory] = useState<'student' | 'teacher'>('student');
  const [tName, setTName] = useState('');
  const [tIdentifier, setTIdentifier] = useState('');
  const [tInstitution, setTInstitution] = useState('');
  const [tReason, setTReason] = useState('');

  const ledgerTotals = useMemo(() => {
    const inflows = vouchers
      .filter((v) => v.type === 'inflow')
      .reduce((s, v) => s + v.amount, 0);
    const expenses = vouchers
      .filter((v) => v.type === 'expenditure')
      .reduce((s, v) => s + v.amount, 0);
    const closing = OPENING_BALANCE + inflows - expenses;
    return { inflows, expenses, closing };
  }, [vouchers]);

  const handleCreateVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    if (role === 'teacher') {
      onShowToast('RBAC Restriction: NSB ledger postings require Headmaster (BPS-18) or Super Admin authorization');
      return;
    }
    const amt = Number(vAmount);
    if (!vTitle.trim() || !Number.isFinite(amt) || amt <= 0) {
      onShowToast('Enter a valid voucher title and positive PKR amount');
      return;
    }
    onAddVoucher({
      type: voucherModalType ?? 'expenditure',
      title: vTitle.trim(),
      description: `${vCategory} entry posted to Govt High School No. 1 NSB Cashbook.`,
      vendorOrSource: vVendor.trim() || 'District Accounts Office / Approved Vendor',
      amount: amt,
      date: '2026-11-26',
      signedBy: 'M. Tariq Mahmood (BPS-18)',
      category: vCategory,
    });
    setVoucherModalType(null);
    setVTitle('');
    setVVendor('');
    setVAmount('');
  };

  const handleCreateTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (role === 'teacher') {
      onShowToast('RBAC Restriction: Transfer orders require Headmaster (BPS-18) or Super Admin signature');
      return;
    }
    if (!tName.trim() || !tInstitution.trim()) {
      onShowToast('Enter person name and destination/origin institution');
      return;
    }
    onAddTransfer({
      category: tCategory,
      personName: tName.trim(),
      identifier: tIdentifier.trim() || (tCategory === 'student' ? 'Roll #807 · Class 8-A' : 'EMP-7012 · EST'),
      subLabel: tCategory === 'student' ? 'B-Form Verified' : 'BPS-14 · Rule 14-B',
      direction: 'Outward',
      institution: tInstitution.trim(),
      reason: tReason.trim() || 'Official Transfer Request',
      ruleStatus: tCategory === 'student' ? 'SLC Issued' : 'Rule 14-B Relieved',
      orderOrSlcNo: tCategory === 'student' ? `SLC-2026-${Math.floor(500 + Math.random() * 400)}` : `SED-ETR-${Math.floor(500 + Math.random() * 400)}`,
      effectiveDate: '2026-11-26',
    });
    setTransferModalOpen(false);
    setTName('');
    setTIdentifier('');
    setTInstitution('');
    setTReason('');
  };

  return (
    <div className="space-y-5">
      <section className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <p className="text-[12px] font-medium text-on-surface-variant">
            {school.name} · EMIS {school.emisCode} · {school.academicYear}
          </p>
          <h1 className="font-display text-[24px] font-bold text-on-surface tracking-tight mt-0.5">
            NSB Public Ledger, Fee Challans &amp; Transfers
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="Finance and Transfer Views"
          className="flex items-center gap-1 p-1 rounded-xl bg-surface-container-low border border-outline-variant/40 overflow-x-auto no-scrollbar"
        >
          {[
            { id: 'nsb', label: 'NSB Public Ledger' },
            { id: 'fees', label: 'Fee Receipts & Challan' },
            { id: 'transfers', label: 'Transfers (Rule 14-B)' },
          ].map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(tab.id as typeof subTab)}
                className={`px-3.5 py-2 rounded-lg text-[12px] font-semibold min-h-[40px] whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-primary-container text-on-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* TAB 1: NSB PUBLIC LEDGER */}
      {subTab === 'nsb' && (
        <div className="space-y-5">
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
            <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40">
              <p className="text-[12px] text-on-surface-variant">Opening Balance</p>
              <p className="font-display text-[20px] font-bold text-on-surface mt-1">
                PKR {OPENING_BALANCE.toLocaleString()}
              </p>
            </div>
            <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40">
              <p className="text-[12px] text-on-surface-variant">NSB Grants &amp; Inflows</p>
              <p className="font-display text-[20px] font-bold text-primary mt-1">
                + PKR {ledgerTotals.inflows.toLocaleString()}
              </p>
            </div>
            <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40">
              <p className="text-[12px] text-on-surface-variant">Verified Expenditure</p>
              <p className="font-display text-[20px] font-bold text-error mt-1">
                - PKR {ledgerTotals.expenses.toLocaleString()}
              </p>
            </div>
            <div className="bg-primary-container text-on-primary rounded-2xl p-4 shadow-sm">
              <p className="text-[12px] text-primary-fixed">Closing Cashbook Balance</p>
              <p className="font-display text-[22px] font-bold mt-1">
                PKR {ledgerTotals.closing.toLocaleString()}
              </p>
            </div>
          </section>

          <section className="no-print flex items-center justify-between gap-3 flex-wrap">
            <p className="text-[13px] text-on-surface-variant">
              Bank Account: NBP Mozang Branch · Signatory: M. Tariq Mahmood (BPS-18)
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setVoucherModalType('inflow')}
                className="px-3.5 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-primary text-[12px] font-semibold min-h-[44px] inline-flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[17px]">add</span>
                <span>NSB Inflow</span>
              </button>
              <button
                type="button"
                onClick={() => setVoucherModalType('expenditure')}
                className="px-3.5 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold min-h-[44px] inline-flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[17px]">receipt_long</span>
                <span>Record Voucher</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-2 rounded-xl bg-surface-container-low text-on-surface text-[12px] font-semibold min-h-[44px] inline-flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[17px]">print</span>
                <span>Print Cashbook</span>
              </button>
            </div>
          </section>

          <section className="print-sheet bg-white rounded-2xl border border-outline-variant/50 overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant/35 flex items-center justify-between">
              <div>
                <h2 className="font-display text-[17px] font-bold text-on-surface">
                  Non-Salary Budget (NSB) Public Cashbook Register
                </h2>
                <p className="text-[12px] text-on-surface-variant">
                  {school.name} · EMIS {school.emisCode} · {school.academicYear}
                </p>
              </div>
              <span className="font-mono text-[12px] font-bold text-primary tabular-nums">
                Closing: PKR {ledgerTotals.closing.toLocaleString()}
              </span>
            </div>

            <div className="divide-y divide-outline-variant/30">
              {vouchers.map((v) => (
                <div
                  key={v.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[12px] font-bold text-primary">{v.id}</span>
                      <span className="text-[12px] text-on-surface-variant">· {v.category}</span>
                      <span className="text-[12px] text-on-surface-variant tabular-nums">
                        · {v.date}
                      </span>
                    </div>
                    <h3 className="text-[15px] font-bold text-on-surface mt-0.5">{v.title}</h3>
                    <p className="text-[12px] text-on-surface-variant mt-0.5">
                      {v.vendorOrSource} · Signed: {v.signedBy}
                    </p>
                  </div>
                  <p
                    className={`font-display text-[17px] font-bold tabular-nums shrink-0 ${
                      v.type === 'inflow' ? 'text-primary' : 'text-error'
                    }`}
                  >
                    {v.type === 'inflow' ? '+' : '-'} PKR {v.amount.toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: FEE COLLECTION & TRIPLICATE CHALLAN */}
      {subTab === 'fees' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <section className="no-print lg:col-span-6 bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant/35">
              <h2 className="font-display text-[17px] font-bold text-on-surface">
                Student Fee &amp; Farogh-e-Taleem Fund Ledger
              </h2>
              <p className="text-[12px] text-on-surface-variant">
                Select any row to preview printable Triplicate A4 Fee Receipt
              </p>
            </div>
            <div className="divide-y divide-outline-variant/30">
              {fees.map((f) => {
                const isSelected = selectedFee.id === f.id;
                return (
                  <div
                    key={f.id}
                    onClick={() => setSelectedFee(f)}
                    className={`px-5 py-3.5 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                      isSelected ? 'bg-primary-fixed/30' : 'hover:bg-surface-container-low/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-on-surface">
                        {f.studentName}{' '}
                        <span className="font-mono text-[12px] text-primary">
                          (Roll #{f.rollNo})
                        </span>
                      </p>
                      <p className="text-[12px] text-on-surface-variant tabular-nums">
                        {f.classLabel} · {f.receiptNo} · {f.paymentMode}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-display font-bold text-[15px] tabular-nums">
                        PKR {f.amount.toLocaleString()}
                      </p>
                      {f.status === 'paid' ? (
                        <span className="text-[11px] font-semibold text-primary">PAID</span>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMarkFeePaid(f.id, 'School Counter Cash');
                          }}
                          className="mt-1 px-2.5 py-1 rounded-lg bg-primary-container text-on-primary text-[11px] font-semibold"
                        >
                          Collect Fee
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="lg:col-span-6 space-y-3">
            <div className="no-print flex items-center justify-between gap-2 flex-wrap">
              <div className="inline-flex p-1 rounded-xl bg-surface-container-low border border-outline-variant/40">
                {(['Student Copy', 'Bank Copy', 'Office Copy'] as const).map((cp) => (
                  <button
                    key={cp}
                    type="button"
                    onClick={() => setChallanCopy(cp)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold min-h-[36px] ${
                      challanCopy === cp
                        ? 'bg-primary-container text-on-primary'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    {cp}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold min-h-[40px] inline-flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">print</span>
                <span>Print Receipt</span>
              </button>
            </div>

            <article className="print-sheet bg-white rounded-2xl border-2 border-dashed border-primary/70 p-6 space-y-5">
              <header className="flex items-center justify-between border-b border-outline-variant/50 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-lg overflow-hidden border border-outline-variant/40">
                    <SafeImage
                      src={school.crestImageUrl}
                      alt="Crest"
                      fallbackText="GHS"
                      className="w-full h-full object-contain p-0.5"
                    />
                  </div>
                  <div>
                    <h3 className="font-display text-[16px] font-bold text-on-surface">
                      {school.name}
                    </h3>
                    <p className="text-[11px] text-on-surface-variant">
                      EMIS {school.emisCode} · NBP Challan / Fee Receipt
                    </p>
                  </div>
                </div>
                <span className="font-mono text-[11px] font-bold text-primary uppercase">
                  {challanCopy}
                </span>
              </header>

              <dl className="grid grid-cols-2 gap-3 text-[12px] tabular-nums">
                <div>
                  <dt className="text-on-surface-variant">Receipt / Challan No</dt>
                  <dd className="font-mono font-bold text-primary">{selectedFee.receiptNo}</dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Date</dt>
                  <dd className="font-semibold">{selectedFee.date}</dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Student Name</dt>
                  <dd className="font-bold text-on-surface">{selectedFee.studentName}</dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Father&apos;s Name</dt>
                  <dd className="font-semibold">{selectedFee.fatherName}</dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Class &amp; Roll</dt>
                  <dd className="font-semibold">
                    {selectedFee.classLabel} · #{selectedFee.rollNo}
                  </dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Payment Mode</dt>
                  <dd className="font-semibold">{selectedFee.paymentMode}</dd>
                </div>
              </dl>

              <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/40 flex items-center justify-between">
                <span className="text-[13px] font-semibold">Farogh-e-Taleem &amp; Exam Fund</span>
                <span className="font-display text-[18px] font-bold text-primary tabular-nums">
                  PKR {selectedFee.amount.toLocaleString()}
                </span>
              </div>

              <div className="flex items-center justify-between text-[11px] text-on-surface-variant pt-4 border-t border-outline-variant/40">
                <span>SMS Alert Sent to Guardian</span>
                <span>Accounts Clerk / HM Stamp</span>
              </div>
            </article>
          </div>
        </div>
      )}

      {/* TAB 3: TRANSFERS (RULE 14-B) */}
      {subTab === 'transfers' && (
        <div className="space-y-4">
          <div className="no-print flex items-center justify-between gap-3">
            <p className="text-[13px] text-on-surface-variant">
              Statutory student migrations (SIS) &amp; faculty Rule 14-B e-Transfers
            </p>
            <button
              type="button"
              onClick={() => setTransferModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold min-h-[44px] inline-flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[17px]">swap_horiz</span>
              <span>Register Transfer</span>
            </button>
          </div>

          <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 divide-y divide-outline-variant/30">
            {transfers.map((tr) => (
              <div
                key={tr.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold uppercase text-primary">
                      {tr.category} · {tr.direction}
                    </span>
                    <span className="font-mono text-[11px] text-on-surface-variant">
                      · {tr.orderOrSlcNo}
                    </span>
                  </div>
                  <h3 className="text-[15px] font-bold text-on-surface mt-0.5">
                    {tr.personName}{' '}
                    <span className="font-normal text-[13px] text-on-surface-variant">
                      ({tr.identifier})
                    </span>
                  </h3>
                  <p className="text-[12px] text-on-surface-variant mt-0.5">
                    {tr.institution} · {tr.reason}
                  </p>
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <p className="text-[12px] font-semibold text-primary">{tr.ruleStatus}</p>
                  <p className="text-[11px] text-on-surface-variant tabular-nums">
                    Effective: {tr.effectiveDate}
                  </p>
                </div>
              </div>
            ))}
          </section>
        </div>
      )}

      {/* Voucher Modal */}
      {voucherModalType && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-on-surface/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setVoucherModalType(null)}
        >
          <form
            onSubmit={handleCreateVoucher}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl border border-outline-variant/40 p-5 space-y-4"
          >
            <h3 className="font-display text-[18px] font-bold text-on-surface">
              {voucherModalType === 'inflow' ? 'Record NSB Inflow' : 'Record NSB Expenditure Voucher'}
            </h3>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">Title</span>
              <input
                type="text"
                required
                value={vTitle}
                onChange={(e) => setVTitle(e.target.value)}
                placeholder="e.g. Lab Chemicals Purchase"
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
              />
            </label>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Vendor / Source
              </span>
              <input
                type="text"
                value={vVendor}
                onChange={(e) => setVVendor(e.target.value)}
                placeholder="e.g. Punjab Scientific Traders"
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">
                  Amount (PKR)
                </span>
                <input
                  type="number"
                  required
                  min={1}
                  value={vAmount}
                  onChange={(e) => setVAmount(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Category</span>
                <select
                  value={vCategory}
                  onChange={(e) => setVCategory(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                >
                  <option value="Utilities & Energy">Utilities &amp; Energy</option>
                  <option value="Science Lab">Science Lab</option>
                  <option value="IT Lab">IT Lab</option>
                  <option value="Furniture & Fixtures">Furniture &amp; Fixtures</option>
                  <option value="SED NSB Grant">SED NSB Grant</option>
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVoucherModalType(null)}
                className="px-4 py-2.5 rounded-xl bg-surface-container-low text-[13px] font-semibold min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold min-h-[44px]"
              >
                Post to Ledger
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Transfer Modal */}
      {transferModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-on-surface/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setTransferModalOpen(false)}
        >
          <form
            onSubmit={handleCreateTransfer}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl border border-outline-variant/40 p-5 space-y-4"
          >
            <h3 className="font-display text-[18px] font-bold text-on-surface">
              Register Student / Teacher Transfer
            </h3>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-surface-container-low border border-outline-variant/40">
              {(['student', 'teacher'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setTCategory(cat)}
                  className={`py-2 rounded-lg text-[12px] font-semibold capitalize ${
                    tCategory === cat ? 'bg-primary-container text-on-primary' : 'text-on-surface-variant'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">Full Name</span>
              <input
                type="text"
                required
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
              />
            </label>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Roll / EMP Identifier
              </span>
              <input
                type="text"
                value={tIdentifier}
                onChange={(e) => setTIdentifier(e.target.value)}
                placeholder={tCategory === 'student' ? 'Roll #805 · Class 8-A' : 'EMP-5401 · SST'}
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
              />
            </label>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Destination / Origin Institution
              </span>
              <input
                type="text"
                required
                value={tInstitution}
                onChange={(e) => setTInstitution(e.target.value)}
                placeholder="e.g. Govt High School Model Town, Lahore"
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
              />
            </label>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">Reason</span>
              <input
                type="text"
                value={tReason}
                onChange={(e) => setTReason(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTransferModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-surface-container-low text-[13px] font-semibold min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold min-h-[44px]"
              >
                Confirm Transfer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
