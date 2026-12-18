import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Battery,
  CheckCircle2,
  Copy,
  MessageSquare,
  Phone,
  Radio,
  Send,
  ShieldCheck,
  Signal,
  Tractor,
  Truck,
  Zap,
  AlertCircle,
} from 'lucide-react';
import { useCelebration } from './HarvestBurst';
import { useAuth } from '../context/AuthContext';
import { addSyncAction, updateActionStatus } from '../lib/offlineDb';
import { saveBookingToCloud } from '../lib/cloudSync';

type TelcoStatus = {
  provider: 'africastalking' | 'termii';
  africaTalkingConfigured: boolean;
  termiiConfigured: boolean;
  smsReady: boolean;
  webhookSecretEnabled: boolean;
  ussdCode: string;
  ussdCallbackPath: string;
};

type SessionStatus = 'idle' | 'dialing' | 'loading' | 'active';

export function UssdSimulator() {
  const { celebrate } = useCelebration();
  const { user } = useAuth();

  const [status, setStatus] = useState<SessionStatus>('idle');
  const [input, setInput] = useState('');
  const [ussdChain, setUssdChain] = useState<string>('');
  const [screenText, setScreenText] = useState<string>('');
  const [ussdPrefix, setUssdPrefix] = useState<'CON' | 'END'>('CON');
  const [screenKey, setScreenKey] = useState<string>('idle');
  const [lang, setLang] = useState<'en' | 'pi' | 'yo' | 'ha'>('en');
  const [time, setTime] = useState('');
  const [callerPhone, setCallerPhone] = useState('+2348031234567');
  const [sessionId, setSessionId] = useState(() => `AT_${Date.now().toString(36)}`);
  const [recentUssdEvents, setRecentUssdEvents] = useState<string[]>([]);

  // Telco & SMS gateway state
  const [telcoStatus, setTelcoStatus] = useState<TelcoStatus | null>(null);
  const [smsRecipient, setSmsRecipient] = useState('+2348031234567');
  const [smsProvider, setSmsProvider] = useState<'africastalking' | 'termii'>('africastalking');
  const [smsBody, setSmsBody] = useState(
    'AgriPulse Alert: Garri Bodija N22,800/bag, Mile 12 N27,500/bag. Dial *384*77# to book shared tractor.'
  );
  const [smsSending, setSmsSending] = useState(false);
  const [smsFeedback, setSmsFeedback] = useState<{
    ok: boolean;
    message: string;
    configured?: boolean;
  } | null>(null);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTime(now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }));
    };
    updateTime();
    const interval = setInterval(updateTime, 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/telco/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setTelcoStatus(data);
          if (data.provider === 'termii') setSmsProvider('termii');
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const persistUssdSideEffects = async (data: any) => {
    if (data?.bookingCreated) {
      const b = data.bookingCreated;
      const queued = await addSyncAction({
        type: 'BOOK_COOP_ASSET',
        title: `USSD Tractor: ${b.assetName}`,
        summary: `${b.slotLabel} · ${b.farmerName} via *384*77#`,
        payload: { ...b },
      });
      setRecentUssdEvents((prev) => [
        `Tractor reserved via USSD (${b.slotLabel}) · Ref ${b.id}`,
        ...prev.slice(0, 4),
      ]);
      celebrate('Shared tractor booked via *384*77# USSD!');
      if (user && (typeof navigator === 'undefined' || navigator.onLine)) {
        try {
          await saveBookingToCloud(b, user.uid);
          await updateActionStatus(queued.id, 'synced');
        } catch (err) {
          console.warn('Could not sync USSD tractor booking immediately:', err);
        }
      }
    }

    if (data?.pickupConfirmed) {
      const p = data.pickupConfirmed;
      const queued = await addSyncAction({
        type: 'CONFIRM_PICKUP',
        title: `USSD Pickup: ${p.waybillCode}`,
        summary: `${p.lotLabel} confirmed by ${p.phoneNumber} for ${p.market}`,
        payload: {
          waybillCode: p.waybillCode,
          lotLabel: p.lotLabel,
          market: p.market,
          phoneNumber: p.phoneNumber,
          zoneKey: 'south_west',
        },
      });
      setRecentUssdEvents((prev) => [
        `Pickup confirmed via USSD: ${p.waybillCode} (${p.lotLabel})`,
        ...prev.slice(0, 4),
      ]);
      celebrate(`Waybill ${p.waybillCode} confirmed via USSD!`);
      if (user && (typeof navigator === 'undefined' || navigator.onLine)) {
        try {
          const { syncActionToCloud } = await import('../lib/cloudSync');
          await syncActionToCloud(queued, user.uid);
          await updateActionStatus(queued.id, 'synced');
        } catch (err) {
          console.warn('Could not sync USSD pickup confirmation immediately:', err);
        }
      }
    }

    if (data?.smsLinkRequested) {
      setRecentUssdEvents((prev) => [
        `AI Crop Doctor SMS diagnostic link queued for ${callerPhone}`,
        ...prev.slice(0, 4),
      ]);
      celebrate('Crop Doctor diagnostic SMS requested!');
    }
  };

  const invokeUssdGateway = async (nextChain: string) => {
    setStatus('loading');
    try {
      const res = await fetch('/api/ussd/callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'simulator',
          sessionId,
          phoneNumber: callerPhone,
          serviceCode: '*384*77#',
          text: nextChain,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'USSD session failed');
      }
      setUssdChain(nextChain);
      setScreenText(data.screenText || '');
      setUssdPrefix(data.prefix || 'CON');
      setScreenKey(data.screenKey || 'menu');
      if (data.language) setLang(data.language);
      setInput('');
      setStatus('active');
      await persistUssdSideEffects(data);
    } catch {
      // Offline graceful simulator response when disconnected
      setUssdChain(nextChain);
      setUssdPrefix('CON');
      setScreenText(
        'AgriPulse AI (Offline USSD Cache)\n1. Garri Bodija: ₦22.8k\n2. Maize Dawanau: ₦29.5k\n3. Dial online for live booking\n0. Back'
      );
      setScreenKey('offline_cache');
      setInput('');
      setStatus('active');
    }
  };

  const handleKeyPress = (key: string) => {
    if (status === 'idle') {
      setStatus('dialing');
      setInput(key);
    } else if (status === 'dialing' || (status === 'active' && ussdPrefix === 'CON')) {
      if (input.length < 15) setInput((prev) => prev + key);
    }
  };

  const handleBackspace = () => {
    if (input.length > 0) {
      setInput((prev) => prev.slice(0, -1));
    } else if (status === 'dialing') {
      setStatus('idle');
    }
  };

  const handleCall = () => {
    if (status === 'dialing') {
      if (input === '*384*77#') {
        setSessionId(`AT_${Date.now().toString(36)}`);
        void invokeUssdGateway('');
      } else {
        setInput('Unknown code');
        setTimeout(() => {
          setStatus('idle');
          setInput('');
        }, 1200);
      }
      return;
    }

    if (status === 'active' && ussdPrefix === 'CON' && input.trim()) {
      const token = input.trim();
      const nextChain = ussdChain ? `${ussdChain}*${token}` : token;
      void invokeUssdGateway(nextChain);
    }
  };

  const handleEndCall = () => {
    setStatus('idle');
    setInput('');
    setUssdChain('');
    setScreenText('');
    setScreenKey('idle');
  };

  const handleQuickDial = () => {
    setSessionId(`AT_${Date.now().toString(36)}`);
    setStatus('dialing');
    setInput('*384*77#');
    setTimeout(() => {
      void invokeUssdGateway('');
    }, 250);
  };

  const handleQuickLanguage = (langToken: '1' | '2' | '3' | '4', label: string) => {
    setSessionId(`AT_${Date.now().toString(36)}`);
    void invokeUssdGateway(langToken);
    celebrate(`USSD gateway switched to ${label}`);
  };

  const handleQuickSubmenu = (menuChoice: '1' | '2' | '3' | '4' | '5') => {
    const langToken = lang === 'pi' ? '2' : lang === 'yo' ? '3' : lang === 'ha' ? '4' : '1';
    void invokeUssdGateway(`${langToken}*${menuChoice}`);
  };

  const handleSendSms = async (e: React.FormEvent) => {
    e.preventDefault();
    setSmsSending(true);
    setSmsFeedback(null);
    try {
      const res = await fetch('/api/sms/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: smsRecipient,
          message: smsBody,
          provider: smsProvider,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setSmsFeedback({
          ok: false,
          configured: data?.configured,
          message: data?.error || 'Could not dispatch SMS.',
        });
      } else {
        setSmsFeedback({
          ok: true,
          configured: true,
          message: `SMS delivered via ${data.provider} to ${data.to} (Ref: ${data.messageId}).`,
        });
        celebrate(`SMS alert sent to ${data.to}!`);
      }
    } catch {
      setSmsFeedback({
        ok: false,
        message: 'Network error reaching /api/sms/send.',
      });
    } finally {
      setSmsSending(false);
    }
  };

  const webhookFullUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/ussd/callback`
      : '/api/ussd/callback';

  const handleCopyWebhook = async () => {
    try {
      await navigator.clipboard.writeText(webhookFullUrl);
      setCopiedWebhook(true);
      setTimeout(() => setCopiedWebhook(false), 1800);
    } catch {
      // ignore
    }
  };

  const renderScreenContent = () => {
    if (status === 'idle') {
      return (
        <div className="flex flex-col items-center justify-center h-full text-slate-800">
          <div className="text-4xl mb-3 text-slate-400">
            <Phone className="w-11 h-11" />
          </div>
          <div className="text-sm font-semibold">MTN / Airtel Nigeria</div>
          <div className="text-[11px] text-slate-600 mt-0.5">Dial *384*77#</div>
        </div>
      );
    }

    if (status === 'dialing') {
      return (
        <div className="flex flex-col justify-end h-full p-4">
          <div className="text-3xl text-right truncate font-mono tracking-widest text-slate-900">
            {input}
          </div>
        </div>
      );
    }

    if (status === 'loading') {
      return (
        <div className="flex flex-col items-center justify-center h-full">
          <div className="text-xs font-semibold text-slate-800">
            Querying *384*77# Gateway...
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col h-full p-2.5 font-mono text-[11px] leading-snug text-slate-900">
        <div className="flex items-center justify-between border-b border-slate-400/50 pb-1 mb-1">
          <span className="font-bold">
            {ussdPrefix === 'END' ? 'Session Complete' : 'USSD Menu'}
          </span>
          <span className="text-[10px] uppercase font-bold text-emerald-900">{lang}</span>
        </div>
        <pre className="whitespace-pre-wrap font-mono text-[11px] leading-snug flex-1 overflow-y-auto">
          {screenText}
        </pre>
        {ussdPrefix === 'CON' ? (
          <div className="mt-auto border-t border-slate-400/50 pt-1 flex justify-between items-center text-emerald-900 font-bold">
            <span>Reply + Call</span>
            <span className="bg-emerald-100 px-1.5 rounded truncate max-w-[85px]">{input || '_'}</span>
          </div>
        ) : (
          <div className="mt-auto border-t border-slate-400/50 pt-1 flex justify-between items-center text-slate-700 font-bold">
            <span>END</span>
            <button
              type="button"
              onClick={handleQuickDial}
              className="underline text-[10px] text-emerald-900 cursor-pointer"
            >
              Redial *384*77#
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-12">
      <header className="text-center space-y-2">
        <h1 className="font-editorial text-3xl font-semibold tracking-tight text-stone-950 dark:text-slate-100">
          Live USSD (*384*77#) &amp; Nigerian SMS Gateway
        </h1>
        <p className="text-stone-600 dark:text-slate-400 text-sm max-w-2xl mx-auto">
          Smallholder farmers without smartphones dial{' '}
          <strong className="font-tabular text-emerald-800 dark:text-emerald-300">*384*77#</strong>{' '}
          for live wholesale prices, shared tractor bookings, pickup confirmations, and crop alerts in English, Pidgin, Yoruba, or Hausa.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Interactive Gateway Controls & Telco SMS Dispatch */}
        <div className="lg:col-span-7 space-y-6">
          {/* Quick-Play Shortcut Deck */}
          <div className="fun-surface bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-orange-700 dark:text-orange-400 flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5" /> Interactive Gateway Test Bench
                </p>
                <h2 className="font-editorial text-lg font-semibold text-stone-950 dark:text-slate-100 mt-1">
                  Test Any Farmer Language &amp; Service
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-[11px] font-semibold text-stone-500 dark:text-slate-400">
                  Farmer MSISDN:
                </label>
                <input
                  type="text"
                  value={callerPhone}
                  onChange={(e) => setCallerPhone(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800 text-xs font-tabular text-stone-900 dark:text-slate-100 w-36"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleQuickDial}
              className="fun-btn w-full py-2.5 px-4 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold border border-orange-800/20 cursor-pointer"
            >
              Auto-Dial *384*77# Gateway Now
            </button>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => handleQuickLanguage('1', 'English')}
                className="fun-btn px-3 py-2 rounded-xl bg-stone-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 text-stone-800 dark:text-slate-200 border border-stone-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                English
              </button>
              <button
                type="button"
                onClick={() => handleQuickLanguage('2', 'Nigerian Pidgin')}
                className="fun-btn px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-semibold cursor-pointer"
              >
                Pidgin
              </button>
              <button
                type="button"
                onClick={() => handleQuickLanguage('3', 'Yoruba')}
                className="fun-btn px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-900 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold cursor-pointer"
              >
                Yoruba
              </button>
              <button
                type="button"
                onClick={() => handleQuickLanguage('4', 'Hausa')}
                className="fun-btn px-3 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 text-sky-900 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-xs font-semibold cursor-pointer"
              >
                Hausa
              </button>
            </div>

            <div className="pt-3 border-t border-stone-200 dark:border-slate-800 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleQuickSubmenu('1')}
                className="px-3 py-1.5 rounded-lg bg-stone-900 text-white dark:bg-emerald-700 text-xs font-medium cursor-pointer"
              >
                1 · Market Prices
              </button>
              <button
                type="button"
                onClick={() => handleQuickSubmenu('2')}
                className="px-3 py-1.5 rounded-lg bg-stone-900 text-white dark:bg-emerald-700 text-xs font-medium cursor-pointer flex items-center gap-1"
              >
                <Tractor className="w-3.5 h-3.5" />
                <span>2 · Book Tractor</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickSubmenu('3')}
                className="px-3 py-1.5 rounded-lg bg-stone-900 text-white dark:bg-emerald-700 text-xs font-medium cursor-pointer flex items-center gap-1"
              >
                <Truck className="w-3.5 h-3.5" />
                <span>3 · Confirm Pickup</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickSubmenu('4')}
                className="px-3 py-1.5 rounded-lg bg-stone-900 text-white dark:bg-emerald-700 text-xs font-medium cursor-pointer"
              >
                4 · My Credit
              </button>
              <button
                type="button"
                onClick={() => handleQuickSubmenu('5')}
                className="px-3 py-1.5 rounded-lg bg-stone-900 text-white dark:bg-emerald-700 text-xs font-medium cursor-pointer"
              >
                5 · Report Crop Disease
              </button>
            </div>

            {recentUssdEvents.length > 0 && (
              <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                  Recent *384*77# Synced Actions
                </p>
                {recentUssdEvents.map((ev, i) => (
                  <p key={i} className="text-xs text-emerald-950 dark:text-emerald-200 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                    <span>{ev}</span>
                  </p>
                ))}
              </div>
            )}
          </div>

          {/* Live Nigerian Telco & SMS Alert Dispatcher */}
          <div className="fun-surface bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5" /> Live Telco Webhook &amp; SMS Gateway
                </p>
                <h2 className="font-editorial text-lg font-semibold text-stone-950 dark:text-slate-100 mt-0.5">
                  Africa&apos;s Talking &amp; Termii Bridge
                </h2>
              </div>

              <span
                className={`text-[11px] font-semibold px-2.5 py-1 rounded-md border ${
                  telcoStatus?.smsReady
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                    : 'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
                }`}
              >
                {telcoStatus?.smsReady ? 'SMS API Key Configured' : 'Needs Telco Secret in Settings'}
              </span>
            </div>

            {/* Webhook URL Box */}
            <div className="p-3 rounded-xl bg-[#FAF9F6] dark:bg-slate-800/60 border border-stone-200 dark:border-slate-700 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-stone-500 dark:text-slate-400">
                  *384*77# USSD Callback Endpoint (POST form-urlencoded)
                </p>
                <p className="text-xs font-mono text-stone-900 dark:text-slate-200 truncate mt-0.5">
                  {webhookFullUrl}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyWebhook}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 text-xs font-semibold text-stone-700 dark:text-slate-200 hover:bg-stone-100 flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedWebhook ? 'Copied' : 'Copy URL'}</span>
              </button>
            </div>

            <form onSubmit={handleSendSms} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 dark:text-slate-400 mb-1">
                    Farmer Mobile Number (+234)
                  </label>
                  <input
                    type="tel"
                    required
                    value={smsRecipient}
                    onChange={(e) => setSmsRecipient(e.target.value)}
                    placeholder="+2348031234567"
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-tabular text-stone-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 dark:text-slate-400 mb-1">
                    Nigerian Telco Provider
                  </label>
                  <select
                    value={smsProvider}
                    onChange={(e) =>
                      setSmsProvider(e.target.value === 'termii' ? 'termii' : 'africastalking')
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-stone-900 dark:text-slate-100"
                  >
                    <option value="africastalking">
                      Africa&apos;s Talking ({telcoStatus?.africaTalkingConfigured ? 'Ready' : 'Key needed'})
                    </option>
                    <option value="termii">
                      Termii Nigeria ({telcoStatus?.termiiConfigured ? 'Ready' : 'Key needed'})
                    </option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-600 dark:text-slate-400 mb-1">
                  SMS Price / Tractor / Pickup Alert ({smsBody.length}/480)
                </label>
                <textarea
                  rows={2}
                  maxLength={480}
                  value={smsBody}
                  onChange={(e) => setSmsBody(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-stone-900 dark:text-slate-100"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] text-stone-500 dark:text-slate-400 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  Dispatches through server-side Secrets only
                </span>
                <button
                  type="submit"
                  disabled={smsSending}
                  className="fun-btn px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{smsSending ? 'Sending...' : 'Send Live SMS Alert'}</span>
                </button>
              </div>
            </form>

            {smsFeedback && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                  smsFeedback.ok
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                    : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-200'
                }`}
              >
                {smsFeedback.ok ? (
                  <MessageSquare className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700 dark:text-emerald-400" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
                )}
                <div>
                  <p className="font-semibold">{smsFeedback.message}</p>
                  {smsFeedback.configured === false && (
                    <p className="text-[11px] mt-1 opacity-90">
                      Add{' '}
                      <code className="font-mono">
                        {smsProvider === 'termii'
                          ? 'TERMII_API_KEY'
                          : 'AFRICASTALKING_API_KEY & AFRICASTALKING_USERNAME'}
                      </code>{' '}
                      in Settings → Secrets to activate real SMS delivery.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Feature Phone Hardware Simulator */}
        <div className="lg:col-span-5 flex justify-center">
          <div className="w-[300px] bg-slate-900 rounded-[2.5rem] p-3.5 shadow-2xl shadow-slate-900/40 border-[6px] border-slate-800 relative select-none">
            <div className="w-16 h-1.5 bg-slate-800 rounded-full mx-auto mb-4 mt-2"></div>

            <div className="w-full h-[238px] bg-[#d3e5cd] rounded-xl overflow-hidden border-[4px] border-slate-800 shadow-inner relative flex flex-col">
              <div className="bg-[#b9ccb2] px-2 py-1 flex justify-between items-center text-[#2c3d25] border-b border-[#a8be9e]">
                <Signal className="w-3 h-3" />
                <span className="text-[10px] font-bold font-tabular">{time}</span>
                <Battery className="w-4 h-4" />
              </div>

              <div className="flex-1 bg-gradient-to-b from-[#d3e5cd] to-[#c7dbc0] overflow-hidden">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${status}_${screenKey}_${ussdChain}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.1 }}
                    className="w-full h-full"
                  >
                    {renderScreenContent()}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            <div className="text-center text-slate-400 text-[10px] font-bold tracking-widest mt-3 mb-2 uppercase">
              AgriPulse *384*77#
            </div>

            <div className="grid grid-cols-3 gap-2 px-2 pb-4">
              <button
                onClick={handleCall}
                aria-label="Call or send"
                className="fun-btn h-10 bg-emerald-600 rounded-full flex items-center justify-center text-white active:bg-emerald-700 cursor-pointer"
              >
                <Phone className="w-4 h-4" />
              </button>
              <button
                onClick={handleBackspace}
                className="fun-btn h-10 bg-slate-700 rounded-full flex items-center justify-center text-white text-xs font-bold active:bg-slate-600 cursor-pointer"
              >
                CLEAR
              </button>
              <button
                onClick={handleEndCall}
                aria-label="End call"
                className="fun-btn h-10 bg-red-500 rounded-full flex items-center justify-center text-white active:bg-red-600 cursor-pointer"
              >
                <Phone className="w-4 h-4 rotate-[135deg]" />
              </button>

              {[
                { key: '1', letters: ' ' },
                { key: '2', letters: 'ABC' },
                { key: '3', letters: 'DEF' },
                { key: '4', letters: 'GHI' },
                { key: '5', letters: 'JKL' },
                { key: '6', letters: 'MNO' },
                { key: '7', letters: 'PQRS' },
                { key: '8', letters: 'TUV' },
                { key: '9', letters: 'WXYZ' },
                { key: '*', letters: '' },
                { key: '0', letters: '+' },
                { key: '#', letters: '' },
              ].map((btn) => (
                <button
                  key={btn.key}
                  onClick={() => handleKeyPress(btn.key)}
                  className="fun-btn h-12 bg-slate-800 rounded-lg flex flex-col items-center justify-center active:bg-slate-700 border-b-2 border-slate-950 text-white cursor-pointer"
                >
                  <span className="text-lg font-bold leading-none font-tabular">{btn.key}</span>
                  <span className="text-[8px] text-slate-400 mt-0.5">{btn.letters}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
