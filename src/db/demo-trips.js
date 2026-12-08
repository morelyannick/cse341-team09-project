// Adds 14 demo trips so the trip lists have more than one page to step through.
//   npm run db:demo-trips             adds them (running it again replaces them)
//   npm run db:demo-trips -- --remove removes them
// Every demo trip id starts with "demo-", so real trips are never touched.
import { closeDb, connectToDb } from './connect.js';

const ROUTES = [
  { region: 'central', start: 'nagoya', end: 'toyama' },
  { region: 'central', start: 'unazuki', end: 'keyakidaira' },
  { region: 'northern', start: 'aomori', end: 'akita' },
  { region: 'kansai', start: 'osaka', end: 'wakayama' },
  { region: 'kansai', start: 'arashiyama', end: 'kameoka' },
  { region: 'hokkaido', start: 'kushiro', end: 'shibecha' }
];
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const NAMES = [
  'Bamboo Grove Rambler', 'Cedar Ridge Local', 'Cherry Blossom Shuttle', 'Crane Marsh Explorer',
  'Harvest Moon Express', 'Lantern Night Train', 'Maple Canyon Limited', 'Misty Lake Liner',
  'Ocean Cliff Rapid', 'Rice Terrace Rider', 'Snow Country Special', 'Sunrise Coast Local',
  'Tea Field Express', 'Volcano View Liner'
];

const demoTrips = NAMES.map((name, index) => {
  const route = ROUTES[index % ROUTES.length];
  const season = SEASONS[index % SEASONS.length];
  return {
    id: `demo-${name.toLowerCase().replace(/\s+/g, '-')}`,
    name,
    description: `Demo trip through ${route.region} scenery, best in ${season}.`,
    region: route.region,
    startStation: route.start,
    endStation: route.end,
    duration: `${2 + (index % 4)} hours`,
    distance: 40 + index * 15,
    highlights: ['Demo highlight'],
    bestSeason: season,
    operatingMonths: [3, 4, 5, 6, 7, 8, 9, 10, 11],
    createdAt: new Date(),
    updatedAt: new Date()
  };
});

try {
  const trips = (await connectToDb()).collection('trips');
  const removed = await trips.deleteMany({ id: /^demo-/ });

  if (process.argv.includes('--remove')) {
    console.log(`Removed ${removed.deletedCount} demo trips.`);
  } else {
    await trips.insertMany(demoTrips);
    console.log(`Added ${demoTrips.length} demo trips. Remove them with: npm run db:demo-trips -- --remove`);
  }
} finally {
  await closeDb();
}
