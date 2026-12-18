const DIAL_CODES: Record<string, string> = {
  AD: "376", AE: "971", AF: "93", AG: "1268", AL: "355", AM: "374", AO: "244", AR: "54", AT: "43", AU: "61",
  AZ: "994", BA: "387", BB: "1246", BD: "880", BE: "32", BF: "226", BG: "359", BH: "973", BI: "257", BJ: "229",
  BN: "673", BO: "591", BR: "55", BS: "1242", BW: "267", BY: "375", BZ: "501", CA: "1", CD: "243", CF: "236",
  CG: "242", CH: "41", CI: "225", CL: "56", CM: "237", CN: "86", CO: "57", CR: "506", CU: "53", CV: "238",
  CY: "357", CZ: "420", DE: "49", DJ: "253", DK: "45", DO: "1809", DZ: "213", EC: "593", EE: "372", EG: "20",
  ES: "34", ET: "251", FI: "358", FJ: "679", FR: "33", GA: "241", GB: "44", GE: "995", GF: "33", GH: "233",
  GM: "220", GN: "224", GP: "33", GQ: "240", GR: "30", GT: "502", GW: "245", GY: "592", HK: "852", HN: "504",
  HR: "385", HT: "509", HU: "36", ID: "62", IE: "353", IL: "972", IN: "91", IQ: "964", IR: "98", IS: "354",
  IT: "39", JM: "1876", JO: "962", JP: "81", KE: "254", KG: "996", KH: "855", KM: "269", KR: "82", KW: "965",
  KZ: "7", LA: "856", LB: "961", LI: "423", LK: "94", LR: "231", LS: "266", LT: "370", LU: "352", LV: "371",
  LY: "218", MA: "212", MC: "377", MD: "373", ME: "382", MG: "261", ML: "223", MM: "95", MN: "976", MQ: "33",
  MR: "222", MT: "356", MU: "230", MV: "960", MW: "265", MX: "52", MY: "60", MZ: "258", NA: "264", NC: "687",
  NE: "227", NG: "234", NI: "505", NL: "31", NO: "47", NP: "977", NZ: "64", OM: "968", PA: "507", PE: "51",
  PF: "689", PH: "63", PK: "92", PL: "48", PT: "351", PY: "595", QA: "974", RE: "33", RO: "40", RS: "381",
  RU: "7", RW: "250", SA: "966", SC: "248", SD: "249", SE: "46", SG: "65", SI: "386", SK: "421", SL: "232",
  SN: "221", SO: "252", SR: "597", ST: "239", SV: "503", TD: "235", TG: "228", TH: "66", TN: "216", TR: "90",
  TT: "1868", TW: "886", TZ: "255", UA: "380", UG: "256", US: "1", UY: "598", UZ: "998", VE: "58", VN: "84",
  YE: "967", YT: "33", ZA: "27", ZM: "260", ZW: "263",
};

export function flagEmoji(code: string) {
  return [...code.toUpperCase()].map((char) => String.fromCodePoint(127397 + char.charCodeAt(0))).join("");
}

export function defaultPhoneCountry(country: string, locale: string) {
  const code = country.trim().toUpperCase();
  if (DIAL_CODES[code]) return code;
  return locale === "en" ? "GB" : "FR";
}

export function phonePrefixOptions(locale: string) {
  const names = new Intl.DisplayNames([locale === "en" ? "en" : "fr"], { type: "region" });
  return Object.entries(DIAL_CODES)
    .map(([code, dial]) => ({
      code,
      dial,
      label: `${flagEmoji(code)} ${names.of(code) ?? code} +${dial}`,
    }))
    .sort((left, right) => left.label.localeCompare(right.label, locale === "en" ? "en" : "fr"));
}

export function formatPhone(country: string, national: string) {
  const digits = national.replace(/\D/g, "").replace(/^0+/, "");
  const dial = DIAL_CODES[country.trim().toUpperCase()];
  if (!digits || !dial) return null;
  return `+${dial}${digits}`;
}
