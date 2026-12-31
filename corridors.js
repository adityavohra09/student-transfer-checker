// Home currencies we support, with the home-country rules worth knowing about.
export const CORRIDORS = [
  {
    code: 'INR', country: 'India', name: 'Indian rupee',
    rule: {
      text: 'India collects tax at source (TCS) on money sent abroad under the Liberalised Remittance Scheme. Since April 1, 2026, self-funded education transfers are charged 2% on the part above ₹10 lakh in a financial year; money from an education loan is not charged. TCS is not included in the costs shown here.',
      sourceName: 'Standard Chartered India',
      source: 'https://www.sc.com/in/important-information/lrs-amendment-in-tcs/',
    },
  },
  {
    code: 'CNY', country: 'China', name: 'Chinese yuan',
    rule: {
      text: 'China sets a yearly foreign-exchange quota equal to US$50,000 per person. For tuition, banks can ask for an admission letter and a fee statement from the school.',
      sourceName: 'Bank of China',
      source: 'https://www.boc.cn/en/pbservice/pb4/200806/t20080626_1323972.html',
    },
  },
  {
    code: 'NGN', country: 'Nigeria', name: 'Nigerian naira',
    appRouteUncertain: true,
    rule: {
      text: 'Tuition from Nigeria goes through a bank using Form A, with a limit of US$25,000 per semester. Sending tuition through a transfer app to your own Canadian account may not be allowed, so ask your bank before you rely on that route.',
      sourceName: 'Nairametrics, quoting the Central Bank of Nigeria manual',
      source: 'https://nairametrics.com/2026/06/04/cbn-raises-tuition-fee-remittance-limit-to-25000-for-nigerians-studying-abroad/',
    },
  },
  { code: 'PKR', country: 'Pakistan', name: 'Pakistani rupee' },
  { code: 'AED', country: 'United Arab Emirates', name: 'UAE dirham' },
  { code: 'KES', country: 'Kenya', name: 'Kenyan shilling' },
  { code: 'VND', country: 'Vietnam', name: 'Vietnamese dong' },
];

export function findCorridor(code) {
  return CORRIDORS.find((corridor) => corridor.code === code);
}
