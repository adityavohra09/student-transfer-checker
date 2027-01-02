// Home currencies we have researched, with the home-country rules worth knowing about.
// Ordered by how many study permit holders each country has (IRCC, December 31, 2024), then our extras.
// A country only appears on the site if listedCorridors() in routes.js finds enough prices for it.
// Never add Iran, Cuba, North Korea, Russia or Syria: school payment partners can't take their payments.
// short: shown on every card. ownAccountWarning: shown on routes that use your own Canadian account.
export const CORRIDORS = [
  {
    code: 'INR', country: 'India', name: 'Indian rupee',
    rule: {
      short: 'India may collect tax upfront (TCS). We show it separately.',
      text: 'India collects tax at source (TCS) on money sent abroad under the Liberalised Remittance Scheme. Since April 1, 2026, self-funded education transfers are charged 2% on the part above ₹10 lakh in a financial year; money from an education loan is not charged. You can claim it back when you file taxes, so we show it apart from the total. Your bank may also charge GST on the currency conversion. We can\'t tell which prices already include it, so it is not in any total and each route shows it as "may be added".',
      sourceName: 'Standard Chartered India',
      source: 'https://www.sc.com/in/important-information/lrs-amendment-in-tcs/',
    },
  },
  {
    code: 'CNY', country: 'China', name: 'Chinese yuan',
    rule: {
      short: "Counts toward China's yearly US$50,000 exchange quota.",
      text: 'China sets a yearly foreign-exchange quota equal to US$50,000 per person. For tuition, banks can ask for an admission letter and a fee statement from the school.',
      sourceName: 'Bank of China',
      source: 'https://www.boc.cn/en/pbservice/pb4/200806/t20080626_1323972.html',
    },
  },
  {
    code: 'NGN', country: 'Nigeria', name: 'Nigerian naira',
    ownAccountWarning: 'Sending tuition through a transfer app to your own Canadian account may not be allowed from Nigeria. Ask your bank first.',
    rule: {
      short: 'Tuition needs Form A and is capped at US$25,000 per semester.',
      text: "Tuition from Nigeria goes through a bank using Form A, up to US$25,000 per semester, and the bank pays the school directly. Sending tuition through a transfer app to your own Canadian account may not be allowed, so ask your bank before you rely on that route.",
      sourceName: 'Central Bank of Nigeria, Foreign Exchange Manual (2026)',
      source: 'https://www.cbn.gov.ng/Out/2026/CCD/The%20new%20Forex%20Manual%20-%204th%20Edition.pdf',
    },
  },
  { code: 'PHP', country: 'Philippines', name: 'Philippine peso' },
  { code: 'EUR', country: 'France', name: 'euro' },
  {
    code: 'NPR', country: 'Nepal', name: 'Nepalese rupee',
    rule: {
      short: 'Needs a No Objection Certificate (NOC).',
      text: "Banks in Nepal ask for the education ministry's original No Objection Certificate (NOC), your enrolment documents and the school's invoice before they send tuition.",
      sourceName: 'Rastriya Banijya Bank',
      source: 'https://rbb.com.np/content/swift',
    },
  },
  {
    code: 'VND', country: 'Vietnam', name: 'Vietnamese dong',
    rule: {
      short: "Your bank will ask for the school's fee notice.",
      text: "For study abroad, Vietnamese banks base the amount you can send on the school's notice of tuition and other costs. Have that notice ready.",
      sourceName: 'LuatVietnam',
      source: 'https://english.luatvietnam.vn/legal-updates/levels-of-foreign-currencies-bought-transferred-and-carried-abroad-892-92780-article.html',
    },
  },
  {
    code: 'DZD', country: 'Algeria', name: 'Algerian dinar',
    rule: {
      short: "Buying currency for studies may be limited to 7,500 dinars a month. Ask your bank.",
      text: "The Bank of Algeria's published limit for buying currency for studies abroad is 7,500 dinars a month, for up to ten months a year. It is from 1996, and we couldn't confirm that it is today's amount.",
      sourceName: 'Bank of Algeria, Instruction 09-96',
      source: 'https://www.bank-of-algeria.dz/stoodroa/2023/01/instruction0996.pdf',
    },
  },
  {
    code: 'BDT', country: 'Bangladesh', name: 'Bangladeshi taka',
    rule: {
      short: 'Needs a bank "student file".',
      text: 'From Bangladesh, education money goes through a "student file" you open at a bank with your offer letter. The bank can pay the school or your own account abroad, and normally sends one semester at a time.',
      sourceName: 'Prothom Alo',
      source: 'https://en.prothomalo.com/amp/story/youth/education/yjd8x5vr1c',
    },
  },
  { code: 'MXN', country: 'Mexico', name: 'Mexican peso' },
  { code: 'USD', country: 'United States', name: 'US dollar' },
  { code: 'KRW', country: 'South Korea', name: 'South Korean won' },
  { code: 'GHS', country: 'Ghana', name: 'Ghanaian cedi' },
  { code: 'UAH', country: 'Ukraine', name: 'Ukrainian hryvnia' },
  { code: 'BRL', country: 'Brazil', name: 'Brazilian real' },
  { code: 'COP', country: 'Colombia', name: 'Colombian peso' },
  { code: 'MAD', country: 'Morocco', name: 'Moroccan dirham' },
  { code: 'HKD', country: 'Hong Kong', name: 'Hong Kong dollar' },
  {
    code: 'XAF', country: 'Cameroon', name: 'Central African CFA franc',
    rule: {
      short: 'Above 1 million CFA francs a month, your bank needs documents.',
      text: 'Up to 1 million CFA francs a month, you only say where the money comes from. Above that, the bank needs documents for the transfer.',
      sourceName: 'CEMAC Regulation 02/18, copied on Contrôle Bancaire (not an official page)',
      source: 'https://controlebancaire.com/cemac/reglement/n02-18-cemac-umac-cm/',
    },
  },
  {
    code: 'PKR', country: 'Pakistan', name: 'Pakistani rupee',
    ownAccountWarning: 'Banks in Pakistan may only send tuition straight to the school. Ask your bank first.',
    rule: {
      short: 'Education transfers are capped at US$70,000 a year.',
      text: 'Banks in Pakistan can send up to US$70,000 per student per calendar year for education, with proof from the school. They must send tuition straight to the school, so using your own Canadian account may not be possible.',
      sourceName: 'State Bank of Pakistan, Foreign Exchange Manual, chapter 17',
      source: 'https://www.sbp.org.pk/assets/document/Chapter-17-foreign-exchange-manual.pdf',
    },
  },
  { code: 'AED', country: 'United Arab Emirates', name: 'UAE dirham' },
  { code: 'KES', country: 'Kenya', name: 'Kenyan shilling' },
];

export function findCorridor(code) {
  return CORRIDORS.find((corridor) => corridor.code === code);
}
