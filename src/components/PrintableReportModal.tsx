import React from 'react';
import { Download, Printer, X } from 'lucide-react';

export interface PrintableWaybillData {
  waybillNo: string;
  issuedAt: string;
  farmerName: string;
  phone: string;
  cropType: string;
  farmSizeHa: number;
  cooperative: string;
  zoneLabel: string;
  coordFormatted: string;
  nearestHub: string;
  distanceKm: number;
  tier: string;
  evacuationFeasibility: string;
  recordedAt: string;
  agentLabel: string;
  pickupConfirmed?: boolean;
}

export interface PrintableCreditData {
  reportRef: string;
  issuedAt: string;
  farmerId: string;
  farmerName: string;
  cluster: string;
  crops: string[];
  reliabilityScore: number;
  transactionScore: number;
  harvestScore: number;
  onTimeRepaymentRate: number;
  harvestConsistencyPercent: number;
  activeLoanNaira: number;
  totalTransactions: number;
  loanAmountNaira: number;
  loanTenorMonths: number;
  subsidizedRate: string;
  totalInterestNaira: number;
  monthlyInstallmentNaira: number;
  totalRepaymentNaira: number;
  ussdVoucherCode?: string;
  loanStatus?: string;
  officerLabel?: string;
  harvestHistory: {
    season: string;
    crop: string;
    targetTons: number;
    deliveredTons: number;
    fulfillmentRate: number;
    offtaker: string;
  }[];
}

export interface PrintableProfitShareData {
  statementRef: string;
  issuedAt: string;
  blueprintTitle: string;
  category: string;
  clusterLabel: string;
  targetProduce: string;
  scaleUnits: number;
  utilizationPercent: number;
  brandMarginPercent: number;
  totalCapexNaira: number;
  totalWorkingCapNaira: number;
  totalCapitalNaira: number;
  combinedValuePoolNaira: number;
  brandAnnualProfitNaira: number;
  farmerAnnualUpliftNaira: number;
  roiPercent: number;
  paybackMonths: number;
  farmerYieldBoostSummary: string;
  brandRevenueModel: string;
  riskMitigation: string;
  equipmentList: string[];
  preparedBy: string;
}

interface PrintableReportModalProps {
  mode: 'waybill' | 'credit' | 'profit_share';
  waybill?: PrintableWaybillData;
  credit?: PrintableCreditData;
  profitShare?: PrintableProfitShareData;
  onClose: () => void;
}

