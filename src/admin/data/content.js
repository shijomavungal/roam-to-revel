import { defaultTipIcon } from '../lib/tipIcons';

export const companyInfo = {
  name: 'Roam To Revel',
  slogan: 'Crafting your Perfect Paradise',
  site: 'www.roamtorevel.com',
  email: 'support@roamtorevel.com',
  phones: [
    { label: 'India', value: '+91 9995912410' },
    { label: 'UK', value: '+44 7776602198' },
    { label: 'UAE', value: '+971 528350050' },
  ],
};

export const destinationTitles = {
  Italy: { kicker: 'Italy Holidays', line: 'La Dolce Vita' },
  Portugal: { kicker: 'Portugal', line: 'Grace & Grandeur' },
  Greece: { kicker: 'Greece', line: 'Aegean Light' },
};

export const defaultTerms = `1. The package price is a single amount for the whole travelling group. It is not a per-person fare.
2. Payment is collected in three instalments: 50% to confirm the booking, 25% after the itinerary visualization is shared, and 25% before tickets and the Travel Wallet are released.
3. A booking is confirmed only after the initial 50% deposit is received. Sending a payment link does not mark an instalment as paid.
4. The itinerary is locked after customer approval. Later changes follow a written amendment and a new approved revision.
5. Supplier bookings (flights, hotels, rail, attractions and transfers) are arranged after confirmation and can be subject to availability at the time of booking.
6. Supporting travel documents are stored in your trip file repo and shared through a customer link. Tickets in the Travel Wallet are released when the package is complete.
7. Photo consent, where granted, allows Roam To Revel to prepare a personalised photo frame after the trip using photographs the family has already shared. It is not permission to publish those photographs.`;

export const defaultPhotoClause = `Photo consent. Where the customer has granted photo consent, Roam To Revel may collect photographs the family has chosen to share and use them only to prepare a personalised photo frame after the trip. Where consent is declined or still pending, no gift photographs will be collected.`;

export const checklistTemplate = [
  { category: 'Travel Documents', label: 'Passport and visa requirements checked' },
  { category: 'Travel Documents', label: 'Travel documents and booking confirmations available' },
  { category: 'Travel Documents', label: 'Digital copies saved' },
  { category: 'Travel Preparation', label: 'Relevant travel applications installed' },
  { category: 'Travel Preparation', label: 'Travel adapter prepared' },
  { category: 'Travel Preparation', label: 'Connectivity arrangements checked' },
  { category: 'Travel Preparation', label: 'Luggage prepared' },
  { category: 'Booking Confirmations', label: 'Flight details reviewed' },
  { category: 'Booking Confirmations', label: 'Hotel confirmations checked' },
  { category: 'Booking Confirmations', label: 'Train and attraction tickets reviewed, where applicable' },
  { category: 'Booking Confirmations', label: 'Transfers confirmed' },
  { category: 'Payments', label: 'Required payments reviewed' },
  { category: 'Payments', label: 'Final payment status confirmed' },
  { category: 'Payments', label: 'Outstanding payment follow-up completed' },
];

const closing = 'Have a Wonderful Journey!';

function withTipIcons(templates) {
  return templates.map((tpl) => ({
    ...tpl,
    sections: tpl.sections.map((section) => ({
      ...section,
      icon: section.icon || defaultTipIcon(section.heading),
    })),
  }));
}

