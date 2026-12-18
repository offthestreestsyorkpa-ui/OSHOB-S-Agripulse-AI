import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ShieldCheck, History, ArrowDownToLine, ArrowUpFromLine, UserCheck, Sprout, 
  Building, CalendarClock, CheckCircle2, 
  Sparkles, DollarSign, X, SlidersHorizontal, ArrowRight, Printer
} from 'lucide-react';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { FarmerReliabilityGauge } from './FarmerReliabilityGauge';
import { CloudLoanRecord, FarmerProfile, Transaction } from '../types';
import { PrintableReportModal, PrintableCreditData } from './PrintableReportModal';
import { useAuth } from '../context/AuthContext';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { saveLoanToCloud, updateLoanStatusInCloud } from '../lib/cloudSync';
import { addSyncAction, updateActionStatus } from '../lib/offlineDb';

interface ExtendedFarmerProfile extends FarmerProfile {
  cluster: string;
  verifiedSeasons: number;
  transactionScore: number; // out of 50
  harvestScore: number;     // out of 50
  onTimeRepaymentRate: number;
  harvestConsistencyPercent: number;
  loanEligibilityMax: number;
  subsidizedRate: string;
  recommendedTenorMonths: number;
  crops: string[];
  harvestHistory: {
    season: string;
    crop: string;
    targetTons: number;
    deliveredTons: number;
    fulfillmentRate: number;
    status: 'exceeded' | 'met' | 'partial';
    offtaker: string;
  }[];
  transactions: Transaction[];
}