export function PrintableReportModal({
  mode,
  waybill,
  credit,
  profitShare,
  onClose,
}: PrintableReportModalProps) {
  const handlePrint = () => {
    window.print();
  };

  const handleDownloadText = () => {
    let filename = 'agripulse-report.txt';
    let lines: string[] = [];

    if (mode === 'waybill' && waybill) {
      filename = `${waybill.waybillNo.toLowerCase()}.txt`;
      lines = [
        'AGRIPULSE COOPERATIVE HARVEST & HAULAGE WAYBILL',
        '===============================================',
        `Waybill No:      ${waybill.waybillNo}`,
        `Issued:          ${waybill.issuedAt}`,
        `Zone Corridor:   ${waybill.zoneLabel}`,
        `Field Agent:     ${waybill.agentLabel}`,
        `Pickup Status:   ${waybill.pickupConfirmed ? 'CONFIRMED FOR EVACUATION' : 'DISPATCH SCHEDULED'}`,
        '',
        'FARM ORIGIN & CONSIGNOR',
        `Farmer Name:     ${waybill.farmerName}`,
        `Phone:           ${waybill.phone}`,
        `Cooperative:     ${waybill.cooperative}`,
        `Primary Crop:    ${waybill.cropType}`,
        `Plot Size:       ${waybill.farmSizeHa} ha`,
        `GPS Fix:         ${waybill.coordFormatted}`,
        '',
        'DEPOT & HAULAGE DISPATCH',
        `Nearest Depot:   ${waybill.nearestHub}`,
        `Logistics Tier:  ${waybill.tier}`,
        `Haulage Dist:    ${waybill.distanceKm} km`,
        `Evacuation:      ${waybill.evacuationFeasibility}`,
        `Recorded:        ${waybill.recordedAt}`,
      ];
    } else if (mode === 'credit' && credit) {
      filename = `${credit.reportRef.toLowerCase()}-${credit.farmerId.toLowerCase()}.txt`;
      lines = [
        'AGRIPULSE SMALLHOLDER CREDIT UNDERWRITING REPORT',
        '================================================',
        `Report Ref:      ${credit.reportRef}`,
        `Issued:          ${credit.issuedAt}`,
        `Farmer ID:       ${credit.farmerId}`,
        `Applicant Name:  ${credit.farmerName}`,
        `Cluster:         ${credit.cluster}`,
        `Primary Crops:   ${credit.crops.join(', ')}`,
        ...(credit.loanStatus ? [`Ledger Status:   ${credit.loanStatus}`] : []),
        ...(credit.officerLabel ? [`Underwriter:     ${credit.officerLabel}`] : []),
        '',
        'RELIABILITY SCORE & RISK BREAKDOWN',
        `Reliability:     ${credit.reliabilityScore}/100`,
        `Transaction Pts: ${credit.transactionScore}/50 (${credit.totalTransactions} ledger trx, ${credit.onTimeRepaymentRate}% on-time)`,
        `Harvest Pts:     ${credit.harvestScore}/50 (${credit.harvestConsistencyPercent}% quota delivery)`,
        `Active Balance:  NGN ${credit.activeLoanNaira.toLocaleString()}`,
        '',
        'UNDERWRITTEN LOAN FACILITY',
        `Principal:       NGN ${credit.loanAmountNaira.toLocaleString()}`,
        `Tenor Window:    ${credit.loanTenorMonths} Months`,
        `Interest Rate:   ${credit.subsidizedRate} p.a.`,
        `Monthly Payment: NGN ${credit.monthlyInstallmentNaira.toLocaleString()}`,
        `Total Repayment: NGN ${credit.totalRepaymentNaira.toLocaleString()}`,
        ...(credit.ussdVoucherCode ? [`USSD Claim Code: ${credit.ussdVoucherCode}`] : []),
      ];
    } else if (mode === 'profit_share' && profitShare) {
      filename = `${profitShare.statementRef.toLowerCase()}.txt`;
      lines = [
        'AGRIPULSE COOPERATIVE PROFIT-SHARE & CAPEX STATEMENT',
        '=====================================================',
        `Statement Ref:   ${profitShare.statementRef}`,
        `Issued:          ${profitShare.issuedAt}`,
        `Prepared By:     ${profitShare.preparedBy}`,
        `Blueprint:       ${profitShare.blueprintTitle}`,
        `Cluster & Crop:  ${profitShare.clusterLabel} · ${profitShare.targetProduce}`,
        `Deployment:      ${profitShare.scaleUnits}x Hub(s) @ ${profitShare.utilizationPercent}% utilization`,
        '',
        'CAPITAL STRUCTURE',
        `CAPEX Hardware:  NGN ${Math.round(profitShare.totalCapexNaira).toLocaleString()}`,
        `Working Capital: NGN ${Math.round(profitShare.totalWorkingCapNaira).toLocaleString()}`,
        `Total Capital:   NGN ${Math.round(profitShare.totalCapitalNaira).toLocaleString()}`,
        '',
        'ANNUAL PROFIT-SHARE ALLOCATION',
        `Total Value Pool: NGN ${Math.round(profitShare.combinedValuePoolNaira).toLocaleString()}/yr`,
        `Brand Net (${profitShare.brandMarginPercent}%):  NGN ${Math.round(profitShare.brandAnnualProfitNaira).toLocaleString()}/yr`,
        `Farmer Uplift (${100 - profitShare.brandMarginPercent}%): NGN ${Math.round(profitShare.farmerAnnualUpliftNaira).toLocaleString()}/yr`,
        `Annual Brand ROI: ${profitShare.roiPercent.toFixed(1)}% · Payback ~${profitShare.paybackMonths} months`,
        '',
        'REVENUE & GOVERNANCE NOTES',
        `Brand Model:     ${profitShare.brandRevenueModel}`,
        `Farmer Value:    ${profitShare.farmerYieldBoostSummary}`,
        `Risk Guard:      ${profitShare.riskMitigation}`,
      ];
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const previewTitle =
    mode === 'waybill'
      ? 'Print Preview · Harvest Waybill'
      : mode === 'credit'
      ? 'Print Preview · Credit Dossier'
      : 'Print Preview · Co-op Profit-Share Statement';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/65 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-stone-200 overflow-hidden my-6 text-slate-900">
        {/* Non-printing toolbar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-stone-100 border-b border-stone-200">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
              {previewTitle}
            </p>
            <p className="text-xs text-stone-600">
              Print directly or choose Save as PDF in your browser print dialog.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadText}
              className="px-3 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-800 flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Save Copy</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="fun-btn px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-stone-500 hover:text-stone-900 hover:bg-stone-200/70 cursor-pointer"
              aria-label="Close print preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Canvas */}
        <div className="printable-sheet p-7 sm:p-9 bg-white text-slate-900 space-y-6 max-h-[80vh] overflow-y-auto">
          {mode === 'waybill' && waybill && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-800">
                    AgriPulse Nigeria Cooperative Dispatch
                  </p>
                  <h2 className="font-editorial text-2xl font-bold text-slate-950 mt-0.5">
                    Official Harvest &amp; Haulage Waybill
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    Zone Corridor: {waybill.zoneLabel}
                  </p>
                </div>
                <div className="sm:text-right font-tabular text-xs space-y-1">
                  <p className="font-bold text-sm text-slate-950">{waybill.waybillNo}</p>
                  <p className="text-slate-600">Issued: {waybill.issuedAt}</p>
                  <p className="text-slate-600">Agent: {waybill.agentLabel}</p>
                  <p className="font-semibold text-emerald-800">
                    {waybill.pickupConfirmed ? 'Pickup Confirmed' : 'Ready for Dispatch'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl border border-slate-300 space-y-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Farm Origin &amp; Consignor
                  </h3>
                  <div className="space-y-1.5">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Farmer Name</span>
                      <span className="font-bold text-slate-950">{waybill.farmerName}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Phone / Contact</span>
                      <span className="font-tabular">{waybill.phone}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Cooperative</span>
                      <span className="font-medium text-right">{waybill.cooperative}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Commodity &amp; Area</span>
                      <span className="font-semibold font-tabular">
                        {waybill.cropType} · {waybill.farmSizeHa} ha
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-300 space-y-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Depot Destination &amp; Telemetry
                  </h3>
                  <div className="space-y-1.5">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Destination Hub</span>
                      <span className="font-bold text-slate-950 text-right">{waybill.nearestHub}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">GPS Geotag</span>
                      <span className="font-tabular">{waybill.coordFormatted}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Haulage Distance</span>
                      <span className="font-bold font-tabular">{waybill.distanceKm} km ({waybill.tier})</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Evacuation Status</span>
                      <span className="font-semibold">{waybill.evacuationFeasibility}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="border border-slate-300 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 border-b border-slate-300 text-[11px] uppercase text-slate-600">
                    <tr>
                      <th className="p-3">Produce Lot</th>
                      <th className="p-3">Estimated Harvest Cap</th>
                      <th className="p-3">Bags / Crates Counted</th>
                      <th className="p-3">Depot Moisture / Grade</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-slate-200">
                      <td className="p-3 font-semibold">{waybill.cropType}</td>
                      <td className="p-3 font-tabular">{(waybill.farmSizeHa * 4.2).toFixed(1)} MT est.</td>
                      <td className="p-3 text-slate-500">________ Bags / Crates</td>
                      <td className="p-3 text-slate-500">Grade: ____ · Moisture: ____%</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-6 text-xs">
                <div className="border-t border-slate-400 pt-2">
                  <p className="font-semibold">Field Agent Sign-Off</p>
                  <p className="text-[11px] text-slate-500">{waybill.agentLabel}</p>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <p className="font-semibold">Transporter / Driver</p>
                  <p className="text-[11px] text-slate-500">Truck Plate &amp; Signature</p>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <p className="font-semibold">Depot Weighbridge Officer</p>
                  <p className="text-[11px] text-slate-500">Stamp &amp; Net Weight</p>
                </div>
              </div>
            </>
          )}

          {mode === 'credit' && credit && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-800">
                    AgriPulse MFI Underwriting Dossier
                  </p>
                  <h2 className="font-editorial text-2xl font-bold text-slate-950 mt-0.5">
                    Farmer Reliability &amp; Credit Dossier
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    Partner Format: LAPO Microfinance / Moniepoint / Bank of Agriculture
                  </p>
                </div>
                <div className="sm:text-right font-tabular text-xs space-y-1">
                  <p className="font-bold text-sm text-slate-950">{credit.reportRef}</p>
                  <p className="text-slate-600">Farmer ID: {credit.farmerId}</p>
                  <p className="text-slate-600">Issued: {credit.issuedAt}</p>
                  {credit.loanStatus && (
                    <p className="font-semibold text-indigo-800">Status: {credit.loanStatus}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl border border-slate-300 space-y-1.5">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Applicant &amp; Cooperative Profile
                  </h3>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Full Name</span>
                    <span className="font-bold text-slate-950">{credit.farmerName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Cluster</span>
                    <span className="font-medium text-right">{credit.cluster}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Primary Crops</span>
                    <span className="font-medium text-right">{credit.crops.join(', ')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Current Active Loan</span>
                    <span className="font-bold font-tabular">₦{credit.activeLoanNaira.toLocaleString()}</span>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-300 space-y-1.5">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Reliability Score Breakdown
                  </h3>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Composite Reliability</span>
                    <span className="font-black text-emerald-800 font-tabular">{credit.reliabilityScore} / 100</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Transaction Component</span>
                    <span className="font-semibold font-tabular">{credit.transactionScore}/50 ({credit.totalTransactions} trx)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Harvest Consistency</span>
                    <span className="font-semibold font-tabular">{credit.harvestScore}/50 ({credit.harvestConsistencyPercent}%)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">On-Time Repayment</span>
                    <span className="font-semibold font-tabular">{credit.onTimeRepaymentRate}%</span>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl border-2 border-slate-900 bg-slate-50 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                    Evaluated Micro-Loan Terms
                  </h3>
                  {credit.ussdVoucherCode && (
                    <span className="font-tabular text-xs font-bold px-2.5 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300">
                      USSD Claim: {credit.ussdVoucherCode}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-tabular">
                  <div>
                    <span className="text-[11px] text-slate-500 block font-sans">Principal</span>
                    <span className="font-bold text-sm">₦{credit.loanAmountNaira.toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 block font-sans">Tenor &amp; Rate</span>
                    <span className="font-bold text-sm">{credit.loanTenorMonths} mo @ {credit.subsidizedRate}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 block font-sans">Monthly Installment</span>
                    <span className="font-bold text-sm">₦{credit.monthlyInstallmentNaira.toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 block font-sans">Total Due</span>
                    <span className="font-bold text-sm">₦{credit.totalRepaymentNaira.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              <div className="border border-slate-300 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 border-b border-slate-300 text-[11px] uppercase text-slate-600">
                    <tr>
                      <th className="p-2.5">Season</th>
                      <th className="p-2.5">Crop</th>
                      <th className="p-2.5">Delivered / Target</th>
                      <th className="p-2.5">Fulfillment</th>
                      <th className="p-2.5">Off-taker Settlement</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {credit.harvestHistory.map((h, i) => (
                      <tr key={i}>
                        <td className="p-2.5 font-semibold">{h.season}</td>
                        <td className="p-2.5">{h.crop}</td>
                        <td className="p-2.5 font-tabular">{h.deliveredTons}T / {h.targetTons}T</td>
                        <td className="p-2.5 font-tabular font-semibold">{h.fulfillmentRate}%</td>
                        <td className="p-2.5">{h.offtaker}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-6 text-xs">
                <div className="border-t border-slate-400 pt-2">
                  <p className="font-semibold">Applicant Thumbprint / Sign</p>
                  <p className="text-[11px] text-slate-500">{credit.farmerName}</p>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <p className="font-semibold">Co-op Guarantor Lead</p>
                  <p className="text-[11px] text-slate-500">Cluster Verification</p>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <p className="font-semibold">MFI Credit Officer</p>
                  <p className="text-[11px] text-slate-500">{credit.officerLabel || 'Approval Stamp & Date'}</p>
                </div>
              </div>
            </>
          )}

          {mode === 'profit_share' && profitShare && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-800">
                    AgriPulse Cooperative Venture Ledger
                  </p>
                  <h2 className="font-editorial text-2xl font-bold text-slate-950 mt-0.5">
                    Co-op Profit-Share &amp; Capital Statement
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    {profitShare.clusterLabel} · {profitShare.category} · {profitShare.targetProduce}
                  </p>
                </div>
                <div className="sm:text-right font-tabular text-xs space-y-1">
                  <p className="font-bold text-sm text-slate-950">{profitShare.statementRef}</p>
                  <p className="text-slate-600">Issued: {profitShare.issuedAt}</p>
                  <p className="text-slate-600">Prepared By: {profitShare.preparedBy}</p>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-300 bg-slate-50 space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Selected Venture Blueprint</p>
                <p className="text-base font-bold text-slate-950">{profitShare.blueprintTitle}</p>
                <p className="text-xs text-slate-700">{profitShare.brandRevenueModel}</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-tabular">
                <div className="p-3.5 rounded-xl border border-slate-300">
                  <span className="text-[11px] text-slate-500 block font-sans">Total Capital Required</span>
                  <span className="font-bold text-base text-slate-950">
                    ₦{Math.round(profitShare.totalCapitalNaira).toLocaleString()}
                  </span>
                  <span className="text-[10px] text-slate-500 block">
                    CAPEX ₦{Math.round(profitShare.totalCapexNaira).toLocaleString()}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-300">
                  <span className="text-[11px] text-slate-500 block font-sans">Brand Net Profit / Yr</span>
                  <span className="font-bold text-base text-emerald-800">
                    ₦{Math.round(profitShare.brandAnnualProfitNaira).toLocaleString()}
                  </span>
                  <span className="text-[10px] text-slate-500 block">
                    {profitShare.brandMarginPercent}% Brand Share
                  </span>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-300">
                  <span className="text-[11px] text-slate-500 block font-sans">Farmer Uplift / Yr</span>
                  <span className="font-bold text-base text-amber-800">
                    ₦{Math.round(profitShare.farmerAnnualUpliftNaira).toLocaleString()}
                  </span>
                  <span className="text-[10px] text-slate-500 block">
                    {100 - profitShare.brandMarginPercent}% Co-op Share
                  </span>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-300">
                  <span className="text-[11px] text-slate-500 block font-sans">ROI &amp; Payback</span>
                  <span className="font-bold text-base text-slate-950">
                    {profitShare.roiPercent.toFixed(1)}% / yr
                  </span>
                  <span className="text-[10px] text-slate-500 block">
                    ~{profitShare.paybackMonths} mo payback ({profitShare.scaleUnits}x hub)
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl border border-slate-300 space-y-1.5">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Capitalized Equipment Schedule ({profitShare.utilizationPercent}% Utilization)
                  </h3>
                  <ul className="space-y-1 list-disc list-inside text-slate-800">
                    {profitShare.equipmentList.map((eq) => (
                      <li key={eq}>{eq}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-4 rounded-xl border border-slate-300 space-y-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Cooperative Value &amp; Risk Safeguards
                  </h3>
                  <p className="text-slate-800">
                    <strong>Farmer Outcome:</strong> {profitShare.farmerYieldBoostSummary}
                  </p>
                  <p className="text-slate-700">
                    <strong>Risk Guard:</strong> {profitShare.riskMitigation}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-6 text-xs">
                <div className="border-t border-slate-400 pt-2">
                  <p className="font-semibold">Co-op Manager Sign-Off</p>
                  <p className="text-[11px] text-slate-500">Cluster Executive &amp; Seal</p>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <p className="font-semibold">Brand Financing Partner</p>
                  <p className="text-[11px] text-slate-500">Sponsor Representative</p>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <p className="font-semibold">Credit / Audit Witness</p>
                  <p className="text-[11px] text-slate-500">{profitShare.preparedBy}</p>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
