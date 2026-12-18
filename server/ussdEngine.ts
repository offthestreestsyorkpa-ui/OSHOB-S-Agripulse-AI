import { generateRealtimeMarketPrices } from './marketPrices';

export type UssdLanguage = 'en' | 'pi' | 'yo' | 'ha';

export interface UssdBookingEvent {
  id: string;
  assetId: string;
  assetName: string;
  clusterId: string;
  farmerName: string;
  ward: string;
  slotLabel: string;
  plotCount: number;
  unitsBooked: number;
  totalNaira: number;
  perFarmerNaira: number;
  source: 'ussd';
}

export interface UssdPickupEvent {
  waybillCode: string;
  lotLabel: string;
  market: string;
  phoneNumber: string;
  confirmedAt: string;
}

export interface UssdEngineResponse {
  prefix: 'CON' | 'END';
  screenText: string;
  rawResponse: string;
  language: UssdLanguage;
  screenKey: string;
  bookingCreated?: UssdBookingEvent;
  pickupConfirmed?: UssdPickupEvent;
  smsLinkRequested?: boolean;
}

const LANG_LABEL: Record<UssdLanguage, string> = {
  en: 'English',
  pi: 'Pidgin',
  yo: 'Yoruba',
  ha: 'Hausa',
};

function t(
  lang: UssdLanguage,
  copy: { en: string; pi: string; yo: string; ha: string }
): string {
  return copy[lang] || copy.en;
}

function formatK(naira: number): string {
  return `₦${(Math.round(naira / 100) / 10).toFixed(1).replace(/\.0$/, '')}k`;
}

export function normalizeNigerianPhone(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s\-()]/g, '');
  if (!cleaned) return null;
  if (/^\+234[789]\d{9}$/.test(cleaned)) return cleaned;
  if (/^234[789]\d{9}$/.test(cleaned)) return `+${cleaned}`;
  if (/^0[789]\d{9}$/.test(cleaned)) return `+234${cleaned.slice(1)}`;
  return null;
}