const FARMER_PROFILES: ExtendedFarmerProfile[] = [
  {
    id: 'F-1029',
    name: 'Oluwaseun Adebayo',
    cluster: 'Ogun Cashew & Cassava Belt',
    reliabilityScore: 92,
    totalTransactions: 45,
    activeLoan: 150000,
    verifiedSeasons: 4,
    transactionScore: 48,
    harvestScore: 44,
    onTimeRepaymentRate: 100,
    harvestConsistencyPercent: 96,
    loanEligibilityMax: 500000,
    subsidizedRate: '3.5%',
    recommendedTenorMonths: 6,
    crops: ['Cassava (TME 419)', 'Grain Maize'],
    harvestHistory: [
      { season: '2023 Season B', crop: 'Grain Maize', targetTons: 4.0, deliveredTons: 4.3, fulfillmentRate: 107, status: 'exceeded', offtaker: 'Nestlé Grains Aggregator' },
      { season: '2023 Season A', crop: 'Cassava', targetTons: 12.0, deliveredTons: 11.8, fulfillmentRate: 98, status: 'met', offtaker: 'Psaltry International Mill' },
      { season: '2022 Season B', crop: 'Grain Maize', targetTons: 3.8, deliveredTons: 3.9, fulfillmentRate: 102, status: 'exceeded', offtaker: 'Ogun Grains Depot' },
      { season: '2022 Season A', crop: 'Cassava', targetTons: 10.5, deliveredTons: 10.2, fulfillmentRate: 97, status: 'met', offtaker: 'Psaltry International Mill' },
    ],
    transactions: [
      { id: 'TRX-991', date: '2023-10-12', amount: 450000, type: 'sale', status: 'completed' },
      { id: 'TRX-990', date: '2023-09-28', amount: 25000, type: 'loan_repayment', status: 'completed' },
      { id: 'TRX-989', date: '2023-09-15', amount: 85000, type: 'input_purchase', status: 'completed' },
      { id: 'TRX-988', date: '2023-08-02', amount: 25000, type: 'loan_repayment', status: 'completed' },
      { id: 'TRX-987', date: '2023-06-20', amount: 380000, type: 'sale', status: 'completed' },
    ],
  },
  {
    id: 'F-2041',
    name: 'Amina Bello',
    cluster: 'Kaduna Grain & Legume Cluster',
    reliabilityScore: 78,
    totalTransactions: 28,
    activeLoan: 80000,
    verifiedSeasons: 3,
    transactionScore: 40,
    harvestScore: 38,
    onTimeRepaymentRate: 92,
    harvestConsistencyPercent: 88,
    loanEligibilityMax: 250000,
    subsidizedRate: '4.8%',
    recommendedTenorMonths: 6,
    crops: ['Soybeans (TGx 1448)', 'Sorghum'],
    harvestHistory: [
      { season: '2023 Season B', crop: 'Soybeans', targetTons: 2.5, deliveredTons: 2.4, fulfillmentRate: 96, status: 'met', offtaker: 'Grand Cereals Jos' },
      { season: '2023 Season A', crop: 'Sorghum', targetTons: 3.2, deliveredTons: 2.8, fulfillmentRate: 87, status: 'partial', offtaker: 'Dawanau Grain Exchange' },
      { season: '2022 Season B', crop: 'Soybeans', targetTons: 2.2, deliveredTons: 2.3, fulfillmentRate: 104, status: 'exceeded', offtaker: 'Grand Cereals Jos' },
    ],
    transactions: [
      { id: 'TRX-842', date: '2023-10-04', amount: 290000, type: 'sale', status: 'completed' },
      { id: 'TRX-841', date: '2023-09-10', amount: 20000, type: 'loan_repayment', status: 'completed' },
      { id: 'TRX-840', date: '2023-08-01', amount: 65000, type: 'input_purchase', status: 'completed' },
    ],
  },
  {
    id: 'F-3108',
    name: 'Chukwudi Eze',
    cluster: 'Enugu Cassava & Oil Palm Cluster',
    reliabilityScore: 64,
    totalTransactions: 14,
    activeLoan: 40000,
    verifiedSeasons: 2,
    transactionScore: 32,
    harvestScore: 32,
    onTimeRepaymentRate: 82,
    harvestConsistencyPercent: 78,
    loanEligibilityMax: 120000,
    subsidizedRate: '6.2%',
    recommendedTenorMonths: 3,
    crops: ['Cassava', 'Yellow Yam'],
    harvestHistory: [
      { season: '2023 Season A', crop: 'Cassava', targetTons: 6.0, deliveredTons: 4.8, fulfillmentRate: 80, status: 'partial', offtaker: 'Ogbete Market Cooperative' },
      { season: '2022 Season B', crop: 'Yellow Yam', targetTons: 4.0, deliveredTons: 3.4, fulfillmentRate: 85, status: 'partial', offtaker: 'Enugu Agri-Traders' },
    ],
    transactions: [
      { id: 'TRX-712', date: '2023-09-18', amount: 160000, type: 'sale', status: 'completed' },
      { id: 'TRX-711', date: '2023-08-25', amount: 15000, type: 'loan_repayment', status: 'completed' },
    ],
  },
  {
    id: 'F-4092',
    name: 'Fatima Garba',
    cluster: 'Kano Tomato & Onion Irrigation Belt',
    reliabilityScore: 52,
    totalTransactions: 8,
    activeLoan: 0,
    verifiedSeasons: 1,
    transactionScore: 26,
    harvestScore: 26,
    onTimeRepaymentRate: 68,
    harvestConsistencyPercent: 70,
    loanEligibilityMax: 50000,
    subsidizedRate: '7.5%',
    recommendedTenorMonths: 3,
    crops: ['Plum Tomato (Roma VF)', 'Red Onion'],
    harvestHistory: [
      { season: '2023 Dry Season', crop: 'Tomato', targetTons: 3.5, deliveredTons: 2.4, fulfillmentRate: 68, status: 'partial', offtaker: 'Dangote Tomato Processing' },
    ],
    transactions: [
      { id: 'TRX-605', date: '2023-07-14', amount: 95000, type: 'sale', status: 'completed' },
      { id: 'TRX-604', date: '2023-05-20', amount: 35000, type: 'input_purchase', status: 'completed' },
    ],
  }
];

