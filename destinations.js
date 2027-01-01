// The two places a student can be paying a school: Canada (CAD) or the United States (USD).
// Each has its own schools, rates and prices. dataFor() hands the rest of the code one side only, so they never mix.
// In that code, "cad" is the amount the school receives, in the destination's own currency.
export const DESTINATIONS = {
  CAD: { code: 'CAD', country: 'Canada', dollars: 'Canadian dollars', account: 'Canadian' },
  USD: { code: 'USD', country: 'United States', dollars: 'US dollars', account: 'US' },
};

export function dataFor(data, dest) {
  const portals = data.portals[dest];
  const { providers } = data;
  if (dest === 'CAD') {
    // A provider with no Canadian dollar rate has an empty markup.
    return { ...data, dest, portals, live: data.live.quotes, allProviders: providers, providers: { ...providers, providers: providers.providers.filter((p) => p.markup) } };
  }
  return {
    ...data, dest, portals,
    allProviders: providers, // before leaving any out, to list what is missing
    schools: data.usSchools,
    live: data.live.usdQuotes,
    rates: { ...data.rates, days: data.rates.usdDays },
    providers: {
      ...providers,
      wireCosts: { ...providers.wireCosts, incoming: providers.usIncomingWire },
      // Only providers whose own US dollar rate we have checked.
      providers: providers.providers.filter((p) => p.usd).map((p) => ({ ...p, markup: p.usd, fee: p.usd.fee ?? p.fee, localPayout: p.usd.localPayout })),
    },
  };
}

// Country warnings are written for a Canadian account. For the US, they mean a US account.
export function forDestination(text, dest) {
  return text.replaceAll('Canadian account', `${DESTINATIONS[dest].account} account`);
}