export const travelTipTemplates = withTipIcons([
  {
    id: 'tips-italy',
    name: 'Italy Travel Tips',
    country: 'Italy',
    status: 'Active',
    updatedAt: '2026-09-12',
    sections: [
      { heading: 'Before You Travel', items: ['Carry your passport and visa safely. Keep digital copies on your phone.', 'Download Google Maps (Offline), Google Translate, Trainline/Trenitalia and Citymapper.', 'Carry a Type C, F & L universal travel adapter.'] },
      { heading: 'Train Travel', items: ['Reach stations 20–30 minutes before departure.', 'Validate tickets where required.', 'Watch departure boards for platform changes.', 'Keep luggage and valuables close.'] },
      { heading: 'Luggage', items: ['Pack light for easy train transfers.', 'Carry a small day backpack.'] },
      { heading: 'Money & Payments', items: ['Carry €100–150 in cash for small expenses and city taxes.', 'Cards are widely accepted.', 'Notify your bank before travelling.'] },
      { heading: 'Transportation', items: ['Use official taxis when required.', 'Keep your transport pass accessible.'] },
      { heading: 'Vatican Visit', items: ['Wear clothing covering shoulders and knees.', 'Arrive early for the Papal Audience.'] },
      { heading: 'Sightseeing Etiquette', items: ['Respect churches and monuments.', 'Photography restrictions may apply.'] },
      { heading: 'Food Tips', items: ['Try Pizza, Carbonara, Gelato, Tiramisu and Espresso.', "Ask for the bill: 'Il conto, per favore.'"] },
      { heading: 'Stay Comfortable', items: ['Late July temperatures range around 30–36°C.', 'Carry sunscreen, sunglasses, a hat and a reusable water bottle.'] },
      { heading: 'Shopping', items: ['Popular souvenirs include leather goods, Murano glass, olive oil, pasta and religious items.'] },
      { heading: 'Safety Tips', items: ['Beware of pickpockets at tourist attractions and railway stations.', 'Keep bags zipped and avoid street scams.'] },
      { heading: 'Connectivity', items: ['EU SIM cards work throughout Italy.', 'Free Wi-Fi is available in many hotels and cafés.'] },
      { heading: 'Pilgrimage Tips', items: ['Maintain silence inside churches.', 'Photography may be restricted during Mass.'] },
      { heading: 'Emergency Numbers', items: ['112 – Emergency', '118 – Medical', '113 – Police'] },
    ],
    closing,
  },
  {
    id: 'tips-portugal',
    name: 'Portugal Travel Tips',
    country: 'Portugal',
    status: 'Active',
    updatedAt: '2026-08-02',
    sections: [
      { heading: 'Before You Travel', items: ['Check passport validity and keep digital copies.', 'Download offline maps, a translate app and the CP rail app if you are using trains.', 'A Type C or F adapter covers Portuguese sockets.'] },
      { heading: 'Local Transportation', items: ['In Madeira, allow extra time on mountain roads.', 'Official taxis and pre-booked transfers are the comfortable choice after a late arrival.'] },
      { heading: 'Train Travel', items: ['On the mainland, arrive early at Porto Campanhã and Lisbon Oriente.', 'Keep an eye on platform announcements.'] },
      { heading: 'Luggage', items: ['A lighter bag is kinder on cobbles in Lisbon and on Madeira viewpoints.', 'Bring a layer. The coast can be windy even when the sun is out.'] },
      { heading: 'Money and Payments', items: ['Cards are accepted almost everywhere. Keep a little cash for small cafés and viewpoints.', 'Tell your bank about the trip.'] },
      { heading: 'Sightseeing Etiquette', items: ['Viewpoints get busy late in the day. Mornings are quieter.', 'Stay behind barriers at the skywalks.'] },
      { heading: 'Food Tips', items: ['Try pastel de nata, grilled fish and a galão.', 'Dinner starts later than at home. Kitchens often open properly after 19:00.'] },
      { heading: 'Stay Comfortable', items: ['June is warm but Madeira’s peaks can be misty. A light jacket is worth the space.', 'Refill water. The walks are thirstier than they look.'] },
      { heading: 'Shopping', items: ['Cork, tinned fish, tiles and soap are easy to carry home.'] },
      { heading: 'Safety Tips', items: ['Use the city side of tram tracks and watch for passing trams.', 'Keep phones out of sight on crowded viewpoints.'] },
      { heading: 'Connectivity', items: ['Coverage is good in towns and patchy on some levada walks. Download the day’s map first.'] },
      { heading: 'Emergency Numbers', items: ['Emergency services: 112.', 'Save your hotel card and the Roam To Revel duty number.'] },
    ],
    closing,
  },
  {
    id: 'tips-greece',
    name: 'Greece Travel Tips',
    country: 'Greece',
    status: 'Active',
    updatedAt: '2026-07-18',
    sections: [
      { heading: 'Before You Travel', items: ['Check passport dates and keep copies in your phone.', 'Download offline maps and a ferry app if the plan includes an island.', 'Greek sockets use Type C and F.'] },
      { heading: 'Local Transportation', items: ['Agree the taxi fare, or insist on the meter, before a longer ride.', 'Ferries can shift with the weather. Keep the morning of a sailing free.'] },
      { heading: 'Train Travel', items: ['Athens airport is an easy metro or pre-booked transfer.', 'If a rail leg is in the plan, arrive with time for a platform change.'] },
      { heading: 'Luggage', items: ['Island hops are easier with soft bags than hard cases.', 'A scarf covers shoulders for monastery visits.'] },
      { heading: 'Money and Payments', items: ['Cards are common in Athens. Smaller islands still like cash.', 'Carry a modest float for waterfront tavernas.'] },
      { heading: 'Sightseeing Etiquette', items: ['Cover shoulders and knees at monasteries.', 'The Acropolis is hot underfoot by late morning. Go early.'] },
      { heading: 'Food Tips', items: ['Order several small plates rather than one heavy main.', 'Tap water is generally fine in Athens. Ask on the islands.'] },
      { heading: 'Stay Comfortable', items: ['Summer heat builds after 11:00. Plan shade, water and a long lunch.', 'White streets reflect the sun. Sunglasses help.'] },
      { heading: 'Shopping', items: ['Olive oil, honey, ceramics and a small evil-eye charm pack well.'] },
      { heading: 'Safety Tips', items: ['Marble steps are slippery when polished. Take them slowly.', 'Watch bags on the metro and at the port.'] },
      { heading: 'Connectivity', items: ['Buy an eSIM before you land if you want maps in the taxi queue.', 'Wi-Fi on ferries is unreliable.'] },
      { heading: 'Pilgrimage Tips', items: ['Monasteries may close for a few hours at midday.', 'Photography inside chapels is often restricted.'] },
      { heading: 'Emergency Numbers', items: ['Emergency services: 112.', 'Keep the hotel and Roam To Revel numbers offline.'] },
    ],
    closing,
  },
  {
    id: 'tips-italy-old',
    name: 'Italy Travel Tips (archive)',
    country: 'Italy',
    status: 'Inactive',
    updatedAt: '2025-11-02',
    sections: [{ heading: 'Before You Travel', items: ['This archive template is kept for reference and is not offered for new packs.'] }],
    closing,
  },
]);

export function tipsForCountry(country) {
  return travelTipTemplates.find((tpl) => tpl.country === country && tpl.status === 'Active') || null;
}

export function materialiseTips(template, booking, customer) {
  const country = template.country || booking?.destination || 'Holiday';
  const lead = customer?.primaryContact || customer?.familyName || 'Traveller';
  const family = customer?.primaryContact
    ? `${customer.primaryContact}${/family/i.test(customer.familyName || '') ? ' & Family' : ''}`
    : (customer?.familyName || lead);
  return {
    templateId: template.id,
    title: `${String(country).toUpperCase()} TRAVEL TIPS`,
    country,
    family,
    closing: template.closing || 'Have a Wonderful Journey!',
    closingThanks: 'Thank you for choosing Roam to Revel Holiday Planners.',
    closingWish: `We wish you a safe and memorable holiday in ${country}.`,
    sections: template.sections.map((section) => ({
      heading: section.heading,
      icon: section.icon || '',
      items: [...section.items],
    })),
  };
}