export function FinancialCredit() {
  const { user, agentProfile, activeRole, authReady } = useAuth();
  const [selectedFarmerId, setSelectedFarmerId] = useState<string>('F-1029');
  const [loanAmount, setLoanAmount] = useState<number>(200000);
  const [loanTenor, setLoanTenor] = useState<number>(6);
  const [trxFilter, setTrxFilter] = useState<'all' | 'sale' | 'repayment' | 'input'>('all');
  const [showVoucherModal, setShowVoucherModal] = useState<boolean>(false);
  const [voucherCode, setVoucherCode] = useState<string>('');
  const [activeCreditReport, setActiveCreditReport] = useState<PrintableCreditData | null>(null);
  const [cloudLoans, setCloudLoans] = useState<CloudLoanRecord[]>([]);
  const [ledgerNotice, setLedgerNotice] = useState<string | null>(null);
  const [updatingLoanId, setUpdatingLoanId] = useState<string | null>(null);

  const currentFarmer = FARMER_PROFILES.find(f => f.id === selectedFarmerId) || FARMER_PROFILES[0];
  const uid = user?.uid;
  const hasCoopProfile = Boolean(agentProfile?.uid);
  const canReviewLoans = activeRole === 'credit_officer' || activeRole === 'admin';

  useEffect(() => {
    if (!authReady || !uid || !hasCoopProfile) {
      setCloudLoans([]);
      return;
    }

    const q = query(collection(db, 'loans'), limit(50));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const mapped: (CloudLoanRecord & { sortMillis: number })[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          const createdMillis =
            d.createdAt && typeof d.createdAt.toMillis === 'function'
              ? d.createdAt.toMillis()
              : Date.now();
          return {
            id: docSnap.id,
            ownerId: String(d.ownerId || ''),
            farmerId: String(d.farmerId || ''),
            farmerName: String(d.farmerName || 'Co-op Member'),
            cluster: String(d.cluster || 'Regional Belt'),
            reliabilityScore: Number(d.reliabilityScore || 75),
            principalNaira: Number(d.principalNaira || 0),
            tenorMonths: Number(d.tenorMonths || 6),
            interestRate: String(d.interestRate || '3.5%'),
            totalInterestNaira: Number(d.totalInterestNaira || 0),
            monthlyInstallmentNaira: Number(d.monthlyInstallmentNaira || 0),
            totalRepaymentNaira: Number(d.totalRepaymentNaira || 0),
            ussdVoucherCode: String(d.ussdVoucherCode || ''),
            status: (d.status as CloudLoanRecord['status']) || 'Pending Review',
            reviewedByUid: d.reviewedByUid ? String(d.reviewedByUid) : undefined,
            officerNote: d.officerNote ? String(d.officerNote) : undefined,
            createdAtLabel: new Date(createdMillis).toLocaleDateString('en-NG', {
              day: 'numeric',
              month: 'short',
            }),
            sortMillis: createdMillis,
          };
        });
        mapped.sort((a, b) => b.sortMillis - a.sortMillis);
        setCloudLoans(mapped);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'loans');
      }
    );

    return () => unsubscribe();
  }, [authReady, uid, hasCoopProfile]);

  // Adjust loan slider when farmer changes if it exceeds farmer's max
  const handleFarmerChange = (id: string) => {
    setSelectedFarmerId(id);
    const target = FARMER_PROFILES.find(f => f.id === id);
    if (target) {
      setLoanAmount(Math.min(200000, target.loanEligibilityMax));
      setLoanTenor(target.recommendedTenorMonths);
    }
  };

  const filteredTransactions = currentFarmer.transactions.filter(trx => {
    if (trxFilter === 'all') return true;
    if (trxFilter === 'sale') return trx.type === 'sale';
    if (trxFilter === 'repayment') return trx.type === 'loan_repayment';
    if (trxFilter === 'input') return trx.type === 'input_purchase';
    return true;
  });

  // Calculate loan repayment terms
  const rateMultiplier = parseFloat(currentFarmer.subsidizedRate) / 100;
  const totalInterest = Math.round(loanAmount * rateMultiplier * (loanTenor / 12));
  const totalRepayment = loanAmount + totalInterest;
  const monthlyInstallment = Math.round(totalRepayment / loanTenor);

  const handleGenerateVoucher = async () => {
    const code = `*384*55*${currentFarmer.id.replace('F-', '')}*${Math.round(loanAmount / 1000)}#`;
    setVoucherCode(code);
    setShowVoucherModal(true);

    const loanId = `loan_${Date.now()}`;
    const action = await addSyncAction({
      type: 'SUBMIT_LOAN',
      title: `Micro-Loan Dossier: ${currentFarmer.name}`,
      summary: `₦${loanAmount.toLocaleString()} (${loanTenor} mo @ ${currentFarmer.subsidizedRate}) · ${code}`,
      payload: {
        id: loanId,
        farmerId: currentFarmer.id,
        farmerName: currentFarmer.name,
        cluster: currentFarmer.cluster,
        reliabilityScore: currentFarmer.reliabilityScore,
        principalNaira: loanAmount,
        tenorMonths: loanTenor,
        interestRate: currentFarmer.subsidizedRate,
        totalInterestNaira: totalInterest,
        monthlyInstallmentNaira: monthlyInstallment,
        totalRepaymentNaira: totalRepayment,
        ussdVoucherCode: code,
      },
    });

    const isOnlineNow = typeof navigator === 'undefined' ? true : navigator.onLine;
    if (user && isOnlineNow) {
      try {
        await saveLoanToCloud(
          {
            id: loanId,
            farmerId: currentFarmer.id,
            farmerName: currentFarmer.name,
            cluster: currentFarmer.cluster,
            reliabilityScore: currentFarmer.reliabilityScore,
            principalNaira: loanAmount,
            tenorMonths: loanTenor,
            interestRate: currentFarmer.subsidizedRate,
            totalInterestNaira: totalInterest,
            monthlyInstallmentNaira: monthlyInstallment,
            totalRepaymentNaira: totalRepayment,
            ussdVoucherCode: code,
          },
          user.uid
        );
        await updateActionStatus(action.id, 'synced');
        setLedgerNotice(`Submitted ₦${loanAmount.toLocaleString()} loan evaluation for ${currentFarmer.name} to the shared MFI ledger.`);
      } catch (err) {
        console.warn('Loan submission queued offline:', err);
        setLedgerNotice(`Saved ₦${loanAmount.toLocaleString()} evaluation offline in IndexedDB.`);
      }
    } else {
      setLedgerNotice(`Saved ₦${loanAmount.toLocaleString()} loan voucher offline in IndexedDB.`);
    }
    setTimeout(() => setLedgerNotice(null), 5000);
  };

  const handleUpdateLoanStatus = async (loanId: string, status: CloudLoanRecord['status']) => {
    if (!user || !canReviewLoans) return;
    setUpdatingLoanId(loanId);
    try {
      await updateLoanStatusInCloud(
        loanId,
        status,
        user.uid,
        `${status} by ${agentProfile?.displayName || 'Credit Officer'}`
      );
      setLedgerNotice(`Updated loan ${loanId.slice(-6)} status to ${status}.`);
      setTimeout(() => setLedgerNotice(null), 4000);
    } finally {
      setUpdatingLoanId(null);
    }
  };

  const latestFarmerLoan = cloudLoans.find((l) => l.farmerId === currentFarmer.id);

  const openPrintableCreditReport = (withVoucher = false) => {
    setActiveCreditReport({
      reportRef: `CR-${currentFarmer.id.replace('F-', '')}-${new Date().getFullYear()}`,
      issuedAt: new Date().toLocaleDateString('en-NG', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      farmerId: currentFarmer.id,
      farmerName: currentFarmer.name,
      cluster: currentFarmer.cluster,
      crops: currentFarmer.crops,
      reliabilityScore: currentFarmer.reliabilityScore,
      transactionScore: currentFarmer.transactionScore,
      harvestScore: currentFarmer.harvestScore,
      onTimeRepaymentRate: currentFarmer.onTimeRepaymentRate,
      harvestConsistencyPercent: currentFarmer.harvestConsistencyPercent,
      activeLoanNaira: currentFarmer.activeLoan,
      totalTransactions: currentFarmer.totalTransactions,
      loanAmountNaira: loanAmount,
      loanTenorMonths: loanTenor,
      subsidizedRate: currentFarmer.subsidizedRate,
      totalInterestNaira: totalInterest,
      monthlyInstallmentNaira: monthlyInstallment,
      totalRepaymentNaira: totalRepayment,
      ussdVoucherCode: (withVoucher && voucherCode) ? voucherCode : latestFarmerLoan?.ussdVoucherCode,
      loanStatus: latestFarmerLoan?.status,
      officerLabel: canReviewLoans
        ? `${agentProfile?.displayName || 'Credit Officer'} · Verified Sign-off`
        : 'Pending Credit Officer Review',
      harvestHistory: currentFarmer.harvestHistory.map((h) => ({
        season: h.season,
        crop: h.crop,
        targetTons: h.targetTons,
        deliveredTons: h.deliveredTons,
        fulfillmentRate: h.fulfillmentRate,
        offtaker: h.offtaker,
      })),
    });
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Cooperative Micro-Lending & Risk Scoring
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
            AI-powered underwriting aggregating transaction histories and multi-season harvest consistency for LAPO, Moniepoint & Bank of Agriculture.
          </p>
        </div>

        {/* Quick Farmer Profile Switcher & Print Report */}
        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1.5 rounded-2xl shadow-xs">
            <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 px-2 flex items-center gap-1">
              <SlidersHorizontal className="w-3.5 h-3.5" /> Agent Inspect:
            </span>
            <select
              value={selectedFarmerId}
              onChange={(e) => handleFarmerChange(e.target.value)}
              className="bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold py-1.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 outline-hidden cursor-pointer"
            >
              {FARMER_PROFILES.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} (Score: {f.reliabilityScore})
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => openPrintableCreditReport(Boolean(voucherCode))}
            className="fun-btn px-3.5 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Credit Report</span>
          </button>
        </div>
      </header>

      {/* Main 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Farmer Details & The Visual Farmer Reliability Score Gauge */}
        <div className="lg:col-span-1 space-y-6">
          
          {/* Visual Farmer Reliability Score Gauge */}
          <FarmerReliabilityGauge
            score={currentFarmer.reliabilityScore}
            transactionScore={currentFarmer.transactionScore}
            harvestScore={currentFarmer.harvestScore}
            onTimeRepaymentRate={currentFarmer.onTimeRepaymentRate}
            completedHarvestsCount={currentFarmer.verifiedSeasons}
            harvestConsistencyPercent={currentFarmer.harvestConsistencyPercent}
            loanEligibilityMax={currentFarmer.loanEligibilityMax}
          />

          {/* Farmer Cluster Profile Card */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-sm transition-colors">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-950/70 rounded-2xl flex items-center justify-center text-emerald-700 dark:text-emerald-400 font-bold text-lg">
                {currentFarmer.name.charAt(0)}
              </div>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-full">
                ID: {currentFarmer.id}
              </span>
            </div>

            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">{currentFarmer.name}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center">
              <UserCheck className="w-3.5 h-3.5 mr-1 text-emerald-600 dark:text-emerald-400" />
              {currentFarmer.cluster}
            </p>

            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 dark:text-slate-400">Primary Crops:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{currentFarmer.crops.join(', ')}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 dark:text-slate-400">Current MFI Balance:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">₦{currentFarmer.activeLoan.toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 dark:text-slate-400">Lifetime Ledger Trx:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{currentFarmer.totalTransactions} recorded</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 dark:text-slate-400">Cooperative Guarantee:</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">Active (Leadway Covered)</span>
              </div>
            </div>
          </div>

          {/* MFI Financing Band Card */}
          <div className="bg-gradient-to-br from-indigo-600 to-indigo-800 dark:from-indigo-700 dark:to-indigo-900 rounded-3xl p-6 text-white shadow-xl">
            <h3 className="font-semibold mb-3 flex items-center text-sm">
              <Building className="w-4 h-4 mr-2" />
              Cooperative Micro-Credit Terms
            </h3>
            <div className="space-y-3">
              <div className="bg-white/10 p-3.5 rounded-2xl backdrop-blur-xs">
                <div className="text-indigo-200 text-[10px] uppercase tracking-wider font-semibold">Pre-Approved Credit Band</div>
                <div className="text-2xl font-black mt-0.5">
                  ₦{(currentFarmer.loanEligibilityMax * 0.4).toLocaleString()} – ₦{currentFarmer.loanEligibilityMax.toLocaleString()}
                </div>
                <div className="text-[11px] text-indigo-200 mt-1 flex items-center justify-between">
                  <span>Interest: {currentFarmer.subsidizedRate} p.a.</span>
                  <span>Tenor: {currentFarmer.recommendedTenorMonths} Mo.</span>
                </div>
              </div>

              <div className="bg-white/10 p-3 rounded-2xl text-xs flex items-center gap-2">
                <Sprout className="w-4 h-4 text-emerald-300 flex-shrink-0" />
                <span className="text-indigo-100 leading-snug">
                  Input vouchers redeemable directly at Dizengoff & NOTORE certified co-op depots.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Harvest Consistency History & Interactive Loan Underwriting */}
        <div className="lg:col-span-2 space-y-6">

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs">
              <div className="flex items-center text-emerald-600 dark:text-emerald-400 mb-1 gap-1.5">
                <CalendarClock className="w-4 h-4" />
                <span className="text-xs font-bold uppercase tracking-wider">Next Repayment</span>
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-slate-100">
                {currentFarmer.activeLoan > 0 ? '₦25,000' : '₦0'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {currentFarmer.activeLoan > 0 ? 'Due: Nov 15 (Post-Harvest)' : 'No outstanding cycle'}
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs">
              <div className="flex items-center text-indigo-600 dark:text-indigo-400 mb-1 gap-1.5">
                <Sprout className="w-4 h-4" />
                <span className="text-xs font-bold uppercase tracking-wider">Yield Delivery</span>
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-slate-100">
                {currentFarmer.harvestConsistencyPercent}%
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Avg vs. contracted off-taker quotas
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs">
              <div className="flex items-center text-amber-600 dark:text-amber-400 mb-1 gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                <span className="text-xs font-bold uppercase tracking-wider">Default Risk</span>
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-slate-100">
                {currentFarmer.reliabilityScore >= 90 ? '0.8%' : currentFarmer.reliabilityScore >= 75 ? '2.4%' : '7.1%'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Actuarial risk tier (Leadway Model)
              </p>
            </div>
          </div>

          {/* Harvest Consistency Record */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-sm transition-colors">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base flex items-center gap-2">
                  <Sprout className="w-4 h-4 text-emerald-500" />
                  Verified Harvest Consistency
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Multi-season off-taker deliveries weighted at 50% of the Reliability Score
                </p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {currentFarmer.harvestHistory.length} Recorded Cycles
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 dark:text-slate-500 font-semibold">
                    <th className="pb-2.5 font-medium">Season / Cycle</th>
                    <th className="pb-2.5 font-medium">Contracted Crop</th>
                    <th className="pb-2.5 font-medium">Target vs. Delivered</th>
                    <th className="pb-2.5 font-medium">Fulfillment Rate</th>
                    <th className="pb-2.5 font-medium">Off-taker Settlement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-slate-800/60">
                  {currentFarmer.harvestHistory.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 font-semibold text-slate-900 dark:text-slate-100">
                        {item.season}
                      </td>
                      <td className="py-3 text-slate-700 dark:text-slate-300">
                        {item.crop}
                      </td>
                      <td className="py-3 text-slate-600 dark:text-slate-400">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{item.deliveredTons}T</span> / {item.targetTons}T target
                      </td>
                      <td className="py-3">
                        <span className={`inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-full text-[10px] ${
                          item.fulfillmentRate >= 100
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                            : item.fulfillmentRate >= 85
                            ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400'
                            : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400'
                        }`}>
                          <CheckCircle2 className="w-3 h-3" />
                          {item.fulfillmentRate}%
                        </span>
                      </td>
                      <td className="py-3 text-slate-500 dark:text-slate-400 truncate max-w-[140px]">
                        {item.offtaker}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Interactive Agent Micro-Loan Underwriter & Pre-Approval Calculator */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-sm transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  Field Micro-Loan Evaluator & Voucher Issuer
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Configure loan amount and tenor based on the farmer's verified reliability tier
                </p>
              </div>
              <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-full border border-emerald-200 dark:border-emerald-800/40">
                <Sparkles className="w-3 h-3" /> Instant Pre-Approval
              </div>
            </div>

            {/* Slider & Tenor Controls */}
            <div className="space-y-4 bg-slate-50 dark:bg-slate-850 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
              <div>
                <div className="flex justify-between items-center text-xs mb-1.5">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Requested Loan Amount</span>
                  <span className="text-base font-black text-emerald-600 dark:text-emerald-400">
                    ₦{loanAmount.toLocaleString()}
                  </span>
                </div>
                <input
                  type="range"
                  min={25000}
                  max={currentFarmer.loanEligibilityMax}
                  step={25000}
                  value={loanAmount}
                  onChange={(e) => setLoanAmount(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer h-2 bg-slate-200 dark:bg-slate-700 rounded-lg"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                  <span>Min: ₦25,000</span>
                  <span>Max Cap: ₦{currentFarmer.loanEligibilityMax.toLocaleString()}</span>
                </div>
              </div>

              {/* Tenor Selection */}
              <div>
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Tenor Window (Harvest Aligned)
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {[3, 6, 9].map((months) => (
                    <button
                      key={months}
                      onClick={() => setLoanTenor(months)}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                        loanTenor === months
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      {months} Months {months === currentFarmer.recommendedTenorMonths && '(Optimal)'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Repayment Breakdown Summary */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-700 grid grid-cols-3 gap-2 text-center text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 block">Monthly Repayment</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">₦{monthlyInstallment.toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Subsidized Interest</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">₦{totalInterest.toLocaleString()} ({currentFarmer.subsidizedRate})</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Total Due Post-Harvest</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">₦{totalRepayment.toLocaleString()}</span>
                </div>
              </div>
            </div>

            {/* Action Button */}
            <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <ShieldCheck className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                <span>Cluster co-guarantee auto-registered upon voucher issuance.</span>
              </div>
              <button
                onClick={handleGenerateVoucher}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-2 shadow-xs"
              >
                <span>Issue Micro-Loan Voucher</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Ledger Transaction History with Filters */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col transition-colors">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 dark:bg-slate-850">
              <div className="flex items-center">
                <History className="w-4 h-4 mr-2 text-slate-400 dark:text-slate-500" />
                <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                  Transaction & Ledger History
                </h3>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-1 bg-white dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                {(['all', 'sale', 'repayment', 'input'] as const).map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setTrxFilter(filter)}
                    className={`px-2.5 py-1 rounded-lg font-medium capitalize transition-all ${
                      trxFilter === filter
                        ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 font-semibold'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {filter === 'all' ? 'All' : filter === 'sale' ? 'Sales' : filter === 'repayment' ? 'Repayments' : 'Inputs'}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-2 divide-y divide-slate-50 dark:divide-slate-800/40">
              {filteredTransactions.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  No transactions found for this filter category.
                </div>
              ) : (
                filteredTransactions.map((trx, idx) => (
                  <motion.div
                    key={trx.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    className="flex items-center justify-between p-3.5 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <div className="flex items-center space-x-3">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                        trx.type === 'sale'
                          ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400'
                          : trx.type === 'loan_repayment'
                          ? 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400'
                          : 'bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400'
                      }`}>
                        {trx.type === 'sale' ? (
                          <ArrowDownToLine className="w-4 h-4" />
                        ) : trx.type === 'loan_repayment' ? (
                          <ArrowUpFromLine className="w-4 h-4" />
                        ) : (
                          <Sprout className="w-4 h-4" />
                        )}
                      </div>
                      <div>
                        <p className="font-semibold text-xs text-slate-900 dark:text-slate-100">
                          {trx.type === 'sale'
                            ? 'Harvest Sale via Platform'
                            : trx.type === 'loan_repayment'
                            ? 'Auto-Deducted Loan Repayment'
                            : 'Input Voucher (Fertilizer/Seed)'}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {trx.date} • {trx.id}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`text-xs font-bold ${
                        trx.type === 'sale'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}>
                        {trx.type === 'sale' ? '+' : '-'}₦{trx.amount.toLocaleString()}
                      </p>
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                        {trx.status}
                      </span>
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </div>
          {/* Shared Cooperative Cloud Loan Underwriting Ledger */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden transition-colors">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-850">
              <div>
                <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                  Shared Cooperative Loan &amp; Voucher Ledger ({cloudLoans.length})
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {canReviewLoans
                    ? 'Credit Officer clearance active: approve, disburse, or settle loans below.'
                    : 'Submitted field evaluations await Credit Officer approval.'}
                </p>
              </div>
              {ledgerNotice && (
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {ledgerNotice}
                </span>
              )}
            </div>

            {!user ? (
              <div className="p-5 text-xs text-slate-500 dark:text-slate-400">
                Sign in with Google from the sidebar to sync live credit applications with Credit Officers and Co-op Managers.
              </div>
            ) : cloudLoans.length === 0 ? (
              <div className="p-5 text-xs text-slate-500 dark:text-slate-400">
                No cloud loan applications logged yet. Click &ldquo;Issue Micro-Loan Voucher&rdquo; above to submit the first evaluation.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {cloudLoans.map((ln) => {
                  const isTerminal = ln.status === 'Repaid' || ln.status === 'Declined';
                  return (
                    <div key={ln.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900 dark:text-slate-100">{ln.farmerName}</span>
                          <span className="font-tabular text-emerald-700 dark:text-emerald-400 font-semibold">
                            ₦{ln.principalNaira.toLocaleString()} ({ln.tenorMonths} mo)
                          </span>
                          <span className={`text-[11px] font-bold ${
                            ln.status === 'Approved' || ln.status === 'Disbursed' || ln.status === 'Repaid'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : ln.status === 'Declined'
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}>
                            {ln.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-tabular">
                          Score {ln.reliabilityScore}/100 · {ln.ussdVoucherCode} · {ln.createdAtLabel}
                        </p>
                      </div>

                      {canReviewLoans && !isTerminal && (
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {ln.status === 'Pending Review' && (
                            <button
                              type="button"
                              disabled={updatingLoanId === ln.id}
                              onClick={() => handleUpdateLoanStatus(ln.id, 'Approved')}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Approve
                            </button>
                          )}
                          {(ln.status === 'Pending Review' || ln.status === 'Approved') && (
                            <button
                              type="button"
                              disabled={updatingLoanId === ln.id}
                              onClick={() => handleUpdateLoanStatus(ln.id, 'Disbursed')}
                              className="px-2.5 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Disburse
                            </button>
                          )}
                          {ln.status === 'Disbursed' && (
                            <button
                              type="button"
                              disabled={updatingLoanId === ln.id}
                              onClick={() => handleUpdateLoanStatus(ln.id, 'Repaid')}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Mark Repaid
                            </button>
                          )}
                          {ln.status === 'Pending Review' && (
                            <button
                              type="button"
                              disabled={updatingLoanId === ln.id}
                              onClick={() => handleUpdateLoanStatus(ln.id, 'Declined')}
                              className="px-2.5 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] font-semibold cursor-pointer"
                            >
                              Decline
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Loan Pre-Approval Voucher Modal */}
      <AnimatePresence>
        {showVoucherModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl relative"
            >
              <button
                onClick={() => setShowVoucherModal(false)}
                className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-2.5 text-emerald-600 dark:text-emerald-400 mb-3">
                <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-100 dark:border-emerald-800">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">
                    Pre-Approval Voucher Issued
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    LAPO Microfinance / Moniepoint Agri-Lien
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 my-4 text-center">
                <span className="text-[10px] uppercase tracking-wider font-semibold text-emerald-700 dark:text-emerald-300 block mb-1">
                  Farmer USSD Claim Code
                </span>
                <code className="text-2xl font-black font-mono text-emerald-700 dark:text-emerald-300 tracking-wider">
                  {voucherCode}
                </code>
                <p className="text-[11px] text-emerald-800 dark:text-emerald-300 mt-2">
                  Share this code with <strong>{currentFarmer.name}</strong> to dial on any 2G/feature phone.
                </p>
              </div>

              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800">
                <div className="flex justify-between">
                  <span>Approved Principal:</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">₦{loanAmount.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tenor Window:</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">{loanTenor} Months</span>
                </div>
                <div className="flex justify-between">
                  <span>Subsidized Interest:</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">{currentFarmer.subsidizedRate}</span>
                </div>
                <div className="flex justify-between">
                  <span>Guarantor:</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">{currentFarmer.cluster} Co-op</span>
                </div>
              </div>

              <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowVoucherModal(false);
                    openPrintableCreditReport(true);
                  }}
                  className="fun-btn flex-1 py-3 px-4 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Voucher &amp; Dossier</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowVoucherModal(false)}
                  className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors shadow-xs cursor-pointer"
                >
                  Close &amp; Return
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {activeCreditReport && (
        <PrintableReportModal
          mode="credit"
          credit={activeCreditReport}
          onClose={() => setActiveCreditReport(null)}
        />
      )}
    </div>
  );
}