export function handleUssdRequest(params: {
  sessionId?: string;
  phoneNumber?: string;
  serviceCode?: string;
  text?: string;
}): UssdEngineResponse {
  const rawText = typeof params.text === 'string' ? params.text.trim().slice(0, 120) : '';
  const phone = (params.phoneNumber || '+2348030000000').trim().slice(0, 24);
  const tokens = rawText === '' ? [] : rawText.split('*').filter(Boolean);

  // Step 0: Language Selector
  if (tokens.length === 0) {
    const screenText = [
      'AgriPulse AI (*384*77#)',
      'Select Language:',
      '1. English',
      '2. Pidgin',
      '3. Yoruba',
      '4. Hausa',
    ].join('\n');
    return {
      prefix: 'CON',
      screenText,
      rawResponse: `CON ${screenText}`,
      language: 'en',
      screenKey: 'menu_lang',
    };
  }

  const langChoice = tokens[0];
  let lang: UssdLanguage = 'en';
  if (langChoice === '2') lang = 'pi';
  else if (langChoice === '3') lang = 'yo';
  else if (langChoice === '4') lang = 'ha';

  // Build effective path after language token, allowing "0" to return to Main Menu
  const navTokens: string[] = [];
  for (const tok of tokens.slice(1)) {
    if (tok === '0') {
      navTokens.length = 0;
    } else {
      navTokens.push(tok);
    }
  }

  // Step 1: Main Menu
  if (navTokens.length === 0) {
    const screenText = [
      `AgriPulse AI (${LANG_LABEL[lang]})`,
      `1. ${t(lang, {
        en: 'Live Market Prices',
        pi: 'Check Market Money',
        yo: 'Iye Oja Loni',
        ha: 'Farashin Kasuwa',
      })}`,
      `2. ${t(lang, {
        en: 'Book Shared Tractor',
        pi: 'Book Tractor Group',
        yo: 'Gba Tarikito Ajose',
        ha: 'Ajiyar Tarakta',
      })}`,
      `3. ${t(lang, {
        en: 'Confirm Harvest Pickup',
        pi: 'Confirm Truck Pickup',
        yo: 'Jeri Gbigba Irugbin',
        ha: 'Tabbatar da Dauka',
      })}`,
      `4. ${t(lang, {
        en: 'My Credit & Limit',
        pi: 'My Loan / Score',
        yo: 'Iroyin Awin Mi',
        ha: 'Matsayin Bashi',
      })}`,
      `5. ${t(lang, {
        en: 'Report Crop Disease',
        pi: 'Report Bad Leaf',
        yo: 'So Aisan Ewe',
        ha: 'Rahoton Cutar Shuka',
      })}`,
    ].join('\n');

    return {
      prefix: 'CON',
      screenText,
      rawResponse: `CON ${screenText}`,
      language: lang,
      screenKey: 'menu_main',
    };
  }

  const branch = navTokens[0];

  // Menu 1: Live Market Prices (backed by live/verified rates in server/marketPrices.ts)
  if (branch === '1') {
    const prices = generateRealtimeMarketPrices();
    const cassavaMile12 =
      prices.commodities.cassava?.marketQuotes?.find((q: any) => q.marketId === 'mile_12')
        ?.currentPrice ?? 27500;
    const maizeDawanau =
      prices.commodities.maize?.marketQuotes?.find((q: any) => q.marketId === 'dawanau')
        ?.currentPrice ?? 29500;
    const yamMile12 =
      prices.commodities.yam?.marketQuotes?.find((q: any) => q.marketId === 'mile_12')
        ?.currentPrice ?? 44500;
    const garriBodija =
      prices.commodities.cassava?.marketQuotes?.find((q: any) => q.marketId === 'bodija')
        ?.currentPrice ?? 22800;

    const screenText = [
      t(lang, {
        en: 'Spot Rates (Today)',
        pi: 'Market Price Today',
        yo: 'Iye Oja Loni',
        ha: 'Farashin Yau',
      }),
      `Garri Bodija: ${formatK(garriBodija)}/50kg`,
      `Garri Mile 12: ${formatK(cassavaMile12)}/50kg`,
      `Maize Dawanau: ${formatK(maizeDawanau)}/100kg`,
      `Yam Mile 12: ${formatK(yamMile12)}/100`,
      `Diesel: ₦${Math.round(prices.dieselPriceNairaPerLitre || prices.fuelPriceIndexNairaPerLitre)}/L`,
      `0. ${t(lang, { en: 'Back', pi: 'Go back', yo: 'Pada', ha: 'Baya' })}`,
    ].join('\n');

    return {
      prefix: 'CON',
      screenText,
      rawResponse: `CON ${screenText}`,
      language: lang,
      screenKey: 'menu_market',
    };
  }

  // Menu 2: Book Shared Tractor
  if (branch === '2') {
    if (navTokens.length === 1) {
      const screenText = [
        t(lang, {
          en: 'Select Shared Equipment:',
          pi: 'Pick Tractor / Machine:',
          yo: 'Yan Irinse Ajose:',
          ha: 'Zabi Kayan Noma:',
        }),
        '1. 75HP Tractor (Tomorrow 7AM - ₦18k/ha)',
        '2. Maize Sheller (Fri 8AM - ₦12k/ton)',
        '3. Cold Crate Hub (Today 2PM - ₦8k/day)',
        `0. ${t(lang, { en: 'Back', pi: 'Go back', yo: 'Pada', ha: 'Baya' })}`,
      ].join('\n');

      return {
        prefix: 'CON',
        screenText,
        rawResponse: `CON ${screenText}`,
        language: lang,
        screenKey: 'menu_tractor',
      };
    }

    const pick = navTokens[1];
    const catalog: Record<
      string,
      {
        assetId: string;
        assetName: string;
        clusterId: string;
        slotLabel: string;
        totalNaira: number;
      }
    > = {
      '1': {
        assetId: 'sw_tractor_1',
        assetName: '75HP 4WD Co-op Tractor Pool',
        clusterId: 'south_west',
        slotLabel: 'Tomorrow 07:00 AM',
        totalNaira: 18000,
      },
      '2': {
        assetId: 'nw_sheller_1',
        assetName: 'Mobile Multi-Crop Thresher & Sheller',
        clusterId: 'north_west',
        slotLabel: 'Friday 08:00 AM',
        totalNaira: 12000,
      },
      '3': {
        assetId: 'nc_cold_1',
        assetName: 'Solar Evaporative Cold Room Slot',
        clusterId: 'north_central',
        slotLabel: 'Today 02:00 PM',
        totalNaira: 8000,
      },
    };
    const chosen = catalog[pick] || catalog['1'];
    const refId = `ussd_bk_${Date.now().toString(36)}`;
    const bookingCreated: UssdBookingEvent = {
      id: refId,
      assetId: chosen.assetId,
      assetName: chosen.assetName,
      clusterId: chosen.clusterId,
      farmerName: `USSD Farmer (${phone.slice(-4)})`,
      ward: 'USSD Dispatch Ward',
      slotLabel: chosen.slotLabel,
      plotCount: 1,
      unitsBooked: 1,
      totalNaira: chosen.totalNaira,
      perFarmerNaira: Math.round(chosen.totalNaira * 0.8),
      source: 'ussd',
    };

    const screenText = t(lang, {
      en: `Tractor Reserved!\n${chosen.assetName}\nSlot: ${chosen.slotLabel}\nRef: ${refId.toUpperCase()}`,
      pi: `Don book!\n${chosen.assetName}\nTime: ${chosen.slotLabel}\nRef: ${refId.toUpperCase()}`,
      yo: `Ti gba sile!\n${chosen.assetName}\nAkoko: ${chosen.slotLabel}\nRef: ${refId.toUpperCase()}`,
      ha: `An yi ajiya!\n${chosen.assetName}\nLokaci: ${chosen.slotLabel}\nRef: ${refId.toUpperCase()}`,
    });

    return {
      prefix: 'END',
      screenText,
      rawResponse: `END ${screenText}`,
      language: lang,
      screenKey: 'menu_tractor_done',
      bookingCreated,
    };
  }

  // Menu 3: Confirm Harvest Pickup
  if (branch === '3') {
    if (navTokens.length === 1) {
      const screenText = [
        t(lang, {
          en: 'Confirm Truck Pickup:',
          pi: 'Confirm Load Wey Move:',
          yo: 'Jeri Gbigba Oko:',
          ha: 'Tabbatar da Motar Kaya:',
        }),
        '1. WB-104 (Garri 40 bags · Bodija)',
        '2. WB-108 (Maize 65 bags · Dawanau)',
        `0. ${t(lang, { en: 'Back', pi: 'Go back', yo: 'Pada', ha: 'Baya' })}`,
      ].join('\n');

      return {
        prefix: 'CON',
        screenText,
        rawResponse: `CON ${screenText}`,
        language: lang,
        screenKey: 'menu_pickup',
      };
    }

    const pick = navTokens[1];
    const pickupMap: Record<string, { code: string; lot: string; market: string }> = {
      '1': { code: 'WB-104', lot: 'Garri 40 bags (50kg)', market: 'Bodija Wholesale, Ibadan' },
      '2': { code: 'WB-108', lot: 'Maize 65 bags (100kg)', market: 'Dawanau Grain Hub, Kano' },
    };
    const item = pickupMap[pick] || pickupMap['1'];
    const pickupConfirmed: UssdPickupEvent = {
      waybillCode: item.code,
      lotLabel: item.lot,
      market: item.market,
      phoneNumber: phone,
      confirmedAt: new Date().toISOString(),
    };

    const screenText = t(lang, {
      en: `Pickup Confirmed!\nWaybill: ${item.code}\n${item.lot}\nLogged to Co-op Registry.`,
      pi: `Pickup Don Confirm!\nWaybill: ${item.code}\n${item.lot}\nWe don save am for co-op.`,
      yo: `Gbigba Ti Jeri!\nIwe: ${item.code}\n${item.lot}\nTi fipamo sinu akosile.`,
      ha: `An Tabbatar!\nTakarda: ${item.code}\n${item.lot}\nAn adana a rajista.`,
    });

    return {
      prefix: 'END',
      screenText,
      rawResponse: `END ${screenText}`,
      language: lang,
      screenKey: 'menu_pickup_done',
      pickupConfirmed,
    };
  }

  // Menu 4: Credit & Account
  if (branch === '4') {
    const screenText = [
      'Oluwaseun A. (Tier 1)',
      `${t(lang, { en: 'Score', pi: 'Score', yo: 'Ami', ha: 'Maki' })}: 92 (${t(lang, {
        en: 'Excellent',
        pi: 'Strong',
        yo: 'Dada',
        ha: 'Kwarai',
      })})`,
      `${t(lang, { en: 'Input Limit', pi: 'Loan Limit', yo: 'Iye Awin', ha: 'Iyaka Bashi' })}: ₦150,000`,
      `0. ${t(lang, { en: 'Back', pi: 'Go back', yo: 'Pada', ha: 'Baya' })}`,
    ].join('\n');

    return {
      prefix: 'CON',
      screenText,
      rawResponse: `CON ${screenText}`,
      language: lang,
      screenKey: 'menu_account',
    };
  }

  // Menu 5: Report Crop Disease
  if (branch === '5') {
    const screenText = t(lang, {
      en: `AI Crop Doctor SMS sent to ${phone}. Open link or text symptom photo to cluster agent.`,
      pi: `We don send AI Crop Doctor SMS go ${phone}. Send leaf photo make agent check am.`,
      yo: `A ti fi SMS Ayewo AI ranse si ${phone}. Fi aworan ewe ranse fun iranlowo.`,
      ha: `An aika SMS na AI zuwa ${phone}. Tura hoton ganye don dubawa.`,
    });

    return {
      prefix: 'END',
      screenText,
      rawResponse: `END ${screenText}`,
      language: lang,
      screenKey: 'menu_report',
      smsLinkRequested: true,
    };
  }

  const fallbackText = [
    t(lang, {
      en: 'Invalid option.',
      pi: 'Wrong number.',
      yo: 'Idahun ko pe.',
      ha: 'Zabi ba daidai ba.',
    }),
    `0. ${t(lang, { en: 'Main Menu', pi: 'Go back', yo: 'Pada', ha: 'Baya' })}`,
  ].join('\n');

  return {
    prefix: 'CON',
    screenText: fallbackText,
    rawResponse: `CON ${fallbackText}`,
    language: lang,
    screenKey: 'menu_invalid',
  };
}
